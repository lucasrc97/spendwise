import { useRef, useState, type FormEvent } from 'react'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import type { Period } from '@shared/types'
import { isIsoDate } from '@shared/validate'
import { findOverlap } from '../lib/calc'
import { formatRange, monthLabel } from '../lib/dates'
import { Dialog } from './Dialog'
import { Field } from './Field'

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
    if (!isIsoDate(start)) next.start = 'Enter the opening date.'
    if (!isIsoDate(end)) next.end = 'Enter the closing date.'
    if (!next.start && !next.end && end < start) {
      next.end = 'The closing date must be on or after the opening date.'
    }
    if (!next.start && !next.end) {
      const clash = findOverlap(periods, { walletId, start, end }, initial.id)
      if (clash) {
        next.form = `These dates overlap "${clash.name}" (${formatRange(clash.start, clash.end)}). Periods in a wallet cannot overlap.`
      }
    }
    setErrors(next)
    if (Object.keys(next).length) return
    onSubmit({ name: name.trim() || monthLabel(start), start, end })
    onClose()
  }

  return (
    <Dialog title={editing ? 'Edit period' : 'New period'} onClose={onClose}>
      <form ref={formRef} className="stack" onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <p className="alert" role="alert">
            {errors.form}
          </p>
        )}
        <div className="form-grid">
          <Field label="Opening date" error={errors.start}>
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
          <Field label="Closing date" error={errors.end}>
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
            label="Name (optional)"
            className="span-all"
            hint={isIsoDate(start) ? `Leave empty to use "${monthLabel(start)}".` : undefined}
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
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {editing ? 'Save' : 'Add period'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
