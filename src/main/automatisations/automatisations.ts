import { randomUUID } from 'crypto'
import {
  AGENT_TRANSVERSE_ID,
  PROJET_TRANSVERSE_ID,
  type Api,
  type Automatisation,
  type Fil,
  type PassageAutomatisation,
  type SituationAutomatisations
} from '@shared/contrat'
import { agentParId, listerEquipe } from '../equipe/equipe'
import { filAuRepos, lancerPassage, observerFinsDeTour, type FinObservee } from '../fils/conduite'
import { messagesDuFil, retirerMessages } from '../fils/messages'
import { supprimerPieces } from '../fils/pieces'
import { enregistrerFil, filParId, limiterFil, nouveauFil, renommerFil } from '../fils/registre'
import { listerMissions } from '../missions/registre'
import { diffuser, observerEvenements } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { listerProjets } from '../projets/registre'
import { messagesPerimes, texteDuPassage } from './fil'
import {
  TOLERANCE_MS,
  chiffresDe,
  dernierPassage,
  elaguer,
  estEnRoute,
  mettreEnPause,
  nouveauPassage,
  passageADemarrer,
  passagesApresRedemarrage,
  plusRecentsDAbord,
  pointer,
  prochainPassage,
  type DonneesAutomatisations
} from './regles'
import { validerSaisie } from './saisie'

// Les automatisations de l'utilisateur : une demande qui part toute seule à un agent. Chacune a son
// fil, où ses passages se suivent ; la conduite des fils fait le reste. Un seul passage tourne à la
// fois. Un agent en propose une (`remplissage`), il n'en enregistre aucune.

/** Écart entre deux relevés de l'heure : bien en deçà de la tolérance, un relevé manqué ne fait
 *  pas perdre un passage. */
const RELEVE_MS = 20_000
const LONGUEUR_MAX_RAISON = 300

function fichier(): string {
  return cheminDonnees('automatisations.json')
}

function lire(): DonneesAutomatisations {
  return lireJson<DonneesAutomatisations>(fichier(), { automatisations: [], passages: [] })
}

function ecrire(donnees: DonneesAutomatisations): void {
  ecrireJson(fichier(), { ...donnees, passages: elaguer(donnees.passages) })
  diffuser({ type: 'automatisations_modifiees' })
}

/** Pourquoi l'automatisation ne peut pas tourner : son projet ou son agent n'est plus là. */
function lecteurDeRattachement(): (
  rattachement: Pick<Automatisation, 'projetId' | 'agentId'>
) => string | null {
  const projets = new Set(listerProjets().map((projet) => projet.id))
  const agents = new Set(listerEquipe().map((agent) => agent.id))
  return ({ projetId, agentId }) => {
    if (projetId !== PROJET_TRANSVERSE_ID && !projets.has(projetId)) {
      return "Son projet a été retiré de l'application."
    }
    if (!agents.has(agentId)) return "Son agent ne fait plus partie de l'équipe."
    return null
  }
}

function automatisationExistante(donnees: DonneesAutomatisations, id: string): Automatisation {
  const automatisation = donnees.automatisations.find((candidate) => candidate.id === id)
  if (!automatisation) throw new Error("Cette automatisation n'existe plus.")
  return automatisation
}

// ---------- Passages ----------

/** La dernière fin de tour du passage qui tourne : c'est elle qui dit s'il a réussi. */
let derniereFin: FinObservee | null = null

function changerPassage(passageId: string, changement: Partial<PassageAutomatisation>): void {
  const donnees = lire()
  ecrire({
    ...donnees,
    passages: donnees.passages.map((passage) =>
      passage.id === passageId ? { ...passage, ...changement } : passage
    )
  })
}

const formatPassage = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit'
})

function limitesDuFil({
  peutModifier,
  accesWeb
}: Automatisation): Pick<Fil, 'lectureSeule' | 'sansWeb'> {
  return {
    lectureSeule: peutModifier ? undefined : true,
    sansWeb: peutModifier ? undefined : !accesWeb
  }
}

