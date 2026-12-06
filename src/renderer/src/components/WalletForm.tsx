import { useRef, useState, type FormEvent } from 'react'
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid'
import { Dialog } from './Dialog'
import { Field } from './Field'

interface Props {
  title: string
  initialName?: string
  submitLabel: string
  onSubmit: (name: string) => void
  onClose: () => void
}

export function WalletForm({ title, initialName = '', submitLabel, onSubmit, onClose }: Props) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string>()
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(formRef, error)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Enter a name for the wallet.')
      return
    }
    onSubmit(trimmed)
    onClose()
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form ref={formRef} className="stack" onSubmit={handleSubmit} noValidate>
        <Field label="Name" error={error}>
          {(p) => (
            <input
              {...p}
              className="input"
              value={name}
              maxLength={60}
              data-autofocus
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
