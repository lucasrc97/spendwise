import { useMemo, useState } from 'react'
import type { Category, FlowType, Period, Transaction, Wallet } from '@shared/types'
import { useStore } from '../state/store'
import {
  balanceUntil,
  byCategory,
  currentPeriod,
  isInPeriod,
  sortPeriods,
  suggestNextPeriod,
  totals,
  transactionsInPeriod,
} from '../lib/calc'
import { formatDate, formatRange, todayIso } from '../lib/dates'
import { formatMoney, formatSigned } from '../lib/money'
import { newId } from '../lib/id'
import { CategoryPie, CategoryTable } from './CategoryPie'
import { CompareView } from './CompareView'
import { ConfirmDialog } from './Dialog'
import { Field } from './Field'
import { PeriodForm } from './PeriodForm'
import { Segmented } from './Segmented'
import { TransactionForm } from './TransactionForm'
import { TransactionTable } from './TransactionTable'
import { WalletForm } from './WalletForm'

type Modal =
  | { kind: 'renameWallet' }
  | { kind: 'deleteWallet' }
  | { kind: 'newPeriod' }
  | { kind: 'editPeriod'; period: Period }
  | { kind: 'deletePeriod'; period: Period }
  | { kind: 'newTx' }
  | { kind: 'editTx'; tx: Transaction }
  | { kind: 'deleteTx'; tx: Transaction }

const clamp = (d: string, lo: string, hi: string) => (d < lo ? lo : d > hi ? hi : d)

