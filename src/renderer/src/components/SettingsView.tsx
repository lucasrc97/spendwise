import { useId, useRef, useState, type FormEvent } from 'react'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import type { Category, Language, SavedExpense, ThemePref } from '@shared/types'
import { LANGUAGES } from '@shared/language'
import { isCurrencyCode, PALETTE_SIZE } from '@shared/validate'
import { useStore } from '../state/store'
import { categoryUsage } from '../state/reducer'
import { COMMON_CURRENCIES, currencySymbol, formatMoney, formatSigned } from '../lib/money'
import { categoryColor, normalizeHex } from '../lib/palette'
import { useTheme } from '../lib/themeContext'
import { newId } from '../lib/id'
import { ConfirmDialog } from './Dialog'
import { SavedExpenseForm } from './SavedExpenseForm'
import { CategoryDescriptionDialog, DeleteCategoryDialog } from './CategoryDialogs'
import { InfoTip } from './InfoTip'
import { Field } from './Field'
import { Segmented } from './Segmented'
import { useI18n } from '../i18n'
import { LANGUAGE_NAMES } from '../i18n/messages'

const OTHER = '__other__'

export function SettingsView() {
  const { data, dispatch, api } = useStore()
  const { t } = useI18n()
  const { currency, theme } = data.settings
  const [backupMsg, setBackupMsg] = useState('')
  const [confirmImport, setConfirmImport] = useState<typeof data | null>(null)

  async function doExport() {
    try {
      const ok = await api.exportData(data)
      setBackupMsg(ok ? t.settings.exported : t.settings.exportCancelled)
    } catch {
      setBackupMsg(t.settings.exportError)
    }
  }

  async function doImport() {
    try {
      const imported = await api.importData()
      if (imported === null) {
        setBackupMsg(t.settings.nothingImported)
        return
      }
      setConfirmImport(imported as typeof data)
    } catch {
      setBackupMsg(t.settings.readError)
    }
  }

  return (
    <div className="content-inner">
      <h1 tabIndex={-1}>{t.settings.title}</h1>

      <LanguageSettings />

      {/* Keyed by currency: an import or a new code resets the form to the saved value. */}
      <CurrencySettings key={currency} />

      <section className="card" aria-labelledby="theme-title">
        <h2 id="theme-title">{t.settings.appearance}</h2>
        <Segmented<ThemePref>
          legend={t.settings.theme}
          value={theme}
          options={[
            { value: 'system', label: t.settings.themeSystem },
            { value: 'light', label: t.settings.themeLight },
            { value: 'dark', label: t.settings.themeDark },
          ]}
          onChange={(t) => dispatch({ type: 'settings/update', patch: { theme: t } })}
        />
      </section>

      <CategoryManager />

      <SavedExpenses />

      <section className="card" aria-labelledby="backup-title">
        <h2 id="backup-title">{t.settings.backup}</h2>
        <p className="small muted">{t.settings.backupText}</p>
        <div className="row">
          <button type="button" className="btn" onClick={doExport}>
            {t.settings.exportData}
          </button>
          <button type="button" className="btn" onClick={doImport}>
            {t.settings.importData}
          </button>
        </div>
        <p role="status" className="small status-line">
          {backupMsg}
        </p>
      </section>

      {confirmImport && (
        <ConfirmDialog
          title={t.settings.replaceTitle}
          message={t.settings.replaceMessage(
            confirmImport.wallets.length,
            confirmImport.transactions.length,
          )}
          confirmLabel={t.settings.replaceConfirm}
          onConfirm={() => {
            dispatch({ type: 'replace', data: confirmImport })
            setBackupMsg(t.settings.imported)
          }}
          onClose={() => setConfirmImport(null)}
        />
      )}
    </div>
  )
}

