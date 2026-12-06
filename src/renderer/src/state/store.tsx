import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AppData, SpendwiseApi } from '@shared/types'
import { parseAppData } from '@shared/validate'
import { initialData, reducer, type Action } from './reducer'

export type LoadStatus = 'loading' | 'ready' | 'error'
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface StoreValue {
  data: AppData
  dispatch: (action: Action) => void
  loadStatus: LoadStatus
  saveStatus: SaveStatus
  /** Set when the data file was unusable and moved aside at startup. */
  recoveredFile?: string
  dismissRecovered: () => void
  saveNow: () => Promise<void>
  /**
   * Writes the data with this change to disk first and applies it only if that worked,
   * so a failed save leaves everything as it was (used before a restart).
   */
  saveThenApply: (action: Action) => Promise<void>
  retryLoad: () => void
  api: SpendwiseApi
}

const StoreContext = createContext<StoreValue | null>(null)

const LS_KEY = 'spendwise-data'

/** Used outside Electron (plain browser dev, tests): keeps data in localStorage. */
export const browserApi: SpendwiseApi = {
  async load() {
    const raw = localStorage.getItem(LS_KEY)
    return { data: raw ? JSON.parse(raw) : null }
  },
  async save(data) {
    localStorage.setItem(LS_KEY, JSON.stringify(data))
  },
  async exportData(data) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'spendwise-backup.json'
    a.click()
    URL.revokeObjectURL(url)
    return true
  },
  async importData() {
    return null
  },
}

const SAVE_DELAY_MS = 300

export function StoreProvider({
  children,
  api: apiProp,
}: {
  children: ReactNode
  api?: SpendwiseApi
}) {
  const api = apiProp ?? window.spendwise ?? browserApi
  const [data, rawDispatch] = useReducer(reducer, undefined, () => initialData())
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading')
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [recoveredFile, setRecoveredFile] = useState<string>()
  const [loadAttempt, setLoadAttempt] = useState(0)

  // Each change bumps `version`; `savedVersion` is the last one written to disk.
  const version = useRef(0)
  const savedVersion = useRef(0)
  const latest = useRef(data)
  const loaded = useRef(false)

  useEffect(() => {
    latest.current = data
    loaded.current = loadStatus === 'ready'
  })

  useEffect(() => {
    let cancelled = false
    api
      .load()
      .then((result) => {
        if (cancelled) return
        if (result.data !== null) {
          const parsed = parseAppData(result.data)
          if (!parsed) throw new Error('Saved data has an unexpected format')
          rawDispatch({ type: 'replace', data: parsed })
        }
        setRecoveredFile(result.recoveredFile)
        setLoadStatus('ready')
      })
      .catch((err: unknown) => {
        console.error(err)
        if (!cancelled) setLoadStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [api, loadAttempt])

  const dispatch = useCallback((action: Action) => {
    version.current += 1
    rawDispatch(action)
  }, [])

  /** Writes the latest data now, if anything changed since the last successful save. */
  const saveNow = useCallback(async () => {
    if (!loaded.current || version.current === savedVersion.current) return
    const v = version.current
    setSaveStatus('saving')
    try {
      await api.save(latest.current)
      savedVersion.current = Math.max(savedVersion.current, v)
      // An older save finishing while newer changes wait keeps the status at "saving".
      if (savedVersion.current === version.current) setSaveStatus('saved')
    } catch (err) {
      setSaveStatus('error')
      throw err
    }
  }, [api])

  const saveThenApply = useCallback(
    async (action: Action) => {
      const next = reducer(latest.current, action)
      await api.save(next)
      // The same object is applied, so memory and disk cannot differ.
      version.current += 1
      savedVersion.current = version.current
      latest.current = next
      rawDispatch({ type: 'replace', data: next })
      setSaveStatus('saved')
    },
    [api],
  )

  useEffect(() => {
    if (loadStatus !== 'ready' || version.current === savedVersion.current) return
    setSaveStatus('saving')
    const timer = setTimeout(() => {
      saveNow().catch((err: unknown) => console.error(err))
    }, SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [data, loadStatus, saveNow])

  // Electron asks for a final save before the window closes.
  useEffect(() => api.onFlushRequest?.(saveNow), [api, saveNow])

  // Outside Electron, localStorage writes are synchronous, so save on unload directly.
  useEffect(() => {
    if (api !== browserApi) return
    const onUnload = () => {
      if (loaded.current && version.current !== savedVersion.current) {
        localStorage.setItem(LS_KEY, JSON.stringify(latest.current))
      }
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [api])

  const retryLoad = useCallback(() => {
    setLoadStatus('loading')
    setLoadAttempt((n) => n + 1)
  }, [])

  const dismissRecovered = useCallback(() => setRecoveredFile(undefined), [])

  const value = useMemo(
    () => ({
      data,
      dispatch,
      loadStatus,
      saveStatus,
      recoveredFile,
      dismissRecovered,
      saveNow,
      saveThenApply,
      retryLoad,
      api,
    }),
    [
      data,
      dispatch,
      loadStatus,
      saveStatus,
      recoveredFile,
      dismissRecovered,
      saveNow,
      saveThenApply,
      retryLoad,
      api,
    ],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
