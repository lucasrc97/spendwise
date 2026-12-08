import { describe, expect, it } from 'vitest'
import {
  installmentDates,
  installmentName,
  parseInstallments,
  splitAmount,
} from '../src/renderer/src/lib/installments'

describe('splitAmount', () => {
  it('puts the cents that do not divide evenly in the first installment', () => {
    expect(splitAmount(100000, 3)).toEqual([33334, 33333, 33333])
    expect(splitAmount(1000, 4)).toEqual([250, 250, 250, 250])
    expect(splitAmount(1001, 1)).toEqual([1001])
  })

  it('always adds up to the total', () => {
    for (const [total, n] of [
      [99999, 7],
      [1, 1],
      [120, 120],
      [987654321, 12],
    ] as const) {
      const parts = splitAmount(total, n)!
      expect(parts).toHaveLength(n)
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total)
      expect(Math.min(...parts)).toBeGreaterThan(0)
    }
  })

  it('refuses a total too small for every installment to be above zero', () => {
    expect(splitAmount(2, 3)).toBeNull()
    expect(splitAmount(100, 0)).toBeNull()
    expect(splitAmount(1.5, 1)).toBeNull()
  })
})

describe('installmentDates', () => {
  it('keeps the day of the month, clamped to short months, across years', () => {
    expect(installmentDates('2026-11-30', 4)).toEqual([
      '2026-11-30',
      '2026-12-30',
      '2027-01-30',
      '2027-02-28',
    ])
    expect(installmentDates('2027-01-31', 3)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
  })
})

describe('installmentName', () => {
  it('adds the position and shortens long names to fit', () => {
    expect(installmentName('Laptop', 1, 3)).toBe('Laptop (2/3)')
    const long = installmentName('x'.repeat(80), 9, 10)
    expect(long).toHaveLength(80)
    expect(long.endsWith(' (10/10)')).toBe(true)
  })
})

describe('parseInstallments', () => {
  it('accepts whole numbers from 1 to the maximum', () => {
    expect(parseInstallments(' 12 ', 120)).toBe(12)
    expect(parseInstallments('1', 120)).toBe(1)
    for (const bad of ['0', '121', '2.5', '-3', '', 'abc', '1e2']) {
      expect(parseInstallments(bad, 120)).toBeNull()
    }
  })
})
