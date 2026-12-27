import { catalogs, type Locale } from '../../i18n/catalogs'
import type { Period } from '../../lib/ask/request'
import { Field, interpolate, type Messages } from '../core-controls'

export function written({from,to}:Period, locale:Locale) {
  const date = (value:string, year:boolean) => new Intl.DateTimeFormat(locale,{
    day:'numeric', month:'long', year:year ? 'numeric' : undefined, timeZone:'UTC',
  }).format(new Date(value))
  return interpolate(catalogs[locale]['ask.range'],{
    from:date(from,from.slice(0,4)!==to.slice(0,4)),to:date(to,true),
  })
}

export function Note({range,expires,locale,preview=false}:{
  range:Period; expires:number; locale:Locale; preview?:boolean
}) {
  const t = catalogs[locale]
  const date = new Intl.DateTimeFormat(locale,{
    timeZone:'America/Bogota',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',
  }).format(expires)
  const Heading = preview ? 'h2' : 'h1'
  return <div className="ask-note">
    <span className="ask-label">{t['ask.note']}</span>
    <Heading>{interpolate(t['ask.question'],{dates:written(range,locale)})}</Heading>
    <small>{interpolate(t['ask.expires'],{date})}</small>
  </div>
}

export function Dates({range,change,t,min,max}:{
  range:Period; change:(range:Period)=>void; t:Messages; min?:string; max:string
}) {
  return <div className="ask-dates">
    {(['from','to'] as const).map(key=><Field key={key} type="date" required min={min} max={max}
      value={range[key]} label={t[`certificate.${key}`]}
      onChange={e=>change({...range,[key]:e.target.value})}/>)}
  </div>
}
