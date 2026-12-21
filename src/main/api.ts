import type { Api } from '@shared/contrat'
import { serviceAccords } from './accords/accords'
import { serviceCanal } from './canal/canal'
import { serviceChangements } from './changements/changements'
import { serviceConnexions } from './connexions/connexions'
import { serviceEquipe } from './equipe/equipe'
import { serviceFichiers } from './fichiers/fichiers'
import { serviceFils } from './fils/fils'
import { serviceMiseAJour } from './mise-a-jour/mise-a-jour'
import { serviceMissions } from './missions/missions'
import { servicePoste } from './poste/poste'
import { serviceProjets } from './projets/projets'
import { serviceReglages } from './reglages/reglages'
import { serviceTableauDeBord } from './tableau-de-bord/tableau-de-bord'
import { serviceTerminal } from './terminal/terminal'

/** Les services du moteur, tels que le contrat les expose à la fenêtre. */
export const api: Api = {
  projets: serviceProjets,
  equipe: serviceEquipe,
  fils: serviceFils,
  canal: serviceCanal,
  missions: serviceMissions,
  accords: serviceAccords,
  connexions: serviceConnexions,
  tableauDeBord: serviceTableauDeBord,
  poste: servicePoste,
  reglages: serviceReglages,
  fichiers: serviceFichiers,
  changements: serviceChangements,
  miseAJour: serviceMiseAJour,
  terminal: serviceTerminal
}
