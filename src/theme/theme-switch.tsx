'use client'

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { catalogs, type Locale } from '../i18n/catalogs'
import { chooseTheme, readTheme, subscribeTheme, themes, type Theme } from './theme'

const icons: Record<Theme, ReactNode> = {
  // Half in the light, half in the dark: whatever the device says.
  system: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" /></>,
  light: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>,
  dark: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />,
}

/** System, Light or Dark (spec 024 AC-1). The choices exist only while the panel is open. */
export function ThemeSwitch({ locale }: { locale: Locale }) {
  const t = catalogs[locale]
  const theme = useSyncExternalStore<Theme>(subscribeTheme, readTheme, () => 'system')
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const name = useId()

  useEffect(() => {
    if (!open) return
    box.current?.querySelector<HTMLInputElement>('input:checked')?.focus()
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  return <span className="theme" ref={box}
    onKeyDown={event => {
      if (!open || !(event.key === 'Escape' || (event.key === 'Enter' && event.target !== button.current))) return
      event.preventDefault()
      setOpen(false)
      button.current?.focus()
    }}
    onBlur={event => { if (event.relatedTarget && !box.current?.contains(event.relatedTarget)) setOpen(false) }}>
    <button type="button" className="theme-button" ref={button} aria-expanded={open}
      aria-label={`${t['theme.label']}: ${t[`theme.${theme}`]}`} onClick={() => setOpen(!open)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.75"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[theme]}</svg>
    </button>
    {open && <span className="theme-panel" role="radiogroup" aria-label={t['theme.label']}>
      {themes.map(choice => <label key={choice}>
        <input type="radio" name={name} value={choice} checked={theme === choice} onChange={() => chooseTheme(choice)} />
        {t[`theme.${choice}`]}
      </label>)}
    </span>}
  </span>
}
