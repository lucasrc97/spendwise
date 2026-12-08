import { useRef, useState, type FormEvent } from 'react'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import type { Period } from '@shared/types'
import { isIsoDate } from '@shared/validate'
import { findOverlap } from '../lib/calc'
import { formatRange, monthLabel, periodName } from '../lib/dates'
import { Dialog } from './Dialog'
import { Field } from './Field'
import { useI18n } from '../i18n'

interface Props {
  walletId: string
  periods: Period[]
  initial: { id?: string; name: string; start: string; end: string }
  onSubmit: (values: { name: string; start: string; end: string }) => void
  onClose: () => void
}

interface Errors {
  start?: string
  end?: string
  form?: string
}

export function PeriodForm({ walletId, periods, initial, onSubmit, onClose }: Props) {
  const { t } = useI18n()
  const [name, setName] = useState(initial.name)
  const [start, setStart] = useState(initial.start)
  const [end, setEnd] = useState(initial.end)
  const [errors, setErrors] = useState<Errors>({})
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(formRef, errors)
  const editing = Boolean(initial.id)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const next: Errors = {}
    if (!isIsoDate(start)) next.start = t.periodForm.enterOpening
    if (!isIsoDate(end)) next.end = t.periodForm.enterClosing
    if (!next.start && !next.end && end < start) {
      next.end = t.periodForm.closingBeforeOpening
    }
    if (!next.start && !next.end) {
      const clash = findOverlap(periods, { walletId, start, end }, initial.id)
      if (clash) {
        next.form = t.periodForm.overlap(periodName(clash), formatRange(clash.start, clash.end))
      }
    }
    setErrors(next)
    if (Object.keys(next).length) return
    // An empty name is kept empty, so the month shows in whatever language is chosen later.
    onSubmit({ name: name.trim(), start, end })
    onClose()
  }

  return (
    <Dialog title={editing ? t.periodForm.editTitle : t.periodForm.newTitle} onClose={onClose}>
      <form ref={formRef} className="stack" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <Field label={t.periodForm.opening} error={errors.start}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                value={start}
                required
                data-autofocus
                onChange={(e) => setStart(e.target.value)}
              />
            )}
          </Field>
          <Field label={t.periodForm.closing} error={errors.end}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                value={end}
                min={start || undefined}
                required
                onChange={(e) => setEnd(e.target.value)}
              />
            )}
          </Field>
          <Field
            label={t.periodForm.nameOptional}
            className="span-all"
            hint={isIsoDate(start) ? t.periodForm.nameHint(monthLabel(start)) : undefined}
          >
            {(p) => (
              <input
                {...p}
                className="input"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
        </div>
        {/* Reserved above the buttons, so the overlap message moves nothing. */}
        <div className="status-line status-line-2">
          {errors.form && (
            <p className="field-error" role="alert">
              {errors.form}
            </p>
          )}
        </div>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="submit" className="btn btn-primary">
            {editing ? t.common.save : t.periodForm.add}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