function LanguageSettings() {
  const { data, api, saveThenApply } = useStore()
  const { t } = useI18n()
  const { language } = data.settings
  const [draft, setDraft] = useState(language)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Refs, because focus and change events can arrive before React re-renders.
  const askingRef = useRef(false)
  const busyRef = useRef(false)
  // On Windows, arrow keys and typing on a closed select change it at once; those
  // changes only move the choice, and Enter or leaving the field confirms it.
  const fromKeyboard = useRef(false)

  function confirm(next: Language) {
    if (next === language || askingRef.current || busyRef.current) return
    // Outside Electron there is nothing to restart, so the change applies at once.
    if (!api.relaunch) return void apply(next)
    askingRef.current = true
    setAsking(true)
  }

  function closeDialog() {
    askingRef.current = false
    setAsking(false)
    if (!busyRef.current) setDraft(language)
  }

  async function apply(lang: Language) {
    busyRef.current = true
    setBusy(true)
    setError('')
    const setLanguage = (l: Language) =>
      saveThenApply({ type: 'settings/update', patch: { language: l } })
    const fail = (message: string) => {
      busyRef.current = false
      setBusy(false)
      setDraft(language)
      setError(message)
    }
    try {
      await setLanguage(lang)
    } catch {
      return fail(api.relaunch ? t.settings.restartSaveError : t.app.saveError)
    }
    if (!api.relaunch) {
      busyRef.current = false
      return setBusy(false)
    }
    try {
      // The native calendar takes its format from the language the app started with.
      await api.relaunch()
    } catch {
      // Without a restart the calendar keeps the old format, so the old language returns.
      await setLanguage(language).catch(() => undefined)
      fail(t.settings.restartError)
    }
  }

  return (
    <section className="card" aria-labelledby="language-title">
      <h2 id="language-title">{t.settings.language}</h2>
      <Field label={t.settings.language} noMessage>
        {(p) => (
          <select
            {...p}
            className="select"
            value={draft}
            disabled={busy}
            onPointerDown={() => {
              fromKeyboard.current = false
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                confirm(draft)
              } else if (e.key !== 'Tab' && e.key !== 'Shift') {
                fromKeyboard.current = true
              }
            }}
            onChange={(e) => {
              const next = e.target.value as Language
              setDraft(next)
              if (!fromKeyboard.current) confirm(next)
            }}
            onBlur={() => confirm(draft)}
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l} lang={l}>
                {LANGUAGE_NAMES[l]}
              </option>
            ))}
          </select>
        )}
      </Field>
      {/* One reserved line for "Restarting…" or an error, so neither moves the page. */}
      <div className="status-line">
        <p role="status" className="small">
          {busy ? t.settings.restarting : ''}
        </p>
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
      </div>
      {asking && (
        <ConfirmDialog
          title={t.settings.restartTitle}
          message={t.settings.restartMessage}
          confirmLabel={t.settings.ok}
          tone="primary"
          onConfirm={() => void apply(draft)}
          onClose={closeDialog}
        />
      )}
    </section>
  )
}

function CurrencySettings() {
  const { data, dispatch } = useStore()
  const { t } = useI18n()
  const { currency } = data.settings
  const isCommon = (COMMON_CURRENCIES as readonly string[]).includes(currency)
  const [customMode, setCustomMode] = useState(!isCommon)
  const [customCode, setCustomCode] = useState(isCommon ? '' : currency)
  const [codeError, setCodeError] = useState<string>()
  const codeFormRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(codeFormRef, codeError)

  function applyCustom(e: FormEvent) {
    e.preventDefault()
    const code = customCode.trim().toUpperCase()
    if (!isCurrencyCode(code)) {
      setCodeError(t.settings.isoError)
      return
    }
    setCodeError(undefined)
    dispatch({ type: 'settings/update', patch: { currency: code } })
  }

  return (
    <section className="card" aria-labelledby="currency-title">
      <h2 id="currency-title">{t.settings.currency}</h2>
      <div className="form-grid">
        <Field label={t.settings.currency} hint={t.settings.example(formatMoney(123456, currency))}>
          {(p) => (
            <select
              {...p}
              className="select"
              value={customMode ? OTHER : currency}
              onChange={(e) => {
                if (e.target.value === OTHER) {
                  setCustomMode(true)
                  setCustomCode(currency)
                } else {
                  setCustomMode(false)
                  dispatch({ type: 'settings/update', patch: { currency: e.target.value } })
                }
              }}
            >
              {COMMON_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c} ({currencySymbol(c)})
                </option>
              ))}
              <option value={OTHER}>{t.settings.otherCode}</option>
            </select>
          )}
        </Field>
        {customMode && (
          <form ref={codeFormRef} onSubmit={applyCustom} noValidate>
            <Field
              label={t.settings.isoCode}
              error={codeError}
              trailing={
                <button type="submit" className="btn">
                  {t.settings.apply}
                </button>
              }
            >
              {(p) => (
                <input
                  {...p}
                  className="input"
                  value={customCode}
                  maxLength={3}
                  onChange={(e) => setCustomCode(e.target.value)}
                />
              )}
            </Field>
          </form>
        )}
      </div>
      <p className="small muted">{t.settings.currencyNote}</p>
    </section>
  )
}

