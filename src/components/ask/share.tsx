'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { connect, type Api, type BackendConfig } from '../../lib/api'
import { parseRequest, samplePeople, parseSample } from '../../lib/ask/request'
import { SignIn } from '../account'
import { Button, interpolate, Notice, type Task } from '../core-controls'
import { formerWitnessLabel } from '../data-rights'
import { Onward } from '../onward'
import { Note } from './dates'
import { Paper, Handoff } from './common'
import { Preview } from './preview'
import { Editor, type Account } from './editor'

export function Share({config}:{config:BackendConfig}) {
  const [hash,setHash] = useState<string>()
  useEffect(() => {
    const read = () => setHash(location.hash)
    read()
    window.addEventListener('hashchange',read)
    return () => window.removeEventListener('hashchange',read)
  },[])
  return <Paper>{locale => hash === undefined ? catalogs[locale].loading :
    <Request key={hash} hash={hash} config={config} locale={locale}/>}</Paper>
}

function Request({hash,config,locale}:{hash:string; config:BackendConfig; locale:Locale}) {
  const t = catalogs[locale]
  const [request] = useState(() => parseRequest(hash))
  const [expired,setExpired] = useState(false)
  const [done,setDone] = useState(false)
  const [demo,setDemo] = useState(false)
  const [result,setResult] = useState<string>()
  const [issuing,setIssuing] = useState(false)
  useEffect(() => {
    if (!request) return
    const timer = setTimeout(()=>setExpired(true),request.expires-Date.now())
    return () => clearTimeout(timer)
  },[request])
  const sample = parseSample(hash,locale)
  if (sample) return <section className="ask-sheet">
    <h1>{interpolate(t['ask.sampleReady'],{name:sample.worker_name})}</h1>
    <strong className="ask-label">{t['demo.tag.fictional']}</strong>
    <Preview locale={locale} sheet={sample}/>
    <Link className="action" href="/ask">{t['ask.again']}</Link>
    <Onward t={t} href="/check" label={t['one.checkLink']}>{t['one.afterAsk']}</Onward>
  </section>
  if (done) return <><h1>{t['ask.done']}</h1><Onward t={t} /></>
  if (result) return <section className="ask-sheet">
    <h1>{demo ? interpolate(t['ask.sampleReady'],{name:t['demo.name.marisol']}) : t['ask.issued']}</h1>
    {demo && <strong>{t['ask.fictional']}</strong>}
    <Handoff url={result} t={t}/>
  </section>
  if (!request || (expired && !issuing)) return <><h1>{t['ask.invalid']}</h1><Onward t={t} /></>
  const actions = {locale,hash,request,issuing,setIssuing,setResult}
  const decline = <Button secondary disabled={issuing} onClick={()=>{
    history.replaceState(null,'','/share')
    setDone(true)
  }}>{t['ask.decline']}</Button>
  return <div className="ask-arrival">
    <Note range={request} expires={request.expires} locale={locale}/>
    <div className="ask-sheet">
    <small>{t['ask.warn']}</small>
    {demo ? <>
      <Notice>{t['demo.banner']}</Notice>
      <Editor {...actions} people={samplePeople.map(id=>({id,name:t[`demo.name.${id}`]}))}/>
    </> : <Session config={config} actions={actions} startDemo={()=>setDemo(true)}/>}
    {decline}
    </div>
  </div>
}

function Session({config,actions,startDemo}:{
  config:BackendConfig; actions:Account; startDemo:()=>void
}) {
  const {locale} = actions
  const t = catalogs[locale]
  const [api] = useState(()=>config.key && config.url ? connect(config,locale) : null)
  const [state,setState] = useState<'loading'|'guest'|'setup'|'error'|{worker:string; links:Awaited<ReturnType<Api['links']>>}>('loading')
  const [busy,setBusy] = useState(false)
  const [failed,setFailed] = useState(false)

  useEffect(() => {
    let current = true
    async function load() {
      if (!api || !await api.session()) return 'guest' as const
      const profile = await api.profile()
      if (!profile) return 'setup' as const
      const links = (await api.links()).filter(l=>l.worker_id===profile.user_id && l.status!=='invited')
      return {worker:profile.user_id,links}
    }
    const timer = setTimeout(()=>{current=false; setState('error')},8000)
    load().then(value=>{if(current) setState(value)},()=>{if(current) setState('error')})
      .finally(()=>clearTimeout(timer))
    return ()=>{ current=false; clearTimeout(timer) }
  },[api])

  const run:Task = async action => {
    setBusy(true)
    setFailed(false)
    try { await action() } catch { setFailed(true) } finally { setBusy(false) }
  }
  if (typeof state === 'object' && api) return <Editor {...actions} worker={state.worker} api={api}
    people={state.links.map(l=>({id:l.id,name:formerWitnessLabel(t,l,state.links)}))}/>
  return <>
    <p>{t['ask.you']}</p>
    <Button disabled={busy} onClick={startDemo}>{t['ask.demo']}</Button>
    {state==='loading' && <Notice>{t.loading}</Notice>}
    {state==='guest' && api && <InlineLogin><SignIn t={t} api={()=>api} busy={busy} run={run} entry="home"
      magicEnabled={false} googleEnabled={false} afterSignIn={async ()=>location.reload()}/></InlineLogin>}
    {state==='setup' && <><p>{t['ask.setup']}</p><Link href="/">{t.homeLink}</Link></>}
    {(failed || state==='error') && <>
      <small role="status">{failed ? t['ask.error'] : t['ask.offline']}</small>
      <Button secondary onClick={()=>location.reload()}>{t.retry}</Button>
    </>}
  </>
}

// SignIn focuses its title when mounted as a full screen. Here it arrives
// asynchronously below the note and must leave the keyboard on the trial.
function InlineLogin({children}:{children:ReactNode}) {
  const [ready,setReady] = useState(false)
  useEffect(()=>{ queueMicrotask(()=>setReady(true)) },[])
  return <div className="ask-login" inert={!ready}>{children}</div>
}
