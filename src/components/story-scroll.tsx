'use client'

import { useEffect, useLayoutEffect, useRef, useState, type MouseEventHandler } from 'react'
import type { Locale } from '../i18n/catalogs'
import { interpolate, type Messages } from './core-controls'
import { money } from './payment-values'
import { lastScene, sample, StoryVisual } from './story/story-visual'

// Spec 011 AC-8 to AC-14: the landing below the hero is one short story, told in seven scenes.
// Layout (src/app/layout.css, "Scroll story"):
//   - 880 px and up: scenes scroll on the left, one drawing stays in view on the right and changes
//     with the scene at the middle of the screen;
//   - phones: each scene holds its own drawing, which builds as it enters the viewport;
//   - prefers-reduced-motion, or a short window: every scene shows its finished drawing, no motion.
// The scenes are an ordered list with headings, in the server HTML, so they read the same with no
// script. The drawings are decorative and carry nothing the text does not say.

const reducedMotion = '(prefers-reduced-motion: reduce)'
// DANE, GEIH bulletin July to September 2026, p. 4. The same figure and source as README "Problem".
const daneBulletin = 'https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4'
const scenes = [1, 2, 3, 4, 5, 6, 7] as const
type Scene = (typeof scenes)[number]
type Key = keyof Messages
const key = (n: Scene, part: string) => `landing.story.s${n}.${part}` as Key
// The wide layout changes the drawing when a scene's text reaches the middle of the viewport.
const reached = (texts: (HTMLElement | null)[]) =>
  texts.filter(node => node && node.getBoundingClientRect().top <= window.innerHeight * 0.5).length

// One scene's own drawing, for the phone and static layouts. It is drawn one scene behind until it is
// on screen, so the visitor watches the part that scene adds. Without script, with reduced motion or
// when it is already in view, it simply shows its finished scene.
function Figure({ n, t, locale }: { n: Scene; t: Messages; locale: Locale }) {
  const node = useRef<HTMLDivElement>(null)
  const [arrived, setArrived] = useState(true)

  useLayoutEffect(() => {
    const figure = node.current
    if (!figure || typeof IntersectionObserver === 'undefined' || window.matchMedia(reducedMotion).matches) return
    if (figure.getBoundingClientRect().top < window.innerHeight * 0.8) return
    setArrived(false)
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setArrived(true)
      watcher.disconnect()
    }, { threshold: 0.4, rootMargin: '0px 0px -8% 0px' })
    watcher.observe(figure)
    return () => watcher.disconnect()
  }, [])

  return <div className="story-figure" aria-hidden="true" ref={node}>
    <StoryVisual scene={arrived ? n : n - 1} t={t} locale={locale} />
  </div>
}

export function StoryScroll({ t, locale, demoUrl, onSignIn }: {
  t: Messages
  locale: Locale
  demoUrl: string
  onSignIn?: MouseEventHandler<HTMLAnchorElement>
}) {
  const texts = useRef<(HTMLDivElement | null)[]>([])
  const [active, setActive] = useState<number>(1)
  const amount = money(sample.amount, 'COP', locale)
  const total = money(sample.total, 'COP', locale)
  const date = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', day: 'numeric' })
    .format(Date.UTC(sample.year, sample.firstMonth, sample.payDay))

  // The wide layout keeps one drawing on screen, centered like the text: it shows the last scene whose
  // text has reached the middle of the viewport (0, the empty desk, before the first). The text
  // blocks are watched against a zero-height line there; each crossing recounts from their positions,
  // so a jump down the page lands on the right scene too.
  useLayoutEffect(() => {
    if (window.matchMedia(reducedMotion).matches) return
    setActive(reached(texts.current))
  }, [])
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const watcher = new IntersectionObserver(() => setActive(reached(texts.current)), { rootMargin: '-50% 0px -50% 0px' })
    for (const text of texts.current) if (text) watcher.observe(text)
    return () => watcher.disconnect()
  }, [])

  return <section className="landing-story" aria-labelledby="landing-story-title">
    <h2 id="landing-story-title">{t['landing.story.title']}</h2>
    <p className="story-note">{t['landing.story.note']}</p>
    <div className="story-body">
      <ol className="story-steps" aria-labelledby="landing-story-title">
        {scenes.map(n => <li key={n} className="story-scene" data-scene={n}>
          <div className="story-text" ref={node => { texts.current[n - 1] = node }}>
            <h3>{t[key(n, 'title')]}</h3>
            <p>{n === 3 ? interpolate(t[key(n, 'body')], { amount, date }) : t[key(n, 'body')]}</p>
            {n === 2 && <p className="story-fact">
              {t['landing.story.s2.fact']}{' '}
              <a href={daneBulletin}>{t['landing.story.s2.source']}</a>
            </p>}
            {n === 5 && <p className="sr-only">{interpolate(t['landing.story.s5.alt'], { amount, total })}</p>}
            {n === lastScene && <div className="landing-actions story-actions">
              {demoUrl && <a className="action" href={demoUrl}>{t['landing.sample']}</a>}
              <a className="action secondary" href="#sign-in" onClick={onSignIn}>{t['landing.signIn']}</a>
            </div>}
          </div>
          <Figure n={n} t={t} locale={locale} />
        </li>)}
      </ol>
      <div className="story-stage" aria-hidden="true">
        <StoryVisual scene={active} t={t} locale={locale} />
      </div>
    </div>
    <p className="landing-limits">{t['landing.limits']}</p>
  </section>
}
