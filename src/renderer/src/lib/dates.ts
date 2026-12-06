import type { IsoDate } from '@shared/types'
import { getLocale } from './locale'

const pad = (n: number) => String(n).padStart(2, '0')

function toParts(iso: IsoDate): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return [y, m, d]
}

function fromUtc(dt: Date): IsoDate {
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

/** Today in the user's local time zone. */
export function todayIso(now: Date = new Date()): IsoDate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const [y, m, d] = toParts(iso)
  return fromUtc(new Date(Date.UTC(y, m - 1, d + days)))
}

/** Same day next month, clamped to the month's last day (Jan 31 -> Feb 28/29). */
export function addMonths(iso: IsoDate, months: number): IsoDate {
  const [y, m, d] = toParts(iso)
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return fromUtc(new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))))
}

export function startOfMonth(iso: IsoDate): IsoDate {
  const [y, m] = toParts(iso)
  return `${y}-${pad(m)}-01`
}

export function formatDate(iso: IsoDate, locale = getLocale()): string {
  const [y, m, d] = toParts(iso)
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

export function formatRange(start: IsoDate, end: IsoDate, locale = getLocale()): string {
  const [y1, m1, d1] = toParts(start)
  const [y2, m2, d2] = toParts(end)
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  return fmt.formatRange(new Date(Date.UTC(y1, m1 - 1, d1)), new Date(Date.UTC(y2, m2 - 1, d2)))
}

/**
 * A name for a period, from its start month ("December 2026"). The first letter is
 * capitalized, as a title: Portuguese writes month names in lowercase ("dezembro de 2026").
 */
export function monthLabel(iso: IsoDate, locale = getLocale()): string {
  const [y, m] = toParts(iso)
  const label = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)))
  return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1)
}

/** A period's name to show: its own, or its start month in the current language. */
export function periodName(p: { name: string; start: IsoDate }, locale = getLocale()): string {
  return p.name || monthLabel(p.start, locale)
}
