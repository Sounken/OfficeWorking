import type { Api } from '@shared/contrat'
import { serviceAccords } from './accords/accords'
import { serviceAutomatisations } from './automatisations/automatisations'
import { serviceChangements } from './changements/changements'
import { serviceClesApi } from './cles-api/cles-api'
import { serviceConnexions } from './connexions/connexions'
import { serviceDepot } from './depot/depot'
import { serviceEquipe } from './equipe/equipe'
import { serviceEspaces } from './espaces/espaces'
import { serviceFenetre } from './fenetre/fenetre'
import { serviceFichiers } from './fichiers/fichiers'
import { serviceFils } from './fils/fils'
import { serviceMiseAJour } from './mise-a-jour/mise-a-jour'
import { serviceLancement } from './lancement/lancement'
import { serviceMissions } from './missions/missions'
import { serviceNavigateur } from './navigateur/navigateur'
import { serviceObsidian } from './obsidian/obsidian'
import { servicePoste } from './poste/poste'
import { serviceProjets } from './projets/projets'
import { serviceReglages } from './reglages/reglages'
import { serviceServeurs } from './serveurs/serveurs'
import { serviceTableauDeBord } from './tableau-de-bord/tableau-de-bord'
import { serviceTerminal } from './terminal/terminal'

/** Les services du moteur, tels que le contrat les expose à la fenêtre. */
export const api: Api = {
  projets: serviceProjets,
  equipe: serviceEquipe,
  fils: serviceFils,
  missions: serviceMissions,
  accords: serviceAccords,
  connexions: serviceConnexions,
  serveurs: serviceServeurs,
  clesApi: serviceClesApi,
  espaces: serviceEspaces,
  automatisations: serviceAutomatisations,
  tableauDeBord: serviceTableauDeBord,
  poste: servicePoste,
  reglages: serviceReglages,
  fichiers: serviceFichiers,
  changements: serviceChangements,
  depot: serviceDepot,
  miseAJour: serviceMiseAJour,
  fenetre: serviceFenetre,
  terminal: serviceTerminal,
  lancement: serviceLancement,
  obsidian: serviceObsidian,
  navigateur: serviceNavigateur
}
