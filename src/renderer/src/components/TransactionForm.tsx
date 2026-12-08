import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { Category, FlowType, Period, Plan, SavedExpense, Transaction } from '@shared/types'
import { isIsoDate, MAX_INSTALLMENTS, PALETTE_SIZE } from '@shared/validate'
import {
  centsToInput,
  currencyDigits,
  currencySymbol,
  formatMoney,
  parseAmount,
} from '../lib/money'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import { formatRange } from '../lib/dates'
import { newId } from '../lib/id'
import { parseInstallments, splitAmount } from '../lib/installments'
import { occurrenceTx } from '../lib/plans'
import { Dialog } from './Dialog'
import { Field } from './Field'
import { InfoTip } from './InfoTip'
import { Segmented } from './Segmented'
import { useI18n } from '../i18n'

const NEW_CATEGORY = '__new__'
/** Select value of "No category", offered only when editing a movement that has none. */
const NO_CATEGORY = ''
const MAX_SUGGESTIONS = 8

const fold = (s: string) => s.trim().toLocaleLowerCase()

/** Saved movements whose name contains the query; names that start with it come first. */
export function matchSaved(saved: SavedExpense[], query: string): SavedExpense[] {
  const q = fold(query)
  if (!q) return []
  return saved
    .filter((x) => fold(x.name).includes(q))
    .sort((a, b) => {
      const pa = fold(a.name).startsWith(q) ? 0 : 1
      const pb = fold(b.name).startsWith(q) ? 0 : 1
      return pa - pb || a.name.localeCompare(b.name)
    })
    .slice(0, MAX_SUGGESTIONS)
}

interface Props {
  walletId: string
  categories: Category[]
  /** Offered while typing the name of a new movement. */
  savedExpenses: SavedExpense[]
  currency: string
  initial?: Transaction
  defaultDate: string
  /**
   * The period the movement is added to or edited in: its date must fall inside it, or it
   * would vanish from the period's table. With installments, only the first is checked.
   */
  period?: Period
  onSubmit: (result: TransactionResult) => void
  onClose: () => void
}

export interface TransactionResult {
  /** The movement; for a new plan, its first occurrence. */
  tx: Transaction
  /** Set when the movement starts installments or a monthly charge. */
  plan: Plan | null
  newCategory: Category | undefined
  /** Set when the movement should also be kept for next time. */
  saved: Omit<SavedExpense, 'id'> | null
}

interface Errors {
  name?: string
  category?: string
  newCategory?: string
  amount?: string
  installments?: string
  date?: string
}

