import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import type { Language, LanguagePref, LaunchInfo } from '@shared/types'
import { chromiumLang, resolveLanguage } from '@shared/language'
import { setLocale } from '../lib/locale'
import { MESSAGES, type Messages } from './messages'

/** The OS display language: from Electron, or the browser outside it. */
export function systemLanguageOf(launch?: LaunchInfo): string | undefined {
  return (
    launch?.systemLanguage ?? (typeof navigator !== 'undefined' ? navigator.language : undefined)
  )
}

/**
 * The locale for numbers and dates. It matches the one the native calendar uses, so a
 * date reads the same in the picker and in the lists (after a restart, when it changed).
 */
export function formatLocaleFor(pref: LanguagePref, launch?: LaunchInfo): string | undefined {
  const fixed = chromiumLang(pref)
  if (fixed) return fixed
  return launch?.language === 'system' ? launch.locale : systemLanguageOf(launch)
}

/**
 * The native calendar keeps the locale Chromium started with. A restart helps only when
 * the setting asks for a different one ("System" after a fixed language is unknown, so yes).
 */
export function calendarNeedsRestart(language: LanguagePref, launch: LaunchInfo): boolean {
  const wanted = chromiumLang(language)
  if (!wanted) return launch.language !== 'system'
  return wanted.toLowerCase() !== launch.locale.toLowerCase()
}

interface I18nValue {
  lang: Language
  t: Messages
}

const I18nContext = createContext<I18nValue>({ lang: 'en', t: MESSAGES.en })

export function I18nProvider({
  pref,
  launch,
  children,
}: {
  pref: LanguagePref
  launch?: LaunchInfo
  children: ReactNode
}) {
  const lang = resolveLanguage(pref, systemLanguageOf(launch))
  // Set while rendering, before the children format anything with the new locale.
  setLocale(formatLocaleFor(pref, launch))
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const value = useMemo(() => ({ lang, t: MESSAGES[lang] }), [lang])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = (): I18nValue => useContext(I18nContext)
