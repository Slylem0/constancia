'use client'

import { useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, type CSSProperties, type RefObject } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { sampleMoney } from '../payment-values'
import { sample } from './sample'
import { Counter, DecemberFace, useCorrection } from './sheet'
import { spring } from './story-stage'

// The correction (spec 011 AC-24) on a phone: December's sheet across the screen, and under it what
// December counts. The scene is held while the scroll plays it, forward and back. Without script, with
// reduced motion or on a short screen it is still and finished: the old amount struck, the new one kept.
// The same media query as the CSS that holds the scene.
const heldQuery = '(max-width: 879.98px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)'

export function FocalVisual({ scene, t, locale }: { scene: RefObject<HTMLElement | null>; t: Messages; locale: Locale }) {
  const live = useMotionValue(0)
  const { scrollYProgress } = useScroll({ target: scene, offset: ['start start', 'end end'] })
  const soft = useSpring(scrollYProgress, spring)
  const beat = useTransform([soft, live], ([value, on]: number[]) => on ? value : 1)
  const now = useCorrection(beat)

  useEffect(() => {
    const query = window.matchMedia(heldQuery)
    const sync = () => live.set(query.matches ? 1 : 0)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [live])

  const amount = sampleMoney(sample.amount, locale)
  const corrected = sampleMoney(sample.corrected, locale)
  const date = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', day: 'numeric' })
    .format(Date.UTC(sample.year, sample.firstMonth + 2, sample.payDay))

  return <div className="sv sv-fix" data-scene={5} style={{ '--s': 5, '--n': 5 } as CSSProperties}>
    <div className="cs-slip cs-december"><DecemberFace t={t} date={date} amount={amount} corrected={corrected} now={now} /></div>
    <div className="cs-counter"><Counter t={t} count={now.count} amounts={[amount, sampleMoney(0, locale), corrected]} /></div>
  </div>
}
