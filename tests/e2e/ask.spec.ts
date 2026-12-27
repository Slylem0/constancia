import AxeBuilder from '@axe-core/playwright'
import { test, expect, type Page } from '@playwright/test'

const path = () => '/share#v2.20260601.20261130.3.' + Math.floor(Date.now()/1000)
async function backend(page: Page, empty = false, signed = true) {
  const writes: Record<string, unknown>[] = []
  const user = { id: 'worker', email: 'worker@example.test', emailVerified: true }
  await page.route(/\/(auth|rest)\//, async route => {
    const request = route.request()
    const name = request.url().split('?')[0].split('/').pop()
    const body = request.postDataJSON()
    const reply = (json: unknown, status = 200) => route.fulfill({json,status})
    switch (name) {
      case 'send-verification-otp': return reply({success:true})
      case 'email-otp':
        signed = body.otp === '123456'
        return reply({user,session:{id:'s',userId:user.id,token:'mock',expiresAt:'2099-01-01T00:00:00Z'}})
      case 'get-session': return reply(signed ? {user,session:{id:'s',userId:user.id,token:'mock',expiresAt:'2099-01-01T00:00:00Z'}} : null)
      case 'token': return reply({token: 'eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub:user.id,exp:4102444800})).toString('base64url')+'.mock'})
      case 'my_profile': return reply([{user_id:user.id,time_zone:'America/Bogota',name:'Anna Reed',locale:'en'}])
      case 'link': return reply([{id:'a',worker_id:user.id,status:'active',display_name:'Karen Hughes',witness_id:'p'}])
      case 'payment': return reply([{payment_version:[{version_number:1,payment_date:'2025-01-12',confirmation:['worker','witness'].map(role=>({role,decision:'confirm'}))}]}])
      case 'prepare_certificate': return empty ? reply({message:'no_confirmed_payments',code:'22023'},400) : reply({
        from_date:body.from_date,to_date:body.to_date,issued_on:body.to_date,expires_on:'2027-01-15',
        worker_name:'Anna Reed',declared_count:'0',disputed_count:'0',witness_count:'1',
        witnesses:[{display_name:'Karen Hughes',signed_up_on:'2025-01-01',new_account:'false'}],
        months:[{month:body.from_date.slice(0,7),confirmed_count:'2',totals_minor:{USD:'200',COP:'500000'}}]})
      case 'issue_certificate':
        writes.push(body)
        return reply({token:'a'.repeat(42)+'A',expires_at:'2027-01-15',id:'c'})
      default: return reply({},400)
    }
  })
  return writes
}

test('AC-1 local request', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-26T10:00Z'))
  await page.goto('/ask')
  await page.getByRole('button',{name:'12 months'}).click()
  await page.getByRole('button',{name:'7 days'}).click()
  await page.getByText('Create request').click()
  await expect(page.getByRole('link',{name:/share#/})).toHaveAttribute('href',/\/share#v2\.20251201\.20261130\.7\.\d{10}$/)
  await expect(page.getByRole('img',{name:/QR/})).toBeVisible()
})
test('AC-3 private decline', async ({page}) => {
  await backend(page,false,false)
  await page.goto(path())
  await expect(page.getByText(/who sent/)).toBeVisible()
  await expect(page.locator('input[type=email]')).toBeVisible()
  await page.getByText('Decline').click()
  await expect(page.getByText(/Nothing was sent/)).toBeVisible()
})
test('AC-4 sample', async ({page}) => {
  await backend(page,false,false)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(path())
  await page.getByText('Try fictional data').press('Enter')
  await expect(page.getByText('USD 2,000.00')).toBeVisible()
  await page.getByLabel('From',{exact:true}).fill('2026-09-01')
  await page.getByLabel('Susan Mitchell').uncheck()
  await expect(page.getByText('USD 500.00')).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
  await page.getByText('Create sample').click()
  await page.getByRole('link',{name:/sample2/}).click()
  await expect(page.getByText('USD 500.00')).toBeVisible()
})
test('AC-5 explicit issue', async ({page}) => {
  const writes = await backend(page)
  await page.goto(path())
  await expect(page.getByText(/USD/).first()).toBeVisible()
  const from = page.locator('time').first()
  const old = await from.getAttribute('datetime')
  await page.getByLabel('From',{exact:true}).fill('2026-11-01')
  await expect(from).not.toHaveAttribute('datetime',old!)
  expect(writes).toEqual([])
  await page.getByText('Create certificate').click()
  await expect(page.getByRole('link',{name:/\/v#/})).toBeVisible()
  expect(writes).toMatchObject([{validity_days:7,include_references:false,link_ids:['a']}])
  expect(JSON.parse(String(writes[0].content)).from_date).toEqual(writes[0].from_date)
  expect(writes[0].from_date).not.toEqual(old)
})
test('AC-6 empty selection', async ({page}) => {
  await backend(page,true)
  await page.goto(path())
  await expect(page.getByText(/January 12, 2025/)).toBeVisible()
  await expect(page.getByText('Create certificate')).toHaveCount(0)
})

test('AC-3 code sign-in keeps the question in the browser',async ({page})=>{
  const writes = await backend(page,false,false)
  const request = path()
  const traffic:string[] = []
  page.on('request',r=>traffic.push(r.url(),r.postData()??'',r.headers().referer??''))
  await page.goto(request)
  await page.locator('input[type=email]').fill('worker@example.test')
  await page.getByText('Send code').click()
  await page.locator('input[autocomplete=one-time-code]').fill('123456')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await expect(page.getByText('Create certificate')).toBeVisible()
  expect(page.url()).toContain(request)
  expect(traffic.join(' ')).not.toContain(request.split('#')[1])
  expect(writes).toEqual([])
})

test('AC-2 expiry during preview',async ({page})=>{
  const writes = await backend(page)
  await page.clock.install()
  await page.goto(path())
  await expect(page.getByText('Create certificate')).toBeVisible()
  await page.clock.fastForward(4*86400000)
  await expect(page.getByText(/has expired/)).toBeVisible()
  expect(writes).toEqual([])
})

test('AC-5 delayed previews cannot restore old consent',async ({page})=>{
  await backend(page)
  await page.goto(path())
  await expect(page.getByText('Create certificate')).toBeVisible()
  let resume!:()=>void
  const paused = new Promise<void>(resolve=>{resume=resolve})
  await page.route('**/prepare_certificate*',async route=>{
    await paused
    await route.fallback()
  },{times:1})
  const started = page.waitForRequest('**/prepare_certificate*')
  await page.getByLabel('From',{exact:true}).fill('2026-08-01')
  await started
  await expect(page.getByText('Create certificate')).toHaveCount(0)
  await page.getByLabel('From',{exact:true}).fill('2026-10-01')
  await expect(page.getByText('Create certificate')).toBeVisible()
  const date = await page.locator('time').getAttribute('datetime')
  const finished = page.waitForResponse('**/prepare_certificate*')
  resume()
  await finished
  await expect(page.locator('time')).toHaveAttribute('datetime',date!)
})

async function accessible(page: Page) {
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([])
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
}

test('AC-1/9 fixed note matches short link and clipboard',async ({page,context})=>{
  await backend(page,false,false)
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.clock.setFixedTime(new Date('2026-12-26T10:45Z'))
  await page.goto('/ask')
  await expect(page.getByLabel('From',{exact:true})).toHaveValue('2026-06-01')
  await expect(page.getByLabel('To',{exact:true})).toHaveValue('2026-11-30')
  await page.getByLabel('From',{exact:true}).fill('2026-06-15')
  const note = page.locator('.ask-note')
  await expect(note).toContainText('June 15 to November 30, 2026')
  const text = await note.innerText()
  await accessible(page)
  await page.getByText('Create request').click()
  const link = page.locator('main a')
  expect(await link.innerText()).not.toContain('#')
  await page.getByText('Copy link').click()
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(await link.getAttribute('href'))
  await link.click()
  await expect(note).toHaveText(text,{useInnerText:true})
  await accessible(page)
})

test('AC-7/8 trial works offline, omissions stay private',async ({page})=>{
  await page.route('**/get-session*',r=>r.abort())
  await page.goto(path())
  await expect(page.getByText('Try fictional data')).toHaveClass(/^action\s*$/)
  await expect(page.locator('main [role=alert]')).toHaveCount(0)
  await page.getByText('Try fictional data').click()
  await page.getByRole('button',{name:/Remove June/}).press('Enter')
  await expect(page.getByRole('button',{name:/Remove July/})).toBeFocused()
  await page.getByLabel('Susan Mitchell').uncheck()
  await expect(page.locator('.ask-private')).toContainText('June')
  await expect(page.locator('.ask-private')).toContainText('Susan Mitchell')
  await accessible(page)
  await page.getByText('Create sample').click()
  await page.locator('main a').click()
  await expect(page.locator('h1')).toContainText('Emily Carter')
  await expect(page.locator('main')).not.toContainText('Susan Mitchell')
  await expect(page.locator('.ask-private')).toHaveCount(0)
  await accessible(page)
  await page.getByRole('link',{name:'Ask again'}).click()
  await expect(page).toHaveURL(/\/ask$/)
})

test('AC-5 manual dates cannot widen consent',async ({page})=>{
  const writes = await backend(page)
  await page.goto(path())
  const from=page.getByLabel('From',{exact:true})
  const to=page.getByLabel('To',{exact:true})
  await from.fill('2026-05-31')
  await expect(page.getByText('Create certificate')).toHaveCount(0)
  await from.fill('2026-06-15')
  await to.fill('2026-12-01')
  await expect(page.getByText('Create certificate')).toHaveCount(0)
  await to.fill('2026-11-12')
  await page.getByText('Create certificate').click()
  await expect(page.locator('main a')).toBeVisible()
  expect(writes).toMatchObject([{from_date:'2026-06-15',to_date:'2026-11-12'}])
})

test('AC-8 one short tear per trim, instant with reduced motion',async ({page})=>{
  await backend(page,false,false)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto(path())
  await page.getByText('Try fictional data').click()
  const paper = page.locator('article')
  const height = () => paper.evaluate(el=>el.getBoundingClientRect().height)
  const before = await height()
  await page.evaluate(()=>{
    const animate = Element.prototype.animate
    Element.prototype.animate = function(frames,options) {
      const effect = animate.call(this,frames,options)
      if (this.matches('article')) this.setAttribute('data-duration',String(effect.effect?.getTiming().duration))
      return effect
    }
  })
  await page.getByRole('button',{name:/Remove November/}).click()
  await expect(paper).toHaveAttribute('data-duration',/^[1-3]\d\d$/)
  await paper.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
  expect(await height()).toBeLessThan(before)
  await expect(page.locator('.ask-total')).toContainText('USD 1,700.00')
  await page.getByLabel('Susan Mitchell').uncheck()
  await expect(paper).toHaveAttribute('data-duration',/^[1-3]\d\d$/)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.getByRole('button',{name:/Remove June/}).click()
  expect(await paper.getAttribute('data-duration')).toBeNull()
  expect(await paper.evaluate(el=>el.getAnimations().length)).toBe(0)
})

test('AC-4/9 Spanish partial months stay exact in the finished sample',async ({page})=>{
  await backend(page,false,false)
  await page.addInitScript(()=>localStorage.setItem('constancia.locale','es-CO'))
  await page.goto(path().replace('20260601.20261130','20260615.20260704'))
  await page.getByText('Probar con datos ficticios').click()
  await expect(page.locator('article time')).toHaveText('15 de junio al 4 de julio de 2026')
  await expect(page.locator('.ask-total')).toContainText('300.000')
  await accessible(page)
  await page.getByText('Crear ejemplo').click()
  await accessible(page)
  await page.locator('main a').click()
  await expect(page.locator('.ask-total')).toContainText('300.000')
  await expect(page.locator('article time')).toHaveText('15 de junio al 4 de julio de 2026')
  await accessible(page)
})

test('AC-7 delayed sign-in leaves focus on the trial',async ({page})=>{
  let resume!:()=>void
  const ready = new Promise<void>(resolve=>{resume=resolve})
  await page.route('**/get-session*',async r=>{
    await ready
    await r.fulfill({contentType:'application/json',body:'null'})
  })
  await page.goto(path())
  const trial = page.getByText('Try fictional data')
  await trial.focus()
  resume()
  await expect(page.locator('input[type=email]')).toBeVisible()
  await expect(trial).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('USD 2,000.00')).toBeVisible()
})
