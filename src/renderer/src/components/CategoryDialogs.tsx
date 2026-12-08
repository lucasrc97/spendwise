import { useId, useState, type FormEvent } from 'react'
import type { Category } from '@shared/types'
import { MAX_CATEGORY_DESCRIPTION } from '@shared/validate'
import { ConfirmDialog, Dialog } from './Dialog'
import { Field } from './Field'
import { useI18n } from '../i18n'

/** Edits a category's description in a text box. Saving it empty removes it. */
export function CategoryDescriptionDialog({
  category,
  onSave,
  onClose,
}: {
  category: Category
  onSave: (description: string) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [value, setValue] = useState(category.description ?? '')

  function submit(e: FormEvent) {
    e.preventDefault()
    onSave(value.trim())
    onClose()
  }

  return (
    <Dialog title={t.settings.descriptionTitle(category.name)} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label={t.settings.description} hint={t.settings.descriptionHint}>
          {(p) => (
            <textarea
              {...p}
              data-autofocus
              className="textarea"
              rows={5}
              maxLength={MAX_CATEGORY_DESCRIPTION}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          )}
        </Field>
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

/**
 * Deletes a category. One in use asks for the category that receives its movements,
 * saved movements and charges; with no other category it explains why it cannot go.
 */
export function DeleteCategoryDialog({
  category,
  categories,
  usage,
  onDelete,
  onClose,
}: {
  category: Category
  categories: Category[]
  usage: { transactions: number; saved: number; plans: number }
  /** `moveTo` is set when the category was in use. */
  onDelete: (moveTo?: Category) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const messageId = useId()
  const others = categories.filter((c) => c.id !== category.id)
  const [target, setTarget] = useState(others[0]?.id ?? '')
  const used = usage.transactions + usage.saved + usage.plans > 0

  if (!used) {
    return (
      <ConfirmDialog
        title={t.settings.deleteCategoryTitle}
        message={t.settings.deleteCategoryMessage(category.name)}
        confirmLabel={t.settings.deleteCategory}
        onConfirm={() => onDelete()}
        onClose={onClose}
      />
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const moveTo = others.find((c) => c.id === target)
    if (!moveTo) return
    onDelete(moveTo)
    onClose()
  }

  const usageText = t.settings.usage(usage.transactions, usage.saved, usage.plans)
  return (
    <Dialog title={t.settings.deleteCategoryTitle} describedById={messageId} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <p id={messageId}>
          {t.settings.deleteUsedMessage(category.name, usageText)}
          {others.length === 0 && ` ${t.settings.noOtherCategory}`}
        </p>
        {others.length > 0 && (
          <Field label={t.settings.moveTo} noMessage>
            {(p) => (
              <select
                {...p}
                data-autofocus
                className="select"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                {others.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          {others.length > 0 && (
            <button type="submit" className="btn btn-danger">
              {t.settings.moveAndDelete}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
