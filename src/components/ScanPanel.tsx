import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { PriceEntry } from '../types'
import { flagEmoji } from '../lib/flag'
import { fmtMoney } from '../lib/format'
import { monthlyLocal } from '../lib/pricing'

interface Props {
  entries: PriceEntry[]
  onDone: () => void
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * The theatrical globe-sweep: ticks through every market with a live progress
 * bar showing the country currently being "searched".
 */
export function ScanPanel({ entries, onDone }: Props) {
  const order = useMemo(() => shuffle(entries), [entries])
  const [i, setI] = useState(0)
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  useEffect(() => {
    if (order.length === 0) {
      doneRef.current()
      return
    }
    let idx = 0
    let t: ReturnType<typeof setTimeout>
    let cancelled = false
    const tick = () => {
      if (cancelled) return
      setI(idx)
      if (idx >= order.length - 1) {
        t = setTimeout(() => {
          if (!cancelled) doneRef.current()
        }, 550)
        return
      }
      // Variable cadence: quick sweeps with an occasional "hard-to-reach" pause.
      const pause = idx % 8 === 7 ? 260 : 0
      t = setTimeout(() => {
        idx += 1
        tick()
      }, 60 + Math.random() * 90 + pause)
    }
    tick()
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [order])

  if (order.length === 0) return null
  const cur = order[Math.min(i, order.length - 1)]
  const progress = ((i + 1) / order.length) * 100

  return (
    <div className="scan" role="status" aria-live="polite">
      <div className="scan-current">
        <motion.div
          key={cur.iso2}
          className="scan-line"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <span className="scan-flag" aria-hidden>{flagEmoji(cur.iso2)}</span>
          <span className="scan-name">{cur.country}</span>
          <span className="scan-price">{fmtMoney(monthlyLocal(cur), cur.currency)}/mo</span>
        </motion.div>
      </div>

      <div className="scan-track">
        <motion.div
          className="scan-fill"
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        />
      </div>

      <div className="scan-meta">
        <span className="scan-status">
          <span className="pulse" aria-hidden />
          searching markets
        </span>
        <span>
          {Math.min(i + 1, order.length)} / {order.length}
        </span>
      </div>

      <button type="button" className="scan-skip" onClick={() => doneRef.current()}>
        skip
      </button>
    </div>
  )
}
