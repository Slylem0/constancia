'use client'

import { useEffect, useRef, useState } from 'react'
import { catalogs, type Locale } from '../i18n/catalogs'
import { Button } from './core-controls'

function localVoice(locale: Locale) {
  try {
    const voices = window.speechSynthesis.getVoices().filter(v => v.localService === true &&
      v.lang.toLowerCase().split(/[-_]/)[0] === locale.split('-')[0])
    return voices.find(v => v.lang.toLowerCase() === locale.toLowerCase()) ?? voices[0]
  } catch {
    return undefined
  }
}

// Only authored summaries and current notices. Never mirror speech into a live region.
function script() {
  return Array.from(document.querySelectorAll<HTMLElement>(
    'main :is([role="alert"], [data-speech], .offline-strip, .refresh-failed .notice, .newer .notice, .outbox .notice, .core > .notice:not(.featured ~ .notice))',
  ),
    el => el.dataset.speech ?? el.textContent).filter(Boolean).join(' ')
}

export function Listen({ locale }: { locale: Locale }) {
  const t = catalogs[locale]
  const [available, setAvailable] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const active = useRef<SpeechSynthesisUtterance | null>(null)

  function stop() {
    if (!active.current) return
    active.current = null
    setPlaying(false)
    window.speechSynthesis.cancel()
  }

  useEffect(() => {
    const synth = window.speechSynthesis
    if (!synth || !window.SpeechSynthesisUtterance) return
    function update() {
      stop()
      setAvailable(Boolean(localVoice(locale)))
    }
    update()
    synth.addEventListener('voiceschanged', update)
    const retry = setTimeout(() => { if (!active.current) update() }, 1500)
    document.addEventListener('visibilitychange', stop)
    window.addEventListener('pagehide', stop)
    window.addEventListener('popstate', stop)
    window.addEventListener('hashchange', stop)
    return () => {
      stop()
      clearTimeout(retry)
      synth.removeEventListener('voiceschanged', update)
      document.removeEventListener('visibilitychange', stop)
      window.removeEventListener('pagehide', stop)
      window.removeEventListener('popstate', stop)
      window.removeEventListener('hashchange', stop)
    }
  }, [locale])

  useEffect(() => {
    if (!playing) return
    const initial = script()
    const observer = new MutationObserver(() => {
      if (script() !== initial) stop()
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-speech'] })
    document.addEventListener('input', stop, true)
    const clicked = (event: MouseEvent) => { if (!(event.target instanceof Element && event.target.closest('[data-listen]'))) stop() }
    document.addEventListener('click', clicked, true)
    return () => {
      observer.disconnect()
      document.removeEventListener('input', stop, true)
      document.removeEventListener('click', clicked, true)
    }
  }, [playing])

  function toggle() {
    if (playing) return stop()
    // Android engines can truncate long utterances. Prefer sentence breaks to mid-amount pauses.
    const chunks = script().split(/(?<=[.!?])\s+/u)
      .flatMap(sentence => sentence.match(/.{1,140}(?:\s|$)|.{1,140}/gu) ?? [])
      .map(text => text.trim()).filter(Boolean)
    let index = 0
    setFailed(false)
    function next() {
      const voice = localVoice(locale)
      if (!voice || document.hidden || index === chunks.length) {
        active.current = null
        setPlaying(false)
        if (!voice) setAvailable(false)
        return
      }
      try {
        const utterance = new SpeechSynthesisUtterance(chunks[index++])
        utterance.voice = voice
        utterance.lang = voice.lang
        active.current = utterance
        utterance.onend = () => { if (active.current === utterance) next() }
        utterance.onerror = () => {
          if (active.current !== utterance) return
          stop()
          setFailed(true)
        }
        setPlaying(true)
        window.speechSynthesis.speak(utterance)
      } catch {
        stop()
        setFailed(true)
      }
    }
    next()
  }

  if (!available) return <p className="help">{t['listen.help']}</p>
  return <div className="listen no-print" lang={locale}>
    <Button data-listen secondary onClick={toggle}>{t[playing ? 'listen.stop' : 'listen.start']}</Button>
    {failed && <p className="help">{t['listen.failed']}</p>}
  </div>
}
