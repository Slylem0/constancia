'use client'

import { words } from '../lib/speech/words'
import { useContext, useEffect, useRef, useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import { PilotBackend, recordConfirmationOpened, requestScreenshot, screenshotEnabled } from '../lib/api'
import type { Currency, Decision, Method, Payment, PaymentValues, Profile, Version, WitnessLink } from '../lib/api'
import { Button, Field, interpolate, Notice, ScreenTitle, ShareLink, type MessageKey, type Messages, type Task } from './core-controls'
import { ledger } from './app/month'
import { SentenceEntry } from './say/entry'
import type { EntryDraft } from './app/slots'
import { useSplit } from './app-shell'
import { formerWitnessLabel } from './data-rights'
import { StatusStamp } from './payment-status'
import {
  amountMinor, currencies, currentVersion, hasReference, majorAmount, methods, money, paymentDate, paymentStatus,
  referenceInput, repeatedReference, todayIn, validReference,
} from './payment-values'

export function Status({ version, t, short = false }: { version: Version; t: Messages; short?: boolean }) {
  return <StatusStamp status={paymentStatus(version)} t={t} short={short} />
}

export function PaymentForm({ t, links, profile, payments, version, save, run, busy, headingLevel, initialDate, draft, offline, cancel }: {
  t: Messages; links: WitnessLink[]; profile: Profile; payments: Payment[]; version?: Version; headingLevel?: 2 | 3
  /** The day tapped on the calendar (spec 017). */
  draft?: { link: string; values: PaymentValues }; offline?: boolean
  initialDate?: string; cancel?: () => void
  save: (link: string, values: PaymentValues) => Promise<void>; run: Task; busy: boolean
}) {
  const active = links.filter(link => link.status === 'active' && link.worker_id === profile.user_id)
  const initial = version ?? draft?.values
  const [link, setLink] = useState(draft ? active.find(row => row.id === draft.link)?.id ?? '' : active[0]?.id ?? '')
  const [amount, setAmount] = useState(initial ? String(majorAmount(initial.amount_minor, initial.currency)) : '')
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? 'COP')
  const [method, setMethod] = useState<Method>(initial?.method ?? 'cash')
  const [reference, setReference] = useState(initial?.reference ?? '')
  const today = todayIn(profile.time_zone)
  const [date, setDate] = useState(version?.payment_date ?? draft?.values.date ?? initialDate ?? today)
  const [error, setError] = useState<MessageKey>()
  const [duplicate, setDuplicate] = useState<PaymentValues>()
  const [repeated, setRepeated] = useState<{ values: PaymentValues; payment: Payment; version: Version }>()
  const referenceField = hasReference(method)
  const locale = profile.locale
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  // Most people are paid the same way each time. This fills the fields; it never saves (spec 017).
  const last = version ? undefined : ledger(payments).find(entry => entry.payment.link.id === link)?.version

  const [sentence, setSentence] = useState(false)
  const [picker, setPicker] = useState(false)
  const [suggested, setSuggested] = useState(draft?.values.origin === 'ai_suggested')
  const [reading, setReading] = useState(false)
  const [screenshotNotice, setScreenshotNotice] = useState<MessageKey>()
  const screenshotRequest = useRef<AbortController>(null)
  const screenshotInput = useRef<HTMLInputElement>(null)

  useEffect(() => () => screenshotRequest.current?.abort(), [])

  function cancelReading() {
    screenshotRequest.current?.abort()
    setReading(false)
  }

  // Cash and "other" leave no movement to look up: a typed ending is dropped, never sent (spec 013 AC-1).
  function chooseMethod(next: Method) {
    setMethod(next)
    if (!hasReference(next)) {
      setReference('')
      setError(current => current === 'invalidReference' ? undefined : current)
    }
  }

  function fill(draft: EntryDraft) {
    cancelReading()
    if (draft.link && active.some(entry => entry.id === draft.link)) setLink(draft.link)
    if (draft.amount_minor) setAmount(String(majorAmount(draft.amount_minor, draft.currency ?? currency)))
    if (draft.currency) setCurrency(draft.currency)
    if (draft.date && draft.date <= today) setDate(draft.date)
    if (draft.method) chooseMethod(draft.method)
    if (draft.origin === 'ai_suggested') setSuggested(true)
    setError(undefined)
  }

  async function handleScreenshot(file?: File) {
    if (!link) return
    screenshotRequest.current?.abort()
    const controller = new AbortController()
    screenshotRequest.current = controller
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)])
    setReading(true)
    setScreenshotNotice(undefined)
    try {
      if (!file) {
        const enabled = await screenshotEnabled(signal)
        if (signal.aborted) return
        setPicker(enabled)
        if (!enabled) setScreenshotNotice('screenshot.failed')
      } else {
        const proposal = await requestScreenshot(file, link, signal)
        if (signal.aborted) return
        if (proposal.date > today) throw new Error('screenshot.failed')
        setAmount(String(majorAmount(proposal.amount_minor, proposal.currency)))
        setCurrency(proposal.currency)
        setDate(proposal.date)
        chooseMethod(proposal.method)
        setError(undefined)
        setSuggested(true)
      }
    } catch (cause) {
      if (controller.signal.aborted) return
      const reason = cause instanceof Error ? cause.message : ''
      setScreenshotNotice(reason === 'screenshot.limit' || reason === 'screenshot.invalidFile'
        ? reason : 'screenshot.failed')
    } finally {
      if (screenshotRequest.current === controller) setReading(false)
    }
  }

  function submit() {
    cancelReading()

    setError(undefined)
    if (!currencies.includes(currency) || !methods.includes(method)) return setError('invalidPayment')
    const minor = amountMinor(amount.trim(), currency)
    if (minor === null) return setError('invalidAmount')
    if (!date || date > today) return setError('invalidDate')
    const ending = referenceField ? reference : ''
    if (!validReference(ending)) return setError('invalidReference')
    if (!version && !active.some(entry => entry.id === link)) return setError('inactiveLink')
    if (version && minor === version.amount_minor && date === version.payment_date
      && (ending || null) === (version.reference ?? null)) return setError(referenceField ? 'unchangedReference' : 'unchanged')
    const values: PaymentValues = { amount_minor: minor, currency, date, method, reference: ending || null,
      ...(suggested ? { origin: 'ai_suggested' } : {}) }
    if (!version && payments.some(payment => {
      const latest = currentVersion(payment)
      return payment.link.id === link && latest?.amount_minor === minor && latest.currency === currency && latest.payment_date === date
    })) return setDuplicate(values)
    // Spec 013 AC-5: only payments already on this device, and only when the identical-payment warning didn't apply.
    const earlier = !version && values.reference ? repeatedReference(payments, values.reference) : undefined
    if (earlier) return setRepeated({ values, ...earlier })
    void run(() => save(link, values))
  }

  if (sentence && active.length) return <SentenceEntry locale={locale} timeZone={profile.time_zone}
    payers={active.map(row => ({ id: row.id, name: row.display_name }))}
    currency={currency} cancel={() => setSentence(false)}
    apply={values => {
      fill(values)
      if (!values.amount_minor) setAmount('')
      setSuggested(false)
      setReference('')
      setSentence(false)
    }} />

  const spoken = words(locale)
  const minor = amountMinor(amount.trim(), currency)
  return <div className="form-screen" data-speech={version || draft ? [
    version && t['listen.edit'], minor && date && interpolate(t['listen.values'], {
      amount: spoken.amount(minor, currency), date: spoken.date(date),
    }), t[method],
  ].filter(Boolean).join(' ') : undefined}>
    <ScreenTitle level={headingLevel}>{version ? t.correctionTitle : t.recordPayment}</ScreenTitle>
    {version && <p>{referenceField ? t.correctionHelpReference : t.correctionHelp}</p>}
    {duplicate ? <div>
      <Notice>{t.duplicate}</Notice>
      <Button disabled={busy} onClick={() => void run(() => save(link, duplicate))}>{busy ? t.working : t.recordAnother}</Button>
      <Button secondary disabled={busy} onClick={() => setDuplicate(undefined)}>{t.reviewFields}</Button>
    </div> : repeated ? <div>
      <Notice>{interpolate(t.duplicateReference, {
        name: formerWitnessLabel(t, repeated.payment.link, links),
        date: paymentDate(repeated.version.payment_date, profile.locale),
        reference: repeated.values.reference ?? '',
      })}</Notice>
      <Button disabled={busy} onClick={() => void run(() => save(link, repeated.values))}>{busy ? t.working : t.keepReference}</Button>
      <Button secondary disabled={busy} onClick={() => setRepeated(undefined)}>{t.reviewFields}</Button>
    </div> : <form noValidate onSubmit={event => { event.preventDefault(); submit() }}>
      {!version && <label className="field">{t.witness}
        <select value={link} onChange={event => { cancelReading(); setLink(event.target.value) }} required>
          {!link && <option value="">{t.inactiveLink}</option>}
          {active.map(entry => <option key={entry.id} value={entry.id}>{entry.display_name}</option>)}
        </select>
      </label>}
      {!version && !offline && link && <>
        <Button secondary disabled={busy || reading} aria-expanded={picker}
          onClick={() => picker ? setPicker(false) : void handleScreenshot()}>
          {t['screenshot.use']}
        </Button>
        {picker && <>
          <p id="screenshot-crop">{t['screenshot.crop']}</p>
          <input ref={screenshotInput} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            hidden disabled={busy || reading} onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void handleScreenshot(file)
            }} />
          <Button secondary disabled={busy || reading} aria-describedby="screenshot-crop"
            onClick={() => screenshotInput.current?.click()}>{t['screenshot.file']}</Button>
        </>}
        {reading && <Notice>{t['screenshot.reading']}</Notice>}
        {screenshotNotice && <Notice>{t[screenshotNotice]}</Notice>}
        {suggested && <Notice>{t['screenshot.review']}</Notice>}
      </>}
      {!version && active.length > 0 && <Button secondary disabled={busy || reading} onClick={() => {
        setPicker(false)
        setScreenshotNotice(undefined)
        setSentence(true)
      }}>{t['say.entry']}</Button>}
      {last && !amount && <Button secondary disabled={busy || reading} onClick={() => fill({
        amount_minor: last.amount_minor, currency: last.currency, method: last.method,
      })}>{interpolate(t['app.sameAsLast'], {
        amount: money(last.amount_minor, last.currency, locale), method: t[last.method],
      })}</Button>}
      <Field label={t.amount} value={amount} onChange={event => { cancelReading(); setAmount(event.target.value) }}
        inputMode={currency === 'COP' || currency === 'CLP' ? 'numeric' : 'decimal'} required
        aria-invalid={error === 'invalidAmount'} aria-describedby={error === 'invalidAmount' ? 'amount-hint amount-error' : 'amount-hint'} />
      <p id="amount-hint" className="help">{currency === 'COP' || currency === 'CLP' ? t.amountHintWhole : t.amountHintDecimal}</p>
      {error === 'invalidAmount' && <div id="amount-error"><Notice error>{t.invalidAmount}</Notice></div>}
      {!version && <label className="field">{t.currency}
        <select value={currency} onChange={event => { cancelReading(); setCurrency(event.target.value as Currency) }}>
          {currencies.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>}
      <Field label={t.date} type="date" value={date} max={today} onChange={event => { cancelReading(); setDate(event.target.value) }} required
        aria-invalid={error === 'invalidDate'} aria-describedby={error === 'invalidDate' ? 'date-error' : undefined} />
      {error === 'invalidDate' && <div id="date-error"><Notice error>{t.invalidDate}</Notice></div>}
      {!version && <div className="quick-dates" role="group" aria-label={t['app.quickDate']}>
        {([['app.today', today], ['app.yesterday', yesterday]] as const).map(([key, value]) => <button key={key} type="button"
          aria-pressed={date === value} disabled={busy} onClick={() => { cancelReading(); setDate(value) }}>{t[key]}</button>)}
      </div>}
      {!version && <label className="field">{t.method}
        <select value={method} onChange={event => { cancelReading(); chooseMethod(event.target.value as Method) }}>
          {methods.map(value => <option key={value} value={value}>{t[value]}</option>)}
        </select>
      </label>}
      {/* Right after the method, or after the date in a correction. No maxLength: a pasted full reference must arrive whole. */}
      {referenceField && <>
        <Field label={t.reference} value={reference} autoComplete="off" autoCapitalize="characters" spellCheck={false}
          onChange={event => { cancelReading(); setReference(referenceInput(event.target.value)) }}
          aria-invalid={error === 'invalidReference'}
          aria-describedby={error === 'invalidReference' ? 'reference-hint reference-error' : 'reference-hint'} />
        <p id="reference-hint" className="help">{t.referenceHint}</p>
        {error === 'invalidReference' && <div id="reference-error"><Notice error>{t.invalidReference}</Notice></div>}
      </>}
      {error && error !== 'invalidAmount' && error !== 'invalidDate' && error !== 'invalidReference' && <Notice error>{t[error]}</Notice>}
      <Button type="submit" disabled={busy}>{busy ? t.working : version ? t.saveCorrection : offline ? t['out.queue'] : t.savePayment}</Button>
      {cancel && <Button secondary disabled={busy} onClick={cancel}>{t.cancel}</Button>}
    </form>}
  </div>
}

