import { useId, type ReactNode } from 'react'

interface Props {
  label: string
  error?: string
  hint?: string
  className?: string
  /** A button shown on the control's line, so the message goes under both. */
  trailing?: ReactNode
  /** For a control that never shows a hint or an error: no message line is kept. */
  noMessage?: boolean
  children: (props: {
    id: string
    'aria-invalid': boolean
    'aria-describedby': string | undefined
  }) => ReactNode
}

/**
 * Label, control and one message line, wired together for screen readers. The line is
 * always there (empty when there is nothing to say) and an error takes the hint's place,
 * so a message never pushes the rest of the form.
 */
export function Field({ label, error, hint, className, trailing, noMessage, children }: Props) {
  const id = useId()
  const msgId = `${id}-msg`
  const message = noMessage ? undefined : (error ?? hint)
  const control = children({
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': message ? msgId : undefined,
  })
  return (
    <div className={`field ${className ?? ''}`}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {trailing ? (
        <div className="field-control-row">
          {control}
          {trailing}
        </div>
      ) : (
        control
      )}
      {!noMessage && (
        <span id={msgId} className={`field-msg ${error ? 'field-error' : 'field-hint'}`}>
          {message}
        </span>
      )}
    </div>
  )
}