/** Le fil de l'automatisation, au nouveau réglage : elle a pu changer d'agent, de projet ou de
 *  droits depuis le dernier passage. */
function filDuPassage(automatisation: Automatisation): Fil {
  const { nom, projetId, agentId } = automatisation
  const existant = automatisation.filId ? filParId(automatisation.filId) : undefined
  const fil = existant ?? nouveauFil('direct', projetId, nom, [agentId], 0)
  return enregistrerFil({
    ...fil,
    projetId,
    participants: [agentId],
    espaceId: fil.projetId === projetId ? fil.espaceId : undefined,
    automatisationId: automatisation.id,
    ...limitesDuFil(automatisation)
  })
}

function demarrerSuivant(): void {
  const donnees = lire()
  // L'utilisateur discute dans le fil : le passage attend qu'il soit libre, les autres non.
  const occupees = new Set(
    donnees.automatisations.flatMap(({ id, filId }) => (filId && !filAuRepos(filId) ? [id] : []))
  )
  const passage = passageADemarrer(donnees.passages, occupees)
  if (!passage) return
  const automatisation = automatisationExistante(donnees, passage.automatisationId)
  const raison = lecteurDeRattachement()(automatisation)
  if (raison) {
    ecrire(mettreEnPause(donnees, automatisation.id, raison))
    demarrerPlusTard()
    return
  }
  const fil = filDuPassage(automatisation)
  const anterieurs = messagesDuFil(fil.id)
  derniereFin = null
  ecrire({
    automatisations: donnees.automatisations.map((a) =>
      a.id === automatisation.id ? { ...a, filId: fil.id } : a
    ),
    passages: donnees.passages.map((p) =>
      p.id === passage.id
        ? { ...p, etat: 'en_cours', debut: new Date().toISOString(), filId: fil.id }
        : p
    )
  })
  try {
    lancerPassage(
      fil,
      texteDuPassage(automatisation.consigne, anterieurs, (iso) =>
        formatPassage.format(new Date(iso))
      )
    )
    sansInterrompre(() => retirerLesVieuxPassages(fil.id))
  } catch (erreur) {
    // Sans tour lancé, aucune fin ne viendrait clore le passage : son échec s'écrit ici.
    console.error(erreur)
    conclure(passage.id, 'erreur', erreur instanceof Error ? erreur.message : null)
  }
}

function retirerLesVieuxPassages(filId: string): void {
  const perimes = messagesPerimes(messagesDuFil(filId))
  retirerMessages(filId, perimes)
  for (const { pieces } of perimes) supprimerPieces(filId, pieces)
}

/** Une fois l'action en cours finie : retirer un projet supprime ses fils un par un, et un
 *  passage du même projet partirait au milieu. */
function demarrerPlusTard(): void {
  setImmediate(() => sansInterrompre(demarrerSuivant))
}

function conclure(
  passageId: string,
  etat: 'reussi' | 'erreur' | 'interrompu',
  raison: string | null
): void {
  const passage = lire().passages.find((candidat) => candidat.id === passageId)
  if (!passage) return
  changerPassage(passageId, {
    etat,
    fin: new Date().toISOString(),
    coutUsd: coutDuPassage(passage),
    raison: raison?.slice(0, LONGUEUR_MAX_RAISON) ?? null
  })
  demarrerPlusTard()
}

/** Ce que le passage a coûté, missions confiées comprises ; `null` si son fil n'existe plus. */
function coutDuPassage({ filId, debut }: PassageAutomatisation): number | null {
  if (!filId || !debut || !filParId(filId)) return null
  const montants = [
    ...messagesDuFil(filId)
      .filter((message) => message.date >= debut)
      .map((message) => message.coutUsd ?? 0),
    ...listerMissions()
      .filter((mission) => mission.filOrigineId === filId && mission.debut >= debut)
      .map((mission) => mission.coutUsd)
  ]
  return montants.reduce((somme, montant) => somme + montant, 0)
}

