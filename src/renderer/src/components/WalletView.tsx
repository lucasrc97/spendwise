import { useMemo, useState } from 'react'
import type { FlowType, OfxOpenResult, Period, Transaction, Wallet } from '@shared/types'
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
import { formatDate, formatRange, periodName, todayIso } from '../lib/dates'
import { formatMoney, formatSigned } from '../lib/money'
import { newId } from '../lib/id'
import { CategoryPie, CategoryTable } from './CategoryPie'
import { CompareView } from './CompareView'
import { ConfirmDialog } from './Dialog'
import { Field } from './Field'
import { PeriodForm } from './PeriodForm'
import { Segmented } from './Segmented'
import { Tabs } from './Tabs'
import { TransactionForm, type TransactionResult } from './TransactionForm'
import { PendingPanel } from './PendingPanel'
import { pendingInPeriod } from '../lib/plans'
import { TransactionTable } from './TransactionTable'
import { WalletForm } from './WalletForm'
import { useI18n } from '../i18n'
import { ImportOfxDialog } from './ImportOfxDialog'
import type { ImportPlan } from '../lib/ofxImport'

type Modal =
  | { kind: 'renameWallet' }
  | { kind: 'deleteWallet' }
  | { kind: 'newPeriod' }
  | { kind: 'editPeriod'; period: Period }
  | { kind: 'deletePeriod'; period: Period }
  | { kind: 'newTx' }
  | { kind: 'editTx'; tx: Transaction }
  | { kind: 'deleteTx'; tx: Transaction }
  | { kind: 'importOfx'; result: Exclude<OfxOpenResult, { status: 'cancelled' }> }

const clamp = (d: string, lo: string, hi: string) => (d < lo ? lo : d > hi ? hi : d)

