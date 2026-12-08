import type { Api } from '@shared/contrat'
import { listerMissions } from '../missions/registre'
import { lireTours, synthetiser } from './consommation'
import { lireDureesTours, synthetiserEfficacite } from './durees'
import { etatMachine } from './machine'
import { quotasConnus } from './quotas'

export const serviceTableauDeBord: Api['tableauDeBord'] = {
  async consommation() {
    return synthetiser(lireTours(), new Date())
  },
  async efficacite() {
    return synthetiserEfficacite(lireDureesTours(), listerMissions(), new Date())
  },
  async quotas() {
    return quotasConnus()
  },
  machine: etatMachine
}
