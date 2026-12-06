import { useState } from 'react'
import type { Category, FlowType, Period, Transaction } from '@shared/types'
import { byCategory, compareByCategory, totals, transactionsInPeriod } from '../lib/calc'
import { formatRange } from '../lib/dates'
import { formatMoney, formatSigned } from '../lib/money'
import { seriesColor } from '../lib/palette'
import { useTheme } from '../lib/themeContext'
import { CategoryPie } from './CategoryPie'

interface Props {
  periods: Period[]
  txs: Transaction[]
  flow: FlowType
  categories: Category[]
  currency: string
}

const DEFAULT_COUNT = 3

export function CompareView({ periods, txs, flow, categories, currency }: Props) {
  const theme = useTheme()
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(periods.slice(-DEFAULT_COUNT).map((p) => p.id)),
  )
  const selected = periods.filter((p) => picked.has(p.id))
  const flowLabel = flow === 'out' ? 'Expenses' : 'Income'
  const rows = compareByCategory(txs, selected, flow)
  const byId = new Map(categories.map((c) => [c.id, c]))
  const columnTotals = selected.map((p) => {
    const t = totals(transactionsInPeriod(txs, p))
    return flow === 'out' ? t.expense : t.income
  })
  const showChange = selected.length >= 2

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const signed = (cents: number) => formatSigned(cents, currency)

  return (
    <>
      <section className="card" aria-labelledby="compare-pick">
        <fieldset>
          <legend id="compare-pick">Periods to compare</legend>
          <div className="period-pick">
            {periods.map((p) => (
              <label key={p.id} className="check">
                <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
                {p.name}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {selected.length < 2 ? (
        <p className="card empty-state" role="status">
          Choose at least two periods to compare.
        </p>
      ) : (
        <>
          <section className="card" aria-labelledby="compare-pies">
            <h2 id="compare-pies">{flowLabel} by category, share of each period</h2>
            <div className="compare-grid">
              {selected.map((p, i) => {
                const catTotals = byCategory(transactionsInPeriod(txs, p), flow)
                return (
                  <div key={p.id} className="chart-box">
                    <h3>{p.name}</h3>
                    <span className="small muted">{formatRange(p.start, p.end)}</span>
                    {catTotals.length === 0 ? (
                      <p className="empty-state center">No {flowLabel.toLowerCase()}</p>
                    ) : (
                      <CategoryPie
                        totals={catTotals}
                        categories={categories}
                        currency={currency}
                        label={`${flowLabel} by category, ${p.name}`}
                        size={200}
                      />
                    )}
                    <span className="num">Total {formatMoney(columnTotals[i] ?? 0, currency)}</span>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="card" aria-labelledby="compare-table">
            <h2 id="compare-table">{flowLabel} by category and period</h2>
            {rows.length === 0 ? (
              <p className="empty-state">No {flowLabel.toLowerCase()} in these periods.</p>
            ) : (
              <div className="table-wrap">
                <table className="table" aria-labelledby="compare-table">
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      {selected.map((p) => (
                        <th key={p.id} scope="col" className="right">
                          {p.name}
                        </th>
                      ))}
                      {showChange && (
                        <th scope="col" className="right">
                          Change vs previous
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const cat = byId.get(r.categoryId)
                      const last = r.totals.at(-1) ?? 0
                      const prev = r.totals.at(-2) ?? 0
                      return (
                        <tr key={r.categoryId}>
                          <th scope="row">
                            <span className="cat-cell">
                              <span
                                className="swatch"
                                style={{ background: seriesColor(cat?.color ?? 0, theme) }}
                                aria-hidden="true"
                              />
                              {cat?.name ?? 'Unknown category'}
                            </span>
                          </th>
                          {r.totals.map((v, i) => (
                            <td key={selected[i]?.id ?? i} className="right num">
                              {formatMoney(v, currency)}
                            </td>
                          ))}
                          {showChange && <td className="right num">{signed(last - prev)}</td>}
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total</td>
                      {columnTotals.map((v, i) => (
                        <td key={selected[i]?.id ?? i} className="right num">
                          {formatMoney(v, currency)}
                        </td>
                      ))}
                      {showChange && (
                        <td className="right num">
                          {signed((columnTotals.at(-1) ?? 0) - (columnTotals.at(-2) ?? 0))}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <p className="small muted">
              Pies show each category&apos;s share of its own period; the table shows the amounts.
              &ldquo;Change vs previous&rdquo; compares the last two selected periods.
            </p>
          </section>
        </>
      )}
    </>
  )
}