/** Un passage finit quand plus rien ne travaille pour son fil : l'agent peut avoir confié des
 *  missions, dont le retour le relance. */
function conclureSiAuRepos(): void {
  const passage = lire().passages.find((candidat) => candidat.etat === 'en_cours')
  if (!passage?.filId || !filAuRepos(passage.filId)) return
  switch (derniereFin?.etat) {
    case 'termine':
      return conclure(passage.id, 'reussi', null)
    case 'interrompu':
      return conclure(passage.id, 'interrompu', 'Le passage a été arrêté.')
    case 'erreur':
      return conclure(passage.id, 'erreur', derniereFin.texte)
    case undefined:
      return conclure(passage.id, 'erreur', "Le passage s'est arrêté sans réponse de l'agent.")
  }
}

function surFinDeTour(fin: FinObservee): void {
  const passage = lire().passages.find((candidat) => candidat.etat === 'en_cours')
  if (!passage) return
  // « Arrêter » pendant qu'une mission travaille seule n'arrête aucun tour du fil lui-même.
  const missionArretee =
    fin.etat === 'interrompu' &&
    listerMissions().some(
      (mission) => mission.filId === fin.filId && mission.filOrigineId === passage.filId
    )
  if (fin.filId === passage.filId || missionArretee) derniereFin = fin
  conclureSiAuRepos()
}

function surFilSupprime(filId: string): void {
  const passage = lire().passages.find((p) => p.etat === 'en_cours' && p.filId === filId)
  if (passage) conclure(passage.id, 'interrompu', 'Son fil a été supprimé pendant le passage.')
}

// ---------- Relevé de l'heure ----------

function relever(toleranceMs: number): void {
  const donnees = lire()
  const suite = pointer(donnees, new Date(), toleranceMs, lecteurDeRattachement(), randomUUID)
  if (suite !== donnees) ecrire(suite)
}

/** Met en pause les automatisations dont le projet ou l'agent vient de disparaître, et fait partir
 *  ce qui est dû. */
export function releverLesAutomatisations(): void {
  sansInterrompre(() => {
    relever(TOLERANCE_MS)
    // Filet : une fin de tour perdue sur une anomalie ne bloque pas les passages suivants.
    conclureSiAuRepos()
    demarrerSuivant()
  })
}

/** Bout d'une chaîne que personne n'attend : l'anomalie part dans le journal du moteur, et le
 *  relevé suivant réessaie. */
function sansInterrompre(action: () => void): void {
  try {
    action()
  } catch (erreur) {
    console.error('Automatisations : relevé en échec', erreur)
  }
}

export function demarrerAutomatisations(): void {
  observerFinsDeTour(surFinDeTour)
  observerEvenements((evenement) => {
    if (evenement.type === 'equipe_modifiee') relever(TOLERANCE_MS)
    if (evenement.type === 'fil_supprime') surFilSupprime(evenement.filId)
  })
  sansInterrompre(() => {
    const donnees = lire()
    if (donnees.automatisations.length === 0) return
    ecrire({ ...donnees, passages: passagesApresRedemarrage(donnees.passages, new Date()) })
    // Application fermée à l'heure dite : manqué, même de peu.
    relever(0)
  })
  setInterval(releverLesAutomatisations, RELEVE_MS)
}

// ---------- Service ----------

