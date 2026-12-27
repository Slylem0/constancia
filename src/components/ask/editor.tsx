import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import Link from 'next/link'
import { catalogs, type Locale } from '../../i18n/catalogs'
import type { Api, CertificateSelection } from '../../lib/api'
import { months, pack, parseRequest, samplePeople, sampleSheet, trim, within, type Period } from '../../lib/ask/request'
import { displayDate, type Certificate } from '../../lib/verifier/certificate'
import { verificationPath } from '../../lib/verifier/integrity'
import { Button, interpolate, Notice } from '../core-controls'
import { currentVersion, paymentStatus } from '../payment-values'
import { Dates } from './dates'
import { Preview, type PaperState } from './preview'

export type Account = {
  locale:Locale; hash:string; request:Period; issuing:boolean
  setIssuing:(value:boolean)=>void; setResult:(url:string)=>void
}
type Props = Account & {
  people:{id:string; name:string}[]
  api?:Api; worker?:string
}

export function Editor(props:Props) {
  const {locale,people,request,issuing} = props
  const t = catalogs[locale]
  const [range,setRange] = useState<Period>({from:request.from,to:request.to})
  const [links,setLinks] = useState(()=>people.map(p=>p.id))
  const [revision,reload] = useState(0)
  const previousRef = useRef<PaperState>({height:0})
  const valid = within(range,request)
  const omitted = people.filter(p=>!links.includes(p.id)).map(p=>p.name)
  if (valid) {
    const shown = months(range)
    for (const month of months(request)) {
      if (!shown.includes(month)) omitted.push(displayDate(month,locale,true))
    }
  }
  return <div className="ask-editor">
    <section>
      <h2>{t['ask.edit']}</h2>
      <fieldset disabled={issuing}>
        <Dates range={range} change={setRange} t={t} min={request.from} max={request.to}/>
        {pack(range)!==pack(request) && <button className="ask-reset"
          onClick={()=>setRange({from:request.from,to:request.to})}>{t['ask.reset']}</button>}
      </fieldset>
      {people.length > 0 && <fieldset disabled={issuing}>
        <legend>{t['ask.people']}</legend>
        {people.map(({id,name})=><label className="check" key={id}>
          <input type="checkbox" checked={links.includes(id)} onChange={event=>{
            setLinks(people.map(p=>p.id).filter(key=>key===id ? event.target.checked : links.includes(key)))
          }}/>{name}
        </label>)}
      </fieldset>}
      <small className="ask-private" aria-live="polite">
        {omitted.length ? <><strong>{t['ask.private']}</strong> · {new Intl.ListFormat(locale).format(omitted)}</> : t['ask.privateDefault']}
      </small>
    </section>
    {!valid ? <Notice error>{t['ask.outside']}</Notice> :
      people.length && !links.length ? <Notice>{t['ask.choose']}</Notice> :
      <Snapshot key={JSON.stringify([range,links,revision,props.api ? null : locale])} {...props} range={range} links={links}
        previousRef={previousRef} remove={first=>setRange(trim(range,first))} retry={()=>reload(revision+1)}/>}
  </div>
}

// The selection is immutable for this mount. Editing unmounts the consent action immediately.
function Snapshot({locale,api,worker,range,hash,links,issuing,setIssuing,setResult,retry,remove,previousRef}:
  Props & {previousRef:RefObject<PaperState>; range:Period; links:string[]; retry:()=>void; remove:(first:boolean)=>void}) {
  const t = catalogs[locale]
  const [choice] = useState<CertificateSelection>(()=>({...range,links,validity:7}))
  const [sheet,setSheet] = useState<Certificate|undefined>(()=>api ? undefined : sampleSheet(range,links,locale))
  const [empty,setEmpty] = useState(false)
  const [latest,setLatest] = useState<string>()
  const [error,setError] = useState<'ask.error'|'ask.failed'|'verifier.dailyLimit'|'certificate.changed'>()
  useEffect(()=>{
    if (!api || !worker) return
    let current = true
    const timer = setTimeout(()=>{current=false; setError('ask.error')},8000)
    async function prepare() {
      if (!api || !worker) return
      if (choice.links.length) {
        try {
          const data = await api.prepareCertificate(choice)
          if (data.from_date!==choice.from || data.to_date!==choice.to) throw new Error()
          if (current) setSheet(data)
          return
        } catch (reason) {
          if (!(reason instanceof Error && reason.message==='verifier.noConfirmed')) throw reason
        }
      }
      if (!current) return
      setEmpty(true)
      const dates = (await api.payments(worker)).map(currentVersion)
        .flatMap(v=>v && paymentStatus(v)==='confirmed' ? [v.payment_date] : [])
      if (current) setLatest(dates.sort().at(-1))
    }
    prepare().catch(()=>{if(current) setError('ask.error')}).finally(()=>clearTimeout(timer))
    return ()=>{current=false; clearTimeout(timer)}
  },[api,choice,worker])

  async function issue() {
    const request = parseRequest(location.hash)
    if (!sheet || issuing || location.hash!==hash || !request || !within(range,request)) return
    if (!api) {
      const shown = samplePeople.filter(id=>sheet.witnesses.some(w=>
        'display_name' in w && w.display_name===t[`demo.name.${id}`]))
      setResult(location.origin+'/share#sample2.'+pack(range)+'.'+shown.join('-'))
      return
    }
    setIssuing(true)
    try {
      const result = await api.issueCertificate(choice,sheet)
      setResult(location.origin+verificationPath(result.token))
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : ''
      setError(message==='verifier.dailyLimit' || message==='certificate.changed' ? message : 'ask.failed')
    } finally { setIssuing(false) }
  }

  if (error) return <>
    <Notice error>{t[error]}</Notice>
    <Button secondary onClick={retry}>{t.retry}</Button>
  </>
  if (empty) return <>
    <Notice>{t['ask.empty']}</Notice>
    {latest && <p>{interpolate(t['ask.latest'],{date:displayDate(latest,locale)})}</p>}
    <Link href="/">{t['ask.history']}</Link>
  </>
  if (!sheet) return <Pending previousRef={previousRef} label={t.loading}/>
  if (!api && !sheet.witnesses.length) return <section>
    <Notice>{t['ask.sampleEmpty']}</Notice>
    <Link href="/ask">{t['ask.again']}</Link>
  </section>
  return <section>
    <Preview sheet={sheet} locale={locale} previousRef={previousRef} remove={remove} busy={issuing}/>
    <p>{api ? t['ask.notice'] : t['ask.practice']}</p>
    <Button disabled={issuing} onClick={issue}>{issuing ? t.working : api ? t['ask.issue'] : t['ask.sample']}</Button>
  </section>
}

// Keep the tear line in place while replacing an invalidated preview.
function Pending({previousRef,label}:{previousRef:RefObject<PaperState>; label:string}) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if (box.current) box.current.style.minHeight = previousRef.current.height+'px'
  },[previousRef])
  return <div ref={box}><Notice>{label}</Notice></div>
}
