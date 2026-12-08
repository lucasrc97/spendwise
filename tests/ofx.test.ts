// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { decodeOfx, parseOfx, toMinorUnits } from '../src/shared/ofx'
import { planImport } from '../src/renderer/src/lib/ofxImport'
import { parseAppData } from '../src/shared/validate'
import { initialData } from '../src/renderer/src/state/reducer'
import type { AppData, Period, Transaction } from '../src/shared/types'

/*
 * A made-up statement in the shape banks export: OFX 1.x (SGML, leaf tags left open),
 * Windows-1252 text, an IOF line sharing its purchase's id, an installment in the memo, an
 * entity, a comma decimal, a zero line and a line with NAME but no MEMO. No real data.
 */
const SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
SECURITY:NONE
ENCODING:USASCII
CHARSET:1252
COMPRESSION:NONE
OLDFILEUID:NONE
NEWFILEUID:NONE
<OFX>
<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS>
<DTSERVER>20300110120000[0:GMT]<LANGUAGE>POR</SONRS></SIGNONMSGSRSV1>
<CREDITCARDMSGSRSV1><CCSTMTTRNRS><TRNUID>1001
<CCSTMTRS>
<CURDEF>BRL
<CCACCTFROM>
<ACCTID>ACCOUNT-ID-SHOULD-NOT-LEAK
</CCACCTFROM>
<BANKTRANLIST>
<DTSTART>20300101000000[-3:BRT]
<DTEND>20300131000000[-3:BRT]
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20300105000000[-3:BRT]
<TRNAMT>-12.30
<FITID>TXN-ID-SHOULD-NOT-LEAK
<MEMO>Padaria São João
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20300106000000[-3:BRT]
<TRNAMT>-100.00
<FITID>SAME-ID
<MEMO>Streaming  Service
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20300106000000[-3:BRT]
<TRNAMT>-3.50
<FITID>SAME-ID
<MEMO>IOF de "Streaming Service"
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20300108000000[-3:BRT]
<TRNAMT>-45,10
<FITID>c
<MEMO>Bike &amp; Co - Parcela 1/3
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20300110000000[-3:BRT]
<TRNAMT>250.00
<FITID>d
<NAME>Pagamento recebido
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20300111000000[-3:BRT]
<TRNAMT>0.00
<FITID>e
<MEMO>Estorno zerado
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>garbage
<TRNAMT>-1.00
<MEMO>Sem data
</STMTTRN>
</BANKTRANLIST>
</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1>
</OFX>
`

/** Encodes text as Windows-1252, as banks write OFX 1.x files (Latin letters only here). */
const cp1252 = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)))

describe('reading OFX', () => {
  const statement = parseOfx(decodeOfx(cp1252(SGML)))!

  it('reads date, name, amount and direction of each line', () => {
    expect(statement.currency).toBe('BRL')
    expect(statement.entries).toEqual([
      { date: '2030-01-05', name: 'Padaria São João', amount: '12.30', type: 'out' },
      { date: '2030-01-06', name: 'Streaming Service', amount: '100.00', type: 'out' },
      { date: '2030-01-06', name: 'IOF de "Streaming Service"', amount: '3.50', type: 'out' },
      { date: '2030-01-08', name: 'Bike & Co - Parcela 1/3', amount: '45.10', type: 'out' },
      { date: '2030-01-10', name: 'Pagamento recebido', amount: '250.00', type: 'in' },
    ])
    // The zero line and the line with no readable date.
    expect(statement.skipped).toBe(2)
  })

  it('keeps nothing else from the file: no account number, no transaction ids', () => {
    const out = JSON.stringify(statement)
    expect(out).not.toContain('ACCOUNT-ID')
    expect(out).not.toContain('SHOULD-NOT-LEAK')
    expect(out).not.toContain('SAME-ID')
  })

  it('reads OFX 2.x (XML) in UTF-8 with closed tags', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?><?OFX OFXHEADER="200" VERSION="211"?>
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>USD</CURDEF><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20300201</DTPOSTED><TRNAMT>-9.99</TRNAMT><FITID>x</FITID><NAME>Café</NAME></STMTTRN>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20300202120000</DTPOSTED><TRNAMT>+1000</TRNAMT><FITID>y</FITID><MEMO>Salary</MEMO></STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
    const s = parseOfx(decodeOfx(new TextEncoder().encode(xml)))!
    expect(s.currency).toBe('USD')
    expect(s.entries).toEqual([
      { date: '2030-02-01', name: 'Café', amount: '9.99', type: 'out' },
      { date: '2030-02-02', name: 'Salary', amount: '1000', type: 'in' },
    ])
  })

  it('refuses a file that is not OFX', () => {
    expect(parseOfx('date,title,amount\n2030-01-01,x,1')).toBeNull()
  })

  it('cuts long names to the movement name limit', () => {
    const long = SGML.replace('Padaria São João', 'x'.repeat(200))
    expect(parseOfx(long)!.entries[0]!.name).toHaveLength(80)
  })

  it('converts amounts to minor units without float errors', () => {
    expect(toMinorUnits('12.30', 2)).toBe(1230)
    expect(toMinorUnits('0.1', 2)).toBe(10)
    expect(toMinorUnits('1000', 2)).toBe(100000)
    expect(toMinorUnits('1.005', 2)).toBe(101)
    expect(toMinorUnits('1.004', 2)).toBe(100)
    expect(toMinorUnits('1234.5', 0)).toBe(1235)
    expect(toMinorUnits('0.001', 2)).toBeNull()
    expect(toMinorUnits('abc', 2)).toBeNull()
  })
})

describe('planning an import', () => {
  const entries = parseOfx(SGML)!.entries
  const wallet = { id: 'w1', name: 'Card', createdAt: '2030-01-01T00:00:00.000Z' }

  function data(periods: Period[], transactions: Transaction[] = []): AppData {
    return { ...initialData(), wallets: [wallet], periods, transactions }
  }

  it('adds plain movements with no category, description, plan or saved movement', () => {
    const jan: Period = {
      id: 'p1',
      walletId: 'w1',
      name: '',
      start: '2030-01-01',
      end: '2030-01-31',
    }
    const plan = planImport(entries, 'w1', [jan], [], 2)
    expect(plan.newPeriods).toEqual([])
    expect(plan.transactions).toHaveLength(5)
    for (const tx of plan.transactions) {
      expect(Object.keys(tx).sort()).toEqual(
        ['amount', 'date', 'description', 'id', 'name', 'type', 'walletId'].sort(),
      )
      expect(tx.description).toBe('')
    }
    expect(plan.transactions[4]).toMatchObject({ type: 'in', amount: 25000 })
    const next = data([jan], plan.transactions)
    expect(parseAppData(JSON.parse(JSON.stringify(next)))).toEqual(next)
  })

  it('creates a monthly period, cut short to fit between existing periods', () => {
    // A period from the 7th to the 9th: lines before it, inside it and after it.
    const mid: Period = {
      id: 'p1',
      walletId: 'w1',
      name: '',
      start: '2030-01-07',
      end: '2030-01-09',
    }
    const plan = planImport(entries, 'w1', [mid], [], 2)
    expect(plan.newPeriods.map((p) => [p.start, p.end])).toEqual([
      ['2030-01-01', '2030-01-06'],
      ['2030-01-10', '2030-01-31'],
    ])
    expect(plan.rows.find((r) => r.entry.date === '2030-01-08')!.periodId).toBe('p1')
    // A period of another wallet does not count.
    const other = { ...mid, id: 'p9', walletId: 'w2' }
    expect(planImport(entries, 'w1', [other], [], 2).newPeriods).toHaveLength(1)
    // The result is valid data: no overlapping periods.
    const next = data([mid, ...plan.newPeriods], plan.transactions)
    expect(parseAppData(next)).not.toBeNull()
  })

  it('leaves out lines already in the wallet, even after edits elsewhere, but keeps the IOF', () => {
    const first = planImport(entries, 'w1', [], [], 2)
    // The user gave one imported movement a category: it is still the same movement.
    const edited = first.transactions.map((t, i) => (i === 0 ? { ...t, categoryId: 'c' } : t))
    const again = planImport(entries, 'w1', first.newPeriods, edited, 2)
    expect(again.transactions).toEqual([])
    expect(again.rows.every((r) => r.status === 'duplicate')).toBe(true)
    // The IOF shares its purchase's bank id but is a movement of its own.
    expect(first.transactions.map((t) => t.name)).toContain('IOF de "Streaming Service"')
  })

  it('keeps two equal lines of one file unless the wallet already has both', () => {
    const twice = [entries[0]!, entries[0]!]
    expect(planImport(twice, 'w1', [], [], 2).transactions).toHaveLength(2)
    const one = planImport([entries[0]!], 'w1', [], [], 2)
    const plan = planImport(twice, 'w1', one.newPeriods, one.transactions, 2)
    expect(plan.rows.map((r) => r.status)).toEqual(['duplicate', 'new'])
  })
})
