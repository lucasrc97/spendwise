import type { CategoryKey } from './types'

/** In the order the starter categories are created on first run. */
export const CATEGORY_KEYS: readonly CategoryKey[] = [
  'food',
  'bills',
  'expenses',
  'transport',
  'leisure',
  'salary',
  'other',
]

export function isCategoryKey(v: unknown): v is CategoryKey {
  return (CATEGORY_KEYS as readonly unknown[]).includes(v)
}
