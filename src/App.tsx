import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import rawDataset from './data/prices.json'
import type { Dataset, Fx } from './types'
import { fxSnapshot, loadFx } from './lib/fx'
import { detectCountry } from './lib/geo'
import { rankService } from './lib/pricing'
import { authEnabled, supabase, type User } from './lib/auth'
import {
  addSearch,
  clearHistory,
  loadHistory,
  migrateLocalToCloud,
  type SearchRecord,
} from './lib/history'
import { COUNTRIES } from './data/countries'
import { ServiceSelect } from './components/ServiceSelect'
import { CountrySelect } from './components/CountrySelect'
import { ScanPanel } from './components/ScanPanel'
import { Results } from './components/Results'
import { HistoryPanel } from './components/HistoryPanel'
import { AuthModal } from './components/AuthModal'

const dataset = rawDataset as unknown as Dataset
const HOME_KEY = 'subatlas.home'

// Accessing localStorage can itself throw (sandboxed iframe, Safari with
// cookies blocked, private mode quota) — never let that white-screen the app.
function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function storageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* non-fatal */
  }
}

type Stage = 'idle' | 'scanning' | 'results'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

/** Deep-linkable initial state: ?view=scan | ?view=results */
function initialStage(): Stage {
  const v = new URLSearchParams(window.location.search).get('view')
  return v === 'results' ? 'results' : v === 'scan' ? 'scanning' : 'idle'
}

export default function App() {
  const [serviceKey, setServiceKey] = useState(dataset.services[0]?.key ?? '')
  const [home, setHome] = useState<string>(() => storageGet(HOME_KEY) ?? 'US')
  const [homeDetected, setHomeDetected] = useState(false)
  const [fx, setFx] = useState<Fx>(fxSnapshot)
  const [stage, setStage] = useState<Stage>(initialStage)
  const [user, setUser] = useState<User | null>(null)
  const [history, setHistory] = useState<SearchRecord[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)

  useEffect(() => {
    loadFx().then(setFx)
  }, [])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (event === 'SIGNED_IN' && session?.user) {
        // First sign-in on this device: move device history into the account.
        const uid = session.user.id
        migrateLocalToCloud(uid).then(() => loadHistory(uid).then(setHistory))
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // Key on the stable id — token refreshes mint new user objects for the same
  // account, and reloading then could clobber optimistic history rows.
  const userId = user?.id ?? null
  useEffect(() => {
    loadHistory(userId).then(setHistory)
  }, [userId])

  useEffect(() => {
    if (storageGet(HOME_KEY)) return
    detectCountry().then((c) => {
      if (c) {
        setHome(c)
        setHomeDetected(true)
      }
    })
  }, [])

  const service = useMemo(
    () => dataset.services.find((s) => s.key === serviceKey) ?? dataset.services[0],
    [serviceKey],
  )
  const ranking = useMemo(() => rankService(service, home, fx), [service, home, fx])

  const pickHome = (iso2: string) => {
    setHome(iso2)
    setHomeDetected(false)
    storageSet(HOME_KEY, iso2)
  }

  const pickService = (key: string) => {
    setServiceKey(key)
    // Already looking at results? Sweep again for the new service.
    if (stage === 'results') setStage('scanning')
  }

  const handleScanDone = () => {
    setStage('results')
    const top = ranking.entries[0]
    if (!top) return
    addSearch(userId, {
      serviceKey: service.key,
      serviceName: service.name,
      homeIso2: home,
      cheapestIso2: top.iso2,
      cheapestCountry: top.country,
      saving: top.isHome ? 0 : top.saving,
      homeMonthly: top.homeMonthly,
      homeCurrency: ranking.homeCurrency,
    })
      .then((rec) => setHistory((h) => [rec, ...h].slice(0, 50)))
      .catch(() => {
        /* persist failed (offline/expired session) — don't show a phantom row */
      })
  }

  const openFromHistory = (r: SearchRecord) => {
    if (!dataset.services.some((s) => s.key === r.serviceKey)) return
    setServiceKey(r.serviceKey)
    if (COUNTRIES[r.homeIso2]) {
      setHome(r.homeIso2)
      setHomeDetected(false)
      storageSet(HOME_KEY, r.homeIso2)
    }
    setHistoryOpen(false)
    setStage('results')
  }

  const clearAll = () => {
    void clearHistory(userId)
    setHistory([])
  }

  const signOut = () => {
    void supabase?.auth.signOut()
    setHistoryOpen(false)
  }

  return (
    <div className="page">
      <header className="top">
        <span className="wordmark">
          Sub<span className="wordmark-thin">Atlas</span>
          <span className="wordmark-dot" aria-hidden />
        </span>
        <div className="top-actions">
          <button
            type="button"
            className="top-link"
            data-history-toggle
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((o) => !o)}
          >
            history{history.length > 0 && <span className="top-count">{history.length}</span>}
          </button>
          {authEnabled && !user && (
            <button type="button" className="top-link top-link-strong" onClick={() => setAuthOpen(true)}>
              sign in
            </button>
          )}
          {user && (
            <>
              <span className="top-user" title={user.email ?? ''}>
                {(user.email ?? 'account').split('@')[0]}
              </span>
              <button type="button" className="top-link" onClick={signOut}>
                sign out
              </button>
            </>
          )}
          <AnimatePresence>
            {historyOpen && (
              <HistoryPanel
                records={history}
                signedIn={!!user}
                authEnabled={authEnabled}
                onPick={openFromHistory}
                onClear={clearAll}
                onClose={() => setHistoryOpen(false)}
              />
            )}
          </AnimatePresence>
        </div>
      </header>

      <main>
        <section className="hero">
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            Pay what the world pays.
          </motion.h1>
          <motion.p
            className="hero-sub"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
          >
            The same subscription can cost 10× less across a border. Pick one — we sweep{' '}
            {service.entries.length} markets and rank every price against yours.
          </motion.p>
        </section>

        <motion.section
          className="console"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.16, ease: EASE }}
        >
          <ServiceSelect
            services={dataset.services}
            value={service.key}
            onChange={pickService}
            disabled={stage === 'scanning'}
          />
          <CountrySelect value={home} onChange={pickHome} detected={homeDetected} disabled={stage === 'scanning'} />
          <motion.button
            type="button"
            className="scan-btn"
            disabled={stage === 'scanning'}
            onClick={() => setStage('scanning')}
            whileTap={{ scale: 0.97 }}
          >
            {stage === 'scanning' ? 'scanning…' : stage === 'results' ? 'rescan' : 'scan the globe'}
          </motion.button>
        </motion.section>

        <section className="stage">
          <AnimatePresence mode="wait">
            {stage === 'scanning' && (
              <motion.div
                key={`scan-${service.key}`}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.22 }}
              >
                <ScanPanel entries={service.entries} onDone={handleScanDone} />
              </motion.div>
            )}
            {stage === 'results' && (
              <motion.div key={`results-${service.key}-${home}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Results ranking={ranking} service={service} homeIso2={home} />
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

      <footer className="foot">
        <p>
          Curated, independently spot-verified price snapshot ({dataset.generatedAt}) · FX{' '}
          {fx.live ? 'live' : 'offline snapshot'}, {fx.date}. Buying a subscription at another
          country's price usually needs a VPN plus a local payment method, and may breach the
          provider's terms — treat this as research, not advice.
        </p>
      </footer>
    </div>
  )
}
