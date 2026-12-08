import { useRef, useState, type FormEvent } from 'react'
import type { Category, FlowType, SavedExpense } from '@shared/types'
import { MAX_INSTALLMENTS } from '@shared/validate'
import {
  centsToInput,
  currencyDigits,
  currencySymbol,
  formatMoney,
  parseAmount,
} from '../lib/money'
import { parseInstallments, splitAmount } from '../lib/installments'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import { Dialog } from './Dialog'
import { Field } from './Field'
import { Segmented } from './Segmented'
import { useI18n } from '../i18n'

interface Props {
  saved: SavedExpense
  categories: Category[]
  currency: string
  /** True when another saved movement already has this name (case ignored). */
  isNameTaken: (name: string) => boolean
  onSubmit: (saved: SavedExpense) => void
  onClose: () => void
}

interface Errors {
  name?: string
  amount?: string
  installments?: string
}

/** Edits a saved movement. Only the name is required; empty fields are stored as not set. */
export function SavedExpenseForm({
  saved,
  categories,
  currency,
  isNameTaken,
  onSubmit,
  onClose,
}: Props) {
  const { t } = useI18n()
  const digits = currencyDigits(currency)
  const [name, setName] = useState(saved.name)
  const [type, setType] = useState<FlowType>(saved.type)
  const [amount, setAmount] = useState(
    saved.amount !== undefined ? centsToInput(saved.amount, digits) : '',
  )
  const [installments, setInstallments] = useState(
    saved.installments !== undefined ? String(saved.installments) : '',
  )
  const [categoryId, setCategoryId] = useState(saved.categoryId ?? '')
  const [description, setDescription] = useState(saved.description)
  const [errors, setErrors] = useState<Errors>({})
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(formRef, errors)
  const preview = amount.trim() ? parseAmount(amount, digits) : null
  const count = installments.trim() ? parseInstallments(installments, MAX_INSTALLMENTS) : 1
  // Shows how the saved amount will be split, as the movement form does.
  const split = preview !== null && count !== null && count > 1 ? splitAmount(preview, count) : null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const next: Errors = {}
    const trimmedName = name.trim()
    if (!trimmedName) next.name = t.common.enterName
    else if (isNameTaken(trimmedName)) next.name = t.settings.savedNameUsed
    const cents = amount.trim() ? parseAmount(amount, digits) : undefined
    if (cents === null) {
      next.amount =
        digits === 0
          ? t.txForm.wholeAmount(centsToInput(1200, 0))
          : t.txForm.amountError(centsToInput(1250, digits))
    }
    if (count === null) next.installments = t.txForm.installmentsError(MAX_INSTALLMENTS)
    else if (typeof cents === 'number' && count > cents)
      next.installments = t.txForm.installmentsTooSmall(count)
    setErrors(next)
    if (Object.keys(next).length || cents === null || count === null) return
    const category = categories.some((c) => c.id === categoryId) ? categoryId : undefined
    onSubmit({
      id: saved.id,
      name: trimmedName,
      description: description.trim(),
      type,
      ...(category !== undefined && { categoryId: category }),
      ...(cents !== undefined && { amount: cents }),
      ...(count > 1 && { installments: count }),
    })
    onClose()
  }

  return (
    <Dialog title={t.settings.editSavedTitle} onClose={onClose}>
      <form ref={formRef} className="stack" onSubmit={handleSubmit} noValidate>
        <Segmented
          legend={t.txForm.type}
          value={type}
          options={[
            { value: 'out', label: t.txForm.expenseOut },
            { value: 'in', label: t.txForm.incomeIn },
          ]}
          onChange={setType}
        />
        <div className="form-grid">
          <Field label={t.common.name} error={errors.name} className="span-all">
            {(p) => (
              <input
                {...p}
                className="input"
                value={name}
                maxLength={80}
                data-autofocus
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
          <Field
            label={t.settings.amountOptional(currencySymbol(currency))}
            error={errors.amount}
            hint={preview !== null ? `= ${formatMoney(preview, currency)}` : t.txForm.amountHint}
          >
            {(p) => (
              <input
                {...p}
                className="input num"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            )}
          </Field>
          <Field
            label={t.settings.installmentsOptional}
            error={errors.installments}
            hint={
              split
                ? t.txForm.installmentsSplit(
                    split.length,
                    formatMoney(split[0] as number, currency),
                    formatMoney(split[split.length - 1] as number, currency),
                  )
                : t.settings.installmentsSavedHint
            }
          >
            {(p) => (
              <input
                {...p}
                className="input num"
                inputMode="numeric"
                value={installments}
                maxLength={3}
                onChange={(e) => setInstallments(e.target.value)}
              />
            )}
          </Field>
          <Field label={t.settings.categoryOptional}>
            {(p) => (
              <select
                {...p}
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">{t.settings.noCategory}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t.txForm.descriptionOptional} className="span-all">
            {(p) => (
              <textarea
                {...p}
                className="textarea"
                value={description}
                maxLength={500}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </Field>
        </div>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="submit" className="btn btn-primary">
            {t.common.save}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
