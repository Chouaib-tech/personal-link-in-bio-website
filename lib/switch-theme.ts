import { flushSync } from 'react-dom'
import { applyTheme, BAR, type Theme } from '@/lib/theme'

// Client only (react-dom): kept apart from lib/theme.ts, which the server layout imports for its inline scripts.
type ViewTransition = { ready: Promise<void>; finished: Promise<void> }
let switches = 0

/** The lamp was pulled: change the theme as ONE smooth cross-fade of the whole screen (picture of the old room -> the new
 *  room), so walls, doors, wood and text all move together. `commit` = the React state update.
 *  Older browsers: a soft veil in the new colour fades in, the theme changes behind it, the veil fades out. */
export function switchTheme(t: Theme, commit: () => void) {
  const root = document.documentElement
  const run = () => {
    applyTheme(t)
    flushSync(commit)
  }
  const id = ++switches
  const done = () => {
    if (id === switches) root.removeAttribute('data-fading')
  }
  root.setAttribute('data-switched', '') // the bulb flicker is for the arrival only
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return run()
  root.setAttribute('data-fading', '') // the pieces do not fade one by one any more (globals.css)
  const doc = document as unknown as { startViewTransition?: (fn: () => void) => ViewTransition }
  if (doc.startViewTransition) {
    const vt = doc.startViewTransition(run)
    vt.ready.catch(() => {}) // skipped (hidden tab, pulled twice): the theme still changes
    vt.finished.then(done, done)
    return
  }
  const veil = document.createElement('div')
  if (!veil.animate) {
    run()
    return done()
  }
  veil.style.cssText = `position:fixed;inset:0;z-index:90;pointer-events:none;opacity:0;background:${BAR[t]}`
  document.body.appendChild(veil)
  veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
    if (id === switches) run()
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: 'ease-out', fill: 'forwards' }).onfinish = () => {
      veil.remove()
      done()
    }
  }
}
