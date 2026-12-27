'use client'

import Link from 'next/link'
import { useSyncExternalStore, type ReactNode } from 'react'
import { LanguageSwitch } from '../i18n/language-switch'
import { ThemeSwitch } from '../theme/theme-switch'
import type { Locale } from '../i18n/catalogs'
import { Button, PublicLinks, type Messages } from './core-controls'

/** Reads a media query. The server and the first render answer false, so phones never flash the desktop layout. */
export function useMedia(query: string) {
  return useSyncExternalStore(
    notify => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** The signed-in desktop layout starts here. Below it, the phone layout stays as it is. */
export const wideQuery = '(min-width: 1024px)'
/** Room for the payment list and its detail side by side. */
export const splitQuery = '(min-width: 1200px)'
export const useWide = () => useMedia(wideQuery)
export const useSplit = () => useMedia(splitQuery)

export type Section = 'payments' | 'clients' | 'certificates' | 'profile'
export type NavItem = { section: Section; label: string; short: string; go: () => void }

// One stroke weight and one 24-unit grid for the four sidebar icons. The phone bar uses the same ones.
const icons: Record<Section, ReactNode> = {
  // A receipt with a torn edge.
  payments: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6" />,
  // A person.
  clients: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" /></>,
  // A sheet with a folded corner and a ruled line.
  certificates: <path d="M6 3h8l4 4v14H6V3Zm8 0v4h4M9 12h6m-6 4h6" />,
  // Two sliders.
  profile: <path d="M4 8h9m4 0h3M4 16h3m4 0h9M15 5.5v5m-6 3v5" />,
}

export function Icon({ section }: { section: Section }) {
  return <svg className="nav-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {icons[section]}
  </svg>
}

/** Frame for the app. Wide: sidebar on the left, the page in the main area. Narrow: the page alone.
 *  Both keep `main` in the same place in the tree, so rotating a tablet or resizing the window never
 *  remounts the page and wipes a half-filled form. */
export function AppShell({ wide, t, locale, name, current, items, screen, busy, changeLocale, signOut, children }: {
  wide: boolean; t: Messages; locale: Locale; name: string; current?: Section; items: NavItem[]; screen: string
  busy: boolean; changeLocale: (locale: Locale) => void; signOut: () => void; children: ReactNode
}) {
  return <div className={wide ? 'app-shell' : 'app-column'}>
    {wide && <a className="skip-link" href="#main">{t.skipToContent}</a>}
    {wide && <header className="app-sidebar"><div className="app-sidebar-inner">
      <h1 className="wordmark"><Link href="/">{t.brand}</Link></h1>
      <nav aria-label={t.navigation}>
        <ul>{items.map(item => <li key={item.section}>
          <button disabled={busy} aria-current={current === item.section ? 'page' : undefined} onClick={item.go}>
            <Icon section={item.section} />
            <span>{item.label}</span>
          </button>
        </li>)}</ul>
      </nav>
      <section className="app-account" aria-label={t.accountLabel}>
        <strong>{name}</strong>
        <PublicLinks locale={locale} />
        <span className="prefs">
          <ThemeSwitch locale={locale} />
          <LanguageSwitch locale={locale} onChange={changeLocale} />
        </span>
        <Button secondary disabled={busy} onClick={signOut}>{t.signOut}</Button>
      </section>
    </div></header>}
    <main id={wide ? 'main' : undefined} className={wide ? 'app-main core' : 'sheet core'}
      data-screen={wide ? screen : undefined}>{children}</main>
  </div>
}

/** Title on the left, the one primary action on the right. */
export function PageHeader({ title, note, action }: { title: ReactNode; note?: string; action?: ReactNode }) {
  return <div className="page-header">
    <div>{title}{note && <p>{note}</p>}</div>
    {action}
  </div>
}

export type Step = { id: string; title: string; help: string; done: boolean; action?: () => void
  /** A step that opens a link (WhatsApp) instead of a screen. */
  href?: string; actionLabel?: string }

/** What a new user does first. It ticks off as they go and offers only the next step (spec 017 AC-15). */
export function NextSteps({ t, steps }: { t: Messages; steps: Step[] }) {
  const next = steps.find(step => !step.done)
  return <section className="next-steps" aria-labelledby="next-steps-title">
    <h3 id="next-steps-title">{t.nextSteps}</h3>
    <ol aria-labelledby="next-steps-title">
      {steps.map(step => <li key={step.id} data-done={step.done || undefined}>
        <span className="tick" aria-hidden="true" />
        <div>
          <strong>{step.title}</strong>
          <span className="help">{step.help}</span>
        </div>
        {step.done
          ? <span className="step-done">{t['step.done']}</span>
          : step === next && (step.href
            ? <a className="action" href={step.href} target="_blank" rel="noreferrer">{step.actionLabel}</a>
            : step.action && <Button onClick={step.action}>{step.actionLabel ?? step.title}</Button>)}
      </li>)}
    </ol>
  </section>
}
