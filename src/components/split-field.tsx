'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { Messages } from './core-controls'

// One native input keeps autofill, selection and screen reader navigation intact.
export function SplitField({ t, value, change, busy, invalid, confirmed }: {
  t: Messages; value: string; change: (value: string) => void
  busy: boolean; invalid: boolean; confirmed: boolean
}) {
  const reduced = useReducedMotion()
  const input = useRef<HTMLInputElement>(null)
  const [cursor, setCursor] = useState(0)
  useEffect(() => {
    if (!busy) input.current?.focus()
  }, [busy])

  return <label className="field">{t.code}
    <motion.span className="code-field"
      animate={{ x: invalid && !reduced ? [0, -6, 6, -4, 4, 0] : 0 }}
      transition={{ duration: reduced ? 0 : 0.28 }}>
      {!confirmed && <input ref={input} aria-label={t.code} inputMode="numeric" autoComplete="one-time-code"
        pattern="[0-9]{6}" required readOnly={busy} aria-invalid={invalid} value={value}
        onSelect={event => setCursor(event.currentTarget.selectionStart ?? 0)}
        onClick={event => {
          const { left, width } = event.currentTarget.getBoundingClientRect()
          const index = Math.floor((event.clientX - left) * 6 / width)
          event.currentTarget.setSelectionRange(index, index + 1)
        }}
        onChange={event => change(event.target.value.replace(/\D/g, '').slice(0, 6))}
        onPaste={event => {
          const digits = event.clipboardData.getData('text').replace(/\D/g, '')
          if (!busy && digits.length === 6) {
            event.preventDefault()
            setCursor(6)
            change(digits)
          }
        }} />}
      <motion.span aria-hidden className="code-row"
        initial={reduced ? false : { columnGap: '0px' }}
        animate={{ columnGap: confirmed ? '0px' : '6px' }}
        transition={{ delay: reduced || confirmed ? 0 : 0.16, duration: reduced ? 0 : 0.2 }}>
        {Array.from({ length: 6 }, (_, i) =>
          <span key={i} className={`code-cell${Math.min(cursor, value.length, 5) === i ? ' active' : ''}`}>
            {!confirmed && value[i]}
            {!reduced && !confirmed && <motion.i className="code-sweep"
              initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }}
              transition={{ duration: 0.18, delay: i * 0.045 }} />}
          </span>)}
        {confirmed && <motion.b className="code-check" initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.24 }}>
          <svg viewBox="0 0 16 16" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.6" /></svg>
        </motion.b>}
      </motion.span>
    </motion.span>
  </label>
}
