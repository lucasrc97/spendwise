import type { Language } from '@shared/types'
import { en, type Messages } from './en'
import { ptBR } from './pt-BR'

export type { Messages }

export const MESSAGES: Record<Language, Messages> = { en, 'pt-BR': ptBR }

/** Each language's name in itself, so anyone can find their own. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  'pt-BR': 'Português (Brasil)',
}
