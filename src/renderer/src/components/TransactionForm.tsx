import { useRef, useState, type FormEvent } from 'react'
import type { Category, FlowType, Transaction } from '@shared/types'
import { isIsoDate, PALETTE_SIZE } from '@shared/validate'
import {
  centsToInput,
  currencyDigits,
  currencySymbol,
  formatMoney,
  parseAmount,
} from '../lib/money'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import { newId } from '../lib/id'
import { Dialog } from './Dialog'
import { Field } from './Field'
import { Segmented } from './Segmented'
import { useI18n } from '../i18n'

const NEW_CATEGORY = '__new__'

interface Props {
  walletId: string
  categories: Category[]
  currency: string
  initial?: Transaction
  defaultDate: string
  onSubmit: (tx: Transaction, newCategory?: Category) => void
  onClose: () => void
}

interface Errors {
  name?: string
  category?: string
  newCategory?: string
  amount?: string
  date?: string
}

export function TransactionForm({
  walletId,
  categories,
  currency,
  initial,
  defaultDate,
  onSubmit,
  onClose,
}: Props) {
  const { t } = useI18n()
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [type, setType] = useState<FlowType>(initial?.type ?? 'out')
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? categories[0]?.id ?? NEW_CATEGORY,
  )
  const [newCategoryName, setNewCategoryName] = useState('')
  const digits = currencyDigits(currency)
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amount, digits) : '')
  const [date, setDate] = useState(initial?.date ?? defaultDate)
  const [errors, setErrors] = useState<Errors>({})
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(formRef, errors)
  const preview = amount.trim() ? parseAmount(amount, digits) : null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const next: Errors = {}
    const trimmedName = name.trim()
    if (!trimmedName) next.name = t.common.enterName
    const cents = parseAmount(amount, digits)
    if (cents === null) {
      next.amount =
        digits === 0
          ? t.txForm.wholeAmount(centsToInput(1200, 0))
          : t.txForm.amountError(centsToInput(1250, digits))
    }
    if (!isIsoDate(date)) next.date = t.txForm.enterDate

    let newCategory: Category | undefined
    let finalCategoryId = categoryId
    if (categoryId === NEW_CATEGORY) {
      const catName = newCategoryName.trim()
      if (!catName) {
        next.newCategory = t.txForm.enterNewCategory
      } else {
        const existing = categories.find((c) => c.name.toLowerCase() === catName.toLowerCase())
        if (existing) {
          finalCategoryId = existing.id
        } else {
          newCategory = { id: newId(), name: catName, color: categories.length % PALETTE_SIZE }
          finalCategoryId = newCategory.id
        }
      }
    } else if (!categories.some((c) => c.id === categoryId)) {
      next.category = t.txForm.chooseCategory
    }

    setErrors(next)
    if (Object.keys(next).length || cents === null) return
    onSubmit(
      {
        id: initial?.id ?? newId(),
        walletId,
        name: trimmedName,
        description: description.trim(),
        categoryId: finalCategoryId,
        type,
        amount: cents,
        date,
      },
      newCategory,
    )
    onClose()
  }

  return (
    <Dialog title={initial ? t.txForm.editTitle : t.txForm.addTitle} onClose={onClose}>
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
            label={t.txForm.amountLabel(currencySymbol(currency))}
            error={errors.amount}
            hint={preview !== null ? `= ${formatMoney(preview, currency)}` : t.txForm.amountHint}
          >
            {(p) => (
              <input
                {...p}
                className="input num"
                inputMode="decimal"
                value={amount}
                placeholder={centsToInput(0, digits)}
                onChange={(e) => setAmount(e.target.value)}
              />
            )}
          </Field>
          <Field label={t.txForm.date} error={errors.date}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            )}
          </Field>
          <Field label={t.common.category} error={errors.category}>
            {(p) => (
              <select
                {...p}
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={NEW_CATEGORY}>{t.txForm.newCategoryOption}</option>
              </select>
            )}
          </Field>
          {categoryId === NEW_CATEGORY && (
            <Field label={t.txForm.newCategoryName} error={errors.newCategory}>
              {(p) => (
                <input
                  {...p}
                  className="input"
                  value={newCategoryName}
                  maxLength={60}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                />
              )}
            </Field>
          )}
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
            {initial ? t.common.save : t.txForm.add}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
