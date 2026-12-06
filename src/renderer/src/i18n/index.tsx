import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import type { Language } from '@shared/types'
import { chromiumLang } from '@shared/language'
import { setLocale } from '../lib/locale'
import { MESSAGES, type Messages } from './messages'

interface I18nValue {
  lang: Language
  t: Messages
}

const I18nContext = createContext<I18nValue>({ lang: 'en', t: MESSAGES.en })

export function I18nProvider({ lang, children }: { lang: Language; children: ReactNode }) {
  // Numbers and dates use the same locale as the native calendar. Set while rendering,
  // before the children format anything.
  setLocale(chromiumLang(lang))
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const value = useMemo(() => ({ lang, t: MESSAGES[lang] }), [lang])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = (): I18nValue => useContext(I18nContext)
