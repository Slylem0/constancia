import { useLayoutEffect, useRef, type RefObject } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { displayAmount, displayDate, type Certificate } from '../../lib/verifier/certificate'
import { displayWitnessLabel } from '../../lib/verifier/certificate-details'
import { confirmedTotals } from '../../lib/verifier/totals'
import { interpolate } from '../core-controls'
import { written } from './dates'

export type PaperState = {height:number; focus?:number}

export function Preview({sheet,locale,remove,busy,previousRef}: {
  sheet:Certificate; locale:Locale; remove?:(first:boolean)=>void; busy?:boolean; previousRef?:RefObject<PaperState>
}) {
  const t = catalogs[locale]
  const paper = useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    const el = paper.current
    if (!el || !previousRef) return
    const height = el.offsetHeight
    const {height:old,focus} = previousRef.current
    previousRef.current = {height}
    if (focus !== undefined && document.activeElement === document.body) {
      const next = el.querySelectorAll<HTMLButtonElement>('button.line')[focus] ?? el
      next.focus({preventScroll:true})
    }
    if (old <= height || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animation = el.animate([{height:old+'px'},{height:height+'px'}],{duration:320,easing:'ease-out'})
    return ()=>animation.cancel()
  },[sheet,previousRef,locale])

  const date = (s:string) => displayDate(s,locale)
  const total = confirmedTotals(sheet.months)
  const amounts = (entries: Iterable<[string,string|bigint]>) =>
    Array.from(entries, ([currency,value]) => <span key={currency}>{displayAmount(String(value),currency,locale)}</span>)
  const canTrim = remove && sheet.months.length>1
  return <article tabIndex={-1} ref={paper} className="ask-receipt">
    {remove && <><span className="ask-label">{t['ask.preview']}</span><h2>{sheet.worker_name}</h2></>}
    <p><time dateTime={sheet.from_date}>{written({from:sheet.from_date,to:sheet.to_date},locale)}</time></p>
    <div className="ask-total" role="status">{t['ask.total']} ({String(total.count)})<strong>{amounts(total.amounts)}</strong></div>
    {canTrim && <small>{t['ask.hint']}</small>}
    <div>
      {sheet.months.map((m,i)=>{
        const month = displayDate(m.month,locale,true)
        const row = <>
          <span>{month} ({m.confirmed_count})</span>
          <strong>{Object.keys(m.totals_minor).length ? amounts(Object.entries(m.totals_minor)) : t['verifier.noTotal']}</strong>
        </>
        return canTrim && (i===0 || i===sheet.months.length-1) ?
          <button type="button" className="line" key={m.month} disabled={busy}
            onClick={event=>{
              if (event.detail===0 && previousRef) previousRef.current.focus = i===0 ? 0 : 1
              remove(i===0)
            }}>
            <span aria-hidden="true">−</span><span className="ask-sr">{t['ask.remove']} </span>{row}
          </button> : <div key={m.month} className="line">{row}</div>
      })}
    </div>
    <small>{t['verifier.declared']} ({sheet.declared_count}) · {t['verifier.disputed']} ({sheet.disputed_count})</small>
    <strong>{interpolate(t['verifier.witnesses'],{count:sheet.witness_count})}</strong>
    {sheet.witnesses.map((person,i) => <div key={i}>
      <strong>{displayWitnessLabel(person,locale)}</strong>
      {'signed_up_on' in person && <small>{interpolate(t['verifier.signedUp'],{date:date(person.signed_up_on)})}</small>}
      {'new_account' in person && person.new_account === 'true' && <small>{t['verifier.newAccount']}</small>}
    </div>)}
    {!sheet.demo && <small>{t['verifier.issued']} · {date(sheet.issued_on)}<br/>{t['verifier.expires']} · {date(sheet.expires_on)}</small>}
  </article>
}
