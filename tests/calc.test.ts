import { describe, expect, it } from 'vitest'
import type { Period, Transaction } from '../src/shared/types'
import {
  balanceUntil,
  byCategory,
  compareByCategory,
  currentPeriod,
  findOverlap,
  NO_CATEGORY,
  suggestNextPeriod,
  totals,
  transactionsInPeriod,
} from '../src/renderer/src/lib/calc'

let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: `t${++n}`,
  walletId: 'w1',
  name: 'x',
  description: '',
  categoryId: 'food',
  type: 'out',
  amount: 100,
  date: '2026-11-10',
  ...p,
})

const nov: Period = {
  id: 'p1',
  walletId: 'w1',
  name: 'Nov',
  start: '2026-11-01',
  end: '2026-11-30',
}
const dec: Period = {
  id: 'p2',
  walletId: 'w1',
  name: 'Dec',
  start: '2026-12-01',
  end: '2026-12-31',
}

const txs: Transaction[] = [
  tx({ type: 'in', amount: 500000, categoryId: 'salary', date: '2026-11-01' }),
  tx({ amount: 12050, categoryId: 'food', date: '2026-11-15' }),
  tx({ amount: 7950, categoryId: 'food', date: '2026-11-30' }),
  tx({ amount: 30000, categoryId: 'bills', date: '2026-11-20' }),
  tx({ amount: 5000, categoryId: 'food', date: '2026-12-01' }),
  tx({ amount: 99999, walletId: 'w2', date: '2026-11-15' }),
  tx({ amount: 100, date: '2026-10-31' }),
]

describe('period sums', () => {
  it('includes both boundary days and only the same wallet', () => {
    const inNov = transactionsInPeriod(txs, nov)
    expect(inNov).toHaveLength(4)
    expect(totals(inNov)).toEqual({ income: 500000, expense: 50000, net: 450000 })
  })

  it('lists newest first', () => {
    const dates = transactionsInPeriod(txs, nov).map((t) => t.date)
    expect(dates).toEqual([...dates].sort().reverse())
  })

  it('carries the balance up to the closing date', () => {
    expect(balanceUntil(txs, 'w1', nov.end)).toBe(500000 - 50000 - 100)
    expect(balanceUntil(txs, 'w1', dec.end)).toBe(500000 - 55000 - 100)
  })
})

describe('byCategory', () => {
  it('groups one flow type, largest first, shares summing to 1', () => {
    const res = byCategory(transactionsInPeriod(txs, nov), 'out')
    expect(res.map((r) => [r.categoryId, r.total])).toEqual([
      ['bills', 30000],
      ['food', 20000],
    ])
    expect(res.reduce((a, r) => a + r.share, 0)).toBeCloseTo(1)
  })

  it('is empty when nothing matches', () => {
    expect(byCategory([], 'out')).toEqual([])
  })

  it('groups movements with no category together under NO_CATEGORY', () => {
    const none = (amount: number) => {
      const t = tx({ amount })
      delete t.categoryId
      return t
    }
    const res = byCategory([none(500), none(700), tx({ amount: 100 })], 'out')
    expect(res.map((r) => [r.categoryId, r.total])).toEqual([
      [NO_CATEGORY, 1200],
      ['food', 100],
    ])
  })
})

describe('compareByCategory', () => {
  it('aligns totals per period with zeros for missing categories', () => {
    const rows = compareByCategory(txs, [nov, dec], 'out')
    expect(rows).toEqual([
      { categoryId: 'bills', totals: [30000, 0] },
      { categoryId: 'food', totals: [20000, 5000] },
    ])
  })
})

describe('periods', () => {
  it('picks the period containing today, else the latest started one', () => {
    expect(currentPeriod([dec, nov], '2026-11-15')?.id).toBe('p1')
    expect(currentPeriod([dec, nov], '2027-02-01')?.id).toBe('p2')
    expect(currentPeriod([dec, nov], '2026-01-01')?.id).toBe('p1')
    expect(currentPeriod([], '2026-01-01')).toBeUndefined()
  })

  it('detects overlaps in the same wallet only', () => {
    const periods = [nov, dec]
    expect(findOverlap(periods, { walletId: 'w1', start: '2026-11-30', end: '2026-12-05' })).toBe(
      nov,
    )
    expect(
      findOverlap(periods, { walletId: 'w2', start: '2026-11-30', end: '2026-12-05' }),
    ).toBeUndefined()
    expect(
      findOverlap(periods, { walletId: 'w1', start: '2027-01-01', end: '2027-01-31' }),
    ).toBeUndefined()
    expect(findOverlap(periods, { ...nov }, nov.id)).toBeUndefined()
  })

  it('suggests the next month-long period', () => {
    expect(suggestNextPeriod([nov, dec], '2026-12-06')).toEqual({
      start: '2027-01-01',
      end: '2027-01-31',
    })
    expect(suggestNextPeriod([], '2026-12-06')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    const custom: Period = { ...nov, start: '2026-11-05', end: '2026-12-04' }
    expect(suggestNextPeriod([custom], '2026-12-06')).toEqual({
      start: '2026-12-05',
      end: '2027-01-04',
    })
  })
})