export function WalletView({ wallet }: { wallet: Wallet }) {
  const { data, dispatch } = useStore()
  const { currency } = data.settings
  const today = todayIso()
  const [view, setView] = useState<'period' | 'compare'>('period')
  const [flow, setFlow] = useState<FlowType>('out')
  const [chosenId, setChosenId] = useState<string>()
  const [modal, setModal] = useState<Modal | null>(null)
  const [notice, setNotice] = useState('')

  const periods = useMemo(
    () => sortPeriods(data.periods.filter((p) => p.walletId === wallet.id)),
    [data.periods, wallet.id],
  )
  const walletTxs = useMemo(
    () => data.transactions.filter((t) => t.walletId === wallet.id),
    [data.transactions, wallet.id],
  )
  const period = periods.find((p) => p.id === chosenId) ?? currentPeriod(periods, today)
  const periodTxs = period ? transactionsInPeriod(walletTxs, period) : []
  const sums = totals(periodTxs)
  const closing = period ? balanceUntil(walletTxs, wallet.id, period.end) : 0
  const catTotals = byCategory(periodTxs, flow)
  const orphanCount = walletTxs.filter((t) => !periods.some((p) => isInPeriod(t, p))).length
  const flowLabel = flow === 'out' ? 'Expenses' : 'Income'
  const close = () => setModal(null)

  function saveTx(tx: Transaction, newCategory?: Category) {
    if (newCategory) dispatch({ type: 'category/add', category: newCategory })
    const editing = data.transactions.some((t) => t.id === tx.id)
    dispatch({ type: editing ? 'tx/update' : 'tx/add', tx })
    if (period && !isInPeriod(tx, period)) {
      setNotice(`Saved "${tx.name}" on ${formatDate(tx.date)}, outside the selected period.`)
    } else {
      setNotice(`${editing ? 'Updated' : 'Added'} "${tx.name}".`)
    }
  }

  return (
    <div className="content-inner">
      <header className="page-header">
        <h1 tabIndex={-1}>{wallet.name}</h1>
        <div className="row">
          <button type="button" className="btn" onClick={() => setModal({ kind: 'renameWallet' })}>
            Rename
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setModal({ kind: 'deleteWallet' })}
          >
            Delete wallet
          </button>
        </div>
      </header>

      {periods.length === 0 ? (
        <section className="card empty-state center" aria-labelledby="no-periods">
          <h2 id="no-periods">No periods yet</h2>
          <p>
            A period has an opening and a closing date, for example one month. Movements dated
            inside it are added up until it closes.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModal({ kind: 'newPeriod' })}
          >
            Add period
          </button>
        </section>
      ) : (
        <>
          <div className="row">
            <Segmented
              legend="View"
              hideLegend
              value={view}
              options={[
                { value: 'period', label: 'Period' },
                { value: 'compare', label: 'Compare periods' },
              ]}
              onChange={setView}
            />
            <Segmented
              legend="Chart shows"
              hideLegend
              value={flow}
              options={[
                { value: 'out', label: 'Expenses' },
                { value: 'in', label: 'Income' },
              ]}
              onChange={setFlow}
            />
          </div>

          {view === 'compare' ? (
            <CompareView
              periods={periods}
              txs={walletTxs}
              flow={flow}
              categories={data.categories}
              currency={currency}
            />
          ) : (
            period && (
              <>
                <section className="card" aria-label="Period">
                  <div className="card-header">
                    <Field label="Period">
                      {(p) => (
                        <select
                          {...p}
                          className="select"
                          value={period.id}
                          onChange={(e) => setChosenId(e.target.value)}
                        >
                          {periods.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name} ({formatRange(x.start, x.end)})
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                    <div className="row">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setModal({ kind: 'editPeriod', period })}
                      >
                        Edit period
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => setModal({ kind: 'deletePeriod', period })}
                      >
                        Delete period
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setModal({ kind: 'newPeriod' })}
                      >
                        New period
                      </button>
                    </div>
                  </div>
                  <p className="muted small">
                    Opens {formatDate(period.start)} · closes {formatDate(period.end)}
                    {today >= period.start && today <= period.end ? ' · current period' : ''}
                  </p>
                  {orphanCount > 0 && (
                    <p className="small" role="note">
                      {orphanCount === 1
                        ? '1 movement in this wallet is dated outside every period.'
                        : `${orphanCount} movements in this wallet are dated outside every period.`}
                    </p>
                  )}
                </section>

                <section className="tiles" aria-label="Period totals">
                  <div className="tile">
                    <span className="tile-label">Income</span>
                    <span className="tile-value income">{formatSigned(sums.income, currency)}</span>
                  </div>
                  <div className="tile">
                    <span className="tile-label">Expenses</span>
                    <span className="tile-value expense">
                      {formatSigned(-sums.expense, currency)}
                    </span>
                  </div>
                  <div className="tile">
                    <span className="tile-label">Period result</span>
                    <span className={`tile-value ${sums.net < 0 ? 'expense' : 'income'}`}>
                      {formatSigned(sums.net, currency)}
                    </span>
                  </div>
                  <div className="tile">
                    <span className="tile-label">Balance on {formatDate(period.end)}</span>
                    <span className="tile-value">{formatMoney(closing, currency)}</span>
                    <span className="small muted">All movements up to the closing date</span>
                  </div>
                </section>

                <section className="card" aria-labelledby="chart-title">
                  <h2 id="chart-title">{flowLabel} by category</h2>
                  {catTotals.length === 0 ? (
                    <p className="empty-state">No {flowLabel.toLowerCase()} in this period yet.</p>
                  ) : (
                    <div className="chart-row">
                      <CategoryPie
                        totals={catTotals}
                        categories={data.categories}
                        currency={currency}
                        label={`${flowLabel} by category, ${period.name}`}
                      />
                      <div className="chart-side">
                        <CategoryTable
                          totals={catTotals}
                          categories={data.categories}
                          currency={currency}
                          caption={`${flowLabel} by category, ${period.name}`}
                        />
                      </div>
                    </div>
                  )}
                </section>

                <section className="card" aria-labelledby="movements-title">
                  <div className="card-header">
                    <h2 id="movements-title">Movements</h2>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setModal({ kind: 'newTx' })}
                    >
                      Add movement
                    </button>
                  </div>
                  <p role="status" className="small muted">
                    {notice}
                  </p>
                  <TransactionTable
                    txs={periodTxs}
                    categories={data.categories}
                    currency={currency}
                    onEdit={(tx) => setModal({ kind: 'editTx', tx })}
                    onDelete={(tx) => setModal({ kind: 'deleteTx', tx })}
                  />
                </section>
              </>
            )
          )}
        </>
      )}

      {modal?.kind === 'renameWallet' && (
        <WalletForm
          title="Rename wallet"
          initialName={wallet.name}
          submitLabel="Save"
          onSubmit={(name) => dispatch({ type: 'wallet/rename', id: wallet.id, name })}
          onClose={close}
        />
      )}
      {modal?.kind === 'deleteWallet' && (
        <ConfirmDialog
          title="Delete wallet?"
          message={`"${wallet.name}" and all its periods and movements will be deleted. This cannot be undone.`}
          confirmLabel="Delete wallet"
          onConfirm={() => dispatch({ type: 'wallet/delete', id: wallet.id })}
          onClose={close}
        />
      )}
      {(modal?.kind === 'newPeriod' || modal?.kind === 'editPeriod') && (
        <PeriodForm
          walletId={wallet.id}
          periods={periods}
          initial={
            modal.kind === 'editPeriod'
              ? modal.period
              : { name: '', ...suggestNextPeriod(periods, today) }
          }
          onSubmit={(v) => {
            if (modal.kind === 'editPeriod') {
              dispatch({ type: 'period/update', period: { ...modal.period, ...v } })
            } else {
              const p = { id: newId(), walletId: wallet.id, ...v }
              dispatch({ type: 'period/add', period: p })
              setChosenId(p.id)
            }
          }}
          onClose={close}
        />
      )}
      {modal?.kind === 'deletePeriod' && (
        <ConfirmDialog
          title="Delete period?"
          message={`"${modal.period.name}" will be deleted. Its movements stay in the wallet and will appear again in any period that covers their dates.`}
          confirmLabel="Delete period"
          onConfirm={() => {
            dispatch({ type: 'period/delete', id: modal.period.id })
            setChosenId(undefined)
          }}
          onClose={close}
        />
      )}
      {(modal?.kind === 'newTx' || modal?.kind === 'editTx') && (
        <TransactionForm
          walletId={wallet.id}
          categories={data.categories}
          currency={currency}
          initial={modal.kind === 'editTx' ? modal.tx : undefined}
          defaultDate={period ? clamp(today, period.start, period.end) : today}
          onSubmit={saveTx}
          onClose={close}
        />
      )}
      {modal?.kind === 'deleteTx' && (
        <ConfirmDialog
          title="Delete movement?"
          message={`"${modal.tx.name}" (${formatMoney(modal.tx.amount, currency)}) will be deleted.`}
          confirmLabel="Delete movement"
          onConfirm={() => {
            dispatch({ type: 'tx/delete', id: modal.tx.id })
            setNotice(`Deleted "${modal.tx.name}".`)
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
