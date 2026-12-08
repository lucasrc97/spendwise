import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

interface Props {
  /** Accessible name of the "?" button, such as "Description of Food". */
  label: string
  text: string
}

const GAP = 4
const EDGE = 8

/**
 * A round "?" button that shows a text in a floating bubble on hover, focus or click.
 * The bubble is fixed to the viewport, so it never pushes the layout and no scrolling
 * container clips it. It stays while the pointer is over it and Escape closes it
 * (WCAG 1.4.13). The text is always the button's description, so screen readers read it
 * on focus.
 */
export function InfoTip({ label, text }: Props) {
  const tipId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const hideTimer = useRef<number | undefined>(undefined)
  const [open, setOpen] = useState(false)

  const show = () => {
    window.clearTimeout(hideTimer.current)
    setOpen(true)
  }
  // A short delay lets the pointer cross the gap between the button and the bubble.
  const hideSoon = () => {
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setOpen(false), 150)
  }
  const hide = () => {
    window.clearTimeout(hideTimer.current)
    setOpen(false)
  }

  useEffect(() => () => window.clearTimeout(hideTimer.current), [])

  // Placed under the button, or above it near the bottom edge, and kept inside the window.
  // Written to the element directly: it is measured, so it cannot be placed in render.
  useLayoutEffect(() => {
    const el = tipRef.current
    const button = buttonRef.current?.getBoundingClientRect()
    if (!open || !el || !button) return
    const tip = el.getBoundingClientRect()
    const below = button.bottom + GAP
    const top =
      below + tip.height > window.innerHeight - EDGE ? button.top - GAP - tip.height : below
    const left = Math.max(EDGE, Math.min(button.left, window.innerWidth - EDGE - tip.width))
    el.style.top = `${Math.max(EDGE, top)}px`
    el.style.left = `${left}px`
    el.style.visibility = 'visible'
    return () => {
      el.style.visibility = 'hidden'
    }
  }, [open, text])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Closes only the bubble, not a dialog around it.
        e.preventDefault()
        e.stopPropagation()
        hide()
      }
    }
    // A fixed bubble would drift away from its button while the page scrolls.
    const onScroll = () => hide()
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open])

  return (
    <span className="info-tip" onMouseEnter={show} onMouseLeave={hideSoon}>
      <button
        ref={buttonRef}
        type="button"
        className="info-tip-button"
        aria-label={label}
        aria-describedby={tipId}
        onFocus={show}
        onBlur={hide}
        // Focus already shows it; a click (or a tap) keeps it shown.
        onClick={show}
      >
        <span aria-hidden="true">?</span>
      </button>
      <span ref={tipRef} id={tipId} role="tooltip" className="info-tip-bubble" hidden={!open}>
        {text}
      </span>
    </span>
  )
}