function Author({ author, payment, id, t, links }: { author: string; payment: Payment; id: string; t: Messages; links: WitnessLink[] }) {
  const role = id === payment.link.worker_id ? 'worker' : 'witness'
  if (author === role || author === id) return t.authorYou
  if (author === 'worker' || author === payment.link.worker_id) return payment.link.worker?.name ?? t.workerRole
  return formerWitnessLabel(t, payment.link, links)
}

/** A reference ending inside a sentence, with the same figures as everywhere else it appears (spec 013). */
function Ending({ template, reference }: { template: string; reference: string }) {
  const [before, after = ''] = template.split('{reference}')
  return <>{before}<span className="reference-ending">{reference}</span>{after}</>
}

function VersionHistory({ payment, version, t, locale, id, zone, links }: {
  payment: Payment; version: Version; t: Messages; locale: Locale; id: string; zone: string; links: WitnessLink[]
}) {
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone })
  const versions = [...payment.payment_version].sort((a, b) => a.version_number - b.version_number)
  return <details className="version-history">
    <summary>{t.history}</summary>
    {/* Lists carry only the latest version. Until the rest arrives, say so instead of showing a short history. */}
    {versions.length < version.version_number && <p role="status">{t['app.historyLoading']}</p>}
    <ol className="receipt-list">{versions.map((past, index) => {
      const previous = versions[index - 1]
      const changes = previous && [
        past.amount_minor !== previous.amount_minor && t.amount,
        past.currency !== previous.currency && t.currency,
        past.payment_date !== previous.payment_date && t.date,
        past.method !== previous.method && t.method,
        // A row read without the column counts as no reference.
        (past.reference ?? null) !== (previous.reference ?? null) && t.referenceShort,
      ].filter(Boolean).join(', ')
      return <li key={past.id} className="receipt">
        <h3>{interpolate(t.version, { number: past.version_number })}</h3>
        {past.id !== version.id && <strong className="replaced">{t.replaced}</strong>}
        <p>{money(past.amount_minor, past.currency, locale)} · {paymentDate(past.payment_date, locale)} · {t[past.method]}
          {past.reference && <> · <Ending template={t.referenceInline} reference={past.reference} /></>}</p>
        <dl className="facts">
          <div><dt>{t.author}</dt><dd><Author author={past.author_id} payment={payment} id={id} t={t} links={links} /></dd></div>
          <div><dt>{t.recordedAt}</dt><dd>{formatter.format(new Date(past.created_at))}</dd></div>
          <div><dt>{t.changes}</dt><dd>{changes || t.noChanges}</dd></div>
        </dl>
        <h4>{t.confirmations}</h4>
        <ul>{past.confirmation.map(confirmation => <li key={confirmation.role}>
          <Author author={confirmation.signer_id} payment={payment} id={id} t={t} links={links} /> · {t[confirmation.decision]} · {formatter.format(new Date(confirmation.created_at))}
        </li>)}</ul>
      </li>
    })}</ol>
  </details>
}

