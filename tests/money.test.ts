import { describe, expect, it } from 'vitest'
import {
  centsToInput,
  currencyDigits,
  formatMoney,
  formatSigned,
  parseAmount,
} from '../src/renderer/src/lib/money'

describe('parseAmount', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12,5', 1250],
    ['12.50', 1250],
    ['0,99', 99],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['1.234', 123400],
    ['1,234', 123400],
    ['1 234,56', 123456],
    ['1.234.567', 123456700],
    [' 7 ', 700],
    ['\u0661\u0662\u066b\u0665\u0660', 1250],
    ['\u0967\u0968', 1200],
  ])('parses %j as %i cents', (input, cents) => {
    expect(parseAmount(input)).toBe(cents)
  })

  it.each([
    '',
    '0',
    '0,00',
    '-5',
    'abc',
    '1,2,3',
    '12.345,6.7',
    '1.23.4',
    '12.',
    '1e5',
    '1.2345',
    '0.125',
    '0,500',
  ])('rejects %j', (input) => {
    expect(parseAmount(input)).toBeNull()
  })

  it('rejects amounts beyond the limit', () => {
    expect(parseAmount('99999999999999999')).toBeNull()
  })
})

describe('centsToInput', () => {
  it.each(['en-US', 'pt-BR', 'de-DE', 'ar-EG', 'hi-IN', 'fr-FR'])(
    'round-trips through parseAmount in %s',
    (locale) => {
      expect(parseAmount(centsToInput(123456, 2, locale))).toBe(123456)
    },
  )
})

describe('currencies without decimals', () => {
  it('knows the decimal places of a currency', () => {
    expect(currencyDigits('BRL')).toBe(2)
    expect(currencyDigits('JPY')).toBe(0)
  })

  it('refuses decimals the currency does not have', () => {
    expect(parseAmount('12,5', 0)).toBeNull()
    expect(parseAmount('1.234', 0)).toBe(123400)
    expect(parseAmount('12.345', 2)).toBe(1234500)
  })
})

describe('formatSigned', () => {
  it('lets Intl place the sign', () => {
    expect(formatSigned(1050, 'USD', 'en-US')).toBe('+$10.50')
    expect(formatSigned(-1050, 'USD', 'en-US')).toBe('-$10.50')
    expect(formatSigned(0, 'USD', 'en-US')).toBe('$0.00')
  })
})

describe('formatMoney', () => {
  it('formats with the configured currency', () => {
    expect(formatMoney(123456, 'BRL', 'pt-BR')).toMatch(/R\$\s?1\.234,56/)
    expect(formatMoney(123456, 'USD', 'en-US')).toBe('$1,234.56')
  })
})
