import type { Api, QuestionnaireEnAttente } from '@shared/contrat'
import { listerEquipe } from '../equipe/equipe'
import { reponseEnFile } from '../fils/conduite'
import { messagesDuFil } from '../fils/messages'
import { listerFils } from '../fils/registre'
import { listerMissions } from '../missions/registre'
import { listerProjets } from '../projets/registre'
import { composerCalendrier, debutDuCalendrier } from './calendrier'
import { commitsDesProjets } from './commits'
import { lireTours, synthetiser } from './consommation'
import { lireDureesTours, synthetiserEfficacite } from './durees'
import { etatMachine } from './machine'
import { composerPointDuJour, questionnairesSansReponse } from './point-du-jour'
import { classerPoint, declasserPoint, lirePointsClasses } from './points-classes'
import { quotasConnus } from './quotas'

/** Seul le chef d'équipe pose un questionnaire, dans un fil direct : on ne lit que ces fils-là. */
function questionnairesEnAttente(): QuestionnaireEnAttente[] {
  const chefs = new Set(
    listerEquipe()
      .filter((agent) => agent.estChef)
      .map((agent) => agent.id)
  )
  return listerFils()
    .filter((fil) => fil.type === 'direct' && chefs.has(fil.participants[0] ?? ''))
    .flatMap((fil) =>
      questionnairesSansReponse(fil, messagesDuFil(fil.id), (id) => reponseEnFile(fil.id, id))
    )
}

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
  machine: etatMachine,
  async pointDuJour() {
    return composerPointDuJour({
      missions: listerMissions(),
      questionnaires: questionnairesEnAttente(),
      tours: lireTours(),
      maintenant: new Date(),
      pointsClasses: lirePointsClasses()
    })
  },
  async classerPoint(cle) {
    return classerPoint(cle)
  },
  async declasserPoint(cle) {
    return declasserPoint(cle)
  },
  async contributions() {
    const maintenant = new Date()
    const { commits, projetsIgnores } = await commitsDesProjets(
      listerProjets(),
      debutDuCalendrier(maintenant)
    )
    return composerCalendrier({ commits, tours: lireTours(), maintenant, projetsIgnores })
  }
}
