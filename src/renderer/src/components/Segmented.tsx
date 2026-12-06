import { useId } from 'react'

interface Props<T extends string> {
  legend: string
  value: T
  /** `lang` marks a label written in another language, such as a language's own name. */
  options: ReadonlyArray<{ value: T; label: string; lang?: string }>
  onChange: (value: T) => void
  hideLegend?: boolean
}

export function Segmented<T extends string>({
  legend,
  value,
  options,
  onChange,
  hideLegend,
}: Props<T>) {
  const name = useId()
  return (
    <fieldset>
      <legend className={hideLegend ? 'visually-hidden' : undefined}>{legend}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={o.value} lang={o.lang}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
