import { useEffect, type RefObject } from 'react'

/**
 * After a submit that found errors, moves focus to the first invalid field, so
 * screen readers announce its error (linked through aria-describedby).
 */
export function useFocusFirstInvalid(
  ref: RefObject<HTMLElement | null>,
  /** The errors state object, or a single error message. Each new value refocuses. */
  errors: object | string | undefined,
): void {
  useEffect(() => {
    if (!errors || (typeof errors === 'object' && Object.keys(errors).length === 0)) return
    ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [ref, errors])
}
