import { describe, expect, it } from 'vitest'
import { chromiumLang, isLanguagePref, resolveLanguage } from '../src/shared/language'
import { parseAppData } from '../src/shared/validate'
import { initialData } from '../src/renderer/src/state/reducer'
import { monthLabel, periodName } from '../src/renderer/src/lib/dates'
import { calendarNeedsRestart, formatLocaleFor } from '../src/renderer/src/i18n'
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
  it('resolves the system setting from the OS language', () => {
    expect(resolveLanguage('system', 'pt-BR')).toBe('pt-BR')
    expect(resolveLanguage('system', 'pt-PT')).toBe('pt-BR')
    expect(resolveLanguage('system', 'de-DE')).toBe('en')
    expect(resolveLanguage('system', undefined)).toBe('en')
    expect(resolveLanguage('en', 'pt-BR')).toBe('en')
    expect(resolveLanguage('pt-BR', 'en-US')).toBe('pt-BR')
  })

  it('maps a fixed language to the Chromium locale the calendar follows', () => {
    expect(chromiumLang('pt-BR')).toBe('pt-BR')
    expect(chromiumLang('en')).toBe('en-US')
    expect(chromiumLang('system')).toBeUndefined()
    expect(isLanguagePref('fr')).toBe(false)
  })

  it('formats numbers and dates with the locale the calendar uses', () => {
    const launch = { language: 'system' as const, locale: 'en-GB', systemLanguage: 'pt-BR' }
    expect(formatLocaleFor('pt-BR', launch)).toBe('pt-BR')
    expect(formatLocaleFor('en', launch)).toBe('en-US')
    expect(formatLocaleFor('system', launch)).toBe('en-GB')
    // Switched back to the system language before restarting: Chromium still runs in pt-BR.
    expect(formatLocaleFor('system', { ...launch, language: 'pt-BR', locale: 'pt-BR' })).toBe(
      'pt-BR',
    )
  })

  it('asks for a restart only when the calendar locale would change', () => {
    const onSystemPt = { language: 'system' as const, locale: 'pt-BR', systemLanguage: 'pt-BR' }
    expect(calendarNeedsRestart('pt-BR', onSystemPt)).toBe(false)
    expect(calendarNeedsRestart('en', onSystemPt)).toBe(true)
    expect(calendarNeedsRestart('system', onSystemPt)).toBe(false)
    const onEn = { language: 'en' as const, locale: 'en-US', systemLanguage: 'pt-BR' }
    expect(calendarNeedsRestart('system', onEn)).toBe(true)
    expect(calendarNeedsRestart('en', onEn)).toBe(false)
  })

  it('reads files saved before the language setting existed', () => {
    const data = initialData() as unknown as { settings: Record<string, unknown> }
    delete data.settings['language']
    expect(parseAppData(data)?.settings.language).toBe('system')
    data.settings['language'] = 'xx'
    expect(parseAppData(data)?.settings.language).toBe('system')
    data.settings['language'] = 'pt-BR'
    expect(parseAppData(data)?.settings.language).toBe('pt-BR')
  })

  it('names the starter categories in the first-run language', () => {
    expect(initialData('pt-BR').categories.map((c) => c.name)).toContain('Alimentação')
    expect(initialData('en').categories.map((c) => c.name)).toContain('Food')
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
