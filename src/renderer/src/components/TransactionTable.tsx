import type { Category, Transaction } from '@shared/types'
import { formatDate } from '../lib/dates'
import { formatSigned } from '../lib/money'
import { seriesColor } from '../lib/palette'
import { useTheme } from '../lib/themeContext'

interface Props {
  txs: Transaction[]
  categories: Category[]
  currency: string
  onEdit: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
}

export function TransactionTable({ txs, categories, currency, onEdit, onDelete }: Props) {
  const theme = useTheme()
  const byId = new Map(categories.map((c) => [c.id, c]))

  if (txs.length === 0) {
    return <p className="empty-state">No movements in this period yet.</p>
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="visually-hidden">Movements in this period, newest first</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Name</th>
            <th scope="col">Category</th>
            <th scope="col" className="hide-narrow">
              Type
            </th>
            <th scope="col" className="right">
              Amount
            </th>
            <th scope="col">
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {txs.map((t) => {
            const cat = byId.get(t.categoryId)
            return (
              <tr key={t.id}>
                <td className="num">{formatDate(t.date)}</td>
                <td>
                  <div>{t.name}</div>
                  {t.description && <div className="muted">{t.description}</div>}
                </td>
                <td>
                  <span className="cat-cell">
                    <span
                      className="swatch"
                      style={{ background: seriesColor(cat?.color ?? 0, theme) }}
                      aria-hidden="true"
                    />
                    {cat?.name ?? 'Unknown category'}
                  </span>
                </td>
                <td className="hide-narrow">{t.type === 'in' ? 'Income' : 'Expense'}</td>
                <td className={`right num ${t.type === 'in' ? 'income' : 'expense'}`}>
                  {formatSigned(t.type === 'in' ? t.amount : -t.amount, currency)}
                </td>
                <td>
                  <div className="row actions">
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={() => onEdit(t)}
                      aria-label={`Edit ${t.name}, ${formatDate(t.date)}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      onClick={() => onDelete(t)}
                      aria-label={`Delete ${t.name}, ${formatDate(t.date)}`}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
