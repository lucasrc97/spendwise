import type {
  AppData,
  Category,
  Language,
  Period,
  Settings,
  Transaction,
  Wallet,
} from '@shared/types'
import { DEFAULT_LANGUAGE } from '@shared/language'
import { PALETTE_SIZE } from '@shared/validate'
import { newId } from '../lib/id'
import { MESSAGES } from '../i18n/messages'

/** First-run data; the starter categories are named in the given language. */
export function initialData(lang: Language = 'en'): AppData {
  return {
    version: 1,
    settings: { currency: 'BRL', theme: 'system', language: DEFAULT_LANGUAGE },
    categories: MESSAGES[lang].defaultCategories.map((name, i) => ({
      id: newId(),
      name,
      color: i % PALETTE_SIZE,
    })),
    wallets: [],
    periods: [],
    transactions: [],
  }
}

export type Action =
  | { type: 'replace'; data: AppData }
  | { type: 'settings/update'; patch: Partial<Settings> }
  | { type: 'category/add'; category: Category }
  | { type: 'category/update'; category: Category }
  | { type: 'category/delete'; id: string }
  | { type: 'wallet/add'; wallet: Wallet }
  | { type: 'wallet/rename'; id: string; name: string }
  | { type: 'wallet/delete'; id: string }
  | { type: 'period/add'; period: Period }
  | { type: 'period/update'; period: Period }
  | { type: 'period/delete'; id: string }
  | { type: 'tx/add'; tx: Transaction }
  | { type: 'tx/update'; tx: Transaction }
  | { type: 'tx/delete'; id: string }

const replaceById = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.map((x) => (x.id === item.id ? item : x))

export function isCategoryUsed(data: AppData, id: string): boolean {
  return data.transactions.some((t) => t.categoryId === id)
}

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'replace':
      return action.data
    case 'settings/update':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'category/add':
      return { ...state, categories: [...state.categories, action.category] }
    case 'category/update':
      return { ...state, categories: replaceById(state.categories, action.category) }
    case 'category/delete':
      // A category still referenced by a movement is kept, so no movement loses its category.
      if (isCategoryUsed(state, action.id)) return state
      return { ...state, categories: state.categories.filter((c) => c.id !== action.id) }
    case 'wallet/add':
      return { ...state, wallets: [...state.wallets, action.wallet] }
    case 'wallet/rename':
      return {
        ...state,
        wallets: state.wallets.map((w) => (w.id === action.id ? { ...w, name: action.name } : w)),
      }
    case 'wallet/delete':
      return {
        ...state,
        wallets: state.wallets.filter((w) => w.id !== action.id),
        periods: state.periods.filter((p) => p.walletId !== action.id),
        transactions: state.transactions.filter((t) => t.walletId !== action.id),
      }
    case 'period/add':
      return { ...state, periods: [...state.periods, action.period] }
    case 'period/update':
      return { ...state, periods: replaceById(state.periods, action.period) }
    case 'period/delete':
      // Movements belong to the wallet and are matched to periods by date, so they stay.
      return { ...state, periods: state.periods.filter((p) => p.id !== action.id) }
    case 'tx/add':
      return { ...state, transactions: [...state.transactions, action.tx] }
    case 'tx/update':
      return { ...state, transactions: replaceById(state.transactions, action.tx) }
    case 'tx/delete':
      return { ...state, transactions: state.transactions.filter((t) => t.id !== action.id) }
  }
}
