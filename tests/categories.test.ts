import { describe, expect, it } from 'vitest'
import { localizeCategories } from '../src/renderer/src/lib/categories'
import {
  categoryColor,
  NO_CATEGORY_COLOR,
  normalizeHex,
  PALETTE,
  seriesColor,
} from '../src/renderer/src/lib/palette'
import { initialData, reducer } from '../src/renderer/src/state/reducer'
import type { Category } from '../src/shared/types'

const names = (cs: Category[]) => cs.map((c) => c.name)

describe('localizeCategories', () => {
  it('names the starter categories in the current language', () => {
    const { categories } = initialData('en')
    expect(names(localizeCategories(categories, 'pt-BR'))).toEqual([
      'Alimentação',
      'Contas',
      'Despesas',
      'Transporte',
      'Lazer',
      'Salário',
      'Outros',
    ])
    expect(localizeCategories(categories, 'en')).toEqual(categories)
  })

  it('gives files saved before 0.3.0 their keys, from a name in any language', () => {
    const legacy: Category[] = [
      { id: 'a', name: 'Alimentação', color: 0 },
      { id: 'b', name: 'bills ', color: 1 },
      { id: 'c', name: 'Gym', color: 2 },
    ]
    const out = localizeCategories(legacy, 'en')
    expect(out).toEqual([
      { id: 'a', name: 'Food', color: 0, key: 'food' },
      { id: 'b', name: 'Bills', color: 1, key: 'bills' },
      { id: 'c', name: 'Gym', color: 2 },
    ])
  })

  it('gives each key to one category only', () => {
    const legacy: Category[] = [
      { id: 'a', name: 'Food', color: 0 },
      { id: 'b', name: 'Alimentação', color: 1 },
    ]
    const out = localizeCategories(legacy, 'en')
    expect(out[0]).toEqual({ id: 'a', name: 'Food', color: 0, key: 'food' })
    expect(out[1]).toEqual({ id: 'b', name: 'Alimentação', color: 1 })
  })

  it('keeps the old name when the translation is already used by another category', () => {
    const cats: Category[] = [
      { id: 'a', name: 'Leisure', color: 0, key: 'leisure' },
      { id: 'b', name: 'lazer', color: 1 },
    ]
    expect(names(localizeCategories(cats, 'pt-BR'))).toEqual(['Leisure', 'lazer'])
  })
})

describe('category names in the reducer', () => {
  it('follow the language of loaded data and language changes', () => {
    const en = initialData('en')
    const loaded = reducer(en, {
      type: 'replace',
      data: { ...en, settings: { ...en.settings, language: 'pt-BR' } },
    })
    expect(loaded.categories[0]!.name).toBe('Alimentação')
    const back = reducer(loaded, { type: 'settings/update', patch: { language: 'en' } })
    expect(back.categories[0]!.name).toBe('Food')
  })

  it('keep a renamed starter category as the user named it, in every language', () => {
    const s = initialData('en')
    const food = s.categories[0]!
    const renamed = reducer(s, { type: 'category/update', category: { ...food, name: 'Meals' } })
    expect(renamed.categories[0]).toEqual({ id: food.id, name: 'Meals', color: food.color })
    const pt = reducer(renamed, { type: 'settings/update', patch: { language: 'pt-BR' } })
    expect(pt.categories[0]!.name).toBe('Meals')
  })

  it('keep the key when only the color changes', () => {
    const s = initialData('en')
    const food = s.categories[0]!
    const next = reducer(s, { type: 'category/update', category: { ...food, color: 5 } })
    expect(next.categories[0]).toEqual({ ...food, color: 5 })
  })
})

describe('category colors', () => {
  it('reads a hex code in the short or long form, with or without #', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc')
    expect(normalizeHex('1a2b3c')).toBe('#1a2b3c')
    expect(normalizeHex('  #1A2B3C ')).toBe('#1a2b3c')
    expect(normalizeHex('#12345')).toBeNull()
    expect(normalizeHex('blue')).toBeNull()
  })

  it('draws a category with its custom color in both themes, its palette slot, or gray for none', () => {
    expect(categoryColor({ color: 2, customColor: '#123456' }, 'light')).toBe('#123456')
    expect(categoryColor({ color: 2, customColor: '#123456' }, 'dark')).toBe('#123456')
    expect(categoryColor({ color: 2 }, 'dark')).toBe(seriesColor(2, 'dark'))
    // No category: a neutral gray, apart from every palette color.
    expect(categoryColor(undefined, 'light')).toBe(NO_CATEGORY_COLOR.light)
    expect(PALETTE.light).not.toContain(NO_CATEGORY_COLOR.light)
    expect(PALETTE.dark).not.toContain(NO_CATEGORY_COLOR.dark)
  })
})
