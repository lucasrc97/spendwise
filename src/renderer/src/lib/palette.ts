import { isHexColor } from '@shared/validate'

/**
 * Categorical palette, validated for color-vision deficiency in both themes
 * (adjacent CVD Delta E >= 10, normal-vision >= 20). Order matters: keep it.
 * Light slots 2-5 sit below 3:1 on white, so every chart ships names in its
 * legend and a table view. Slot names, in this order, are in each language's
 * messages (colorNames).
 */
export const PALETTE = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
} as const

export function seriesColor(slot: number, theme: 'light' | 'dark'): string {
  const list = PALETTE[theme]
  return list[((slot % list.length) + list.length) % list.length] as string
}

/** Movements with no category: a neutral gray, apart from every palette color. */
export const NO_CATEGORY_COLOR = { light: '#94a3b8', dark: '#64748b' } as const

/** The color a category is drawn with: the one the user picked, its palette slot, or gray for none. */
export function categoryColor(
  category: { color: number; customColor?: string } | undefined,
  theme: 'light' | 'dark',
): string {
  if (!category) return NO_CATEGORY_COLOR[theme]
  return category.customColor ?? seriesColor(category.color, theme)
}

/** Accepts `#abc`, `abc`, `#aabbcc` or `aabbcc` (any case) and returns `#aabbcc`, or null. */
export function normalizeHex(input: string): string | null {
  let v = input.trim().toLowerCase()
  if (!v.startsWith('#')) v = `#${v}`
  if (/^#[0-9a-f]{3}$/.test(v)) v = `#${[...v.slice(1)].map((x) => x + x).join('')}`
  return isHexColor(v) ? v : null
}
