import type { IsoDate } from '@shared/types'
import { addMonths } from './dates'

/**
 * Splits a total into `count` installments of whole minor units. The cents that do not
 * divide evenly go to the first installment (1000 in 3 -> 334, 333, 333).
 * Returns null when the total is too small for every installment to be above zero.
 */
export function splitAmount(total: number, count: number): number[] | null {
  if (!Number.isSafeInteger(total) || !Number.isInteger(count) || count < 1) return null
  if (total < count) return null
  const base = Math.floor(total / count)
  const rest = total - base * count
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + rest : base))
}

/** Suggested dates: the chosen day, then the same day of each next month (clamped). */
export function installmentDates(first: IsoDate, count: number): IsoDate[] {
  // Counted from the first date each time, so Jan 31 gives Feb 28 then Mar 31.
  return Array.from({ length: count }, (_, i) => addMonths(first, i))
}

/** "Laptop (2/3)", shortened so the whole name fits in `max` characters. */
export function installmentName(name: string, index: number, count: number, max = 80): string {
  const suffix = ` (${index + 1}/${count})`
  return name.slice(0, Math.max(0, max - suffix.length)).trimEnd() + suffix
}

/** The installment count typed in a form: a whole number from 1 to `max`, or null. */
export function parseInstallments(input: string, max: number): number | null {
  const s = input.trim()
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  return n >= 1 && n <= max ? n : null
}