function CategoryManager() {
  const { data, dispatch } = useStore()
  const theme = useTheme()
  const { t } = useI18n()
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string>()
  const addFormRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(addFormRef, error)
  const [msg, setMsg] = useState('')
  const [toDelete, setToDelete] = useState<Category | null>(null)
  const [toDescribe, setToDescribe] = useState<Category | null>(null)
  // A rename error shows under the table, not in the row, so rows never change height.
  const nameErrorId = useId()
  const [nameError, setNameError] = useState<{ id: string; message: string } | null>(null)
  /** Shows or clears the shared error line for one control (a name or a hex field). */
  const reportError = (key: string) => (message: string | undefined) => {
    if (message) setMsg('')
    setNameError((prev) => (message ? { id: key, message } : prev?.id === key ? null : prev))
  }
  const update = (category: Category) => dispatch({ type: 'category/update', category })

  const nameTaken = (name: string, exceptId?: string) =>
    data.categories.some((c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase())

  function add(e: FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return setError(t.common.enterName)
    if (nameTaken(name)) return setError(t.settings.categoryExists)
    setError(undefined)
    dispatch({
      type: 'category/add',
      category: { id: newId(), name, color: data.categories.length % PALETTE_SIZE },
    })
    setNewName('')
    setMsg(t.settings.categoryAdded(name))
  }

  return (
    <section className="card" aria-labelledby="categories-title">
      <h2 id="categories-title">{t.settings.categories}</h2>
      <form ref={addFormRef} onSubmit={add} noValidate>
        <Field
          label={t.settings.newCategory}
          error={error}
          trailing={
            <button type="submit" className="btn">
              {t.settings.addCategory}
            </button>
          }
        >
          {(p) => (
            <input
              {...p}
              className="input"
              value={newName}
              maxLength={60}
              onChange={(e) => setNewName(e.target.value)}
            />
          )}
        </Field>
      </form>
      {data.categories.length === 0 ? (
        <p className="empty-state">{t.settings.noCategories}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.common.name}</th>
                <th scope="col">{t.settings.description}</th>
                <th scope="col">{t.settings.color}</th>
                <th scope="col">
                  <span className="visually-hidden">{t.common.actions}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.categories.map((c) => {
                return (
                  <tr key={c.id}>
                    <td>
                      <CategoryNameInput
                        // A new name from outside (language, import) resets the field.
                        key={c.name}
                        category={c}
                        error={nameError?.id === c.id ? nameError.message : undefined}
                        errorId={nameErrorId}
                        onError={reportError(c.id)}
                        isTaken={(n) => nameTaken(n, c.id)}
                        onSave={(name) => update({ ...c, name })}
                      />
                    </td>
                    <td>
                      <span className="row nowrap">
                        {c.description ? (
                          <InfoTip label={t.settings.descriptionOf(c.name)} text={c.description} />
                        ) : (
                          <span className="info-tip-slot">
                            <span aria-hidden="true">—</span>
                            <span className="visually-hidden">{t.settings.notSet}</span>
                          </span>
                        )}
                        <button
                          type="button"
                          className="btn btn-small"
                          aria-label={t.settings.editDescriptionLabel(c.name)}
                          onClick={() => setToDescribe(c)}
                        >
                          {t.common.edit}
                        </button>
                      </span>
                    </td>
                    <td>
                      <CategoryColorInput
                        category={c}
                        theme={theme}
                        error={nameError?.id === `${c.id}:hex` ? nameError.message : undefined}
                        errorId={nameErrorId}
                        onError={reportError(`${c.id}:hex`)}
                        onSave={update}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-small btn-danger"
                        aria-label={t.settings.deleteNamed(c.name)}
                        onClick={() => setToDelete(c)}
                      >
                        {t.common.delete}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="status-line">
        {nameError && (
          <p id={nameErrorId} role="alert" className="field-error">
            {nameError.message}
          </p>
        )}
        <p role="status" className="small">
          {msg}
        </p>
      </div>
      <p className="small muted">{t.settings.categoryNote}</p>
      {toDelete && (
        <DeleteCategoryDialog
          category={toDelete}
          categories={data.categories}
          usage={categoryUsage(data, toDelete.id)}
          onDelete={(moveTo) => {
            dispatch({ type: 'category/delete', id: toDelete.id, moveTo: moveTo?.id })
            setNameError(null)
            setMsg(
              moveTo
                ? t.settings.categoryMoved(toDelete.name, moveTo.name)
                : t.settings.categoryDeleted(toDelete.name),
            )
          }}
          onClose={() => setToDelete(null)}
        />
      )}
      {toDescribe && (
        <CategoryDescriptionDialog
          category={toDescribe}
          onSave={(description) => {
            const next: Category = { ...toDescribe, description }
            if (!description) delete next.description
            update(next)
            setMsg(
              description
                ? t.settings.descriptionSaved(toDescribe.name)
                : t.settings.descriptionRemoved(toDescribe.name),
            )
          }}
          onClose={() => setToDescribe(null)}
        />
      )}
    </section>
  )
}

function SavedExpenses() {
  const { data, dispatch } = useStore()
  const { t } = useI18n()
  const { currency } = data.settings
  const [msg, setMsg] = useState('')
  const [toDelete, setToDelete] = useState<SavedExpense | null>(null)
  const [toEdit, setToEdit] = useState<SavedExpense | null>(null)
  const notSet = (
    <>
      <span aria-hidden="true">—</span>
      <span className="visually-hidden">{t.settings.notSet}</span>
    </>
  )
  const sorted = [...data.savedExpenses].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <section className="card" aria-labelledby="saved-title">
      <h2 id="saved-title">{t.settings.saved}</h2>
      <p className="small muted">{t.settings.savedText}</p>
      {sorted.length === 0 ? (
        <p className="empty-state">{t.settings.savedEmpty}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="visually-hidden">{t.settings.savedCaption}</caption>
            <thead>
              <tr>
                <th scope="col">{t.common.name}</th>
                <th scope="col">{t.txTable.type}</th>
                <th scope="col">{t.common.category}</th>
                <th scope="col" className="right">
                  {t.common.amount}
                </th>
                <th scope="col" className="right">
                  {t.txForm.installments}
                </th>
                <th scope="col">
                  <span className="visually-hidden">{t.common.actions}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((x) => (
                <tr key={x.id}>
                  <td>
                    <div>{x.name}</div>
                    {x.description && <div className="muted">{x.description}</div>}
                  </td>
                  <td>{x.type === 'out' ? t.txTable.expense : t.txTable.income}</td>
                  <td>
                    {x.categoryId === undefined
                      ? notSet
                      : (data.categories.find((c) => c.id === x.categoryId)?.name ??
                        t.common.unknownCategory)}
                  </td>
                  {x.amount === undefined ? (
                    <td className="right">{notSet}</td>
                  ) : (
                    <td className={`right num ${x.type === 'in' ? 'income' : 'expense'}`}>
                      {formatSigned(x.type === 'in' ? x.amount : -x.amount, currency)}
                    </td>
                  )}
                  <td className="right num">{x.installments ? `${x.installments}×` : notSet}</td>
                  <td>
                    <div className="row actions">
                      <button
                        type="button"
                        className="btn btn-small"
                        aria-label={t.settings.editSavedNamed(x.name)}
                        onClick={() => setToEdit(x)}
                      >
                        {t.common.edit}
                      </button>
                      <button
                        type="button"
                        className="btn btn-small btn-danger"
                        aria-label={t.settings.deleteSavedNamed(x.name)}
                        onClick={() => setToDelete(x)}
                      >
                        {t.common.delete}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p role="status" className="small status-line">
        {msg}
      </p>
      {toEdit && (
        <SavedExpenseForm
          saved={toEdit}
          categories={data.categories}
          currency={currency}
          isNameTaken={(n) =>
            data.savedExpenses.some(
              (o) =>
                o.id !== toEdit.id &&
                o.name.trim().toLocaleLowerCase() === n.trim().toLocaleLowerCase(),
            )
          }
          onSubmit={(next) => {
            dispatch({ type: 'saved/update', saved: next })
            setMsg(t.settings.savedUpdated(next.name))
          }}
          onClose={() => setToEdit(null)}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          title={t.settings.deleteSavedTitle}
          message={t.settings.deleteSavedMessage(toDelete.name)}
          confirmLabel={t.settings.deleteSaved}
          onConfirm={() => {
            dispatch({ type: 'saved/delete', id: toDelete.id })
            setMsg(t.settings.savedDeleted(toDelete.name))
          }}
          onClose={() => setToDelete(null)}
        />
      )}
    </section>
  )
}

function CategoryNameInput({
  category,
  error,
  errorId,
  onError: setError,
  isTaken,
  onSave,
}: {
  category: Category
  error: string | undefined
  /** Id of the shared line under the table where the error is shown. */
  errorId: string
  onError: (message: string | undefined) => void
  isTaken: (name: string) => boolean
  onSave: (name: string) => void
}) {
  const { t } = useI18n()
  const [value, setValue] = useState(category.name)

  function commit() {
    const name = value.trim()
    if (name === category.name) return setError(undefined)
    if (!name) return setError(t.common.enterName)
    if (isTaken(name)) return setError(t.settings.nameUsed)
    setError(undefined)
    onSave(name)
  }

  return (
    <div className="field">
      <input
        className="input"
        aria-label={t.settings.categoryNameOf(category.name)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={value}
        maxLength={60}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          if (e.key === 'Escape') {
            setValue(category.name)
            setError(undefined)
          }
        }}
      />
    </div>
  )
}

const CUSTOM = 'custom'

/**
 * A category's color: one of the palette colors (they adapt to the theme) or a custom one
 * picked with the system color picker or typed as a hex code. The custom controls keep
 * their place while hidden, so switching never resizes the table.
 */
function CategoryColorInput({
  category,
  theme,
  error,
  errorId,
  onError,
  onSave,
}: {
  category: Category
  theme: 'light' | 'dark'
  error: string | undefined
  errorId: string
  onError: (message: string | undefined) => void
  onSave: (category: Category) => void
}) {
  const { t } = useI18n()
  const custom = category.customColor !== undefined
  const color = categoryColor(category, theme)
  const [hex, setHex] = useState(color)
  // A color changed elsewhere (the picker, the select, an import) shows in the field.
  const [shown, setShown] = useState(color)
  if (shown !== color) {
    setShown(color)
    setHex(color)
  }

  const withColor = (customColor: string | undefined): Category => {
    const next: Category = { ...category, customColor }
    if (!customColor) delete next.customColor
    return next
  }

  function commitHex() {
    const value = normalizeHex(hex)
    if (!value) return onError(t.settings.invalidHex)
    onError(undefined)
    setHex(value)
    if (value !== category.customColor) onSave(withColor(value))
  }

  return (
    <span className="cat-cell color-cell">
      <span className="swatch" style={{ background: color }} aria-hidden="true" />
      <select
        className="select"
        aria-label={t.settings.colorFor(category.name)}
        value={custom ? CUSTOM : category.color}
        onChange={(e) => {
          onError(undefined)
          if (e.target.value === CUSTOM) return onSave(withColor(color))
          onSave({ ...withColor(undefined), color: Number(e.target.value) })
        }}
      >
        {t.colorNames.map((n, i) => (
          <option key={i} value={i}>
            {n}
          </option>
        ))}
        <option value={CUSTOM}>{t.settings.customColor}</option>
      </select>
      <span className={custom ? 'color-custom' : 'color-custom keep-space'}>
        <input
          type="color"
          className="color-input"
          aria-label={t.settings.pickColorFor(category.name)}
          disabled={!custom}
          value={color}
          onChange={(e) => {
            onError(undefined)
            onSave(withColor(e.target.value.toLowerCase()))
          }}
        />
        <input
          className="input hex-input"
          aria-label={t.settings.hexFor(category.name)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          disabled={!custom}
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          value={hex}
          onChange={(e) => setHex(e.target.value)}
          onBlur={commitHex}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitHex()
            if (e.key === 'Escape') {
              setHex(color)
              onError(undefined)
            }
          }}
        />
      </span>
    </span>
  )
}
