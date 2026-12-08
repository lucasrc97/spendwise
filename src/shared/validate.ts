import type { AppData, Category, Period, Plan, SavedExpense, Transaction, Wallet } from './types'
import { DEFAULT_LANGUAGE, isLanguage } from './language'
import { isCategoryKey } from './categories'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const CURRENCY_RE = /^[A-Z]{3}$/
const MAX_TEXT = 500
export const PALETTE_SIZE = 8
/** Longest category description. */
export const MAX_CATEGORY_DESCRIPTION = 500
const HEX_RE = /^#[0-9a-f]{6}$/i

/** A color as `#rrggbb`, any case; it is stored in lowercase. */
export const isHexColor = (v: unknown): v is string => typeof v === 'string' && HEX_RE.test(v)
/** Most installments one movement can be split into. */
export const MAX_INSTALLMENTS = 120

type Rec = Record<string, unknown>

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown, max = MAX_TEXT): v is string => typeof v === 'string' && v.length <= max
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !DATE_RE.test(v)) return false
  const [y, m, d] = v.split('-').map(Number) as [number, number, number]
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function isCurrencyCode(v: unknown): v is string {
  if (typeof v !== 'string' || !CURRENCY_RE.test(v)) return false
  try {
    new Intl.NumberFormat('en', { style: 'currency', currency: v })
    return true
  } catch {
    return false
  }
}

function isCategory(v: unknown): v is Category {
  return (
    isRec(v) &&
    isId(v.id) &&
    isText(v.name, 60) &&
    Number.isInteger(v.color) &&
    (v.color as number) >= 0 &&
    (v.color as number) < PALETTE_SIZE &&
    (v.customColor === undefined || isHexColor(v.customColor)) &&
    (v.description === undefined || isText(v.description, MAX_CATEGORY_DESCRIPTION))
  )
}

function isWallet(v: unknown): v is Wallet {
  return isRec(v) && isId(v.id) && isText(v.name, 60) && isText(v.createdAt, 40)
}

function isPeriod(v: unknown): v is Period {
  return (
    isRec(v) &&
    isId(v.id) &&
    isId(v.walletId) &&
    isText(v.name, 60) &&
    isIsoDate(v.start) &&
    isIsoDate(v.end) &&
    v.start <= v.end
  )
}

function isTransaction(v: unknown): v is Transaction {
  return (
    isRec(v) &&
    isId(v.id) &&
    isId(v.walletId) &&
    isText(v.name, 80) &&
    isText(v.description) &&
    (v.categoryId === undefined || isId(v.categoryId)) &&
    (v.type === 'in' || v.type === 'out') &&
    Number.isSafeInteger(v.amount) &&
    (v.amount as number) > 0 &&
    isIsoDate(v.date) &&
    // Both or neither: a movement either belongs to a plan occurrence or not.
    (v.planId === undefined) === (v.occurrence === undefined) &&
    (v.planId === undefined || isId(v.planId)) &&
    (v.occurrence === undefined ||
      (Number.isInteger(v.occurrence) && (v.occurrence as number) >= 0))
  )
}

function isPlan(v: unknown): v is Plan {
  if (!(
    isRec(v) &&
    isId(v.id) &&
    isId(v.walletId) &&
    isText(v.name, 80) &&
    (v.name as string).trim().length > 0 &&
    isText(v.description) &&
    isId(v.categoryId) &&
    (v.type === 'in' || v.type === 'out') &&
    Number.isSafeInteger(v.amount) &&
    (v.amount as number) > 0 &&
    isIsoDate(v.start) &&
    (v.cancelled === undefined || v.cancelled === true)
  )) {
    return false
  }
  if (v.kind === 'repeat') return v.count === undefined
  // Every installment must be at least one minor unit.
  return (
    v.kind === 'installments' &&
    isInstallmentCount(v.count) &&
    (v.amount as number) >= (v.count as number)
  )
}

export function isInstallmentCount(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) >= 2 && (v as number) <= MAX_INSTALLMENTS
}

function isSavedExpense(v: unknown): v is SavedExpense {
  return (
    isRec(v) &&
    isId(v.id) &&
    isText(v.name, 80) &&
    (v.name as string).trim().length > 0 &&
    isText(v.description) &&
    (v.categoryId === undefined || isId(v.categoryId)) &&
    (v.type === 'in' || v.type === 'out') &&
    (v.amount === undefined || (Number.isSafeInteger(v.amount) && (v.amount as number) > 0)) &&
    (v.installments === undefined || isInstallmentCount(v.installments))
  )
}

const allUnique = (ids: string[]) => new Set(ids).size === ids.length

