import { useId, useState } from 'react'
import type { OfxOpenResult, Period, Transaction } from '@shared/types'
import { formatDate, formatRange } from '../lib/dates'
import { currencyDigits, formatSigned } from '../lib/money'
import { planImport, type ImportPlan } from '../lib/ofxImport'
import { Dialog } from './Dialog'
import { useI18n } from '../i18n'

interface Props {
  /** What opening the file gave (never "cancelled": nothing opens then). */
  result: Exclude<OfxOpenResult, { status: 'cancelled' }>
  walletId: string
  periods: Period[]
  transactions: Transaction[]
  currency: string
  onImport: (plan: ImportPlan) => void
  onClose: () => void
}

/**
 * Shows what a bank statement will add before anything changes: the new movements, the
 * ones already in the wallet (left out), the periods to create and lines that were ignored.
 */
export function ImportOfxDialog({
  result,
  walletId,
  periods,
  transactions,
  currency,
  onImport,
  onClose,
}: Props) {
  const { t } = useI18n()
  const summaryId = useId()
  // Computed once: the plan carries the ids of the movements and periods it will create.
  const [plan] = useState(() =>
    result.status === 'ok'
      ? planImport(
          result.statement.entries,
          walletId,
          periods,
          transactions,
          currencyDigits(currency),
        )
      : null,
  )

  if (result.status === 'invalid' || !plan) {
    return (
      <Dialog title={t.ofx.title} describedById={summaryId} onClose={onClose}>
        <p id={summaryId}>{t.ofx.unreadable}</p>
        <div className="form-actions">
          <button type="button" className="btn" data-autofocus onClick={onClose}>
            {t.ofx.close}
          </button>
        </div>
      </Dialog>
    )
  }

  const { statement } = result
  const added = plan.transactions.length
  const duplicates = plan.rows.length - added
  const ignored = statement.skipped + plan.invalid
  const otherCurrency = statement.currency && statement.currency !== currency

  return (
    <Dialog title={t.ofx.title} describedById={summaryId} onClose={onClose}>
      <div id={summaryId} className="stack">
        <p>
          {plan.rows.length === 0 ? t.ofx.empty : t.ofx.summary(added, duplicates)}
          {ignored > 0 && ` ${t.ofx.ignored(ignored)}`}
        </p>
        {plan.newPeriods.length > 0 && (
          <p>
            {t.ofx.newPeriods(
              plan.newPeriods.length,
              plan.newPeriods.map((p) => formatRange(p.start, p.end)),
            )}
          </p>
        )}
        {otherCurrency && <p>{t.ofx.otherCurrency(statement.currency ?? '', currency)}</p>}
        {added > 0 && <p className="small muted">{t.ofx.whatComesIn}</p>}
      </div>
      {plan.rows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <caption className="visually-hidden">{t.ofx.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{t.ofx.date}</th>
                <th scope="col">{t.common.name}</th>
                <th scope="col" className="right">
                  {t.common.amount}
                </th>
                <th scope="col">{t.ofx.status}</th>
              </tr>
            </thead>
            <tbody>
              {plan.rows.map((r, i) => (
                <tr key={i} className={r.status === 'duplicate' ? 'muted' : undefined}>
                  <td className="num">{formatDate(r.entry.date)}</td>
                  <td>{r.entry.name}</td>
                  <td className={`right num ${r.entry.type === 'in' ? 'income' : 'expense'}`}>
                    {formatSigned(r.entry.type === 'in' ? r.amount : -r.amount, currency)}
                  </td>
                  <td>{r.status === 'new' ? t.ofx.statusNew : t.ofx.statusDuplicate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="form-actions">
        <button
          type="button"
          className="btn"
          data-autofocus={added === 0 || undefined}
          onClick={onClose}
        >
          {added > 0 ? t.common.cancel : t.ofx.close}
        </button>
        {added > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            data-autofocus
            onClick={() => {
              onImport(plan)
              onClose()
            }}
          >
            {t.ofx.importN(added)}
          </button>
        )}
      </div>
    </Dialog>
  )
}
