'use client'

import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { COPY, type Lang } from '@/lib/content'

const ZONE = 'Africa/Algiers'

/** One location pill: pin + place + live local time (client only, after mount). */
export default function StatusRow({ lang }: { lang: Lang }) {
  const [time, setTime] = useState<[string, string] | null>(null)

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    let id = 0
    const tick = () => {
      const [h, m] = fmt.format(new Date()).split(':')
      setTime([h, m])
      id = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50) // changes exactly when the minute does
    }
    tick()
    return () => window.clearTimeout(id)
  }, [])

  return (
    <p className="pill tc">
      <MapPin aria-hidden strokeWidth={2} />
      <span>{COPY[lang].location}</span>
      <span aria-hidden>·</span>
      {/* reserved width: no layout shift when the time appears */}
      <time className="inline-block min-w-[4.4ch] tabular-nums">
        {time && (
          <>
            {time[0]}
            <span className="colon">:</span>
            {time[1]}
          </>
        )}
      </time>
    </p>
  )
}
