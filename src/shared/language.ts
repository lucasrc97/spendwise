import type { Language } from './types'

export const LANGUAGES: readonly Language[] = ['en', 'pt-BR']

/** Used on first run, and for files saved before the setting existed. */
export const DEFAULT_LANGUAGE: Language = 'en'

export function isLanguage(v: unknown): v is Language {
  return (LANGUAGES as readonly unknown[]).includes(v)
}

/**
 * The Chromium `--lang` value, and the locale for numbers and dates. The native date
 * picker takes its day/month order and month names from it.
 */
export function chromiumLang(lang: Language): string {
  return lang === 'pt-BR' ? 'pt-BR' : 'en-US'
}
