import { useEffect, useRef, useState } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { Button, Notice } from '../core-controls'

import styles from './say.module.css'

type Recognition = {
  interimResults: boolean
  lang: string
  start(): void
  abort(): void
  onresult(event: { results: Array<{ transcript: string }[] & { isFinal: boolean }> }): void
  onerror(): void
  onend(): void
}
type Browser = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }

function recognition() {
  const browser = window as Browser
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

export function Speech({ locale, accept }: { locale: Locale; accept: (text: string) => void }) {
  const t = catalogs[locale]
  const [interim, setInterim] = useState('')
  const active = useRef<Recognition | null>(null)
  const [state, setState] = useState<'hidden' | 'ready' | 'listening' | 'error'>('hidden')
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (recognition()) setState('ready')
    })
    return () => {
      cancelAnimationFrame(id)
      const session = active.current
      active.current = null
      session?.abort()
    }
  }, [])

  function toggle() {
    setInterim('')
    const Constructor = recognition()
    if (!Constructor) return
    if (active.current) {
      const session = active.current
      active.current = null
      session.abort()
      setState('ready')
      return
    }
    try {
      const session = new Constructor()
      active.current = session
      session.interimResults = true
      session.lang = locale === 'en' ? 'en-US' : locale
      session.onresult = (event) => {
        if (active.current !== session) return
        const results = Array.from(event.results)
        const transcript = results.map((result) => result[0].transcript).join(' ')
        if (results.some((result) => result.isFinal === false)) {
          setInterim(transcript)
          return
        }
        setInterim('')
        active.current = null
        setState('ready')
        accept(transcript)
      }
      session.onend = session.onerror = () => {
        if (active.current !== session) return
        active.current = null
        setInterim('')
        setState('error')
      }
      setState('listening')
      session.start()
    } catch {
      active.current = null
      setState('error')
    }
  }
  if (state === 'hidden') return null
  return (
    <div className={styles.voice}>
      <Button aria-describedby="speech-notice" onClick={toggle}>
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <rect x="9" y="2" width="6" height="13" rx="3" />
          <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
        </svg>
        {state === 'listening' ? t['say.stop'] : t['say.speak']}
      </Button>
      <p id="speech-notice">{t['say.privacy']}</p>
      {state === 'listening' && (
        <div role="status">
          <span aria-hidden="true">● </span>
          {t['say.listening']} {interim}
        </div>
      )}
      {state === 'error' && <Notice error>{t['say.failed']}</Notice>}
    </div>
  )
}
