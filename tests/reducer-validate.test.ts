import { describe, expect, it } from 'vitest'
import { parseAppData } from '../src/shared/validate'
import { findSaved, initialData, isCategoryUsed, reducer } from '../src/renderer/src/state/reducer'
import type { AppData, Plan, SavedExpense, Transaction } from '../src/shared/types'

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

  it('moves the items of a deleted category to the chosen one', () => {
    let s = seeded()
    const [used, target, third] = s.categories
    s = reducer(s, {
      type: 'saved/upsert',
      saved: { id: 's1', name: 'Snack', description: '', categoryId: used!.id, type: 'out' },
    })
    s = reducer(s, {
      type: 'plan/add',
      plan: {
        id: 'pl1',
        walletId: 'w1',
        name: 'Gym',
        description: '',
        categoryId: used!.id,
        type: 'out',
        kind: 'repeat',
        amount: 9000,
        start: '2026-11-05',
      },
      first: {
        id: 't2',
        walletId: 'w1',
        name: 'Gym',
        description: '',
        categoryId: used!.id,
        type: 'out',
        amount: 9000,
        date: '2026-11-05',
        planId: 'pl1',
        occurrence: 0,
      },
    })
    // Without a valid target nothing changes.
    expect(reducer(s, { type: 'category/delete', id: used!.id, moveTo: used!.id })).toBe(s)
    expect(reducer(s, { type: 'category/delete', id: used!.id, moveTo: 'nope' })).toBe(s)
    const next = reducer(s, { type: 'category/delete', id: used!.id, moveTo: target!.id })
    expect(next.categories.map((c) => c.id)).not.toContain(used!.id)
    expect(next.transactions.every((t) => t.categoryId === target!.id)).toBe(true)
    expect(next.savedExpenses[0]!.categoryId).toBe(target!.id)
    expect(next.plans[0]!.categoryId).toBe(target!.id)
    // Other categories are untouched, and the result is still valid data.
    expect(next.categories).toContainEqual(third)
    expect(parseAppData(next)).not.toBeNull()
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

describe('saved movements', () => {
  const lunch = (over: Partial<SavedExpense> = {}): SavedExpense => ({
    id: 's1',
    name: 'Lunch',
    description: 'Office',
    categoryId: 'x',
    type: 'out',
    amount: 2500,
    ...over,
  })

  it('adds one, and replaces the one with the same name (case ignored)', () => {
    const base = seeded()
    const cat = base.categories[1]!.id
    let s = reducer(base, { type: 'saved/upsert', saved: lunch({ categoryId: cat }) })
    s = reducer(s, {
      type: 'saved/upsert',
      saved: lunch({ id: 's2', name: ' lunch', amount: 3000, categoryId: cat }),
    })
    expect(s.savedExpenses).toEqual([lunch({ name: ' lunch', amount: 3000, categoryId: cat })])
    expect(findSaved(s, 'LUNCH')?.id).toBe('s1')
    s = reducer(s, { type: 'saved/delete', id: 's1' })
    expect(s.savedExpenses).toEqual([])
  })

  it('keeps a category that a saved movement uses', () => {
    const base = seeded()
    const cat = base.categories[1]!.id
    const s = reducer(base, { type: 'saved/upsert', saved: lunch({ categoryId: cat }) })
    expect(isCategoryUsed(s, cat)).toBe(true)
    expect(reducer(s, { type: 'category/delete', id: cat }).categories).toHaveLength(
      s.categories.length,
    )
  })

  it('loads files without saved movements, from before 0.3.0', () => {
    const old = JSON.parse(JSON.stringify(seeded()))
    delete old.savedExpenses
    expect(parseAppData(old)?.savedExpenses).toEqual([])
  })

  it('round-trips saved movements and category keys', () => {
    const base = seeded()
    const s = reducer(base, {
      type: 'saved/upsert',
      saved: lunch({ categoryId: base.categories[1]!.id }),
    })
    expect(parseAppData(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(s.categories[0]!.key).toBe('food')
  })

  it('accepts saved movements with only a name and a type, and stores no empty keys', () => {
    const s = reducer(seeded(), {
      type: 'saved/upsert',
      saved: { id: 's1', name: 'Gift', description: '', type: 'out' },
    })
    const parsed = parseAppData(JSON.parse(JSON.stringify(s)))
    expect(parsed?.savedExpenses).toEqual([
      { id: 's1', name: 'Gift', description: '', type: 'out' },
    ])
    expect(Object.keys(parsed!.savedExpenses[0]!)).toEqual(['id', 'name', 'description', 'type'])
  })

  it('round-trips installments and updates a saved movement by id', () => {
    const base = seeded()
    const cat = base.categories[1]!.id
    let s = reducer(base, {
      type: 'saved/upsert',
      saved: lunch({ categoryId: cat, installments: 10 }),
    })
    expect(parseAppData(JSON.parse(JSON.stringify(s)))).toEqual(s)
    s = reducer(s, {
      type: 'saved/update',
      saved: { id: 's1', name: 'Laptop', description: '', type: 'out', installments: 3 },
    })
    expect(s.savedExpenses).toEqual([
      { id: 's1', name: 'Laptop', description: '', type: 'out', installments: 3 },
    ])
  })

  it('adds several movements at once', () => {
    const base = seeded()
    const tx = base.transactions[0]!
    const s = reducer(base, {
      type: 'tx/addMany',
      txs: [
        { ...tx, id: 'a', name: 'TV (1/2)' },
        { ...tx, id: 'b', name: 'TV (2/2)' },
      ],
    })
    expect(s.transactions.map((t) => t.id)).toEqual(['t1', 'a', 'b'])
  })

  it('drops an unknown category key and keeps the category', () => {
    const s = seeded()
    const raw = JSON.parse(JSON.stringify(s))
    raw.categories[0].key = 'future'
    expect(parseAppData(raw)?.categories[0]).toEqual({
      id: s.categories[0]!.id,
      name: s.categories[0]!.name,
      color: s.categories[0]!.color,
    })
  })

  it.each([
    ['not a list', (d: AppData) => ({ ...d, savedExpenses: {} })],
    ['missing category', (d: AppData) => ({ ...d, savedExpenses: [lunch()] })],
    [
      'zero amount',
      (d: AppData, c: string) => ({ ...d, savedExpenses: [lunch({ categoryId: c, amount: 0 })] }),
    ],
    [
      'blank name',
      (d: AppData, c: string) => ({ ...d, savedExpenses: [lunch({ categoryId: c, name: '  ' })] }),
    ],
    [
      'bad type',
      (d: AppData, c: string) => ({
        ...d,
        savedExpenses: [{ ...lunch({ categoryId: c }), type: 'x' }],
      }),
    ],
    [
      'one installment',
      (d: AppData, c: string) => ({
        ...d,
        savedExpenses: [lunch({ categoryId: c, installments: 1 })],
      }),
    ],
    [
      'too many installments',
      (d: AppData, c: string) => ({
        ...d,
        savedExpenses: [lunch({ categoryId: c, installments: 121 })],
      }),
    ],
    [
      'fractional installments',
      (d: AppData, c: string) => ({
        ...d,
        savedExpenses: [lunch({ categoryId: c, installments: 2.5 })],
      }),
    ],
    [
      'duplicate names',
      (d: AppData, c: string) => ({
        ...d,
        savedExpenses: [
          lunch({ categoryId: c }),
          lunch({ id: 's2', name: 'LUNCH', categoryId: c }),
        ],
      }),
    ],
    [
      'duplicate ids',
      (d: AppData, c: string) => ({
        ...d,
        savedExpenses: [lunch({ categoryId: c }), lunch({ name: 'Dinner', categoryId: c })],
      }),
    ],
  ])('rejects saved movements with %s', (_, make) => {
    const s = seeded()
    expect(parseAppData(JSON.parse(JSON.stringify(make(s, s.categories[1]!.id))))).toBeNull()
  })
})

describe('plans', () => {
  function withPlan(): AppData {
    const base = seeded()
    const plan: Plan = {
      id: 'pl1',
      walletId: 'w1',
      name: 'TV',
      description: '',
      categoryId: base.categories[1]!.id,
      type: 'out',
      kind: 'installments',
      amount: 90000,
      count: 3,
      start: '2026-11-10',
    }
    const first: Transaction = {
      id: 'tv0',
      walletId: 'w1',
      name: 'TV (1/3)',
      description: '',
      categoryId: plan.categoryId,
      type: 'out',
      amount: 30000,
      date: '2026-11-10',
      planId: 'pl1',
      occurrence: 0,
    }
    return reducer(base, { type: 'plan/add', plan, first })
  }

  it('adds a plan with its first movement, stops it, and keeps its category', () => {
    let s = withPlan()
    expect(s.plans).toHaveLength(1)
    expect(s.transactions.at(-1)?.planId).toBe('pl1')
    expect(isCategoryUsed(s, s.plans[0]!.categoryId)).toBe(true)
    s = reducer(s, { type: 'plan/cancel', id: 'pl1' })
    expect(s.plans[0]!.cancelled).toBe(true)
    expect(reducer(s, { type: 'wallet/delete', id: 'w1' }).plans).toEqual([])
  })

  it('round-trips plans and loads files without them', () => {
    const s = reducer(withPlan(), { type: 'plan/cancel', id: 'pl1' })
    expect(parseAppData(JSON.parse(JSON.stringify(s)))).toEqual(s)
    const old = JSON.parse(JSON.stringify(seeded()))
    delete old.plans
    expect(parseAppData(old)?.plans).toEqual([])
  })

  it.each([
    ['plans not a list', (d: AppData) => ({ ...d, plans: {} })],
    ['repeat with a count', (d: AppData) => ({ ...d, plans: [{ ...d.plans[0], kind: 'repeat' }] })],
    [
      'installments without a count',
      (d: AppData) => ({ ...d, plans: [{ ...d.plans[0], count: undefined }] }),
    ],
    [
      'an amount below one cent each',
      (d: AppData) => ({ ...d, plans: [{ ...d.plans[0], amount: 2 }] }),
    ],
    ['an unknown kind', (d: AppData) => ({ ...d, plans: [{ ...d.plans[0], kind: 'weekly' }] })],
    ['a missing wallet', (d: AppData) => ({ ...d, plans: [{ ...d.plans[0], walletId: 'nope' }] })],
    [
      'a movement with an occurrence but no plan',
      (d: AppData) => ({
        ...d,
        transactions: d.transactions.map((t) => (t.planId ? { ...t, planId: undefined } : t)),
      }),
    ],
    [
      'a movement for an unknown plan',
      (d: AppData) => ({
        ...d,
        transactions: d.transactions.map((t) => (t.planId ? { ...t, planId: 'zz' } : t)),
      }),
    ],
    [
      'an occurrence past the last installment',
      (d: AppData) => ({
        ...d,
        transactions: d.transactions.map((t) => (t.planId ? { ...t, occurrence: 3 } : t)),
      }),
    ],
    [
      'the same occurrence twice',
      (d: AppData) => ({
        ...d,
        transactions: [...d.transactions, { ...d.transactions.at(-1)!, id: 'dup' }],
      }),
    ],
  ])('rejects %s', (_, make) => {
    expect(parseAppData(JSON.parse(JSON.stringify(make(withPlan()))))).toBeNull()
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
