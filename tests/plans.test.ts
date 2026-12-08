import { describe, expect, it } from 'vitest'
import {
  isActive,
  occurrenceAmount,
  occurrenceDate,
  occurrenceName,
  occurrenceTx,
  pendingInPeriod,
  remainingInstallments,
} from '../src/renderer/src/lib/plans'
import type { Period, Plan, Transaction } from '../src/shared/types'

const laptop: Plan = {
  id: 'p1',
  walletId: 'w1',
  name: 'Laptop',
  description: '',
  categoryId: 'c1',
  type: 'out',
  kind: 'installments',
  amount: 100000,
  count: 3,
  start: '2027-01-31',
}
const rent: Plan = {
  ...laptop,
  id: 'p2',
  name: 'Rent',
  kind: 'repeat',
  amount: 120000,
  count: undefined,
  start: '2027-01-05',
}
delete rent.count
const month = (m: string, last = '28'): Period => ({
  id: m,
  walletId: 'w1',
  name: '',
  start: `2027-${m}-01`,
  end: `2027-${m}-${last}`,
})
const added = (plan: Plan, k: number, date = plan.start): Transaction => occurrenceTx(plan, k, date)

describe('plan occurrences', () => {
  it('split installments with the leftover cents first and name them', () => {
    expect([0, 1, 2].map((k) => occurrenceAmount(laptop, k))).toEqual([33334, 33333, 33333])
    expect(occurrenceName(laptop, 1)).toBe('Laptop (2/3)')
    expect(occurrenceAmount(rent, 7)).toBe(120000)
    expect(occurrenceName(rent, 7)).toBe('Rent')
    expect(occurrenceTx(laptop, 2, '2027-03-01')).toEqual(
      expect.objectContaining({ planId: 'p1', occurrence: 2, amount: 33333, date: '2027-03-01' }),
    )
  })
})

describe('occurrenceDate', () => {
  it('keeps the day of the month, clamped to short months, across years', () => {
    const plan = { ...laptop, count: 4, start: '2026-11-30' }
    expect([0, 1, 2, 3].map((k) => occurrenceDate(plan, k))).toEqual([
      '2026-11-30',
      '2026-12-30',
      '2027-01-30',
      '2027-02-28',
    ])
    expect([0, 1, 2].map((k) => occurrenceDate(laptop, k))).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ])
  })
})

describe('pendingInPeriod', () => {
  it('lists occurrences due in the period that are not added, clamping short months', () => {
    const txs = [added(laptop, 0)]
    const feb = pendingInPeriod([laptop], txs, month('02'))
    expect(feb.map((p) => [p.occurrence, p.due, p.overdue])).toEqual([[1, '2027-02-28', false]])
  })

  it('keeps overdue occurrences from earlier months until they are added', () => {
    const txs = [added(laptop, 0), added(rent, 0)]
    const mar = pendingInPeriod([laptop, rent], txs, month('03', '31'))
    expect(mar.map((p) => [p.plan.name, p.occurrence, p.due, p.overdue])).toEqual([
      ['Rent', 1, '2027-02-05', true],
      ['Laptop', 1, '2027-02-28', true],
      ['Rent', 2, '2027-03-05', false],
      ['Laptop', 2, '2027-03-31', false],
    ])
    const later = [...txs, added(laptop, 1), added(rent, 1, '2027-03-01')]
    expect(
      pendingInPeriod([laptop, rent], later, month('03', '31')).map((p) => p.occurrence),
    ).toEqual([2, 2])
  })

  it('shows nothing after the last installment, for a stopped plan or another wallet', () => {
    const all = [0, 1, 2].map((k) => added(laptop, k))
    expect(pendingInPeriod([laptop], all, month('06', '30'))).toEqual([])
    expect(pendingInPeriod([{ ...rent, cancelled: true }], [], month('03', '31'))).toEqual([])
    expect(pendingInPeriod([{ ...rent, walletId: 'w2' }], [], month('03', '31'))).toEqual([])
  })
})

describe('plan state', () => {
  it('knows the remaining installments and whether a plan is running', () => {
    const txs = [added(laptop, 0), added(laptop, 2)]
    expect(remainingInstallments(laptop, txs)).toEqual([1])
    expect(isActive(laptop, txs)).toBe(true)
    expect(isActive(laptop, [...txs, added(laptop, 1)])).toBe(false)
    expect(isActive(rent, [])).toBe(true)
    expect(isActive({ ...rent, cancelled: true }, [])).toBe(false)
    expect(remainingInstallments(rent, [])).toEqual([])
  })
})