export function WalletView({ wallet }: { wallet: Wallet }) {
  const { data, dispatch, api } = useStore()
  const { t } = useI18n()
  const { currency } = data.settings
  const today = todayIso()
  const [view, setView] = useState<'period' | 'compare'>('period')
  const [tab, setTab] = useState<'movements' | 'pending' | 'chart'>('movements')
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
  const close = () => setModal(null)

  function saveTx({ tx, plan, newCategory, saved }: TransactionResult) {
    if (newCategory) dispatch({ type: 'category/add', category: newCategory })
    if (saved) dispatch({ type: 'saved/upsert', saved: { id: newId(), ...saved } })
    if (plan) {
      dispatch({ type: 'plan/add', plan, first: tx })
      setNotice(
        plan.kind === 'repeat'
          ? t.wallet.addedRepeat(plan.name)
          : t.wallet.addedInstallments(plan.name, plan.count ?? 0),
      )
      return
    }
    const editing = data.transactions.some((t) => t.id === tx.id)
    dispatch({ type: editing ? 'tx/update' : 'tx/add', tx })
    setNotice(editing ? t.wallet.updated(tx.name) : t.wallet.added(tx.name))
  }

  async function openOfx() {
    if (!api.openOfx) return
    const result = await api.openOfx()
    if (result.status !== 'cancelled') setModal({ kind: 'importOfx', result })
  }

  function applyImport(plan: ImportPlan) {
    dispatch({ type: 'import/apply', periods: plan.newPeriods, transactions: plan.transactions })
    // Shows the period of the newest imported movement, where the new rows are.
    const last = plan.rows.filter((r) => r.status === 'new').at(-1)
    if (last?.periodId) setChosenId(last.periodId)
    setView('period')
    setTab('movements')
    setNotice(t.ofx.imported(plan.transactions.length, plan.newPeriods.length))
  }

  const flowPicker = (
    <Segmented
      legend={t.wallet.chartShows}
      hideLegend
      value={flow}
      options={[
        { value: 'out', label: t.common.expenses },
        { value: 'in', label: t.common.income },
      ]}
      onChange={setFlow}
    />
  )

  return (
    <div className="content-inner">
      <header className="page-header">
        <h1 tabIndex={-1}>{wallet.name}</h1>
        <div className="row">
          {api.openOfx && (
            <button type="button" className="btn" onClick={() => void openOfx()}>
              {t.ofx.importButton}
            </button>
          )}
          <button type="button" className="btn" onClick={() => setModal({ kind: 'renameWallet' })}>
            {t.wallet.rename}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setModal({ kind: 'deleteWallet' })}
          >
            {t.wallet.deleteWallet}
          </button>
        </div>
      </header>

      {periods.length === 0 ? (
        <section className="card empty-state center" aria-labelledby="no-periods">
          <h2 id="no-periods">{t.wallet.noPeriodsTitle}</h2>
          <p>{t.wallet.noPeriodsText}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModal({ kind: 'newPeriod' })}
          >
            {t.wallet.addPeriod}
          </button>
        </section>
      ) : (
        <>
          <div className="row">
            <Segmented
              legend={t.wallet.view}
              hideLegend
              value={view}
              options={[
                { value: 'period', label: t.wallet.viewPeriod },
                { value: 'compare', label: t.wallet.viewCompare },
              ]}
              onChange={setView}
            />
            {view === 'compare' && flowPicker}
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
                <section className="card" aria-label={t.wallet.period}>
                  <div className="card-header">
                    <Field label={t.wallet.period} noMessage>
                      {(p) => (
                        <select
                          {...p}
                          className="select"
                          value={period.id}
                          onChange={(e) => setChosenId(e.target.value)}
                        >
                          {periods.map((x) => (
                            <option key={x.id} value={x.id}>
                              {periodName(x)} ({formatRange(x.start, x.end)})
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
                        {t.wallet.editPeriod}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => setModal({ kind: 'deletePeriod', period })}
                      >
                        {t.wallet.deletePeriod}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setModal({ kind: 'newPeriod' })}
                      >
                        {t.wallet.newPeriod}
                      </button>
                    </div>
                  </div>
                  <p className="muted small">
                    {t.wallet.opensCloses(formatDate(period.start), formatDate(period.end))}
                    {today >= period.start && today <= period.end ? t.wallet.currentPeriod : ''}
                  </p>
                  {orphanCount > 0 && (
                    <p className="small" role="note">
                      {t.wallet.orphans(orphanCount)}
                    </p>
                  )}
                </section>

                <section className="tiles" aria-label={t.wallet.periodTotals}>
                  <div className="tile">
                    <span className="tile-label">{t.common.income}</span>
                    <span className="tile-value income">{formatSigned(sums.income, currency)}</span>
                  </div>
                  <div className="tile">
                    <span className="tile-label">{t.common.expenses}</span>
                    <span className="tile-value expense">
                      {formatSigned(-sums.expense, currency)}
                    </span>
                  </div>
                  <div className="tile">
                    <span className="tile-label">{t.wallet.periodResult}</span>
                    <span className={`tile-value ${sums.net < 0 ? 'expense' : 'income'}`}>
                      {formatSigned(sums.net, currency)}
                    </span>
                  </div>
                  <div className="tile">
                    <span className="tile-label">{t.wallet.balanceOn(formatDate(period.end))}</span>
                    <span className="tile-value">{formatMoney(closing, currency)}</span>
                    <span className="small muted">{t.wallet.balanceHint}</span>
                  </div>
                </section>

                {/* One reserved notice line for every tab, so a notice never moves the page. */}
                <p role="status" className="small muted status-line">
                  {notice}
                </p>
                <Tabs
                  label={t.wallet.periodDetails}
                  tabs={[
                    { value: 'movements', label: t.wallet.movements },
                    {
                      value: 'pending',
                      label: t.wallet.pendingTab(
                        pendingInPeriod(data.plans, walletTxs, period).length,
                      ),
                    },
                    { value: 'chart', label: t.wallet.chartTab },
                  ]}
                  value={tab}
                  onChange={setTab}
                >
                  {tab === 'pending' ? (
                    <PendingPanel period={period} onNotice={setNotice} />
                  ) : tab === 'chart' ? (
                    <section className="stack" aria-labelledby="chart-title">
                      <div className="card-header">
                        <h2 id="chart-title">{t.wallet.byCategory(flow)}</h2>
                        {flowPicker}
                      </div>
                      {catTotals.length === 0 ? (
                        <p className="empty-state">{t.wallet.noneInPeriod(flow)}</p>
                      ) : (
                        <div className="chart-row">
                          <CategoryPie
                            totals={catTotals}
                            categories={data.categories}
                            currency={currency}
                            label={t.wallet.byCategoryOf(flow, periodName(period))}
                          />
                          <div className="chart-side">
                            <CategoryTable
                              totals={catTotals}
                              categories={data.categories}
                              currency={currency}
                              caption={t.wallet.byCategoryOf(flow, periodName(period))}
                            />
                          </div>
                        </div>
                      )}
                    </section>
                  ) : (
                    <section className="stack" aria-labelledby="movements-title">
                      <div className="card-header">
                        <h2 id="movements-title">{t.wallet.movements}</h2>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => setModal({ kind: 'newTx' })}
                        >
                          {t.wallet.addMovement}
                        </button>
                      </div>
                      <TransactionTable
                        txs={periodTxs}
                        categories={data.categories}
                        currency={currency}
                        onEdit={(tx) => setModal({ kind: 'editTx', tx })}
                        onDelete={(tx) => setModal({ kind: 'deleteTx', tx })}
                      />
                    </section>
                  )}
                </Tabs>
              </>
            )
          )}
        </>
      )}

      {modal?.kind === 'importOfx' && (
        <ImportOfxDialog
          result={modal.result}
          walletId={wallet.id}
          periods={data.periods}
          transactions={data.transactions}
          currency={currency}
          onImport={applyImport}
          onClose={close}
        />
      )}
      {modal?.kind === 'renameWallet' && (
        <WalletForm
          title={t.wallet.renameTitle}
          initialName={wallet.name}
          submitLabel={t.common.save}
          onSubmit={(name) => dispatch({ type: 'wallet/rename', id: wallet.id, name })}
          onClose={close}
        />
      )}
      {modal?.kind === 'deleteWallet' && (
        <ConfirmDialog
          title={t.wallet.deleteWalletTitle}
          message={t.wallet.deleteWalletMessage(wallet.name)}
          confirmLabel={t.wallet.deleteWallet}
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
          title={t.wallet.deletePeriodTitle}
          message={t.wallet.deletePeriodMessage(periodName(modal.period))}
          confirmLabel={t.wallet.deletePeriod}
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
          savedExpenses={data.savedExpenses}
          currency={currency}
          initial={modal.kind === 'editTx' ? modal.tx : undefined}
          defaultDate={period ? clamp(today, period.start, period.end) : today}
          period={period}
          onSubmit={saveTx}
          onClose={close}
        />
      )}
      {modal?.kind === 'deleteTx' && (
        <ConfirmDialog
          title={t.wallet.deleteTxTitle}
          message={t.wallet.deleteTxMessage(modal.tx.name, formatMoney(modal.tx.amount, currency))}
          confirmLabel={t.wallet.deleteTx}
          onConfirm={() => {
            dispatch({ type: 'tx/delete', id: modal.tx.id })
            setNotice(t.wallet.deleted(modal.tx.name))
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