export function TransactionForm({
  walletId,
  categories,
  savedExpenses,
  currency,
  initial,
  defaultDate,
  period,
  onSubmit,
  onClose,
}: Props) {
  const { t } = useI18n()
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [type, setType] = useState<FlowType>(initial?.type ?? 'out')
  // An imported movement may have no category: editing it keeps "No category" until one is chosen.
  const offerNoCategory = Boolean(initial) && initial?.categoryId === undefined
  const [categoryId, setCategoryId] = useState(
    initial ? (initial.categoryId ?? NO_CATEGORY) : (categories[0]?.id ?? NEW_CATEGORY),
  )
  const [newCategoryName, setNewCategoryName] = useState('')
  const chosenCategory = categories.find((c) => c.id === categoryId)
  const digits = currencyDigits(currency)
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amount, digits) : '')
  const [date, setDate] = useState(initial?.date ?? defaultDate)
  // Only when adding: an edited movement is always one movement.
  const [installments, setInstallments] = useState('1')
  const [repeat, setRepeat] = useState(false)
  const [saveIt, setSaveIt] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  // Suggestions: only when adding, so editing never overwrites a movement by accident.
  const [listOpen, setListOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [filledMsg, setFilledMsg] = useState('')
  const listId = useId()
  const optionId = (i: number) => `${listId}-${i}`
  const suggestions = initial ? [] : matchSaved(savedExpenses, name)
  const showList = listOpen && suggestions.length > 0
  const savedSameName = savedExpenses.find((x) => fold(x.name) === fold(name))
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(formRef, errors)
  const preview = amount.trim() ? parseAmount(amount, digits) : null
  // A monthly charge is never split, so the installments field is not used with it.
  const count = initial || repeat ? 1 : parseInstallments(installments, MAX_INSTALLMENTS)
  const split = preview !== null && count !== null && count > 1 ? splitAmount(preview, count) : null

  function fillFrom(x: SavedExpense) {
    setName(x.name)
    setType(x.type)
    // Fields left empty in the saved movement keep what the form has.
    if (x.amount !== undefined) setAmount(centsToInput(x.amount, digits))
    if (x.description) setDescription(x.description)
    if (x.installments !== undefined) setInstallments(String(x.installments))
    const savedCategory = x.categoryId
    if (savedCategory && categories.some((c) => c.id === savedCategory)) {
      setCategoryId(savedCategory)
    }
    setErrors({})
    setListOpen(false)
    setActive(-1)
    setFilledMsg(t.txForm.filledFrom(x.name))
  }

  function onNameKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!suggestions.length) return
      e.preventDefault()
      const n = suggestions.length
      if (!showList) {
        setListOpen(true)
        setActive(e.key === 'ArrowDown' ? 0 : n - 1)
      } else {
        setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % n : (i <= 0 ? n : i) - 1))
      }
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault()
      const x = suggestions[active]
      if (x) fillFrom(x)
    } else if (e.key === 'Escape' && showList) {
      // Closes the list only; the dialog stays open.
      e.preventDefault()
      e.stopPropagation()
      setListOpen(false)
      setActive(-1)
    }
  }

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
    if (count === null) next.installments = t.txForm.installmentsError(MAX_INSTALLMENTS)
    const parts = cents !== null && count !== null ? splitAmount(cents, count) : null
    if (cents !== null && count !== null && !parts) {
      next.installments = t.txForm.installmentsTooSmall(count)
    }
    if (!isIsoDate(date)) next.date = t.txForm.enterDate
    else if (period && (date < period.start || date > period.end)) {
      next.date = t.txForm.dateInPeriod(formatRange(period.start, period.end))
    }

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
    } else if (
      !(offerNoCategory && categoryId === NO_CATEGORY) &&
      !categories.some((c) => c.id === categoryId)
    ) {
      next.category = t.txForm.chooseCategory
    }

    setErrors(next)
    if (Object.keys(next).length || cents === null || count === null || !parts) return
    const desc = description.trim()
    const base = {
      walletId,
      name: trimmedName,
      description: desc,
      categoryId: finalCategoryId,
      type,
    }
    // Only an edited movement can be left with no category, and editing never creates a plan.
    const txBase =
      finalCategoryId === NO_CATEGORY
        ? { walletId, name: trimmedName, description: desc, type }
        : base
    const plan: Plan | null =
      count > 1
        ? { id: newId(), ...base, kind: 'installments', amount: cents, count, start: date }
        : repeat
          ? { id: newId(), ...base, kind: 'repeat', amount: cents, start: date }
          : null
    const tx: Transaction = plan
      ? occurrenceTx(plan, 0, date)
      : {
          id: initial?.id ?? newId(),
          ...txBase,
          amount: cents,
          date,
          // An edited plan movement stays linked to its occurrence.
          ...(initial?.planId !== undefined && {
            planId: initial.planId,
            occurrence: initial.occurrence,
          }),
        }
    const saved = saveIt
      ? {
          name: trimmedName,
          description: desc,
          ...(finalCategoryId !== NO_CATEGORY && { categoryId: finalCategoryId }),
          type,
          amount: cents,
          ...(count > 1 && { installments: count }),
        }
      : null
    onSubmit({ tx, plan, newCategory, saved })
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
              // Positions the suggestions over the form, so they never push it down.
              <div className="combo">
                <input
                  {...p}
                  className="input"
                  value={name}
                  maxLength={80}
                  data-autofocus
                  autoComplete="off"
                  {...(initial
                    ? {}
                    : {
                        role: 'combobox',
                        'aria-autocomplete': 'list' as const,
                        'aria-expanded': showList,
                        'aria-controls': listId,
                        'aria-activedescendant':
                          showList && active >= 0 ? optionId(active) : undefined,
                      })}
                  onChange={(e) => {
                    setName(e.target.value)
                    setListOpen(true)
                    setActive(-1)
                    setFilledMsg('')
                  }}
                  onKeyDown={initial ? undefined : onNameKeyDown}
                  onBlur={() => setListOpen(false)}
                />
                {!initial && (
                  <ul
                    id={listId}
                    role="listbox"
                    aria-label={t.txForm.suggestions}
                    className="combo-list"
                    hidden={!showList}
                  >
                    {showList &&
                      suggestions.map((x, i) => (
                        // Keyboard users choose from the name field (arrow keys, Enter), as in
                        // the ARIA combobox pattern; options never take focus themselves.
                        // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                        <li
                          key={x.id}
                          id={optionId(i)}
                          role="option"
                          aria-selected={i === active}
                          className="combo-option"
                          // Keeps focus in the name field, so the list does not close first.
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => fillFrom(x)}
                        >
                          <span className="combo-name">{x.name}</span>
                          <span className="combo-meta">
                            {[
                              categories.find((c) => c.id === x.categoryId)?.name,
                              x.type === 'out' ? t.txTable.expense : t.txTable.income,
                              x.amount !== undefined && formatMoney(x.amount, currency),
                              x.installments && t.txForm.inInstallments(x.installments),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            )}
          </Field>
          {!initial && (
            <p role="status" className="visually-hidden">
              {filledMsg ||
                (showList && active < 0 ? t.txForm.suggestionCount(suggestions.length) : '')}
            </p>
          )}
          <Field
            label={
              count !== null && count > 1
                ? t.txForm.totalLabel(currencySymbol(currency))
                : t.txForm.amountLabel(currencySymbol(currency))
            }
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
          {!initial && (
            <Field
              label={t.txForm.installments}
              error={errors.installments}
              hint={
                repeat
                  ? t.txForm.installmentsWithRepeat
                  : split
                    ? t.txForm.installmentsSplit(
                        split.length,
                        formatMoney(split[0] as number, currency),
                        formatMoney(split[split.length - 1] as number, currency),
                      )
                    : t.txForm.installmentsHint
              }
            >
              {(p) => (
                <input
                  {...p}
                  className="input num"
                  inputMode="numeric"
                  value={installments}
                  maxLength={3}
                  disabled={repeat}
                  onChange={(e) => setInstallments(e.target.value)}
                />
              )}
            </Field>
          )}
          <Field label={t.txForm.date} error={errors.date}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                value={date}
                min={period?.start}
                max={period?.end}
                onChange={(e) => setDate(e.target.value)}
              />
            )}
          </Field>
          <Field
            label={t.common.category}
            error={errors.category}
            trailing={
              // The slot stays when there is no description, so the select never resizes.
              chosenCategory?.description ? (
                <InfoTip
                  label={t.settings.descriptionOf(chosenCategory.name)}
                  text={chosenCategory.description}
                />
              ) : (
                <span className="info-tip-slot" aria-hidden="true" />
              )
            }
          >
            {(p) => (
              <select
                {...p}
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {offerNoCategory && <option value={NO_CATEGORY}>{t.common.noCategory}</option>}
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={NEW_CATEGORY}>{t.txForm.newCategoryOption}</option>
              </select>
            )}
          </Field>
          {/* Its place is kept while hidden, so choosing "New category" moves nothing. */}
          <div className={categoryId === NEW_CATEGORY ? undefined : 'keep-space'}>
            <Field label={t.txForm.newCategoryName} error={errors.newCategory}>
              {(p) => (
                <input
                  {...p}
                  className="input"
                  value={newCategoryName}
                  maxLength={60}
                  disabled={categoryId !== NEW_CATEGORY}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                />
              )}
            </Field>
          </div>
          {/* Beside the new category slot, so that row is never empty. */}
          {!initial && (
            <CheckField
              label={t.txForm.repeat}
              hint={t.txForm.repeatHint}
              checked={repeat}
              onChange={setRepeat}
            />
          )}
          {!initial && <p className="small muted span-all">{t.txForm.installmentsDates}</p>}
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
          <CheckField
            label={t.txForm.saveForLater}
            className="span-all"
            checked={saveIt}
            onChange={setSaveIt}
            hint={
              saveIt && savedSameName
                ? t.txForm.replacesSaved(savedSameName.name)
                : t.txForm.saveForLaterHint
            }
          />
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

/** A checkbox with a hint kept on two reserved lines. */
function CheckField({
  label,
  hint,
  checked,
  onChange,
  className,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (v: boolean) => void
  className?: string
}) {
  const hintId = useId()
  return (
    <div className={`field ${className ?? ''}`}>
      <label className="check">
        <input
          type="checkbox"
          checked={checked}
          aria-describedby={hintId}
          onChange={(e) => onChange(e.target.checked)}
        />
        {label}
      </label>
      <span id={hintId} className="field-msg field-hint field-msg-2">
        {hint}
      </span>
    </div>
  )
}
