import type { IsoDate, Period, Plan, Transaction } from '@shared/types'
import { addMonths } from './dates'
import { installmentName, splitAmount } from './installments'
import { newId } from './id'

/** One due occurrence of a plan that has not been added as a movement yet. */
export interface Pending {
  plan: Plan
  occurrence: number
  /** The date it is due (same day each month, clamped to short months). */
  due: IsoDate
  amount: number
  /** Due before the period started and still not added. */
  overdue: boolean
}

export const occurrenceDate = (plan: Plan, occurrence: number): IsoDate =>
  addMonths(plan.start, occurrence)

export function occurrenceAmount(plan: Plan, occurrence: number): number {
  if (plan.kind === 'repeat' || plan.count === undefined) return plan.amount
  return splitAmount(plan.amount, plan.count)?.[occurrence] ?? 0
}

export function occurrenceName(plan: Plan, occurrence: number): string {
  return plan.kind === 'installments' && plan.count !== undefined
    ? installmentName(plan.name, occurrence, plan.count)
    : plan.name
}

/** The occurrences of this plan already added as movements. */
export function addedOccurrences(plan: Plan, txs: Transaction[]): Set<number> {
  return new Set(txs.filter((t) => t.planId === plan.id).map((t) => t.occurrence as number))
}

/** The movement for one occurrence, dated `date`. */
export function occurrenceTx(plan: Plan, occurrence: number, date: IsoDate): Transaction {
  return {
    id: newId(),
    walletId: plan.walletId,
    name: occurrenceName(plan, occurrence),
    description: plan.description,
    categoryId: plan.categoryId,
    type: plan.type,
    amount: occurrenceAmount(plan, occurrence),
    date,
    planId: plan.id,
    occurrence,
  }
}

/**
 * What is still to add in a period: occurrences due up to its end that are not added yet,
 * including overdue ones from before it. Cancelled plans show nothing.
 */
export function pendingInPeriod(plans: Plan[], txs: Transaction[], period: Period): Pending[] {
  const out: Pending[] = []
  for (const plan of plans) {
    if (plan.cancelled || plan.walletId !== period.walletId) continue
    const added = addedOccurrences(plan, txs)
    const last = plan.count !== undefined ? plan.count - 1 : Infinity
    for (let k = 0; k <= last; k++) {
      const due = occurrenceDate(plan, k)
      if (due > period.end) break
      if (added.has(k)) continue
      out.push({
        plan,
        occurrence: k,
        due,
        amount: occurrenceAmount(plan, k),
        overdue: due < period.start,
      })
    }
  }
  return out.sort((a, b) =>
    a.due < b.due ? -1 : a.due > b.due ? 1 : a.plan.name.localeCompare(b.plan.name),
  )
}

/** Installments not added yet, in order (empty for a monthly charge). */
export function remainingInstallments(plan: Plan, txs: Transaction[]): number[] {
  if (plan.kind !== 'installments' || plan.count === undefined) return []
  const added = addedOccurrences(plan, txs)
  return Array.from({ length: plan.count }, (_, k) => k).filter((k) => !added.has(k))
}

/** A plan still running: not cancelled and, for installments, not all added. */
export function isActive(plan: Plan, txs: Transaction[]): boolean {
  if (plan.cancelled) return false
  return plan.kind === 'repeat' || remainingInstallments(plan, txs).length > 0
}
