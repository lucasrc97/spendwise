import type { IsoDate, Period, Transaction } from '@shared/types'
import { toMinorUnits, type OfxEntry } from '@shared/ofx'
import { addDays, addMonths, startOfMonth } from './dates'
import { newId } from './id'

export type RowStatus = 'new' | 'duplicate'

export interface ImportRow {
  entry: OfxEntry
  /** In the app currency's minor units. */
  amount: number
  status: RowStatus
  /** The period the movement goes to (an existing one or one in `newPeriods`); unset for duplicates. */
  periodId?: string
}

export interface ImportPlan {
  rows: ImportRow[]
  /** Monthly periods created for dates that no period of the wallet covers. */
  newPeriods: Period[]
  /** The movements to add: name, date and amount only, with no category or description. */
  transactions: Transaction[]
  /** Lines whose amount does not fit the app currency (too many digits). */
  invalid: number
}

const fold = (s: string) => s.trim().toLocaleLowerCase()
const key = (x: { date: string; type: string; amount: number; name: string }) =>
  `${x.date}|${x.type}|${x.amount}|${fold(x.name)}`

const endOfMonth = (iso: IsoDate) => addDays(addMonths(startOfMonth(iso), 1), -1)

/**
 * A period for a date no period covers: its calendar month, cut short where a period of the
 * wallet already starts or ends inside that month, so periods never overlap.
 */
function periodFor(date: IsoDate, walletId: string, periods: Period[]): Period {
  let start = startOfMonth(date)
  let end = endOfMonth(date)
  for (const p of periods) {
    if (p.end < date && p.end >= start) start = addDays(p.end, 1)
    if (p.start > date && p.start <= end) end = addDays(p.start, -1)
  }
  return { id: newId(), walletId, name: '', start, end }
}

/**
 * What importing statement lines into a wallet will do. A line matching a movement already in
 * the wallet (same date, direction, amount and name, case ignored) is a duplicate and is left
 * out; two equal lines in one file are both kept unless the wallet already has both.
 */
export function planImport(
  entries: OfxEntry[],
  walletId: string,
  periods: Period[],
  transactions: Transaction[],
  digits: number,
): ImportPlan {
  const existing = new Map<string, number>()
  for (const t of transactions) {
    if (t.walletId !== walletId) continue
    existing.set(key(t), (existing.get(key(t)) ?? 0) + 1)
  }
  const walletPeriods = periods.filter((p) => p.walletId === walletId)
  const newPeriods: Period[] = []
  const rows: ImportRow[] = []
  const txs: Transaction[] = []
  let invalid = 0

  // Oldest first, so the movements and the new periods come out in date order.
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  for (const entry of sorted) {
    const amount = toMinorUnits(entry.amount, digits)
    if (amount === null) {
      invalid++
      continue
    }
    const k = key({ ...entry, amount })
    const left = existing.get(k) ?? 0
    if (left > 0) {
      existing.set(k, left - 1)
      rows.push({ entry, amount, status: 'duplicate' })
      continue
    }
    const all = [...walletPeriods, ...newPeriods]
    let period = all.find((p) => p.start <= entry.date && entry.date <= p.end)
    if (!period) {
      period = periodFor(entry.date, walletId, all)
      newPeriods.push(period)
    }
    rows.push({ entry, amount, status: 'new', periodId: period.id })
    txs.push({
      id: newId(),
      walletId,
      name: entry.name,
      description: '',
      type: entry.type,
      amount,
      date: entry.date,
    })
  }
  return { rows, newPeriods, transactions: txs, invalid }
}
