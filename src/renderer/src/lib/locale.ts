let current: string | undefined

/**
 * The locale used for numbers and dates: the OS regional format reported by
 * Electron, which can differ from the display language. Undefined means the
 * browser default.
 */
export function setLocale(locale: string | undefined): void {
  if (!locale) return
  try {
    current = Intl.getCanonicalLocales(locale)[0]
  } catch {
    current = undefined
  }
}

export const getLocale = (): string | undefined => current
