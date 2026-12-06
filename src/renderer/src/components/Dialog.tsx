import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useI18n } from '../i18n'

interface Props {
  title: string
  /** Id of the element that explains the dialog, read out after its title. */
  describedById?: string
  onClose: () => void
  children: ReactNode
}

/** Modal built on the native <dialog>: focus is trapped and Escape closes it. */
export function Dialog({ title, describedById, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  useLayoutEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const opener = document.activeElement as HTMLElement | null
    if (typeof el.showModal === 'function') el.showModal()
    else el.setAttribute('open', '')
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    const handleCancel = (e: Event) => {
      e.preventDefault()
      onCloseRef.current()
    }
    el.addEventListener('cancel', handleCancel)
    return () => {
      el.removeEventListener('cancel', handleCancel)
      if (el.open && typeof el.close === 'function') el.close()
      // The opener may be gone (a deleted row, a replaced empty state): fall back to the
      // page heading so keyboard and screen-reader users keep their place.
      if (opener?.isConnected && opener !== document.body) opener.focus()
      else document.querySelector<HTMLElement>('main h1')?.focus()
    }
  }, [])

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} aria-describedby={describedById}>
      <div className="dialog-body">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}

interface ConfirmProps {
  title: string
  message: ReactNode
  confirmLabel: string
  /** Destructive actions (the default) use the danger style; others the primary one. */
  tone?: 'danger' | 'primary'
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  tone = 'danger',
  onConfirm,
  onClose,
}: ConfirmProps) {
  const { t } = useI18n()
  const messageId = useId()
  return (
    <Dialog title={title} describedById={messageId} onClose={onClose}>
      <p id={messageId}>{message}</p>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t.common.cancel}
        </button>
        <button
          type="button"
          className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
