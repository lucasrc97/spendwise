/** Largest amount accepted, in cents (one trillion units). */
export const MAX_CENTS = 100_000_000_000_000

import { getLocale } from './locale'

/**
 * Parses an amount typed by the user into cents. Accepts either `.` or `,` as the
 * decimal separator and the other as a thousands separator ("1.234,56", "1,234.56",
 * "12,5", "12"). Returns null for anything else, zero or negative values, and for
 * more decimals than the currency has (`fractionDigits`: 2 for BRL, 0 for JPY).
 */
export function parseAmount(input: string, fractionDigits = 2): number | null {
  const s = toLatinDigits(input)
    .replace(/\u066b/g, '.') // Arabic decimal separator
    .replace(/\u066c/g, ',') // Arabic thousands separator
    .replace(/[\s\u00a0\u202f']/g, '')
  if (!/^\d[\d.,]*$/.test(s)) return null

  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  const sepIndex = Math.max(lastDot, lastComma)
  let intPart = s
  let fracPart = ''

  if (sepIndex !== -1) {
    const sep = s[sepIndex] as '.' | ','
    const other = sep === '.' ? ',' : '.'
    const after = s.slice(sepIndex + 1)
    const sepCount = s.split(sep).length - 1
    // A lone separator followed by 1-2 digits is decimal; otherwise it groups thousands.
    const isDecimal = sepCount === 1 && after.length > 0 && after.length <= 2
    if (isDecimal) {
      if (after.length > fractionDigits) return null
      intPart = s.slice(0, sepIndex)
      fracPart = after
      if (!isValidGrouping(intPart, other)) return null
    } else {
      if (s.includes(other)) return null
      if (!isValidGrouping(s, sep)) return null
    }
  }

  const digits = intPart.replace(/[.,]/g, '')
  if (digits === '') return null
  const cents = Number(digits) * 100 + Number(fracPart.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS) return null
  return cents
}

/** Code points of the digit zero in common non-Latin numbering systems. */
const DIGIT_ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0e50, 0xff10]

function toLatinDigits(input: string): string {
  return input.replace(/\p{Nd}/gu, (ch) => {
    const cp = ch.codePointAt(0) as number
    const zero = DIGIT_ZEROS.find((z) => cp >= z && cp <= z + 9)
    return zero === undefined ? ch : String(cp - zero)
  })
}

function isValidGrouping(s: string, sep: string): boolean {
  if (!s.includes(sep)) return /^\d+$/.test(s)
  const groups = s.split(sep)
  const [first, ...rest] = groups
  return (
    first !== undefined &&
    // A leading "0" group ("0.125") is ambiguous, so it is refused rather than read as 125.
    /^[1-9]\d{0,2}$/.test(first) &&
    rest.length > 0 &&
    rest.every((g) => /^\d{3}$/.test(g))
  )
}

const formatters = new Map<string, Intl.NumberFormat>()

/** Decimal places the currency uses (2 for BRL and USD, 0 for JPY and CLP), at most 2. */
export function currencyDigits(currency: string): number {
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits
  return Math.min(digits ?? 2, 2)
}

export function formatMoney(cents: number, currency: string, locale = getLocale()): string {
  const key = `${locale ?? ''}|${currency}`
  let fmt = formatters.get(key)
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, { style: 'currency', currency })
    formatters.set(key, fmt)
  }
  return fmt.format(cents / 100)
}

/** Formats a signed amount with the sign placed by Intl ("+R$ 10,00", "-$10.00"). */
export function formatSigned(cents: number, currency: string, locale = getLocale()): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    signDisplay: 'exceptZero',
  }).format(cents / 100)
}

/** Formats cents for an edit field, with the user's decimal separator and no grouping. */
export function centsToInput(cents: number, digits = 2, locale = getLocale()): string {
  // Latin digits, so parseAmount can read the value back in any locale.
  return new Intl.NumberFormat(locale, {
    numberingSystem: 'latn',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  }).format(cents / 100)
}

export function currencySymbol(currency: string, locale = getLocale()): string {
  const part = new Intl.NumberFormat(locale, { style: 'currency', currency })
    .formatToParts(0)
    .find((p) => p.type === 'currency')
  return part?.value ?? currency
}

export const COMMON_CURRENCIES = [
  'BRL',
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CAD',
  'AUD',
  'CHF',
  'CNY',
  'INR',
  'MXN',
  'ARS',
  'CLP',
  'COP',
  'PEN',
  'UYU',
] as const
