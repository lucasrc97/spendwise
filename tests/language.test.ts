import { describe, expect, it } from 'vitest'
import { chromiumLang, DEFAULT_LANGUAGE, isLanguage } from '../src/shared/language'
import { parseAppData } from '../src/shared/validate'
import { initialData } from '../src/renderer/src/state/reducer'
import { monthLabel, periodName } from '../src/renderer/src/lib/dates'
import { MESSAGES } from '../src/renderer/src/i18n/messages'

/** Lists every key path, with arrays as their length, to compare two message trees. */
function shape(v: unknown, path = ''): string[] {
  if (Array.isArray(v)) return [`${path}[${v.length}]`]
  if (typeof v === 'function') return [`${path}()${v.length}`]
  if (v && typeof v === 'object') {
    return Object.entries(v).flatMap(([k, x]) => shape(x, `${path}.${k}`))
  }
  return [path]
}

describe('language', () => {
  it('maps each language to the Chromium locale the calendar follows', () => {
    expect(chromiumLang('pt-BR')).toBe('pt-BR')
    expect(chromiumLang('en')).toBe('en-US')
    expect(isLanguage('system')).toBe(false)
    expect(isLanguage('fr')).toBe(false)
    expect(DEFAULT_LANGUAGE).toBe('en')
  })

  it('reads English for files without a valid language', () => {
    const data = initialData() as unknown as { settings: Record<string, unknown> }
    delete data.settings['language']
    expect(parseAppData(data)?.settings.language).toBe('en')
    data.settings['language'] = 'system'
    expect(parseAppData(data)?.settings.language).toBe('en')
    data.settings['language'] = 'xx'
    expect(parseAppData(data)?.settings.language).toBe('en')
    data.settings['language'] = 'pt-BR'
    expect(parseAppData(data)?.settings.language).toBe('pt-BR')
  })

  it('starts in English', () => {
    const data = initialData()
    expect(data.settings.language).toBe('en')
    expect(data.categories.map((c) => c.name)).toContain('Food')
    expect(initialData('pt-BR').categories.map((c) => c.name)).toContain('Alimentação')
  })

  it('capitalizes month names in period labels', () => {
    expect(monthLabel('2026-12-15', 'pt-BR')).toBe('Dezembro de 2026')
    expect(monthLabel('2026-12-15', 'en-US')).toBe('December 2026')
  })

  it('shows an unnamed period by its month in the current language', () => {
    const p = { name: '', start: '2026-12-01' }
    expect(periodName(p, 'pt-BR')).toBe('Dezembro de 2026')
    expect(periodName(p, 'en-US')).toBe('December 2026')
    expect(periodName({ ...p, name: 'Viagem' }, 'en-US')).toBe('Viagem')
  })

  it('has the same keys, list sizes and function arities in every language', () => {
    const reference = shape(MESSAGES.en)
    for (const messages of Object.values(MESSAGES)) expect(shape(messages)).toEqual(reference)
  })
})
