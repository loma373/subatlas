import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { COUNTRIES } from '../data/countries'
import { flagEmoji } from '../lib/flag'

interface Props {
  value: string
  onChange: (iso2: string) => void
  detected?: boolean
  disabled?: boolean
}

export function CountrySelect({ value, onChange, detected, disabled }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const all = useMemo(
    () =>
      Object.entries(COUNTRIES)
        .map(([iso2, c]) => ({ iso2, ...c }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [],
  )
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter((c) => c.name.toLowerCase().includes(q) || c.iso2.toLowerCase() === q)
  }, [all, query])

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  const commit = (iso2: string) => {
    onChange(iso2)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className="cselect" ref={rootRef}>
      <button
        type="button"
        className="cselect-btn"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Your home country — prices are converted to its currency and compared to its local price"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="cselect-flag" aria-hidden>{flagEmoji(value)}</span>
        <span className="cselect-name">{COUNTRIES[value]?.name ?? value}</span>
        {detected && <span className="cselect-hint">auto</span>}
        <span className="chevron" aria-hidden>▾</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="cselect-pop"
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <input
              ref={inputRef}
              className="cselect-search"
              placeholder="Search country…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filtered.length > 0) commit(filtered[0].iso2)
              }}
            />
            <ul role="listbox" className="cselect-list">
              {filtered.map((c) => (
                <li
                  key={c.iso2}
                  role="option"
                  aria-selected={c.iso2 === value}
                  className={`cselect-item${c.iso2 === value ? ' is-selected' : ''}`}
                  onClick={() => commit(c.iso2)}
                >
                  <span aria-hidden>{flagEmoji(c.iso2)}</span>
                  <span className="cselect-item-name">{c.name}</span>
                  <span className="cselect-cur">{c.currency}</span>
                </li>
              ))}
              {filtered.length === 0 && <li className="cselect-empty">No matches</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
