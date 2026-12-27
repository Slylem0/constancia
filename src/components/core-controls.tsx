'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { catalogs, type Locale } from '../i18n/catalogs'

export type Messages = typeof catalogs.en
export type MessageKey = keyof Messages
export type Task = (action: () => Promise<void>) => Promise<void>

export function interpolate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (token, name: string) => String(values[name] ?? token))
}

export function Button({ secondary, className, ...props }: ComponentProps<'button'> & { secondary?: boolean }) {
  return <button className={`action ${secondary ? 'secondary' : ''} ${className ?? ''}`} type="button" {...props} />
}

export function Field({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return <label className="field">{label}<input {...props} /></label>
}

export function Notice({ children, error = false }: { children: string; error?: boolean }) {
  return <p className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}>{children}</p>
}

export function ScreenTitle({ children, level = 2, id, focus = true }: {
  children: string; level?: 2 | 3; id?: string; focus?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (focus) heading.current?.focus() }, [children, focus])
  const Tag = level === 3 ? 'h3' : 'h2'
  return <Tag tabIndex={-1} ref={heading} id={id}>{children}</Tag>
}

export function PrivacyLink({ t, locale }: { t: Pick<Messages, 'privacy'>; locale: Locale }) {
  return <a className="page-link" href={`/privacy?lang=${locale}`} target="_blank" rel="noreferrer">{t.privacy}</a>
}

export function ShareLink({ path, t, invitation = false }: { path: string; t: Messages; invitation?: boolean }) {
  const [feedback, setFeedback] = useState<MessageKey>()
  const url = new URL(path, window.location.origin).href
  const text = interpolate(invitation ? t.inviteShare : t.paymentShare, { url })
  return <div className="share">
    <a className="action" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
      {invitation ? t.shareWhatsApp : t.askConfirmation}
    </a>
    <Field label={t.shareLink} readOnly value={url} onFocus={event => event.currentTarget.select()} />
    <Button secondary onClick={async () => {
      try {
        await navigator.clipboard.writeText(url)
        setFeedback('copied')
      } catch {
        setFeedback('copyFailed')
      }
    }}>{t.copyLink}</Button>
    {feedback && <Notice>{t[feedback]}</Notice>}
  </div>
}

export function PublicLinks({ locale }: { locale: Locale }) {
  const t = catalogs[locale]
  return <span style={{ display: 'inline-flex', flexWrap: 'wrap', columnGap: 'var(--space-4)' }}>
    {(['help', 'status', 'changes'] as const).map(path =>
      <a className="page-link" key={path} href={`/${path}?lang=${locale}`}>{t[`front.${path}`]}</a>)}
  </span>
}
