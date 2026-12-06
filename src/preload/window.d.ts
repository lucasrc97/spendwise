import type { SpendwiseApi } from '../shared/types'

declare global {
  interface Window {
    spendwise?: SpendwiseApi
  }
}

export {}
