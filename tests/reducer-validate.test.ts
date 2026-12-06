import { describe, expect, it } from 'vitest'
import { parseAppData } from '../src/shared/validate'
import { initialData, reducer } from '../src/renderer/src/state/reducer'
import type { AppData } from '../src/shared/types'

function seeded(): AppData {
  let s = initialData()
  s = reducer(s, { type: 'wallet/add', wallet: { id: 'w1', name: 'Main', createdAt: 'x' } })
  s = reducer(s, {
    type: 'period/add',
    period: { id: 'p1', walletId: 'w1', name: 'Nov', start: '2026-11-01', end: '2026-11-30' },
  })
  s = reducer(s, {
    type: 'tx/add',
    tx: {
      id: 't1',
      walletId: 'w1',
      name: 'Lunch',
      description: '',
      categoryId: s.categories[0]!.id,
      type: 'out',
      amount: 2500,
      date: '2026-11-03',
    },
  })
  return s
}

describe('reducer', () => {
  it('keeps a category that movements still use', () => {
    const s = seeded()
    const used = s.categories[0]!.id
    expect(reducer(s, { type: 'category/delete', id: used }).categories).toHaveLength(
      s.categories.length,
    )
    const unused = s.categories[1]!.id
    expect(reducer(s, { type: 'category/delete', id: unused }).categories).toHaveLength(
      s.categories.length - 1,
    )
  })

  it('deleting a wallet removes its periods and movements', () => {
    const s = reducer(seeded(), { type: 'wallet/delete', id: 'w1' })
    expect(s.wallets).toEqual([])
    expect(s.periods).toEqual([])
    expect(s.transactions).toEqual([])
  })

  it('deleting a period keeps the movements', () => {
    const s = reducer(seeded(), { type: 'period/delete', id: 'p1' })
    expect(s.periods).toEqual([])
    expect(s.transactions).toHaveLength(1)
  })
})

describe('parseAppData', () => {
  it('accepts valid data and round-trips it', () => {
    const s = seeded()
    expect(parseAppData(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })

  it.each<[string, (d: AppData) => unknown]>([
    ['wrong version', (d) => ({ ...d, version: 2 })],
    ['bad currency', (d) => ({ ...d, settings: { ...d.settings, currency: 'XX1' } })],
    ['bad theme', (d) => ({ ...d, settings: { ...d.settings, theme: 'blue' } })],
    [
      'period ending before it opens',
      (d) => ({ ...d, periods: [{ ...d.periods[0], end: '2026-10-01' }] }),
    ],
    [
      'impossible date',
      (d) => ({ ...d, transactions: [{ ...d.transactions[0], date: '2026-02-30' }] }),
    ],
    ['fractional cents', (d) => ({ ...d, transactions: [{ ...d.transactions[0], amount: 1.5 }] })],
    ['negative amount', (d) => ({ ...d, transactions: [{ ...d.transactions[0], amount: -5 }] })],
    ['bad flow type', (d) => ({ ...d, transactions: [{ ...d.transactions[0], type: 'x' }] })],
    ['color slot out of range', (d) => ({ ...d, categories: [{ ...d.categories[0], color: 99 }] })],
    ['missing list', (d) => ({ ...d, wallets: undefined })],
    [
      'movement of an unknown wallet',
      (d) => ({ ...d, transactions: [{ ...d.transactions[0], walletId: 'nope' }] }),
    ],
    [
      'movement of an unknown category',
      (d) => ({ ...d, transactions: [{ ...d.transactions[0], categoryId: 'nope' }] }),
    ],
    [
      'period of an unknown wallet',
      (d) => ({ ...d, periods: [{ ...d.periods[0], walletId: 'nope' }] }),
    ],
    [
      'duplicate movement ids',
      (d) => ({ ...d, transactions: [d.transactions[0], d.transactions[0]] }),
    ],
    ['duplicate category ids', (d) => ({ ...d, categories: [d.categories[0], d.categories[0]] })],
    [
      'overlapping periods in a wallet',
      (d) => ({
        ...d,
        periods: [
          d.periods[0],
          { ...d.periods[0], id: 'p2', start: '2026-11-30', end: '2026-12-31' },
        ],
      }),
    ],
  ])('rejects %s', (_, mutate) => {
    expect(parseAppData(mutate(seeded()))).toBeNull()
  })

  it('accepts touching periods and the same dates in different wallets', () => {
    const d = seeded()
    const next = {
      ...d,
      wallets: [...d.wallets, { id: 'w2', name: 'Other', createdAt: 'x' }],
      periods: [
        ...d.periods,
        { id: 'p2', walletId: 'w1', name: 'Dec', start: '2026-12-01', end: '2026-12-31' },
        { id: 'p3', walletId: 'w2', name: 'Nov', start: '2026-11-01', end: '2026-11-30' },
      ],
    }
    expect(parseAppData(next)).not.toBeNull()
  })

  it('drops unknown fields', () => {
    const d = seeded()
    const dirty = { ...d, wallets: [{ ...d.wallets[0], extra: '<script>' }] }
    expect(parseAppData(dirty)?.wallets[0]).toEqual(d.wallets[0])
  })

  it('rejects non-objects', () => {
    expect(parseAppData(null)).toBeNull()
    expect(parseAppData([])).toBeNull()
    expect(parseAppData('x')).toBeNull()
  })
})
