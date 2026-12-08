import type { FlowType, IsoDate, Period, Transaction } from '@shared/types'
import { addDays, addMonths, startOfMonth } from './dates'

export interface Totals {
  income: number
  expense: number
  net: number
}

export function isInPeriod(tx: Transaction, period: Period): boolean {
  return tx.walletId === period.walletId && tx.date >= period.start && tx.date <= period.end
}

export function transactionsInPeriod(txs: Transaction[], period: Period): Transaction[] {
  return txs.filter((t) => isInPeriod(t, period)).sort(compareTx)
}

/** Newest first; same day keeps a stable order by id. */
export function compareTx(a: Transaction, b: Transaction): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0
}

export function totals(txs: Transaction[]): Totals {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (t.type === 'in') income += t.amount
    else expense += t.amount
  }
  return { income, expense, net: income - expense }
}

/** Wallet balance carried up to and including `end`: every movement on or before it. */
export function balanceUntil(txs: Transaction[], walletId: string, end: IsoDate): number {
  return totals(txs.filter((t) => t.walletId === walletId && t.date <= end)).net
}

/** The group key of movements with no category in per-category totals. */
export const NO_CATEGORY = ''

export interface CategoryTotal {
  /** `NO_CATEGORY` for movements with no category. */
  categoryId: string
  total: number
  share: number
}

/** Totals of one flow type per category, largest first. Shares add up to 1. */
export function byCategory(txs: Transaction[], type: FlowType): CategoryTotal[] {
  const map = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== type) continue
    const key = t.categoryId ?? NO_CATEGORY
    map.set(key, (map.get(key) ?? 0) + t.amount)
  }
  const sum = [...map.values()].reduce((a, b) => a + b, 0)
  return [...map.entries()]
    .map(([categoryId, total]) => ({ categoryId, total, share: sum ? total / sum : 0 }))
    .sort((a, b) => b.total - a.total || a.categoryId.localeCompare(b.categoryId))
}

export function sortPeriods(periods: Period[]): Period[] {
  return [...periods].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
}

/** The period containing today; otherwise the latest one that started; otherwise the first. */
export function currentPeriod(periods: Period[], today: IsoDate): Period | undefined {
  const sorted = sortPeriods(periods)
  const containing = sorted.find((p) => p.start <= today && today <= p.end)
  if (containing) return containing
  const started = sorted.filter((p) => p.start <= today)
  return started[started.length - 1] ?? sorted[0]
}

/** Another period of the same wallet whose dates overlap the candidate, if any. */
export function findOverlap(
  periods: Period[],
  candidate: Pick<Period, 'walletId' | 'start' | 'end'>,
  excludeId?: string,
): Period | undefined {
  return periods.find(
    (p) =>
      p.id !== excludeId &&
      p.walletId === candidate.walletId &&
      p.start <= candidate.end &&
      candidate.start <= p.end,
  )
}

/** Suggested dates for a new period: the day after the last one closes, for one month. */
export function suggestNextPeriod(
  periods: Period[],
  today: IsoDate,
): { start: IsoDate; end: IsoDate } {
  const last = sortPeriods(periods).at(-1)
  const start = last ? addDays(last.end, 1) : startOfMonth(today)
  return { start, end: addDays(addMonths(start, 1), -1) }
}

export interface ComparisonRow {
  categoryId: string
  /** One total per period, in the order the periods were given. */
  totals: number[]
}

/** Category totals across several periods, ordered by the sum over all of them. */
export function compareByCategory(
  txs: Transaction[],
  periods: Period[],
  type: FlowType,
): ComparisonRow[] {
  const perPeriod = periods.map(
    (p) =>
      new Map(byCategory(transactionsInPeriod(txs, p), type).map((c) => [c.categoryId, c.total])),
  )
  const ids = new Set(perPeriod.flatMap((m) => [...m.keys()]))
  return [...ids]
    .map((categoryId) => ({ categoryId, totals: perPeriod.map((m) => m.get(categoryId) ?? 0) }))
    .sort(
      (a, b) =>
        b.totals.reduce((x, y) => x + y, 0) - a.totals.reduce((x, y) => x + y, 0) ||
        a.categoryId.localeCompare(b.categoryId),
    )
}