export function PaymentDetail({ payment, profile, t, locale, links, run, busy, respond, correct, shared, animate, panel = false }: {
  payment: Payment; profile: Profile & { medicion_investigacion?: boolean }; t: Messages; locale: Locale
  links: WitnessLink[]; run: Task; busy: boolean; shared: boolean
  respond: (version: Version, decision: Decision) => Promise<void>; correct: (version: Version, values: PaymentValues) => Promise<void>
  animate: boolean; panel?: boolean
}) {
  const split = useSplit()
  const version = currentVersion(payment)
  const [mode, setMode] = useState<'correction' | 'dispute'>()
  const backend = useContext(PilotBackend)
  const { user_id: id } = profile
  const worker = id === payment.link.worker_id
  const witness = id === payment.link.witness_id && !worker
  const active = payment.link.status === 'active'
  const role = worker ? 'worker' : 'witness'
  const ownVersion = version?.author_id === role || version?.author_id === id
  const answered = version?.confirmation.some(confirmation => confirmation.role === role)
  const status = version && paymentStatus(version)
  const canRespond = active && !ownVersion && !answered && status === 'declared'
  const openedVersion = witness && canRespond && profile.medicion_investigacion ? version?.id : undefined
  useEffect(() => {
    if (backend?.url && backend.key && openedVersion) {
      void recordConfirmationOpened(backend, openedVersion)
    }
  }, [backend, openedVersion])
  if (!version) return <Notice error>{t.paymentUnavailable}</Notice>
  if (!(shared ? witness : worker || witness)) return <Notice error>{t.accessDenied}</Notice>
  const canCorrect = active && (canRespond || status === 'confirmed' || status === 'disputed')
  // The button this party taps to fix the version. The reference hint names it (spec 013 AC-6).
  const correctLabel = witness && canRespond ? t.doesntMatch : worker && status === 'disputed' ? t['app.fix'] : t.correctPayment
  return <>
    {panel
      ? <ScreenTitle level={3} id="payment-panel-title" focus={!split}>{t.paymentDetails}</ScreenTitle>
      : <ScreenTitle>{shared ? t.reviewPayment : t.paymentDetails}</ScreenTitle>}
    <article data-speech={[words(locale).payment({ payment, version, status: paymentStatus(version) }, id, links),
      worker && active && ownVersion && status === 'declared' && t['listen.share'],
      mode === 'dispute' ? t.disputePrompt : mode ? '' : canRespond
        ? interpolate(t['listen.answer'], { action: correctLabel })
        : canCorrect && interpolate(t['listen.change'], { action: correctLabel })].filter(Boolean).join(' ')}
      className={`receipt featured ${status} ${animate && status === 'confirmed' ? 'just-confirmed' : ''}`}>
      <strong className="amount">{money(version.amount_minor, version.currency, locale)}</strong>
      <Status version={version} t={t} />
      <dl className="facts">
        <div><dt>{t.witness}</dt><dd>{formerWitnessLabel(t, payment.link, links)}</dd></div>
        <div><dt>{t.date}</dt><dd><time dateTime={version.payment_date}>{paymentDate(version.payment_date, locale)}</time></dd></div>
        <div><dt>{t.method}</dt><dd>{t[version.method]}</dd></div>
        {version.reference && <div><dt>{t.referenceEnding}</dt><dd className="reference-ending">{version.reference}</dd></div>}
        <div><dt>{t.author}</dt><dd><Author author={version.author_id} payment={payment} id={id} t={t} links={links} /></dd></div>
      </dl>
      <p className="metadata">{interpolate(t.version, { number: version.version_number })}</p>
    </article>
    {status === 'disputed' && active && <Notice>{interpolate(t[worker ? 'app.disputeWorker' : 'app.disputePayer'], {
      name: worker ? formerWitnessLabel(t, payment.link, links) : payment.link.worker?.name ?? t.workerRole,
    })}</Notice>}
    {!active && <Notice>{status === 'confirmed' ? t.inactiveLink : `${t.inactiveLink} ${t[worker ? 'app.stuckOne' : 'app.stuckOnePayer']}`}</Notice>}
    {active && status === 'declared' && !canRespond && <Notice>{worker && ownVersion ? t.waitingShare : t.waiting}</Notice>}
    {mode === 'correction' && canCorrect ? <>
      <PaymentForm key={version.id} t={t} links={[]} payments={[]} profile={profile} headingLevel={panel ? 3 : 2}
        version={version} run={run} busy={busy} save={async (_, values) => { await correct(version, values); setMode(undefined) }} />
      <Button secondary disabled={busy} onClick={() => setMode(undefined)}>{t.cancel}</Button>
    </> : mode === 'dispute' && canRespond ? <>
      <p>{t.disputePrompt}</p>
      <Button disabled={busy} onClick={() => void run(async () => {
        await respond(version, 'unrecognized'); setMode(undefined)
      })}>{busy ? t.working : t.confirmDispute}</Button>
      <Button secondary disabled={busy} onClick={() => setMode(undefined)}>{t.cancel}</Button>
    </> : <>
      {canRespond && version.reference && <p className="help">{interpolate(t.referenceCheck, { action: correctLabel })}</p>}
      <div className="payment-actions">
        {canRespond && <Button disabled={busy} onClick={() => void run(() => respond(version, 'confirm'))}>
          {busy ? t.working : t.confirmPayment}
        </Button>}
        {canCorrect && <Button secondary disabled={busy} onClick={() => setMode('correction')}>{correctLabel}</Button>}
        {witness && canRespond && <Button secondary disabled={busy} onClick={() => setMode('dispute')}>{t.unrecognised}</Button>}
        {worker && active && status === 'declared' && ownVersion &&
          <ShareLink t={t} path={`/confirm#p=${encodeURIComponent(payment.id)}`} />}
      </div>
    </>}
    <VersionHistory payment={payment} version={version} t={t} locale={locale} id={id} zone={profile.time_zone} links={links} />
  </>
}
