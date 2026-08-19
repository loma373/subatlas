import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Service } from '../types'
import { serviceMeta } from '../lib/services'

export function ServiceTile({ serviceKey, size = 26 }: { serviceKey: string; size?: number }) {
  const m = serviceMeta(serviceKey)
  return (
    <span
      className="tile"
      style={{
        background: m.tint,
        width: size,
        height: size,
        fontSize: Math.round(size * (m.glyph.length > 1 ? 0.4 : 0.5)),
      }}
      aria-hidden
    >
      {m.glyph}
    </span>
  )
}

interface Props {
  services: Service[]
  value: string
  onChange: (key: string) => void
  disabled?: boolean
}

export function ServiceSelect({ services, value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const selected = services.find((s) => s.key === value) ?? services[0]

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const openList = () => {
    setActive(Math.max(0, services.findIndex((s) => s.key === value)))
    setOpen(true)
  }

  const commit = (key: string) => {
    onChange(key)
    setOpen(false)
  }

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault()
        openList()
      }
      return
    }
    if (e.key === 'Escape') setOpen(false)
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(services.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      commit(services[active].key)
    }
  }

  return (
    <div className="select" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        type="button"
        className="select-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
      >
        <ServiceTile serviceKey={selected.key} />
        <span className="select-label">
          <span className="select-name">{selected.name}</span>
          <span className="select-plan">{selected.plan}</span>
        </span>
        <motion.span className="chevron" animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} aria-hidden>
          ▾
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            className="select-pop"
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            {services.map((s, i) => (
              <li
                key={s.key}
                role="option"
                aria-selected={s.key === value}
                className={`select-item${i === active ? ' is-active' : ''}${s.key === value ? ' is-selected' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => commit(s.key)}
              >
                <ServiceTile serviceKey={s.key} />
                <span className="select-label">
                  <span className="select-name">{s.name}</span>
                  <span className="select-plan">{s.plan}</span>
                </span>
                {s.key === value && <span className="select-check" aria-hidden>✓</span>}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
