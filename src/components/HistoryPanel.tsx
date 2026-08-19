import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import type { SearchRecord } from '../lib/history'
import { serviceMeta } from '../lib/services'
import { flagEmoji } from '../lib/flag'
import { fmtMoney, fmtSaving, timeAgo } from '../lib/format'

interface Props {
  records: SearchRecord[]
  signedIn: boolean
  authEnabled: boolean
  onPick: (r: SearchRecord) => void
  onClear: () => void
  onClose: () => void
}

export function HistoryPanel({ records, signedIn, authEnabled, onPick, onClear, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element
      // Let the toggle button handle its own click — otherwise mousedown-close
      // followed by click-toggle would immediately reopen the panel.
      if (t.closest('[data-history-toggle]')) return
      if (ref.current && !ref.current.contains(t)) onClose()
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [onClose])

  return (
    <motion.div
      ref={ref}
      className="history-pop"
      initial={{ opacity: 0, y: -6, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.985 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      {records.length === 0 ? (
        <p className="history-empty">No searches yet — scan the globe.</p>
      ) : (
        <ul className="history-list">
          {records.map((r) => {
            const m = serviceMeta(r.serviceKey)
            return (
              <li key={r.id}>
                <button type="button" className="history-item" onClick={() => onPick(r)}>
                  <span
                    className="tile"
                    style={{ background: m.tint, width: 24, height: 24, fontSize: m.glyph.length > 1 ? 10 : 12 }}
                    aria-hidden
                  >
                    {m.glyph}
                  </span>
                  <span className="history-main">
                    <span className="history-service">{r.serviceName}</span>
                    <span className="history-meta">
                      {flagEmoji(r.homeIso2)} → {flagEmoji(r.cheapestIso2)} {r.cheapestCountry} ·{' '}
                      {fmtMoney(r.homeMonthly, r.homeCurrency)}/mo
                    </span>
                  </span>
                  <span className="history-right">
                    {r.saving != null && r.saving > 0.005 && (
                      <span className="badge badge-save">{fmtSaving(r.saving)}</span>
                    )}
                    <span className="history-time">{timeAgo(r.at)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="history-foot">
        <span className="history-hint">
          {signedIn ? 'synced to your account' : authEnabled ? 'on this device · sign in to sync' : 'on this device'}
        </span>
        {records.length > 0 && (
          <button type="button" className="history-clear" onClick={onClear}>
            clear
          </button>
        )}
      </div>
    </motion.div>
  )
}
