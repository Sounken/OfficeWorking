import type { Api } from '@shared/contrat'
import { lireTours, synthetiser } from './consommation'
import { etatMachine } from './machine'
import { quotasConnus } from './quotas'

export const serviceTableauDeBord: Api['tableauDeBord'] = {
  async consommation() {
    return synthetiser(lireTours(), new Date())
  },
  async quotas() {
    return quotasConnus()
  },
  machine: etatMachine
}
