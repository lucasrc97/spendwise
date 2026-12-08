import type {
  AppData,
  Category,
  Language,
  Period,
  Plan,
  SavedExpense,
  Settings,
  Transaction,
  Wallet,
} from '@shared/types'
import { DEFAULT_LANGUAGE } from '@shared/language'
import { PALETTE_SIZE } from '@shared/validate'
import { CATEGORY_KEYS } from '@shared/categories'
import { newId } from '../lib/id'
import { localizeCategories } from '../lib/categories'
import { MESSAGES } from '../i18n/messages'

/** First-run data; the starter categories are named in the given language. */
export function initialData(lang: Language = 'en'): AppData {
  return {
    version: 1,
    settings: { currency: 'BRL', theme: 'system', language: DEFAULT_LANGUAGE },
    categories: CATEGORY_KEYS.map((key, i) => ({
      id: newId(),
      name: MESSAGES[lang].categoryNames[key],
      color: i % PALETTE_SIZE,
      key,
    })),
    wallets: [],
    periods: [],
    transactions: [],
    savedExpenses: [],
    plans: [],
  }
}

export type Action =
  | { type: 'replace'; data: AppData }
  | { type: 'settings/update'; patch: Partial<Settings> }
  | { type: 'category/add'; category: Category }
  | { type: 'category/update'; category: Category }
  /**
   * Deletes a category. One still in use needs `moveTo`: its movements, saved movements and
   * charges move to that category first, which also merges two categories.
   */
  | { type: 'category/delete'; id: string; moveTo?: string }
  | { type: 'wallet/add'; wallet: Wallet }
  | { type: 'wallet/rename'; id: string; name: string }
  | { type: 'wallet/delete'; id: string }
  | { type: 'period/add'; period: Period }
  | { type: 'period/update'; period: Period }
  | { type: 'period/delete'; id: string }
  | { type: 'tx/add'; tx: Transaction }
  | { type: 'tx/update'; tx: Transaction }
  | { type: 'tx/delete'; id: string }
  /** Installments: several movements added at once. */
  | { type: 'tx/addMany'; txs: Transaction[] }
  /** Adds a saved movement, or replaces the one with the same name (case ignored). */
  | { type: 'saved/upsert'; saved: SavedExpense }
  | { type: 'saved/update'; saved: SavedExpense }
  /** A new plan with its first occurrence, already a movement. */
  | { type: 'plan/add'; plan: Plan; first: Transaction }
  | { type: 'plan/cancel'; id: string }
  /** Movements read from a bank statement, with the periods created for their dates. */
  | { type: 'import/apply'; periods: Period[]; transactions: Transaction[] }
  | { type: 'saved/delete'; id: string }

const replaceById = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.map((x) => (x.id === item.id ? item : x))

/** How many movements, saved movements and charges use a category. */
export function categoryUsage(data: AppData, id: string) {
  return {
    transactions: data.transactions.filter((t) => t.categoryId === id).length,
    saved: data.savedExpenses.filter((x) => x.categoryId === id).length,
    plans: data.plans.filter((x) => x.categoryId === id).length,
  }
}

export function isCategoryUsed(data: AppData, id: string): boolean {
  return (
    data.transactions.some((t) => t.categoryId === id) ||
    data.savedExpenses.some((x) => x.categoryId === id) ||
    data.plans.some((x) => x.categoryId === id)
  )
}

const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()

/** The saved movement with this name (case ignored), if any. */
export function findSaved(data: AppData, name: string): SavedExpense | undefined {
  return data.savedExpenses.find((x) => sameName(x.name, name))
}

/** Category names follow the language the data is shown in. */
const localized = (data: AppData): AppData => ({
  ...data,
  categories: localizeCategories(data.categories, data.settings.language),
})

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'replace':
      return localized(action.data)
    case 'settings/update': {
      const next = { ...state, settings: { ...state.settings, ...action.patch } }
      return action.patch.language ? localized(next) : next
    }
    case 'category/add':
      return { ...state, categories: [...state.categories, action.category] }
    case 'category/update': {
      // A renamed starter category keeps the user's name in every language.
      const old = state.categories.find((c) => c.id === action.category.id)
      const { key, ...rest } = action.category
      const category = key && old && old.name !== action.category.name ? rest : action.category
      return { ...state, categories: replaceById(state.categories, category) }
    }
    case 'category/delete': {
      const { id, moveTo } = action
      const categories = state.categories.filter((c) => c.id !== id)
      if (!isCategoryUsed(state, id)) return { ...state, categories }
      // A movement never loses its category: without a valid target nothing changes.
      if (!moveTo || moveTo === id || !categories.some((c) => c.id === moveTo)) return state
      const move = <T extends { categoryId?: string }>(x: T): T =>
        x.categoryId === id ? { ...x, categoryId: moveTo } : x
      return {
        ...state,
        categories,
        transactions: state.transactions.map(move),
        savedExpenses: state.savedExpenses.map(move),
        plans: state.plans.map(move),
      }
    }
    case 'import/apply':
      return {
        ...state,
        periods: [...state.periods, ...action.periods],
        transactions: [...state.transactions, ...action.transactions],
      }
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
        plans: state.plans.filter((x) => x.walletId !== action.id),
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
    case 'tx/addMany':
      return { ...state, transactions: [...state.transactions, ...action.txs] }
    case 'tx/update':
      return { ...state, transactions: replaceById(state.transactions, action.tx) }
    case 'tx/delete':
      return { ...state, transactions: state.transactions.filter((t) => t.id !== action.id) }
    case 'saved/upsert': {
      const old = findSaved(state, action.saved.name)
      if (!old) return { ...state, savedExpenses: [...state.savedExpenses, action.saved] }
      return {
        ...state,
        savedExpenses: replaceById(state.savedExpenses, { ...action.saved, id: old.id }),
      }
    }
    case 'saved/update':
      return { ...state, savedExpenses: replaceById(state.savedExpenses, action.saved) }
    case 'plan/add':
      return {
        ...state,
        plans: [...state.plans, action.plan],
        transactions: [...state.transactions, action.first],
      }
    case 'plan/cancel':
      return {
        ...state,
        plans: state.plans.map((x) => (x.id === action.id ? { ...x, cancelled: true } : x)),
      }
    case 'saved/delete':
      return { ...state, savedExpenses: state.savedExpenses.filter((x) => x.id !== action.id) }
  }
}
