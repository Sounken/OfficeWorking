import type { Passerelle } from '@shared/contrat'

declare global {
  interface Window {
    bureau: Passerelle
  }
}