export const serviceAutomatisations: Api['automatisations'] = {
  async lister(): Promise<SituationAutomatisations> {
    const { automatisations, passages } = lire()
    return {
      automatisations: automatisations.map((automatisation) => ({
        ...automatisation,
        dernier: dernierPassage(passages, automatisation.id)
      })),
      chiffres: chiffresDe(passages, new Date())
    }
  },

  async enregistrer(recu: unknown) {
    const valide = validerSaisie(recu)
    if (!valide.valide) throw new Error(valide.erreur)
    const { id, ...champs } = valide.saisie
    // L'agent de la vue d'ensemble n'a de moyens que là, et personne d'autre ne tient ce fil.
    if (champs.projetId === PROJET_TRANSVERSE_ID) champs.agentId = AGENT_TRANSVERSE_ID
    else if (champs.agentId === AGENT_TRANSVERSE_ID) {
      throw new Error("L'agent de la vue d'ensemble ne travaille que sur tous les projets.")
    }
    if (champs.projetId === PROJET_TRANSVERSE_ID && !agentParId(AGENT_TRANSVERSE_ID)) {
      throw new Error(
        "L'agent de la vue d'ensemble n'est pas dans l'équipe : ajoutez-le depuis la page Équipe."
      )
    }
    const raison = lecteurDeRattachement()(champs)
    if (raison) throw new Error(raison)

    const donnees = lire()
    const avant = id === undefined ? null : automatisationExistante(donnees, id)
    const active = avant === null || avant.active || avant.raisonPause !== null
    const horaireInchange = JSON.stringify(avant?.horaire) === JSON.stringify(champs.horaire)
    const maintenant = new Date()
    const automatisation: Automatisation = {
      ...champs,
      id: avant?.id ?? randomUUID(),
      creeLe: avant?.creeLe ?? maintenant.toISOString(),
      ...(avant?.filId ? { filId: avant.filId } : {}),
      active,
      raisonPause: null,
      prochainLe: !active
        ? null
        : horaireInchange && avant?.prochainLe
          ? avant.prochainLe
          : prochainPassage(champs.horaire, maintenant).toISOString()
    }
    ecrire({
      ...donnees,
      automatisations: avant
        ? donnees.automatisations.map((a) => (a.id === avant.id ? automatisation : a))
        : [...donnees.automatisations, automatisation]
    })
    const fil = avant?.filId ? filParId(avant.filId) : undefined
    // Un droit retiré vaut aussitôt : l'utilisateur peut écrire dans le fil avant le prochain passage.
    if (fil) limiterFil(fil.id, limitesDuFil(automatisation))
    // Le fil suit le nom, sauf s'il en a reçu un autre de l'utilisateur.
    if (fil && fil.titre === avant?.nom && fil.titre !== automatisation.nom) {
      renommerFil(fil.id, automatisation.nom)
    }
    return automatisation
  },

  async supprimer(id) {
    const donnees = lire()
    if (donnees.passages.some((p) => p.automatisationId === id && p.etat === 'en_cours')) {
      throw new Error('Un passage est en cours : arrêtez-le dans son fil avant de la supprimer.')
    }
    ecrire({
      automatisations: donnees.automatisations.filter((a) => a.id !== id),
      passages: donnees.passages.filter((passage) => passage.automatisationId !== id)
    })
  },

  async lancer(id) {
    const donnees = lire()
    const automatisation = automatisationExistante(donnees, id)
    if (estEnRoute(donnees.passages, id)) {
      throw new Error(`« ${automatisation.nom} » tourne ou attend déjà.`)
    }
    const raison = lecteurDeRattachement()(automatisation)
    if (raison) throw new Error(raison)
    const passage = { ...nouveauPassage(id, new Date(), 'en_attente'), id: randomUUID() }
    ecrire({ ...donnees, passages: [...donnees.passages, passage] })
    demarrerSuivant()
  },

  async mettreEnPause(id) {
    const donnees = lire()
    automatisationExistante(donnees, id)
    ecrire(mettreEnPause(donnees, id, null))
  },

  async reprendre(id) {
    const donnees = lire()
    const automatisation = automatisationExistante(donnees, id)
    if (automatisation.active) return
    const raison = lecteurDeRattachement()(automatisation)
    if (raison) throw new Error(raison)
    const prochainLe = prochainPassage(automatisation.horaire, new Date()).toISOString()
    ecrire({
      ...donnees,
      automatisations: donnees.automatisations.map((a) =>
        a.id === id ? { ...a, active: true, raisonPause: null, prochainLe } : a
      )
    })
  },

  async historique(id) {
    return plusRecentsDAbord(lire().passages.filter((p) => p.automatisationId === id))
  }
}
