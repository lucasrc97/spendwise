import type { FlowType, IsoDate } from './types'
import { isIsoDate } from './validate'

/**
 * One statement line, reduced to what SpendWise imports. Account numbers, transaction ids
 * and every other field of the file are never read, so they never leave this module.
 */
export interface OfxEntry {
  date: IsoDate
  name: string
  /** Unsigned decimal with a dot, as written in the file: "58.90". */
  amount: string
  type: FlowType
}

export interface OfxStatement {
  /** The file's currency (CURDEF), when it has one. */
  currency?: string
  entries: OfxEntry[]
  /** Lines left out: zero amount, or no date, amount or name that can be read. */
  skipped: number
}

export const MAX_NAME = 80

/**
 * Text of an OFX file. OFX 1.x declares its charset in the header (`CHARSET:1252` is the
 * usual one in Brazil); OFX 2.x is XML and declares `encoding`. Without either, UTF-8 is
 * tried first and Windows-1252 is the fallback.
 */
export function decodeOfx(bytes: Uint8Array): string {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024))
  const xmlEncoding = /<\?xml[^>]*encoding=["']([\w-]+)["']/i.exec(head)?.[1]?.toLowerCase()
  const charset = /CHARSET:\s*([\w-]+)/i.exec(head)?.[1]?.toUpperCase()
  const label = xmlEncoding
    ? xmlEncoding
    : charset === '1252'
      ? 'windows-1252'
      : charset === 'ISO-8859-1' || charset === '8859-1'
        ? 'latin1'
        : undefined
  if (label) {
    try {
      return new TextDecoder(label).decode(bytes)
    } catch {
      // An unknown label: fall through to the guesses below.
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole
    }
    return ENTITIES[code.toLowerCase()] ?? whole
  })
}

/** The value of a leaf element; OFX 1.x (SGML) leaves them unclosed, OFX 2.x closes them. */
function field(block: string, tag: string): string | undefined {
  const m = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(block)
  if (!m) return undefined
  const v = decodeEntities(m[1] ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  return v || undefined
}

/** `-58.90`, `58,90` or `+1000` as a sign and an unsigned decimal with a dot. */
function readAmount(raw: string): { negative: boolean; amount: string } | null {
  const m = /^([+-])?(\d+)(?:[.,](\d+))?$/.exec(raw.trim())
  if (!m) return null
  const int = (m[2] ?? '').replace(/^0+(?=\d)/, '')
  const frac = m[3] ?? ''
  return { negative: m[1] === '-', amount: frac ? `${int}.${frac}` : int }
}

/** Reads the statement lines of an OFX file, or null when it is not an OFX file. */
export function parseOfx(text: string): OfxStatement | null {
  if (!/<OFX>/i.test(text)) return null
  const currency = field(text, 'CURDEF')
  const entries: OfxEntry[] = []
  let skipped = 0
  // Each line runs to its closing tag, or to the next line or the end of the list when a
  // file leaves it unclosed.
  const blocks = text.split(/<STMTTRN>/i).slice(1)
  for (const rest of blocks) {
    const block = rest.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0] ?? ''
    const posted = field(block, 'DTPOSTED')
    const ymd = posted && /^(\d{4})(\d{2})(\d{2})/.exec(posted)
    const date = ymd ? `${ymd[1]}-${ymd[2]}-${ymd[3]}` : ''
    const amount = readAmount(field(block, 'TRNAMT') ?? '')
    const name = (field(block, 'MEMO') ?? field(block, 'NAME') ?? '').slice(0, MAX_NAME).trim()
    if (!isIsoDate(date) || !amount || !name || /^0(\.0+)?$/.test(amount.amount)) {
      skipped++
      continue
    }
    entries.push({
      date,
      name,
      amount: amount.amount,
      type: amount.negative ? 'out' : 'in',
    })
  }
  return { ...(currency && /^[A-Z]{3}$/.test(currency) && { currency }), entries, skipped }
}

/** An unsigned decimal ("58.90") in minor units for a currency with `digits` decimals. */
export function toMinorUnits(amount: string, digits: number): number | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(amount)
  if (!m) return null
  const frac = (m[2] ?? '').padEnd(digits + 1, '0')
  // Rounded half up on the first dropped digit, in integers, so no float error creeps in.
  let units = Number(`${m[1]}${frac.slice(0, digits)}`)
  if (Number(frac[digits]) >= 5) units += 1
  return Number.isSafeInteger(units) && units > 0 ? units : null
}
