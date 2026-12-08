import type { Category, CategoryKey, Language } from '@shared/types'
import { CATEGORY_KEYS } from '@shared/categories'
import { LANGUAGES } from '@shared/language'
import { MESSAGES } from '../i18n/messages'

const fold = (s: string) => s.trim().toLocaleLowerCase()

/** The starter category a name belongs to, in any language, if any. */
function keyForName(name: string): CategoryKey | undefined {
  const n = fold(name)
  return CATEGORY_KEYS.find((k) => LANGUAGES.some((l) => fold(MESSAGES[l].categoryNames[k]) === n))
}

/**
 * Names the starter categories in the given language. Files saved before 0.3.0 have no
 * keys, so a category still named like a starter category (in any language) gets its key.
 * A translated name that another category already uses is left as it was, so two
 * categories never share a name.
 */
export function localizeCategories(categories: Category[], lang: Language): Category[] {
  const used = new Set(categories.flatMap((c) => (c.key ? [c.key] : [])))
  const keyed = categories.map((c) => {
    if (c.key) return c
    const key = keyForName(c.name)
    if (!key || used.has(key)) return c
    used.add(key)
    return { ...c, key }
  })
  return keyed.map((c) => {
    if (!c.key) return c
    const name = MESSAGES[lang].categoryNames[c.key]
    if (name === c.name) return c
    const taken = keyed.some((o) => o.id !== c.id && fold(o.name) === fold(name))
    return taken ? c : { ...c, name }
  })
}
