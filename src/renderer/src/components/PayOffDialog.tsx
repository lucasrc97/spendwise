import { useRef, useState, type FormEvent } from 'react'
import type { Period, Plan } from '@shared/types'
import { isIsoDate } from '@shared/validate'
import { formatRange, todayIso } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { occurrenceAmount } from '../lib/plans'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import { Dialog } from './Dialog'
import { Field } from './Field'
import { useI18n } from '../i18n'

interface Props {
  plan: Plan
  /** The installments not added yet. */
  remaining: number[]
  period: Period
  currency: string
  onConfirm: (date: string) => void
  onClose: () => void
}

/** Adds every installment still to pay on one date inside the period (paying off early). */
export function PayOffDialog({ plan, remaining, period, currency, onConfirm, onClose }: Props) {
  const { t } = useI18n()
  const today = todayIso()
  const [date, setDate] = useState(
    today < period.start ? period.start : today > period.end ? period.end : today,
  )
  const [error, setError] = useState<string>()
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(formRef, error)
  const total = remaining.reduce((sum, k) => sum + occurrenceAmount(plan, k), 0)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!isIsoDate(date)) return setError(t.txForm.enterDate)
    if (date < period.start || date > period.end) {
      return setError(t.txForm.dateInPeriod(formatRange(period.start, period.end)))
    }
    onConfirm(date)
    onClose()
  }

  return (
    <Dialog title={t.pending.payOffTitle} describedById="payoff-text" onClose={onClose}>
      <form ref={formRef} className="stack" onSubmit={handleSubmit} noValidate>
        <p id="payoff-text">
          <strong>{plan.name}</strong> ·{' '}
          {t.pending.payOffText(remaining.length, formatMoney(total, currency))}
        </p>
        <Field label={t.txForm.date} error={error}>
          {(p) => (
            <input
              {...p}
              type="date"
              className="input"
              value={date}
              min={period.start}
              max={period.end}
              data-autofocus
              onChange={(e) => setDate(e.target.value)}
            />
          )}
        </Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="submit" className="btn btn-primary">
            {t.pending.payOffConfirm}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
