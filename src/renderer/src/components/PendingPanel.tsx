import { useState } from 'react'
import type { Period, Plan } from '@shared/types'
import { useStore } from '../state/store'
import { formatDate } from '../lib/dates'
import { formatSigned } from '../lib/money'
import {
  addedOccurrences,
  isActive,
  occurrenceDate,
  occurrenceTx,
  pendingInPeriod,
  remainingInstallments,
  type Pending,
} from '../lib/plans'
import { ConfirmDialog } from './Dialog'
import { PayOffDialog } from './PayOffDialog'
import { useI18n } from '../i18n'

interface Props {
  period: Period
  /** Reported to the screen-reader notice of the wallet. */
  onNotice: (message: string) => void
}

const signed = (p: { type: 'in' | 'out' }, amount: number) => (p.type === 'in' ? amount : -amount)

/** The next occurrence of a plan not added yet. */
function nextDue(plan: Plan, added: Set<number>): string | undefined {
  const last = plan.count !== undefined ? plan.count - 1 : added.size
  for (let k = 0; k <= last; k++) if (!added.has(k)) return occurrenceDate(plan, k)
  return undefined
}

/**
 * Occurrences of installments and monthly charges still to add in a period, with the
 * charges that are running and the actions to pay off or stop them.
 */
export function PendingPanel({ period, onNotice }: Props) {
  const { data, dispatch } = useStore()
  const { t } = useI18n()
  const { currency } = data.settings
  const [toStop, setToStop] = useState<Plan | null>(null)
  const [toPayOff, setToPayOff] = useState<Plan | null>(null)
  const walletTxs = data.transactions.filter((x) => x.walletId === period.walletId)
  const plans = data.plans.filter((x) => x.walletId === period.walletId)
  const pending = pendingInPeriod(plans, walletTxs, period)
  const active = plans.filter((x) => isActive(x, walletTxs))

  function add(p: Pending, date: string) {
    const tx = occurrenceTx(p.plan, p.occurrence, date)
    dispatch({ type: 'tx/add', tx })
    onNotice(t.pending.added(tx.name, formatDate(date)))
  }

  return (
    <div className="stack">
      <section className="stack" aria-labelledby="pending-title">
        <h2 id="pending-title">{t.pending.title}</h2>
        {pending.length === 0 ? (
          <p className="empty-state">{t.pending.empty}</p>
        ) : (
          <ul className="pending-list">
            {pending.map((p) => {
              const name = occurrenceTx(p.plan, p.occurrence, p.due).name
              const first = formatDate(period.start)
              const due = formatDate(p.due)
              // A due date outside the period cannot be used: movements stay in their period.
              const dueInPeriod = !p.overdue
              return (
                <li key={`${p.plan.id}#${p.occurrence}`} className="pending-item">
                  <div className="pending-info">
                    <span className="pending-name">{name}</span>
                    <span className="small muted">
                      {p.plan.kind === 'repeat' ? `${t.pending.monthly} · ` : ''}
                      {t.pending.due(due)}
                      {p.overdue && (
                        <>
                          {' · '}
                          <strong className="pending-overdue">{t.pending.overdue}</strong>
                        </>
                      )}
                    </span>
                  </div>
                  <span className={`num ${p.plan.type === 'in' ? 'income' : 'expense'}`}>
                    {formatSigned(signed(p.plan, p.amount), currency)}
                  </span>
                  <div className="row actions">
                    {p.due !== period.start && (
                      <button
                        type="button"
                        className="btn btn-small"
                        aria-label={t.pending.addOnFirstDayLabel(name, first)}
                        onClick={() => add(p, period.start)}
                      >
                        {t.pending.addOnFirstDay(first)}
                      </button>
                    )}
                    {dueInPeriod && (
                      <button
                        type="button"
                        className="btn btn-small btn-primary"
                        aria-label={t.pending.addOnDueLabel(name, due)}
                        onClick={() => add(p, p.due)}
                      >
                        {t.pending.addOnDue(due)}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="stack" aria-labelledby="plans-title">
        <h2 id="plans-title">{t.pending.plansTitle}</h2>
        {active.length === 0 ? (
          <p className="empty-state">{t.pending.plansEmpty}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <caption className="visually-hidden">{t.pending.plansCaption}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.common.name}</th>
                  <th scope="col">{t.pending.kind}</th>
                  <th scope="col" className="right">
                    {t.common.amount}
                  </th>
                  <th scope="col" className="right">
                    {t.pending.progress}
                  </th>
                  <th scope="col">{t.pending.next}</th>
                  <th scope="col">
                    <span className="visually-hidden">{t.common.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {active.map((plan) => {
                  const added = addedOccurrences(plan, walletTxs)
                  const next = nextDue(plan, added)
                  return (
                    <tr key={plan.id}>
                      <td>{plan.name}</td>
                      <td>
                        {plan.kind === 'repeat'
                          ? t.pending.monthly
                          : t.pending.installmentsOf(plan.count ?? 0)}
                      </td>
                      <td className={`right num ${plan.type === 'in' ? 'income' : 'expense'}`}>
                        {formatSigned(signed(plan, plan.amount), currency)}
                      </td>
                      <td className="right num">
                        {plan.count !== undefined
                          ? t.pending.progressOf(added.size, plan.count)
                          : added.size}
                      </td>
                      <td className="num">{next ? formatDate(next) : ''}</td>
                      <td>
                        <div className="row actions">
                          {plan.kind === 'installments' && (
                            <button
                              type="button"
                              className="btn btn-small"
                              aria-label={t.pending.payOffLabel(plan.name)}
                              onClick={() => setToPayOff(plan)}
                            >
                              {t.pending.payOff}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-small btn-danger"
                            aria-label={t.pending.stopLabel(plan.name)}
                            onClick={() => setToStop(plan)}
                          >
                            {t.pending.stop}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {toStop && (
        <ConfirmDialog
          title={t.pending.stopTitle}
          message={t.pending.stopMessage(toStop.name)}
          confirmLabel={t.pending.stopConfirm}
          onConfirm={() => {
            dispatch({ type: 'plan/cancel', id: toStop.id })
            onNotice(t.pending.stopped(toStop.name))
          }}
          onClose={() => setToStop(null)}
        />
      )}
      {toPayOff && (
        <PayOffDialog
          plan={toPayOff}
          remaining={remainingInstallments(toPayOff, walletTxs)}
          period={period}
          currency={currency}
          onConfirm={(date) => {
            const left = remainingInstallments(toPayOff, walletTxs)
            dispatch({
              type: 'tx/addMany',
              txs: left.map((k) => occurrenceTx(toPayOff, k, date)),
            })
            onNotice(t.pending.paidOff(toPayOff.name, left.length))
          }}
          onClose={() => setToPayOff(null)}
        />
      )}
    </div>
  )
}
