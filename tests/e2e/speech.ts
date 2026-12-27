import type { Page } from '@playwright/test'
declare global {
  interface Window {
    audioTest: { spoken: string[], finish: () => void, fail: () => void, ready: () => void, stops: number }
  }
}
export async function voices(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const voices = [{ lang: 'fr', localService: true }, { lang: 'en', localService: false }]
    let current: SpeechSynthesisUtterance | undefined
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => voices,
      speak(u: SpeechSynthesisUtterance) {
        if (current || !u.voice?.localService || u.voice.lang !== u.lang || u.text.length > 160) throw Error('unsafe speech')
        current = u
        window.audioTest.spoken.push(u.text)
      },
      cancel() {
        const old = current
        current = undefined
        window.audioTest.stops++
        old?.onerror?.(new Event('error') as SpeechSynthesisErrorEvent)
      },
    })
    Object.defineProperty(window, 'speechSynthesis', { value: synth })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(public text: string) {} } })
    window.audioTest = {
      spoken: [], stops: 0,
      ready() {
        voices.push({ lang: 'en-US', localService: true }, { lang: 'es-CO', localService: true })
        synth.dispatchEvent(new Event('voiceschanged'))
      },
      fail() { current?.onerror?.(new Event("error") as SpeechSynthesisErrorEvent) },
      finish() {
        while (current) {
          const old = current
          current = undefined
          old.onend?.(new Event('end') as SpeechSynthesisEvent)
        }
      },
    }
  })
}
export const spoken = (page: Page) => page.evaluate(() => {
  window.audioTest.finish()
  return window.audioTest.spoken.splice(0).join(' ')
})
