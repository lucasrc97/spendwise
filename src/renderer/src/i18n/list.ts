/** Joins the non-empty parts as "a, b and c" with the language's word for "and". */
export function joinList(parts: (string | number | false)[], and: string): string {
  const items = parts.filter((x): x is string => typeof x === 'string' && x !== '')
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`
}
