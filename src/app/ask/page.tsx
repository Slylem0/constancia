'use client'

import { useEffect, useState } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { Button, interpolate, Notice } from '../../components/core-controls'
import { Handoff, Paper } from '../../components/ask/common'
import { Onward } from '../../components/onward'
import { Dates, Note } from '../../components/ask/dates'
import { bogotaDay, completeMonths, pack, validRange, type Period } from '../../lib/ask/request'

export default function Ask() {
  return <Paper>{locale=><Compose locale={locale}/>}</Paper>
}

function Compose({locale}:{locale:Locale}) {
  const t = catalogs[locale]
  const [range,setRange] = useState<Period>()
  const [days,setDays] = useState(3)
  const [clock,setClock] = useState(0)
  const [start,setStart] = useState<number>()
  useEffect(()=>{
    function update() {
      const now = Date.now()
      setClock(now)
      setRange(previous=>previous ?? completeMonths(bogotaDay(now),6))
    }
    update()
    const timer = setInterval(update,10000)
    return ()=>clearInterval(timer)
  },[])
  if (!range) return <Notice>{t.loading}</Notice>
  const today = bogotaDay(clock)
  const valid = validRange(range,today)
  const expires = (start ? start*1000 : clock)+days*86400000
  if (start) return <section className="ask-sheet">
    <h1>{t['ask.ready']}</h1>
    <Note range={range} expires={expires} locale={locale} preview/>
    <p>{t['ask.scan']}</p>
    <Handoff url={window.location.origin+'/share#v2.'+pack(range)+'.'+days+'.'+start} t={t}/>
    <Button secondary onClick={()=>setStart(undefined)}>{t.back}</Button>
  </section>
  return <><div className="ask-compose">
    <section>
      <h1>{t['ask.title']}</h1>
      <p>{t['ask.intro']}</p>
      <Dates range={range} change={setRange} t={t} max={today}/>
      <div className="ask-tabs" role="group" aria-label={t['ask.shortcuts']}>
        {[3,6,12].map(n=>{
          const period = completeMonths(today,n)
          return <button key={n} aria-pressed={pack(range)===pack(period)} onClick={()=>setRange(period)}>
            {interpolate(t['ask.months'],{n})}
          </button>
        })}
      </div>
      <p>{t['ask.days']}</p>
      <div className="ask-tabs" role="group" aria-label={t['ask.days']}>
        {[1,3,7].map(n=><button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>
          {n===1 ? t['ask.one'] : interpolate(t['ask.many'],{n})}
        </button>)}
      </div>
    </section>
    <section className="ask-send">
      <strong>{t['ask.live']}</strong>
      <div aria-live="polite">{valid ? <Note range={range} expires={expires} locale={locale} preview/> :
        <Notice error>{t['ask.invalidRange']}</Notice>}</div>
      <Button disabled={!valid} onClick={()=>setStart(Math.floor(Date.now()/1000))}>{t['ask.create']}</Button>
      <small>{t['ask.tip']}</small>
    </section>
  </div>
  <Onward t={t} href="/check" label={t['one.checkLink']}>{t['one.afterAsk']}</Onward></>
}