/** Unique ids, references that exist, and no overlapping periods within a wallet. */
function isConsistent(
  categories: Category[],
  wallets: Wallet[],
  periods: Period[],
  transactions: Transaction[],
  saved: SavedExpense[],
  plans: Plan[],
): boolean {
  if (
    !allUnique(categories.map((c) => c.id)) ||
    !allUnique(wallets.map((w) => w.id)) ||
    !allUnique(periods.map((p) => p.id)) ||
    !allUnique(transactions.map((t) => t.id)) ||
    !allUnique(saved.map((x) => x.id)) ||
    !allUnique(saved.map((x) => x.name.trim().toLowerCase())) ||
    !allUnique(plans.map((x) => x.id))
  ) {
    return false
  }
  const walletIds = new Set(wallets.map((w) => w.id))
  const categoryIds = new Set(categories.map((c) => c.id))
  if (!periods.every((p) => walletIds.has(p.walletId))) return false
  const hasCategory = (t: Transaction) =>
    t.categoryId === undefined || categoryIds.has(t.categoryId)
  if (!transactions.every((t) => walletIds.has(t.walletId) && hasCategory(t))) {
    return false
  }
  if (!saved.every((x) => x.categoryId === undefined || categoryIds.has(x.categoryId))) {
    return false
  }
  const planById = new Map(plans.map((x) => [x.id, x]))
  if (!plans.every((x) => walletIds.has(x.walletId) && categoryIds.has(x.categoryId))) {
    return false
  }
  // A plan movement points to a plan of its wallet, an occurrence that exists, at most once.
  const linked = transactions.filter((t) => t.planId !== undefined)
  for (const t of linked) {
    const plan = planById.get(t.planId as string)
    if (!plan || plan.walletId !== t.walletId) return false
    if (plan.count !== undefined && (t.occurrence as number) >= plan.count) return false
  }
  if (!allUnique(linked.map((t) => `${t.planId}#${t.occurrence}`))) return false
  const sorted = [...periods].sort((a, b) =>
    a.walletId === b.walletId ? (a.start < b.start ? -1 : 1) : a.walletId < b.walletId ? -1 : 1,
  )
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1] as Period
    const cur = sorted[i] as Period
    if (prev.walletId === cur.walletId && cur.start <= prev.end) return false
  }
  return true
}

/** Returns the data when it has the expected shape and is consistent, or null. */
export function parseAppData(v: unknown): AppData | null {
  if (!isRec(v) || v.version !== 1 || !isRec(v.settings)) return null
  const s = v.settings
  if (!isCurrencyCode(s.currency)) return null
  if (s.theme !== 'system' && s.theme !== 'light' && s.theme !== 'dark') return null
  // Added in 0.2.0: a missing or unknown value (such as an old 'system') means English.
  const language = isLanguage(s.language) ? s.language : DEFAULT_LANGUAGE
  const lists = [v.categories, v.wallets, v.periods, v.transactions]
  if (!lists.every(Array.isArray)) return null
  const categories = v.categories as unknown[]
  const wallets = v.wallets as unknown[]
  const periods = v.periods as unknown[]
  const transactions = v.transactions as unknown[]
  // Added in 0.3.0: older files have no saved expenses.
  if (v.savedExpenses !== undefined && !Array.isArray(v.savedExpenses)) return null
  const saved = (v.savedExpenses ?? []) as unknown[]
  // Added in 0.4.0: older files have no plans.
  if (v.plans !== undefined && !Array.isArray(v.plans)) return null
  const plans = (v.plans ?? []) as unknown[]
  if (
    !categories.every(isCategory) ||
    !wallets.every(isWallet) ||
    !periods.every(isPeriod) ||
    !transactions.every(isTransaction) ||
    !saved.every(isSavedExpense) ||
    !plans.every(isPlan)
  ) {
    return null
  }
  if (!isConsistent(categories, wallets, periods, transactions, saved, plans)) return null
  // Rebuilt field by field, so unknown keys in an imported file are dropped.
  return {
    version: 1,
    settings: { currency: s.currency, theme: s.theme, language },
    // An unknown key (from a newer version) is dropped; the stored name is kept.
    categories: categories.map(({ id, name, color, key, customColor, description }) => ({
      id,
      name,
      color,
      ...(isCategoryKey(key) ? { key } : {}),
      ...(customColor !== undefined ? { customColor: customColor.toLowerCase() } : {}),
      ...(description ? { description } : {}),
    })),
    wallets: wallets.map(({ id, name, createdAt }) => ({ id, name, createdAt })),
    periods: periods.map(({ id, walletId, name, start, end }) => ({
      id,
      walletId,
      name,
      start,
      end,
    })),
    transactions: transactions.map(
      ({
        id,
        walletId,
        name,
        description,
        categoryId,
        type,
        amount,
        date,
        planId,
        occurrence,
      }) => ({
        id,
        walletId,
        name,
        description,
        ...(categoryId !== undefined && { categoryId }),
        type,
        amount,
        date,
        ...(planId !== undefined && { planId, occurrence }),
      }),
    ),
    // Fields that are not set are left out rather than stored as undefined.
    savedExpenses: saved.map(
      ({ id, name, description, categoryId, type, amount, installments }) => ({
        id,
        name,
        description,
        type,
        ...(categoryId !== undefined && { categoryId }),
        ...(amount !== undefined && { amount }),
        ...(installments !== undefined && { installments }),
      }),
    ),
    plans: plans.map(
      ({
        id,
        walletId,
        name,
        description,
        categoryId,
        type,
        kind,
        amount,
        count,
        start,
        cancelled,
      }) => ({
        id,
        walletId,
        name,
        description,
        categoryId,
        type,
        kind,
        amount,
        start,
        ...(count !== undefined && { count }),
        ...(cancelled && { cancelled }),
      }),
    ),
  }
}
