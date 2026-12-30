'use client'

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type MouseEvent,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { createPortal } from 'react-dom'
import { Globe, Mail, Phone } from 'lucide-react'
import { BrandIcon, type BrandName } from '@/components/BrandIcons'
import { Console, HallDefs } from '@/components/HallArt'
import { COPY, GMAIL_COMPOSE, LINKS, type Lang } from '@/lib/content'
import { PREVIEWS, type PreviewKey } from '@/lib/images'
import { afterIntro } from '@/lib/intro'

const ICON = 'h-7 w-7 sm:h-9 sm:w-9 lg:h-12 lg:w-12'

type DoorDef = { key: string; label: string; href: string; icon: ReactNode }

// Brand light: the strip under each door and the dot on its nameplate. [colour, optional second colour]
const BRAND: Record<string, [string, string?]> = {
  whatsapp: ['#25d366'],
  call: ['#3d7bff'], // same blue as its picture
  email: ['#ea4335'],
  portfolio: ['#d4a568'],
  linkedin: ['#2f8fe8'],
  github: ['#c9bbff', '#ffffff'],
  telegram: ['#2aabee'],
  instagram: ['#f58529', '#dd2a7b'],
  facebook: ['#3b86f7'],
}

const brand = (name: BrandName) => <BrandIcon name={name} className={ICON} />
const stroke = { 'aria-hidden': true, className: ICON, strokeWidth: 1.75 } as const

function buildDoors(lang: Lang): DoorDef[] {
  const c = COPY[lang]
  return [
    { key: 'whatsapp', label: 'WhatsApp', href: LINKS.whatsapp, icon: brand('WhatsApp') },
    { key: 'call', label: c.shortCall, href: LINKS.call, icon: <Phone {...stroke} /> },
    { key: 'email', label: c.shortEmail, href: LINKS.email, icon: <Mail {...stroke} /> },
    { key: 'portfolio', label: c.shortPortfolio, href: LINKS.portfolio, icon: <Globe {...stroke} /> },
    { key: 'linkedin', label: 'LinkedIn', href: LINKS.linkedin, icon: brand('LinkedIn') },
    { key: 'github', label: 'GitHub', href: LINKS.github, icon: brand('GitHub') },
    { key: 'telegram', label: 'Telegram', href: LINKS.telegram, icon: brand('Telegram') },
    { key: 'instagram', label: 'Instagram', href: LINKS.instagram, icon: brand('Instagram') },
    { key: 'facebook', label: 'Facebook', href: LINKS.facebook, icon: brand('Facebook') },
  ]
}

// MediaQueryList.addEventListener does not exist on Safari < 14
const listen = (mq: MediaQueryList, fn: () => void) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn))
const unlisten = (mq: MediaQueryList, fn: () => void) => (mq.removeEventListener ? mq.removeEventListener('change', fn) : mq.removeListener(fn))

const isWeb = (href: string) => href.startsWith('http')
const staysAlive = (href: string) => href.startsWith('tel:') || href.startsWith('mailto:')

