import type { Category, Transaction } from '@shared/types'
import { formatDate } from '../lib/dates'
import { formatSigned } from '../lib/money'
import { categoryColor } from '../lib/palette'
import { useTheme } from '../lib/themeContext'
import { useI18n } from '../i18n'

interface Props {
  txs: Transaction[]
  categories: Category[]
  currency: string
  onEdit: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
}

export function TransactionTable({ txs, categories, currency, onEdit, onDelete }: Props) {
  const theme = useTheme()
  const { t } = useI18n()
  const byId = new Map(categories.map((c) => [c.id, c]))

  if (txs.length === 0) {
    return <p className="empty-state">{t.txTable.empty}</p>
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="visually-hidden">{t.txTable.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t.txTable.date}</th>
            <th scope="col">{t.common.name}</th>
            <th scope="col">{t.common.category}</th>
            <th scope="col" className="hide-narrow">
              {t.txTable.type}
            </th>
            <th scope="col" className="right">
              {t.common.amount}
            </th>
            <th scope="col">
              <span className="visually-hidden">{t.common.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {txs.map((tx) => {
            const cat = tx.categoryId !== undefined ? byId.get(tx.categoryId) : undefined
            return (
              <tr key={tx.id}>
                <td className="num">{formatDate(tx.date)}</td>
                <td>
                  <div>{tx.name}</div>
                  {tx.description && <div className="muted">{tx.description}</div>}
                </td>
                <td>
                  <span className="cat-cell">
                    <span
                      className="swatch"
                      style={{ background: categoryColor(cat, theme) }}
                      aria-hidden="true"
                    />
                    {cat?.name ?? t.common.noCategory}
                  </span>
                </td>
                <td className="hide-narrow">
                  {tx.type === 'in' ? t.txTable.income : t.txTable.expense}
                </td>
                <td className={`right num ${tx.type === 'in' ? 'income' : 'expense'}`}>
                  {formatSigned(tx.type === 'in' ? tx.amount : -tx.amount, currency)}
                </td>
                <td>
                  <div className="row actions">
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={() => onEdit(tx)}
                      aria-label={t.txTable.editLabel(tx.name, formatDate(tx.date))}
                    >
                      {t.common.edit}
                    </button>
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      onClick={() => onDelete(tx)}
                      aria-label={t.txTable.deleteLabel(tx.name, formatDate(tx.date))}
                    >
                      {t.common.delete}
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
