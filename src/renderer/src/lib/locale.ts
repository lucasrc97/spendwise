let current: string | undefined

/**
 * The locale used for numbers and dates, set from the language setting (see
 * I18nProvider). Undefined means the browser default.
 */
export function setLocale(locale: string | undefined): void {
  try {
    current = locale ? Intl.getCanonicalLocales(locale)[0] : undefined
  } catch {
    current = undefined
  }
}

export const getLocale = (): string | undefined => current
