import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { supabase } from '../lib/auth'

interface Props {
  open: boolean
  onClose: () => void
}

type SendState = 'idle' | 'sending' | 'sent' | 'error'

export function AuthModal({ open, onClose }: Props) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<SendState>('idle')

  // Reset ONLY on the open transition — onClose is an inline prop whose
  // identity changes on parent re-renders, and must not clobber sending/sent.
  useEffect(() => {
    if (open) setState('idle')
  }, [open])

  useEffect(() => {
    if (!open) return
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [open, onClose])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !email.trim() || state === 'sending') return
    setState('sending')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setState(error ? 'error' : 'sent')
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <motion.div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Sign in"
            initial={{ opacity: 0, y: 14, scale: 0.975 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.975 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="modal-title">Sync your searches</h3>
            <p className="modal-sub">
              No password — we'll email you a magic link. Your device history moves to your
              account on first sign-in.
            </p>

            {state === 'sent' ? (
              <p className="modal-done">
                <span aria-hidden>✓</span> Check your inbox — the link signs you in here.
              </p>
            ) : (
              <form onSubmit={submit}>
                <input
                  className="modal-input"
                  type="email"
                  required
                  autoFocus
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <button className="modal-btn" type="submit" disabled={state === 'sending'}>
                  {state === 'sending' ? 'sending…' : 'email me a link'}
                </button>
                {state === 'error' && (
                  <p className="modal-error">Couldn't send the link — check the address and try again.</p>
                )}
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
