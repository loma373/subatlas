import { useEffect, useMemo, useState } from 'react'
import { animate, motion } from 'framer-motion'
import type { Service } from '../types'
import type { Ranked, Ranking } from '../lib/pricing'
import { monthlyLocal } from '../lib/pricing'
import { fmtMoney, fmtSaving } from '../lib/format'
import { flagEmoji } from '../lib/flag'
import { countryName } from '../data/countries'

function AnimatedPrice({ value, currency }: { value: number; currency: string }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    const controls = animate(0, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(v),
    })
    return () => controls.stop()
  }, [value])
  return <>{fmtMoney(display, currency)}</>
}

function SavingBadge({ e, baselineIso2 }: { e: Ranked; baselineIso2: string | null }) {
  if (e.iso2 === baselineIso2) return <span className="badge badge-base">baseline</span>
  if (e.saving == null) return null
  if (e.saving > 0.005) return <span className="badge badge-save">{fmtSaving(e.saving)}</span>
  if (e.saving < -0.005) return <span className="badge badge-cost">{fmtSaving(e.saving)}</span>
  return <span className="badge badge-base">≈ same</span>
}

interface Props {
  ranking: Ranking
  service: Service
  homeIso2: string
}

const COLLAPSED_ROWS = 11

export function Results({ ranking, service, homeIso2 }: Props) {
  const [expanded, setExpanded] = useState(false)
  const { entries, baselineIso2, baselineIsHome, homeCurrency } = ranking

  const top = entries[0]
  const rows = useMemo(() => entries.slice(1).map((e, i) => ({ e, rank: i + 2 })), [entries])
  const visible = useMemo(() => {
    if (expanded) return rows
    const head = rows.slice(0, COLLAPSED_ROWS)
    const home = rows.find((r) => r.e.isHome)
    if (home && !head.includes(home)) head.push(home)
    return head
  }, [rows, expanded])

  if (!top) {
    return <p className="empty">No reliable prices for {service.name} yet.</p>
  }

  const baselineLabel = baselineIsHome
    ? `your price in ${countryName(homeIso2)}`
    : baselineIso2
      ? `the ${countryName(baselineIso2)} price (no ${countryName(homeIso2)} listing)`
      : ''

  return (
    <div className="results">
      <motion.div
        className="topcard"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="topcard-left">
          <span className="eyebrow">cheapest market</span>
          <h2 className="topcard-country">
            <span aria-hidden>{flagEmoji(top.iso2)}</span> {top.country}
          </h2>
          <p className="topcard-local">
            {fmtMoney(monthlyLocal(top), top.currency)}/mo locally
            {top.period === 'year' && <span className="chip" title="Sold as an annual plan — shown as monthly equivalent">billed yearly</span>}
            {top.verified && <span className="chip chip-ok" title="Independently verified against current sources">✓ verified</span>}
          </p>
        </div>
        <div className="topcard-right">
          <div className="topcard-price">
            <AnimatedPrice value={top.homeMonthly} currency={homeCurrency} />
            <span className="per">/mo</span>
          </div>
          {top.isHome ? (
            <motion.span
              className="badge badge-save badge-big"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.45, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              you already pay the world's lowest
            </motion.span>
          ) : (
            top.saving != null &&
            top.iso2 !== baselineIso2 && (
              <motion.span
                className="badge badge-save badge-big"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.45, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                title={`Compared to ${baselineLabel}`}
              >
                {fmtSaving(top.saving)} vs {baselineIsHome ? 'home' : countryName(baselineIso2 ?? '')}
              </motion.span>
            )
          )}
        </div>
      </motion.div>

      <ol className="rows">
        {visible.map(({ e, rank }, idx) => (
          <motion.li
            key={e.iso2}
            className={`row${e.isHome ? ' row-home' : ''}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 + Math.min(idx, 14) * 0.035, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="row-rank">{rank}</span>
            <span className="row-country">
              <span aria-hidden>{flagEmoji(e.iso2)}</span>
              <span className="row-name">{e.country}</span>
              {e.isHome && <span className="chip chip-home">home</span>}
              {e.period === 'year' && <span className="chip" title="Sold as an annual plan — shown as monthly equivalent">yr</span>}
              {e.verified && <span className="row-verified" title="Independently verified">✓</span>}
              {e.notes && <span className="row-note" title={e.notes}>ⓘ</span>}
            </span>
            <span className="row-local">{fmtMoney(monthlyLocal(e), e.currency)}</span>
            <span className="row-conv">{fmtMoney(e.homeMonthly, homeCurrency, { approx: true })}</span>
            <SavingBadge e={e} baselineIso2={baselineIso2} />
          </motion.li>
        ))}
      </ol>

      {!expanded && rows.length > visible.length && (
        <button type="button" className="show-all" onClick={() => setExpanded(true)}>
          show all {entries.length} markets
        </button>
      )}
    </div>
  )
}
