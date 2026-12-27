import { sampleAmount } from '../../lib/demo/currency.mjs'
import { catalogs, type Locale } from '../../i18n/catalogs'
import type { Room, Seat, SeatState } from '../../lib/live/seat'
import { waiting } from '../../lib/live/poll'
import { Button, interpolate } from '../core-controls'
import { StatusStamp } from '../payment-status'

type Props = { locale: Locale; display: Locale; state: SeatState; room: Room }

export function Replies({ locale, state, room }: Props) {
  const t = catalogs[locale]
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'medium', hour12: false })
  const entries: [string | null | undefined, string][] = [
    [room.joinedAt, interpolate(t['live.joined'], { name: state.host === room.worker ? t['live.witness'] : t['live.worker'] })],
    [room.recordedAt, t['live.recorded']],
    [room.correctedAt, t['live.corrected']],
    [state.refusedAt, t['live.rejected']],
    [room.confirmedAt, interpolate(t['live.accepted'], { n: room.correctedAt ? 2 : 1 })],
  ]
  return <aside className="live-log" aria-live="polite">
    <h2>{t['live.log']}</h2>
    <ol>{entries.map(([at, text]) => at && <li key={text} className={at === state.refusedAt ? 'refusal' : ''}>
      <time dateTime={at}>{time.format(new Date(at))}</time>
      <div>{text}{at === state.refusedAt && <code>PT409 · payment_changed</code>}</div>
    </li>)}</ol>
  </aside>
}

function Instructions({ locale, display, state, room, seat }: Props & { seat: Seat }) {
  const t = catalogs[locale]
  const { worker, amount, original } = room
  const disabled = state.busy || !!state.issue
  const money = currency(locale, display)
  const corrected = original !== amount
  if (waiting(room)) return <p className="live-wait">
    <span aria-hidden="true">◷ </span>
    {!amount ? t['live.wait'] : worker ? t['live.waitLuz'] : t['live.waitWorker']}
  </p>
  if (!amount) return <>
    <p><span className="live-arrival"><span aria-hidden="true">✓ </span>{t['live.ready']}</span></p>
    {[45000, 50000].map(n => <Button key={n} secondary={n === 50000} disabled={disabled}
      onClick={() => seat.send('record', n)}>{interpolate(t['live.record'], { amount: money(n) })}</Button>)}
  </>
  if (corrected && original && !state.refusedAt) return <>
    <p>{t['live.changed']}</p>
    <Button disabled={disabled} onClick={() => seat.send('confirm', 1)}>
      {interpolate(t['live.try'], { amount: money(original) })}
    </Button>
  </>
  const other = amount === 45000 ? 50000 : 45000
  return <>
    <p>{corrected ? t['live.refused'] : t['live.ask']}</p>
    <Button disabled={disabled} onClick={() => seat.send('confirm', corrected ? 2 : 1)}>
      {interpolate(t['live.confirm'], { amount: money(amount) })}
    </Button>
    {!worker && <Button secondary disabled={disabled} onClick={() => seat.send('correct', other)}>
      {interpolate(t['live.correct'], { amount: money(other) })}
    </Button>}
  </>
}

function currency(locale: Locale, display: Locale) {
  const { currency } = sampleAmount(0, display)
  const format = new Intl.NumberFormat(locale, {
    style: 'currency', currency, currencyDisplay: 'code', maximumFractionDigits: 0,
  }).format
  return (pesos: number) => format(sampleAmount(pesos * 100, display).amount_minor / 100)
}

export function Paper(props: Props & { seat: Seat }) {
  const { locale, display, room, state } = props
  const { amount, total, original, worker } = room
  const t = catalogs[locale]
  const money = currency(locale, display)
  return <article className="live-paper" aria-live="polite">
    <h2>{worker ? t['live.worker'] : t['live.witness']}</h2>
    <section key={amount ?? 0} className={`receipt ${total ? 'confirmed' : amount ? 'declared' : ''}`}>
      {!!total && <span aria-hidden="true" className="live-second-sheet" />}
      <div className="live-line">
        <span>{amount ? interpolate(t['live.version'], { n: original === amount ? 1 : 2 }) : t['live.copy']}</span>
        {amount && <StatusStamp status={total ? 'confirmed' : 'declared'} t={t} />}
      </div>
      <div className="live-values">
        {original && amount !== original && <div>
          <span>{t['live.before']}</span><del>{money(original)}</del>
        </div>}
        {amount ? <div>
          {amount !== original && <span>{t['live.now']}</span>}
          <strong className="amount">{money(amount)}</strong>
        </div> : <span>{t['live.blank']}</span>}
      </div>
      <div className="live-signatures">
        {[t['live.worker'], t['live.witness']].map((name, i) => {
          const signed = total || (amount && i === Number(original !== amount))
          return <span key={name} className={signed ? 'signed' : ''}>
            <span aria-hidden="true">{signed ? '✓' : '○'}</span> {name}
          </span>
        })}
      </div>
      {state.refusedAt && original && !total && <strong className="live-failed">
        <span aria-hidden="true">× </span>{interpolate(t['live.seal'], { amount: money(original) })}
      </strong>}
    </section>
    {total ? <strong className="live-total">{interpolate(t['live.total'], { amount: money(total) })}</strong>
      : <div className="payment-actions"><Instructions {...props} /></div>}
  </article>
}
