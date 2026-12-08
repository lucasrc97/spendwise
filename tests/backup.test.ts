// @vitest-environment node
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type {
  AppData,
  Category,
  Period,
  Plan,
  SavedExpense,
  Settings,
  Transaction,
  Wallet,
} from '../src/shared/types'
import { parseAppData } from '../src/shared/validate'
import { createStore, readJsonFile, writeJsonAtomic } from '../src/main/storage'

/*
 * Saving, exporting and importing all go through parseAppData, which rebuilds each record
 * field by field. Each fixture below `satisfies Required<...>`: a field added to a type
 * fails the type check here until it is added to the fixture, and then the round trips
 * fail until parseAppData keeps it. So nothing the app stores can be dropped silently.
 */
const settings = { currency: 'BRL', theme: 'dark', language: 'pt-BR' } satisfies Required<Settings>

const food = {
  id: 'c1',
  name: 'Alimentação',
  key: 'food',
  color: 0,
  customColor: '#1a2b3c',
  description: 'Mercado, padaria\ne delivery',
} satisfies Required<Category>

const wallet = {
  id: 'w1',
  name: 'Pessoal',
  createdAt: '2026-01-01T00:00:00.000Z',
} satisfies Required<Wallet>

const period = {
  id: 'p1',
  walletId: 'w1',
  name: 'Dezembro',
  start: '2026-12-01',
  end: '2026-12-31',
} satisfies Required<Period>

const installments = {
  id: 'plan1',
  walletId: 'w1',
  name: 'Notebook',
  description: 'Loja',
  categoryId: 'c2',
  type: 'out',
  kind: 'installments',
  amount: 300000,
  count: 3,
  start: '2026-12-05',
  cancelled: true,
} satisfies Required<Plan>

const fromPlan = {
  id: 't2',
  walletId: 'w1',
  name: 'Notebook (1/3)',
  description: 'Loja',
  categoryId: 'c2',
  type: 'out',
  amount: 100000,
  date: '2026-12-05',
  planId: 'plan1',
  occurrence: 0,
} satisfies Required<Transaction>

const saved = {
  id: 's1',
  name: 'Aluguel',
  description: 'Apto',
  categoryId: 'c1',
  type: 'out',
  amount: 120000,
  installments: 12,
} satisfies Required<SavedExpense>

/** Every field of every record set, plus records that leave the optional ones out. */
const full: AppData = {
  version: 1,
  settings,
  categories: [food, { id: 'c2', name: 'Casa', color: 7 }],
  wallets: [wallet, { id: 'w2', name: 'Empresa', createdAt: '2026-02-01T00:00:00.000Z' }],
  periods: [
    period,
    { id: 'p0', walletId: 'w1', name: '', start: '2026-11-01', end: '2026-11-30' },
    { id: 'p2', walletId: 'w2', name: 'Dez', start: '2026-12-01', end: '2026-12-31' },
  ],
  transactions: [
    {
      id: 't1',
      walletId: 'w1',
      name: 'Mercado',
      description: '',
      categoryId: 'c1',
      type: 'out',
      amount: 15000,
      date: '2026-12-02',
    },
    fromPlan,
    {
      id: 't3',
      walletId: 'w2',
      name: 'Salário',
      description: '',
      categoryId: 'c2',
      type: 'in',
      amount: 500000,
      date: '2026-12-05',
    },
    // Imported from a bank statement: no category yet.
    {
      id: 't4',
      walletId: 'w1',
      name: 'Padaria',
      description: '',
      type: 'out',
      amount: 1230,
      date: '2026-12-03',
    },
  ],
  savedExpenses: [saved, { id: 's2', name: 'Café', description: '', type: 'in' }],
  plans: [
    installments,
    {
      id: 'plan2',
      walletId: 'w2',
      name: 'Internet',
      description: '',
      categoryId: 'c1',
      type: 'out',
      kind: 'repeat',
      amount: 9990,
      start: '2026-12-10',
    },
  ],
}

const viaJson = (data: unknown) => JSON.parse(JSON.stringify(data)) as unknown
const tempDir = () => mkdtemp(join(tmpdir(), 'spendwise-backup-'))

describe('saving, exporting and importing keep everything', () => {
  it('keeps every field of every record through validation', () => {
    expect(parseAppData(viaJson(full))).toEqual(full)
  })

  it('leaves unset optional fields out instead of storing them empty', () => {
    const data = parseAppData(viaJson(full))!
    expect(Object.keys(data.categories[1]!)).toEqual(['id', 'name', 'color'])
    expect(Object.keys(data.savedExpenses[1]!).sort()).toEqual(
      ['description', 'id', 'name', 'type'].sort(),
    )
    expect(data.plans[1]).not.toHaveProperty('count')
    expect(data.plans[1]).not.toHaveProperty('cancelled')
    expect(data.transactions[0]).not.toHaveProperty('planId')
    expect(data.transactions[3]).not.toHaveProperty('categoryId')
  })

  it('keeps everything in the data file across a save and a load', async () => {
    const store = createStore(await tempDir())
    await store.save(full)
    expect(await store.load()).toEqual({ data: full })
  })

  it('imports exactly what was exported', async () => {
    // The export and import handlers: validate, write the file; read it, validate.
    const file = join(await tempDir(), 'spendwise-backup.json')
    await writeJsonAtomic(file, parseAppData(full)!)
    expect(parseAppData(await readJsonFile(file))).toEqual(full)
  })

  it('still imports a 0.4.0 backup, whose categories have no color or description of their own', () => {
    const old = viaJson(full) as { categories: Record<string, unknown>[] }
    delete old.categories[0]!.customColor
    delete old.categories[0]!.description
    const data = parseAppData(old)!
    expect(data.categories[0]).toEqual({ id: 'c1', name: 'Alimentação', key: 'food', color: 0 })
  })

  it('refuses a category with a bad custom color (and lowercases a good one) or a description that is too long', () => {
    const bad = (patch: Record<string, unknown>) => {
      const v = viaJson(full) as { categories: Record<string, unknown>[] }
      Object.assign(v.categories[0]!, patch)
      return parseAppData(v)
    }
    expect(bad({ customColor: 'red' })).toBeNull()
    expect(bad({ customColor: '#abc' })).toBeNull()
    expect(bad({ customColor: '#ABCDEF' })?.categories[0]?.customColor).toBe('#abcdef')
    expect(bad({ description: 'x'.repeat(501) })).toBeNull()
    expect(bad({ description: 'x'.repeat(500) })).not.toBeNull()
  })
})
