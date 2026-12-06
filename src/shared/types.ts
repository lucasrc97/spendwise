export type FlowType = 'in' | 'out'
export type ThemePref = 'system' | 'light' | 'dark'
/** A language the UI is translated into. */
export type Language = 'en' | 'pt-BR'
/** The language setting: a fixed language, or the operating system's. */
export type LanguagePref = 'system' | Language

/** ISO date, `YYYY-MM-DD`, with no time zone. */
export type IsoDate = string

export interface Category {
  id: string
  name: string
  /** Index into the categorical palette (0-7); the hex differs per theme. */
  color: number
}

export interface Wallet {
  id: string
  name: string
  createdAt: string
}

export interface Period {
  id: string
  walletId: string
  name: string
  start: IsoDate
  end: IsoDate
}

export interface Transaction {
  id: string
  walletId: string
  name: string
  description: string
  categoryId: string
  type: FlowType
  /** Amount in minor units (cents), always positive. */
  amount: number
  date: IsoDate
}

export interface Settings {
  /** ISO 4217 currency code, for example BRL or USD. */
  currency: string
  theme: ThemePref
  language: LanguagePref
}

export interface AppData {
  version: 1
  settings: Settings
  categories: Category[]
  wallets: Wallet[]
  periods: Period[]
  transactions: Transaction[]
}

export interface LoadResult {
  /** Null on first run, or when the file was unusable and moved aside. */
  data: unknown
  /** Name of the file the unusable data was moved to, if that happened. */
  recoveredFile?: string
}

export interface SpendwiseApi {
  /** How the app was started; absent outside Electron. */
  launch?: LaunchInfo
  load(): Promise<LoadResult>
  save(data: AppData): Promise<void>
  exportData(data: AppData): Promise<boolean>
  importData(): Promise<unknown>
  /**
   * Registers what to run before the window closes (save pending changes).
   * Returns a function that unregisters it. Absent outside Electron.
   */
  onFlushRequest?(handler: () => Promise<void>): () => void
  /** Saves, closes and starts the app again. Absent outside Electron. */
  relaunch?(): Promise<void>
}

export interface LaunchInfo {
  /** The language setting applied when the app started (it sets the calendar's format). */
  language: LanguagePref
  /** The locale Chromium runs with, which the native date picker follows (BCP 47). */
  locale: string
  /** The operating system's display language (BCP 47). */
  systemLanguage: string
}
