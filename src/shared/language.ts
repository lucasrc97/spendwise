import type { Language, LanguagePref } from './types'

export const LANGUAGES: readonly Language[] = ['en', 'pt-BR']

export function isLanguagePref(v: unknown): v is LanguagePref {
  return v === 'system' || (LANGUAGES as readonly unknown[]).includes(v)
}

/** The language to show: the chosen one, or Portuguese when the OS language is Portuguese. */
export function resolveLanguage(pref: LanguagePref, systemLanguage?: string): Language {
  if (pref !== 'system') return pref
  return systemLanguage?.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en'
}

/**
 * The Chromium `--lang` value for a language setting. The native date picker takes its
 * day/month order and month names from it. Undefined keeps Chromium's default (the OS).
 */
export function chromiumLang(pref: LanguagePref): string | undefined {
  if (pref === 'en') return 'en-US'
  if (pref === 'pt-BR') return 'pt-BR'
  return undefined
}
