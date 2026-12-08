import type { OfxStatement } from './ofx'

export type FlowType = 'in' | 'out'
export type ThemePref = 'system' | 'light' | 'dark'
/** A language the UI is translated into. */
export type Language = 'en' | 'pt-BR'

/** ISO date, `YYYY-MM-DD`, with no time zone. */
export type IsoDate = string

/** Starter categories; their names follow the UI language until the user renames them. */
export type CategoryKey =
  'food' | 'bills' | 'expenses' | 'transport' | 'leisure' | 'salary' | 'other'

export interface Category {
  id: string
  name: string
  /** Set on starter categories the user has not renamed. */
  key?: CategoryKey
  /** Index into the categorical palette (0-7); the hex differs per theme. */
  color: number
  /** A color the user picked (`#rrggbb`), used in both themes instead of `color`. Added in 0.5.0. */
  customColor?: string
  /** What goes in this category, shown as help where it is chosen. Added in 0.5.0. */
  description?: string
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
  /** Absent for "No category", such as a movement imported from a bank file. Since 0.6.0. */
  categoryId?: string
  type: FlowType
  /** Amount in minor units (cents), always positive. */
  amount: number
  date: IsoDate
  /** Set on a movement added from a plan (installments or a monthly charge). */
  planId?: string
  /** Which occurrence of the plan it is, from 0 (the first installment or month). */
  occurrence?: number
}

export type PlanKind = 'installments' | 'repeat'

/**
 * Installments or a monthly charge. Occurrence k is due the same day k months after
 * `start` (clamped to short months). The first is added when the plan is created; the
 * others show as pending in the period of their date until added or the plan is cancelled.
 */
export interface Plan {
  id: string
  walletId: string
  /** Movement name without the "(k/n)" suffix. */
  name: string
  description: string
  categoryId: string
  type: FlowType
  kind: PlanKind
  /** Installments: the total, split in whole cents. Repeat: the amount of each month. */
  amount: number
  /** Installments only: how many, 2 or more. */
  count?: number
  start: IsoDate
  /** A cancelled plan shows no more pending occurrences. */
  cancelled?: boolean
}

/**
 * A movement kept to fill in the form again; matched by name, not tied to a wallet.
 * Only the name is required: an empty field leaves that field of the form as it is.
 */
export interface SavedExpense {
  id: string
  name: string
  /** Empty when not set. */
  description: string
  categoryId?: string
  type: FlowType
  /** Total amount in minor units (cents), always positive. */
  amount?: number
  /** Number of installments, 2 or more; absent for a single payment. */
  installments?: number
}

export interface Settings {
  /** ISO 4217 currency code, for example BRL or USD. */
  currency: string
  theme: ThemePref
  language: Language
}

export interface AppData {
  version: 1
  settings: Settings
  categories: Category[]
  wallets: Wallet[]
  periods: Period[]
  transactions: Transaction[]
  /** Added in 0.3.0; files without it load with an empty list. */
  savedExpenses: SavedExpense[]
  /** Added in 0.4.0; files without it load with an empty list. */
  plans: Plan[]
}

export interface LoadResult {
  /** Null on first run, or when the file was unusable and moved aside. */
  data: unknown
  /** Name of the file the unusable data was moved to, if that happened. */
  recoveredFile?: string
}

/** What opening a bank statement gave: nothing (cancelled), an unreadable file, or its lines. */
export type OfxOpenResult =
  { status: 'cancelled' } | { status: 'invalid' } | { status: 'ok'; statement: OfxStatement }

export interface SpendwiseApi {
  load(): Promise<LoadResult>
  save(data: AppData): Promise<void>
  exportData(data: AppData): Promise<boolean>
  importData(): Promise<unknown>
  /**
   * Registers what to run before the window closes (save pending changes).
   * Returns a function that unregisters it. Absent outside Electron.
   */
  onFlushRequest?(handler: () => Promise<void>): () => void
  /** Asks for an OFX file and returns its lines. Absent outside Electron. Since 0.6.0. */
  openOfx?(): Promise<OfxOpenResult>
  /** Saves, closes and starts the app again. Absent outside Electron. */
  relaunch?(): Promise<void>
}