// Opening (CSS, globals.css): handle down 0 -> 150, leaf 90 -> 770, handle back up 360 -> 720.
// Entering (ms): push 250 -> 950, overlay 600 -> 950.
// http(s): new tab at 900 (still inside the user-gesture window); tel/mailto: location.assign at 1000.
const OPEN_TAB_AT = 900
const NAVIGATE_AT = 1000
const REDUCED_NAVIGATE_AT = 150
const TAB_FALLBACK_RESET = 1200 // back to the hall if the new tab did not hide this one
const ALIVE_RESET = 1500 // tel / mailto
const FADE_OUT = 2000 // the dark is taken away when it has faded (onAnimationEnd); this is only the safety net
const PUSH_SCALE = 14
// The camera walks into the hall: real depth (translateZ), not scale(). With scale() a browser first redraws every piece of the
// hall at its final size, which is a freeze right after the tap; depth redraws nothing.
const EYE = 1000 // px between the eye and the wall
const camera = (x = 0, y = 0, z = 0) => `perspective(${EYE}px) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px)`
/** Change the hall's position without any movement. */
const cut = (el: HTMLElement, transform: string, origin: string) => {
  el.style.transition = 'none'
  el.style.transform = transform
  el.style.transformOrigin = origin
  void el.offsetHeight // commit it before transitions come back
  el.style.transition = ''
}
// Print + console at the two ends of each row, in the empty wall beside the doors: [side, which print]
const ROW_END: Record<number, ['l' | 'r', 0 | 1 | 2 | 3]> = { 0: ['l', 0], 4: ['r', 1], 5: ['l', 3], 8: ['r', 2] }
const AJAR_AT = 1250 // ms after the hall appears: the first row of doors opens a crack and closes again, as a greeting
const SCROLL_KEYS = [' ', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End']

// While a door is entered the page must not scroll. The dark overlay (.flood) covers everything, so it is the one that refuses
// fingers and wheel. Never do this with listeners on window: Safari then restyles the whole page, right after the tap.
const stop = (e: Event) => e.preventDefault()
const refuseScroll = (el: HTMLElement | null) => {
  el?.addEventListener('wheel', stop, { passive: false })
  el?.addEventListener('touchmove', stop, { passive: false })
}
const stopKeys = (e: KeyboardEvent) => {
  if (SCROLL_KEYS.includes(e.key)) e.preventDefault()
}
const lockKeys = (on: boolean) => (on ? window.addEventListener('keydown', stopKeys) : window.removeEventListener('keydown', stopKeys))

/** Shared brass gradients, referenced by every lever / keyhole (declared once). */
export function BrassDefs() {
  return (
    <svg width="0" height="0" aria-hidden focusable="false" className="absolute">
      <defs>
        <linearGradient id="brass-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1c8" />
          <stop offset=".22" stopColor="#e6c27c" />
          <stop offset=".55" stopColor="#b98a45" />
          <stop offset="1" stopColor="#6f4d1c" />
        </linearGradient>
        <radialGradient id="brass-rose" cx=".34" cy=".3" r=".85">
          <stop offset="0" stopColor="#fff1c8" />
          <stop offset=".35" stopColor="#d9b06a" />
          <stop offset=".75" stopColor="#a47838" />
          <stop offset="1" stopColor="#6a4819" />
        </radialGradient>
      </defs>
    </svg>
  )
}

const ARM = 'M34 8.2 L9 8.8 Q3 9.2 3 12 Q3 14.8 9 15.2 L34 15.8 A3.8 3.8 0 0 0 34 8.2 Z'

/** The handle. The round base is part of the door's picture; only the arm moves (a small layer of its own, two spans: one
 *  presses it down, the other lets it come back, see .lever-press in globals.css). */
export function Lever() {
  return (
    <span className="lever" aria-hidden>
      {/* baked shadows: no CSS filter on the animated leaf */}
      <svg viewBox="0 0 44 24" focusable="false">
        <circle cx="32.4" cy="14.2" r="9" fill="#000" opacity=".38" />
        <circle cx="34" cy="12" r="9" fill="url(#brass-rose)" stroke="rgb(0 0 0 / .4)" strokeWidth=".6" />
        <circle cx="34" cy="12" r="6.2" fill="none" stroke="rgb(255 255 255 / .35)" strokeWidth=".7" />
      </svg>
      <span className="lever-press">
        <span className="lever-arm">
          <svg viewBox="0 0 44 24" focusable="false">
            <path d={ARM} fill="#000" opacity=".38" transform="translate(-1.6 2.2)" />
            <path d={ARM} fill="url(#brass-bar)" stroke="rgb(0 0 0 / .35)" strokeWidth=".5" />
            <path d="M8.5 10.1 H30" stroke="#fffbe8" strokeOpacity=".85" strokeWidth="1" strokeLinecap="round" />
            <circle cx="34" cy="12" r="2.1" fill="url(#brass-rose)" stroke="rgb(0 0 0 / .35)" strokeWidth=".4" />
          </svg>
        </span>
      </span>
    </span>
  )
}

export function Keyhole() {
  return (
    <svg viewBox="0 0 14 22" className="keyhole" aria-hidden focusable="false">
      <ellipse cx="5.6" cy="12.6" rx="6" ry="10" fill="#000" opacity=".38" />
      <ellipse cx="7" cy="11" rx="6" ry="10" fill="url(#brass-rose)" stroke="rgb(0 0 0 / .4)" strokeWidth=".6" />
      <circle cx="7" cy="9" r="2.2" fill="#140d05" />
      <path d="M5.8 10.4 H8.2 L8.9 16 H5.1 Z" fill="#140d05" />
    </svg>
  )
}

/** What a door needs from the hall. Always the same object, so a tap only re-renders the door that opens or closes. */
type Hall = {
  heat: (key: string) => void
  click: (e: MouseEvent<HTMLAnchorElement>, d: DoorDef) => void
  setOpenKey: Dispatch<SetStateAction<string | null>>
  busy: MutableRefObject<boolean>
  lastPointer: MutableRefObject<string>
  viaKeyboard: MutableRefObject<boolean>
}

type DoorProps = { d: DoorDef; i: number; lang: Lang; open: boolean; entering: boolean; fine: boolean; load: boolean; hall: MutableRefObject<Hall> }

/** One door. Order and z-index of its pieces matter on phones: see LAYERS in globals.css. */
const Door = memo(function Door({ d, i, lang, open, entering, fine, load, hall }: DoorProps) {
  const c = COPY[lang]
  const preview = d.key in PREVIEWS ? (d.key as PreviewKey) : null
  // a wall light hangs in the gap to the right of this door (not after the last door of a row)
  const smGap = i % 3 !== 2 && i < 8
  const lgGap = i !== 4 && i !== 8
  const end = ROW_END[i]
  return (
    <li
      data-door
      data-open={open}
      data-entering={entering}
      data-first={i === 0 ? '' : undefined}
      data-sm-start={i % 3 === 0 ? '' : undefined}
      data-sm-end={i % 3 === 2 ? '' : undefined}
      data-sm-last={i === 6 ? '' : undefined}
      data-lg-start={i === 0 || i === 5 ? '' : undefined}
      data-lg-end={i === 4 || i === 8 ? '' : undefined}
      data-lg-shift={i === 5 || i === 8 ? '' : undefined}
      data-lg-last={i === 5 ? '' : undefined}
      className="door-slot"
      style={{ '--gi': i, '--bc': BRAND[d.key][0], '--bc2': BRAND[d.key][1] ?? BRAND[d.key][0] } as CSSProperties}
    >
      <span aria-hidden className="wainscot" />
      <span aria-hidden className="wpanel" />
      <span aria-hidden className="cornice" data-c-sm={i > 0 && i % 3 === 0 ? '' : undefined} data-c-lg={i === 5 ? '' : undefined} />
      <span aria-hidden className="spot" />
      <span aria-hidden className="sconce" data-sm-gap={smGap ? '' : undefined} data-lg-gap={lgGap ? '' : undefined} />
      {end && (
        <span aria-hidden className="console-end" data-side={end[0]}>
          <Console art={end[1]} flip={end[0] === 'r'} className="hall-svg" />
        </span>
      )}
      <a
        href={d.href}
        aria-label={`${c.open} ${d.label}`}
        {...(isWeb(d.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        className="door-link block rounded-sm focus-visible:ring-offset-4"
        onPointerOver={() => hall.current.heat(d.key)}
        onTouchStartCapture={() => hall.current.heat(d.key)}
        onFocusCapture={() => hall.current.heat(d.key)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') hall.current.viaKeyboard.current = true
        }}
        onTouchStart={() => {
          hall.current.lastPointer.current = 'touch'
          hall.current.viaKeyboard.current = false
        }}
        onPointerDown={(e) => {
          const { lastPointer, viaKeyboard } = hall.current
          lastPointer.current = e.pointerType || lastPointer.current
          viaKeyboard.current = false
        }}
        onPointerEnter={(e) => {
          if (!hall.current.busy.current && e.pointerType !== 'touch' && fine) hall.current.setOpenKey(d.key)
        }}
        onPointerLeave={(e) => {
          if (!hall.current.busy.current && e.pointerType !== 'touch' && fine) hall.current.setOpenKey((k) => (k === d.key ? null : k))
        }}
        onFocus={(e) => {
          if (hall.current.busy.current) return
          let visible = false
          try {
            visible = e.currentTarget.matches(':focus-visible')
          } catch {} // older Safari has no :focus-visible
          if (visible) hall.current.setOpenKey(d.key)
        }}
        onBlur={() => {
          if (!hall.current.busy.current) hall.current.setOpenKey((k) => (k === d.key ? null : k))
        }}
        onClick={(e) => hall.current.click(e, d)}
      >
        <span className="frame">
          <span className="recess">
            {/* the room behind the door is always there; the leaf uncovers it */}
            <span id={`doorway-${d.key}`} className="doorway" data-img={preview ? '' : undefined}>
              {preview && (
                <span className="doorway-pic">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="doorway-img"
                    src={load ? PREVIEWS[preview].src : undefined}
                    width={PREVIEWS[preview].width}
                    height={PREVIEWS[preview].height}
                    alt={c.previewAlt[preview]}
                    decoding="async"
                    draggable={false}
                    style={{ objectPosition: PREVIEWS[preview].pos }}
                  />
                  <span aria-hidden className="doorway-shade" />
                </span>
              )}
            </span>
            {/* brand icon + label: a small tag that stays centred on the door but never hides behind the open leaf */}
            <span aria-hidden className="doorway-tag">
              <span className="doorway-chip">
                {d.icon}
                <span className="doorway-label">{d.label}</span>
              </span>
            </span>
            <span className="leaf">
              <span className="leaf-face">
                <span className="panel p1" />
                <span className="panel p2" />
                <span className="panel p3" />
                <span className="panel p4" />
                <span className="panel p5" />
                <span className="hinges" />
                <span className="peep" />
                <span className="plate">{d.label}</span>
                <Lever />
                <Keyhole />
                <span className="leaf-shade" />
              </span>
              <span className="leaf-edge" />
            </span>
          </span>
        </span>
      </a>
      <span aria-hidden className="reflect" />
      <span aria-hidden className="contact" />
      <span aria-hidden className="brand-strip" />
      <span aria-hidden className="mat" />
      <span aria-hidden className="glow">
        <i />
      </span>
      {!fine && (
        <span aria-hidden className="door-hint">
          {c.tapAgain}
        </span>
      )}
      {/* first door of a row, on phones or on computers */}
      {(i % 3 === 0 || i === 5) && <span aria-hidden className="dusk" />}
    </li>
  )
})

export default function Doors({ lang }: { lang: Lang }) {
  const doors = useMemo(() => buildDoors(lang), [lang])
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [enter, setEnter] = useState<{ key: string; out?: boolean } | null>(null) // out: back in the hall, the dark fades away
  const [fine, setFine] = useState(true) // (hover: hover) and (pointer: fine)
  const [reduced, setReduced] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  // Preview images: no request until the doors are near the viewport, or a door is touched / hovered / focused.
  const [near, setNear] = useState(false)
  const [warm, setWarm] = useState<Record<string, true>>({})
  const heat = (key: string) => {
    if (!near) setWarm((w) => (w[key] ? w : { ...w, [key]: true }))
  }
  // The hall lights come on row by row, once, when the hall scrolls into view. Nothing is dark before JS runs, when the
  // hall is already on screen at load, or with reduced motion.
  const [reveal, setReveal] = useState<'off' | 'armed' | 'in'>('off')
  const lastPointer = useRef<string>('mouse')
  const viaKeyboard = useRef(false) // Enter/Space on a focused door (NOT click.detail: some phones send 0 for taps)
  const busy = useRef(false)
  const timers = useRef<number[]>([])
  const scrollY0 = useRef<number | null>(null)
  const greeting = useRef<number[]>([]) // timers of the "ajar" greeting
  const detachReturn = useRef<(() => void) | null>(null)

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  const scene = () => listRef.current?.closest<HTMLElement>('.scene') ?? null

  /** Instant reset: no transition, overlay removed, doors closed. */
  const reset = useCallback(() => {
    clearTimers()
    detachReturn.current?.()
    detachReturn.current = null
    busy.current = false
    const el = scene()
    if (el) {
      el.removeAttribute('data-push')
      cut(el, '', '')
    }
    lockKeys(false)
    setEnter(null)
    setOpenKey(null)
    if (scrollY0.current !== null) window.scrollTo(0, scrollY0.current)
    scrollY0.current = null
  }, [])

  useEffect(() => {
    const hoverMq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      setFine(hoverMq.matches)
      setReduced(motionMq.matches)
    }
    sync()
    listen(hoverMq, sync)
    listen(motionMq, sync)
    // Back button / bfcache: restore every door, the camera and the scroll position
    window.addEventListener('pageshow', reset)
    return () => {
      unlisten(hoverMq, sync)
      unlisten(motionMq, sync)
      window.removeEventListener('pageshow', reset)
      clearTimers()
      detachReturn.current?.()
      lockKeys(false)
    }
  }, [reset])

  useEffect(() => {
    const el = listRef.current
    if (!el || !('IntersectionObserver' in window)) return setNear(true)
    let io: IntersectionObserver | undefined
    // Wait for the window "load" event so the previews never compete with the hero photo (LCP).
    const watch = () => {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setNear(true)
            io?.disconnect()
          }
        },
        { rootMargin: '100px 0px' },
      )
      io.observe(el)
    }
    if (document.readyState === 'complete') watch()
    else window.addEventListener('load', watch, { once: true })
    return () => {
      window.removeEventListener('load', watch)
      io?.disconnect()
    }
  }, [])

  useEffect(
    () =>
      afterIntro(() => {
        const el = listRef.current
        if (!el || !('IntersectionObserver' in window)) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return // already visible: no animation
        let done = 0
        let ajar = 0
        setReveal('armed')
        const io = new IntersectionObserver(
          (entries) => {
            if (!entries.some((e) => e.isIntersecting)) return
            io.disconnect()
            setReveal('in')
            done = window.setTimeout(() => setReveal('off'), 2100) // the lights are on: drop the veils
            ajar = window.setTimeout(() => {
              const slots = Array.from(el.querySelectorAll<HTMLElement>('.door-slot'))
              if (busy.current || slots.some((s) => s.dataset.open === 'true')) return
              // plain CSS transitions (data-hello, globals.css): when a door is opened halfway through, the browser simply
              // carries on from where the door is
              slots
                .filter((s) => s.offsetTop === slots[0].offsetTop)
                .forEach((s, i) => {
                  const at = (ms: number, fn: () => void) => greeting.current.push(window.setTimeout(fn, i * 130 + ms))
                  at(0, () => (s.dataset.hello = 'in'))
                  at(650, () => s.dataset.hello && (s.dataset.hello = 'out'))
                  at(1550, () => delete s.dataset.hello)
                })
            }, AJAR_AT)
          },
          { rootMargin: '0px 0px -12% 0px', threshold: 0.05 },
        )
        io.observe(el)
        return () => {
          io.disconnect()
          window.clearTimeout(done)
          window.clearTimeout(ajar)
          greeting.current.forEach((t) => window.clearTimeout(t))
          greeting.current = []
        }
      }),
    [],
  )

  // The visitor opens a door that is still saying hello: from now on it is theirs. The others finish and close by themselves.
  useEffect(() => {
    if (openKey) document.getElementById(`doorway-${openKey}`)?.closest('.door-slot')?.removeAttribute('data-hello')
  }, [openKey])

  // Tap outside closes the open door (one listener, there from the start: nothing to set up at the moment of a tap)
  useEffect(() => {
    const onDown = (e: Event) => {
      if (!busy.current && !(e.target as Element).closest?.('[data-door]')) setOpenKey(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  /** The page stays alive (tel:, mailto:, new tab): back in the hall. It is put back in place while the screen is still dark, then
   *  the dark fades away and the door swings shut. */
  const reverse = useCallback(() => {
    if (!busy.current) return // already reset (idempotent)
    const el = scene()
    busy.current = false
    el?.removeAttribute('data-push')
    if (el) cut(el, '', '')
    lockKeys(false)
    scrollY0.current = null
    setOpenKey(null)
    setEnter((e) => e && { ...e, out: true })
    timers.current.push(window.setTimeout(() => setEnter((e) => (e?.out ? null : e)), FADE_OUT))
  }, [])

  /** http(s): open in a new tab; if the browser blocks it, fall back to this tab. */
  const openNewTab = useCallback(
    (href: string) => {
      let w: Window | null = null
      try {
        w = window.open(href, '_blank') // no "noopener" feature: we need the return value to detect blocking
      } catch {}
      if (!w) {
        window.location.assign(href)
        return
      }
      try {
        w.opener = null
      } catch {}
      // (a) coming back to this tab: clean hall, instantly
      const onVisible = () => {
        if (document.visibilityState === 'visible') reset()
      }
      const onFocus = () => reset()
      document.addEventListener('visibilitychange', onVisible)
      window.addEventListener('focus', onFocus)
      detachReturn.current = () => {
        document.removeEventListener('visibilitychange', onVisible)
        window.removeEventListener('focus', onFocus)
      }
      // (b) fallback for browsers where the new tab does not hide this one
      timers.current.push(window.setTimeout(reverse, TAB_FALLBACK_RESET))
    },
    [reset, reverse],
  )

  const go = useCallback(
    (d: DoorDef, href: string) => {
      if (busy.current) return
      busy.current = true
      scrollY0.current = window.scrollY
      lockKeys(true)
      setOpenKey(d.key) // force it open if it is still swinging
      setEnter({ key: d.key })

      const el = scene()
      const doorway = document.getElementById(`doorway-${d.key}`)
      if (!reduced && el && doorway) {
        // Camera push: origin = doorway centre (scene coords), translate it to the viewport centre
        const sr = el.getBoundingClientRect()
        const dr = doorway.getBoundingClientRect()
        const dx = dr.left + dr.width / 2
        const dy = dr.top + dr.height / 2
        // only until the doorway covers the screen (+15%)
        const cover = Math.max(window.innerWidth / dr.width, window.innerHeight / dr.height) * 1.15
        const s = Math.min(PUSH_SCALE, Math.max(3, cover))
        cut(el, camera(), `${dx - sr.left}px ${dy - sr.top}px`)
        el.setAttribute('data-push', 'true')
        el.style.transform = camera((window.innerWidth / 2 - dx) / s, (window.innerHeight / 2 - dy) / s, EYE * (1 - 1 / s))
      }

      const web = isWeb(href)
      timers.current.push(
        window.setTimeout(
          () => {
            if (web) return openNewTab(href)
            window.location.assign(href)
            if (staysAlive(href)) timers.current.push(window.setTimeout(reverse, ALIVE_RESET))
          },
          reduced ? REDUCED_NAVIGATE_AT : web ? OPEN_TAB_AT : NAVIGATE_AT,
        ),
      )
    },
    [reduced, reverse, openNewTab],
  )

  const onClick = (e: MouseEvent<HTMLAnchorElement>, d: DoorDef) => {
    // Ctrl / Cmd / Shift / Alt / non-primary: normal browser behaviour, no animation
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    if (busy.current) return e.preventDefault()
    e.preventDefault()
    const touch = (!fine || lastPointer.current === 'touch') && !viaKeyboard.current
    if (touch && openKey !== d.key) return setOpenKey(d.key) // 1st tap: open
    // desktop: no mail app is guaranteed, so the email door opens Gmail compose; touch keeps mailto:
    go(d, d.key === 'email' && !touch ? GMAIL_COMPOSE : d.href) // desktop click / Enter / 2nd tap
  }

  const entering = (key: string) => enter?.key === key && !enter.out
  const hall = useRef({} as Hall)
  hall.current = { heat, click: onClick, setOpenKey, busy, lastPointer, viaKeyboard }

  return (
    <>
      <BrassDefs />
      <HallDefs />
      <ul ref={listRef} className="doors" data-reveal={reveal === 'off' ? undefined : reveal}>
        {doors.map((d, i) => (
          <Door
            key={d.key}
            d={d}
            i={i}
            lang={lang}
            open={openKey === d.key || entering(d.key)}
            entering={entering(d.key)}
            fine={fine}
            load={near || !!warm[d.key]}
            hall={hall}
          />
        ))}
      </ul>
      {/* Portaled to <body>: the scene is transformed during the push, which would capture a fixed overlay */}
      {enter &&
        createPortal(
          <div
            ref={refuseScroll}
            aria-hidden
            className="flood"
            data-reduced={reduced ? '' : undefined}
            data-out={enter.out ? '' : undefined}
            onAnimationEnd={() => enter.out && setEnter(null)}
          />,
          document.body,
        )}
    </>
  )
}
