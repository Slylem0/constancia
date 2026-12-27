'use client'

import Link from 'next/link'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import { interpolate, type Messages } from './core-controls'
import { sampleMoney } from './payment-values'
import { FocalVisual } from './story/focal-visual'
import { lastScene, sample } from './story/sample'
import { StoryStage } from './story/story-stage'
import { StoryVisual } from './story/story-visual'

// Spec 011 AC-8 to AC-14 and AC-24 to AC-26: the landing below the hero is one short story in eight
// scenes. It follows one sheet of paper, and its focal scene (the fifth) acts out the correction rule.
// Layout (src/app/layout.css, "Scroll story"):
//   - 880 px and up: one sticky stage (story/story-stage.tsx). Text and drawing swap sides every
//     scene (odd scenes: text left, drawing right), and the drawing never passes under the text;
//   - phones: each scene holds its own drawing, which builds as it enters the viewport, and the focal
//     scene is held while the scroll plays it;
//   - prefers-reduced-motion, or a short window: every scene shows its finished drawing, no motion.
// The scenes are an ordered list with headings, in the server HTML, so they read the same with no
// script. The drawings are decorative and carry nothing the text does not say.

const reducedMotion = '(prefers-reduced-motion: reduce)'
// DANE, GEIH bulletin July to September 2026, p. 4. The same figure and source as README "Problem".
const daneBulletin = 'https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4'
const scenes = [1, 2, 3, 4, 5, 6, 7, 8] as const
type Scene = (typeof scenes)[number]
type Key = keyof Messages
const focal = 5
// Each scene's strings, in order. The correction was added between scenes that kept their names.
const names = ['s1', 's2', 's3', 's4', 'fix', 's5', 's6', 's7'] as const
const key = (n: Scene, part: string) => `landing.story.${names[n - 1]}.${part}` as Key
// The same media query as the CSS that turns the story into one sticky stage.
const wideQuery = '(min-width: 880px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)'
function useWide() {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const query = window.matchMedia(wideQuery)
    const sync = () => setWide(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  return wide
}

// One scene's own drawing, for the phone and static layouts. It is drawn one scene behind until it is
// on screen, so the visitor watches the part that scene adds. Without script, with reduced motion or
// when it is already in view, it simply shows its finished scene.
function Figure({ n, t, locale }: { n: Scene; t: Messages; locale: Locale }) {
  const node = useRef<HTMLDivElement>(null)
  const [arrived, setArrived] = useState(true)
  const [scanned, setScanned] = useState(true)

  useLayoutEffect(() => {
    const figure = node.current
    if (!figure || typeof IntersectionObserver === 'undefined' || window.matchMedia(reducedMotion).matches) return
    if (figure.getBoundingClientRect().top < window.innerHeight * 0.8) return
    const when = (target: Element, threshold: number, set: (value: boolean) => void) => {
      set(false)
      const watcher = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        set(true)
        watcher.disconnect()
      }, { threshold, rootMargin: '0px 0px -8% 0px' })
      watcher.observe(target)
      return watcher
    }
    // The phone's drawings are tall: the press waits for its button, and the scan for its screen, so
    // neither plays below the edge of the visitor's own screen (AC-28, AC-29).
    const button = figure.querySelector('.pc-button')
    const scan = figure.querySelector('.cs-landlord')
    const watchers = [when(button ?? figure, button ? 1 : 0.4, setArrived)]
    if (scan) watchers.push(when(scan, 0.6, setScanned))
    return () => watchers.forEach(watcher => watcher.disconnect())
  }, [])

  return <div className="story-figure" data-waiting={arrived ? undefined : ''} data-scanning={scanned ? undefined : ''} aria-hidden="true" ref={node}>
    <StoryVisual n={n} arrived={arrived} t={t} locale={locale} />
  </div>
}

export function StoryScroll({ t, locale, demoUrl }: {
  t: Messages
  locale: Locale
  demoUrl: string
}) {
  const steps = useRef<HTMLOListElement>(null)
  const held = useRef<HTMLLIElement>(null)
  const wide = useWide()
  const amount = sampleMoney(sample.amount, locale)
  const corrected = sampleMoney(sample.corrected, locale)
  const none = sampleMoney(0, locale)
  const total = sampleMoney(sample.total, locale)
  const date = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', day: 'numeric' })
    .format(Date.UTC(sample.year, sample.firstMonth, sample.payDay))

  return <section className="landing-story" aria-labelledby="landing-story-title">
    <h2 id="landing-story-title">{t['landing.story.title']}</h2>
    <p className="story-note">{t['landing.story.note']}</p>
    <div className="story-body">
      <ol className="story-steps" aria-labelledby="landing-story-title" ref={steps}>
        {scenes.map(n => <li key={n} className="story-scene" data-scene={n} data-side={n % 2 === 1 ? 'left' : 'right'} ref={n === focal ? held : undefined}>
          {n === focal
            ? <div className="story-pin">
              <div className="story-text">
                <h3>{t['landing.story.fix.title']}</h3>
                <p>{t['landing.story.fix.rule']}</p>
                <p className="sr-only">{interpolate(t['landing.story.fix.alt'], { amount, corrected, none })}</p>
              </div>
              <div className="story-figure" aria-hidden="true"><FocalVisual scene={held} t={t} locale={locale} /></div>
            </div>
            : <>
              <div className="story-text">
                {n === lastScene && <p className="story-fact">{t['landing.story.s7.label']}</p>}
                <h3>{t[key(n, 'title')]}</h3>
                <p>{n === 3 ? interpolate(t[key(n, 'body')], { amount, date }) : t[key(n, 'body')]}</p>
                {n === 2 && <p className="story-fact">
                  {t['landing.story.s2.fact']}{' '}
                  <a href={daneBulletin}>{t['landing.story.s2.source']}</a>
                </p>}
                {n === 6 && <p className="sr-only">{interpolate(t['landing.story.s5.alt'], { amount, corrected, total })}</p>}
                {n === lastScene && demoUrl && <p className="story-fact">{t['landing.story.s7.periods']}</p>}
                {n === lastScene && <div className="landing-actions story-actions">
                  <Link className="action" href="/demo">{t['landing.demo']}</Link>
                  {demoUrl && <a className="action secondary" href={demoUrl}>{t['landing.story.s7.sample']}</a>}
                  <Link className="page-link" href="/sign-in">{t['landing.signIn']}</Link>
                </div>}
              </div>
              <Figure n={n} t={t} locale={locale} />
            </>}
        </li>)}
      </ol>
      <div className="story-stage" aria-hidden="true">
        {wide && <StoryStage t={t} locale={locale} steps={steps} />}
      </div>
    </div>
    <p className="landing-limits">{t['landing.limits']}</p>
  </section>
}
