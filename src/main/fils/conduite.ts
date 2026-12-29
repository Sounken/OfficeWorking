import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import {
  AGENT_TRANSVERSE_ID,
  PROJET_TRANSVERSE_ID,
  type Agent,
  type DureeTour,
  type EtatMessage,
  type Fil,
  type FileDAttente,
  type Mission,
  type PieceAEnvoyer,
  type PieceJointe,
  type Projet,
  type ReponsesQuestionnaire
} from '@shared/contrat'
import { agentParId, listerEquipe } from '../equipe/equipe'
import type { DemandeMission } from '../equipe/outils-equipe'
import { creerMission, listerMissions, mettreAJourMission } from '../missions/registre'
import { fichiersTouchesParLaMission } from '../missions/fichiers-touches-acces'
import { annonceDeRetour, etatFinalDeMission } from '../missions/regles'
import { diffuser } from '../noyau/diffusion'
import { listerProjets, projetDuFil } from '../projets/registre'
import { attendUneReponse } from '../tableau-de-bord/point-du-jour'
import { prevenirDesDurees } from '../tableau-de-bord/durees'
import { consigneDeLEspace } from '../espaces/espaces'
import { conduireSalon } from '../salons/salons'
import { outilsDeDiscussion, outilsDeTravail, type ActionsDuTour } from '../seance/outils'
import { texteAlerteBoucle, type Boucle } from '../seance/boucle'
import { EntreeDuTour } from '../seance/entree'
import { agentPourLeFil, consignesDeLectureSeule } from '../seance/lecture-seule'
import { executerTour } from '../seance/seance'
import type { DemandeTour, ResultatTour } from '../seance/types'
import { CONSIGNES_TRANSVERSES, serveurApplication } from '../transverse/outil'
import {
  FILE_VIDE,
  ajouter,
  apresTour,
  pasPendantLeTour,
  prendre,
  remettreDevant,
  remettreEnTete,
  retirer,
  sortir,
  type FileDuFil,
  type IssueDeTour,
  type MessageEnFile,
  type TourPourUnMessage
} from './file-attente'
import {
  messagesDuFil,
  ouvrirMessage,
  publierDebutDePassage,
  publierMessage,
  type RedactionMessage
} from './messages'
import {
  dossierDesPieces,
  dossiersDePiecesExistants,
  enregistrerPieces,
  piecesLisibles,
  supprimerPieces
} from './pieces'
import {
  definirSessionDuFil,
  enregistrerFil,
  filParId,
  noterAttente,
  nouveauFil,
  oublierSessionDuFil,
  sessionDuFil
} from './registre'
import {
  TITRE_NOUVEAU_FIL,
  avecArretsDeMission,
  regrouperRetours,
  titreDepuisTexte
} from './regles'
import { texteAvecPieces } from './regles-pieces'
import { nommerLeFil } from './titre-automatique'

// Conduite des tours d'un fil : y faire partir le message de l'utilisateur, le garder en file
// d'attente pendant un tour, ou le remettre à l'agent pendant son tour quand l'utilisateur
// l'envoie maintenant ; lancer le tour d'un agent, lui donner de quoi confier une
// mission ou interroger un collègue, terminer la mission qu'il menait, et rendre la main au fil
// d'origine quand une mission revient.

/** Un seul tour à la fois par fil : le contrôleur du tour en cours, pour l'interrompre. */
const toursEnCours = new Map<string, AbortController>()

/** Messages de l'utilisateur envoyés pendant un tour : ils partent un par un à la fin de
 *  chaque tour. Gardés en mémoire du moteur, ils survivent à un changement de fil mais pas à
 *  la fermeture de l'application. */
const files = new Map<string, FileDuFil>()

/** Ce que le tour en cours d'un fil direct prend pendant qu'il dure : les messages que
 *  l'utilisateur envoie maintenant (`seance/entree.ts`). */
interface RemisesDuTour {
  entree: EntreeDuTour
  /** Le tour lit sans demander le dossier des pièces du fil : il existait à son départ. */
  piecesLisibles: boolean
  /** Messages remis à l'agent, par identifiant de remise, jusqu'à ce qu'il les lise. Le
   *  message de la file est gardé tel quel : non lu, il y revient. */
  remis: Map<string, { message: MessageEnFile; pieces: PieceJointe[] }>
}
const remisesEnCours = new Map<string, RemisesDuTour>()

/** Retours de mission arrivés pendant un tour du fil : ils partent ensemble à la fin du tour. */
const retoursEnAttente = new Map<string, string[]>()
/** Arrivée du premier retour en attente de chaque fil, pour le temps passé en file. */
const retoursDepuis = new Map<string, number>()
/** Missions arrêtées, annoncées dans le fil d'origine sans relancer son agent : il les apprend
 *  avec le prochain tour de ce fil, message de l'utilisateur ou retour d'une autre mission. */
const arretsNonTransmis = new Map<string, string[]>()

export interface TourDeFil {
  filId: string
  agent: Agent
  projet: Projet
  texte: string
  /** La mission que mène ce tour ; `null` pour un tour ordinaire du fil. */
  mission: Mission | null
  /** Entrée en file de ce qui lance le tour (ms depuis l'époque) ; absent : parti aussitôt. */
  enFileDepuis?: number
}

/** Ce que le tour laisse dans le fil : son état, le texte affiché, son coût, son temps. */
interface FinDeTour {
  etat: Exclude<EtatMessage, 'en_cours'>
  texte: string
  coutUsd: number
  duree: DureeTour | null
}

const CONSIGNES_DE_MISSION = `# Ta mission
Tu mènes seul une mission confiée par le chef d'équipe. Personne ne te répond pendant le travail : ne pose pas de question, décide avec ce que tu as et dis-le dans le compte rendu.
- Va au bout de la consigne. Ce que tu ne peux pas faire, ou qui demande une décision de l'utilisateur, se note pour le compte rendu.
- Termine par ton compte rendu, dans la forme que donnent les règles de l'application.
- Ne prétends jamais vérifié ce qui ne l'est pas : écris « non vérifié » et pourquoi.`

const CONSIGNES_DE_REPONSE = `# Une question d'un collègue
Un collègue te pose une question pendant son travail. Réponds-lui en quelques phrases, directement, avec ce que tu sais et ce que tu lis dans le projet. Tu es en lecture seule : tu ne modifies rien. Si tu ne sais pas, dis-le en une phrase.`

function ignorer(): void {
  // La réponse à un collègue n'est pas écrite dans le fil : l'appel d'outil du demandeur y
  // figure déjà comme une action.
}

/** La fin d'un tour dans un fil, une fois lancé ce qui devait suivre (retour de mission, message
 *  en file). */
export interface FinObservee {
  filId: string
  etat: FinDeTour['etat']
  texte: string
}

const observateursDeFin: ((fin: FinObservee) => void)[] = []

export function observerFinsDeTour(observateur: (fin: FinObservee) => void): void {
  observateursDeFin.push(observateur)
}

/** Vrai si plus rien ne travaille pour ce fil : ni tour, ni mission qu'il a confiée. */
export function filAuRepos(filId: string): boolean {
  return (
    !toursEnCours.has(filId) &&
    !listerMissions().some(
      (mission) =>
        mission.filOrigineId === filId &&
        mission.etat === 'en_cours' &&
        toursEnCours.has(mission.filId)
    )
  )
}

/** Lance le tour de l'agent sans l'attendre : sa réponse arrive par les événements du message.
 *  Tout tour d'un fil direct passe par ici : c'est là qu'un fil en lecture seule retire à l'agent
 *  ce que sa fiche lui donne ailleurs. */
export function lancerTour(demande: TourDeFil): void {
  const tour = { ...demande, agent: agentPourLeFil(demande.agent, filParId(demande.filId)) }
  const controleur = new AbortController()
  toursEnCours.set(tour.filId, controleur)
  void menerTour(tour, controleur).catch((erreur: unknown) => {
    // Bout d'une chaîne que personne n'attend : l'anomalie part dans le journal du moteur.
    console.error('Fin de tour en échec', erreur)
  })
}

async function menerTour(tour: TourDeFil, controleur: AbortController): Promise<void> {
  let fin: FinDeTour
  try {
    fin = await redigerTour(tour, controleur.signal)
    if (tour.mission) {
      // Une fin de mission qui échoue ne bloque pas la suite du fil : sa file doit repartir.
      await finirMission(tour.mission, tour.agent, tour.projet, fin).catch((erreur: unknown) => {
        console.error('Fin de mission en échec', erreur)
      })
    }
  } finally {
    if (toursEnCours.get(tour.filId) === controleur) toursEnCours.delete(tour.filId)
  }
  // Les retours de mission passent avant la file : ils lancent le tour suivant, dont la fin
  // décidera du départ du message en attente. Après un arrêt, rien ne repart seul : les retours
  // attendent la fin du prochain tour, que l'utilisateur lance.
  if (fin.etat === 'interrompu' || !relancerSiAuRepos(tour.filId)) {
    avancerLaFile(tour.filId, fin.etat)
  }
  for (const observateur of observateursDeFin) {
    observateur({ filId: tour.filId, etat: fin.etat, texte: fin.texte })
  }
}

/** Mène le tour en écrivant la réponse de l'agent dans le fil, au fil de l'eau. Un message que
 *  l'utilisateur envoie maintenant s'y inscrit quand l'agent le lit : la réponse continue dans
 *  un nouveau message, après lui. */
async function redigerTour(tour: TourDeFil, signal: AbortSignal): Promise<FinDeTour> {
  const { filId, agent, projet, mission } = tour
  const fil = filParId(filId)
  const auteur = { type: 'agent', agentId: agent.id } as const
  const dossiersDePieces = dossiersDePiecesDuTour(tour)
  const remises: RemisesDuTour = {
    entree: new EntreeDuTour(),
    piecesLisibles: dossiersDePieces.includes(dossierDesPieces(filId)),
    remis: new Map()
  }
  remisesEnCours.set(filId, remises)
  // Ce que la file peut remettre dépend du tour qui commence.
  rafraichirFile(filId)
  let redaction = ouvrirMessage(filId, auteur)
  try {
    const resultat = await executerTour({
      agent,
      equipe: listerEquipe(),
      projet,
      texte: tour.texte,
      sessionClaudeId: sessionDuFil(filId),
      filId,
      missionId: mission?.id ?? null,
      interfaceAutorisee: mission?.toucheInterface ?? false,
      ...(projet.id === PROJET_TRANSVERSE_ID
        ? moyensTransverses(dossiersDePieces)
        : {
            profil: 'travail',
            dossiersEnLecture: dossiersDePieces,
            outils: outilsDeTravail(
              { agent, projet, filId, missionId: mission?.id ?? null },
              actionsDuTour(tour, signal, () => redaction)
            ),
            consignesDuTour: fil?.lectureSeule
              ? consignesDeLectureSeule(fil)
              : consigneDeLEspace(fil?.espaceId)
          }),
      ...(tour.enFileDepuis !== undefined ? { enFileDepuis: tour.enFileDepuis } : {}),
      signal,
      entree: remises.entree,
      surTexte: (ajout) => redaction.ajouterTexte(ajout),
      surAction: (action) => redaction.noterAction(action),
      surBoucle: (boucle) => signalerBoucle(tour, boucle),
      surMessageLu: (remiseId) => {
        const lu = remises.remis.get(remiseId)
        if (!lu) return
        remises.remis.delete(remiseId)
        const actionsEnCours = redaction.passerLaMain()
        inscrireMessageRemis(filId, lu)
        redaction = ouvrirMessage(filId, auteur, actionsEnCours)
      }
    })
    garderLaSession(filId, resultat)
    const texte =
      resultat.etat === 'erreur'
        ? (resultat.erreur ?? `Le tour de ${agent.nom} a échoué sans explication.`)
        : resultat.texte
    redaction.terminer(resultat.etat, texte, resultat.coutUsd, resultat.duree)
    signalerAttente(filId, redaction.messageId)
    // Lus sans que la réponse dise où : ils s'inscrivent après elle.
    for (const remiseId of remises.entree.lusApresLaReponse()) {
      const lu = remises.remis.get(remiseId)
      remises.remis.delete(remiseId)
      if (lu) inscrireMessageRemis(filId, lu)
    }
    return { etat: resultat.etat, texte, coutUsd: resultat.coutUsd, duree: resultat.duree }
  } catch (erreur) {
    // Repli : une anomalie ne doit pas laisser le message « en cours » pour toujours. Le
    // message porte l'échec pour l'utilisateur ; la pile part dans le journal du moteur.
    console.error(erreur)
    const texte = `Le tour de ${agent.nom} s'est arrêté sur une erreur inattendue.`
    redaction.terminer('erreur', texte, null)
    signalerAttente(filId, redaction.messageId)
    return { etat: 'erreur', texte, coutUsd: 0, duree: null }
  } finally {
    rendreLesMessagesNonLus(filId, remises)
  }
}

/** Signale dans la colonne un tour qui finit sur quelque chose à trancher. Un tour qui ne demande
 *  rien n'efface pas la question d'avant : seul un message de l'utilisateur y répond. */
function signalerAttente(filId: string, messageId: string): void {
  try {
    const message = messagesDuFil(filId).find(({ id }) => id === messageId)
    if (message && attendUneReponse(message)) noterAttente(filId, true)
  } catch (erreur) {
    console.error('Attente du fil non enregistrée', erreur)
  }
}

/** Ce qu'a l'agent du fil transverse, quelle que soit sa fiche : la lecture de l'application et des
 *  projets importés, et rien qui agisse ou qui sorte du poste. */
function moyensTransverses(
  dossiersDePieces: readonly string[]
): Pick<DemandeTour, 'profil' | 'dossiersEnLecture' | 'outils' | 'consignesDuTour'> {
  return {
    profil: 'transverse',
    dossiersEnLecture: [
      ...dossiersDePieces,
      ...listerProjets()
        .map((projet) => projet.chemin)
        .filter((chemin) => existsSync(chemin))
    ],
    outils: {
      application: serveurApplication({
        enTour: (filId) => toursEnCours.has(filId),
        enFile: (filId) => fileDe(filId).messages.length,
        reponseEnFile
      })
    },
    consignesDuTour: CONSIGNES_TRANSVERSES
  }
}

/** Garde la session et la taille du contexte du fil. Un échec d'écriture se note sans toucher à la
 *  réponse : elle ne doit pas être remplacée par une erreur. */
function garderLaSession(
  filId: string,
  { sessionClaudeId, contexte }: Pick<ResultatTour, 'sessionClaudeId' | 'contexte'>
): void {
  try {
    // Fil supprimé pendant le tour : sa session n'a plus où être gardée.
    if (filParId(filId) && sessionClaudeId) definirSessionDuFil(filId, sessionClaudeId)
    const fil = filParId(filId)
    if (fil && contexte) enregistrerFil({ ...fil, contexte })
  } catch (erreur) {
    console.error('Session du fil non enregistrée', erreur)
  }
}

/** Le message remis que l'agent vient de lire entre dans le fil, avec ses pièces déjà rangées. */
function inscrireMessageRemis(
  filId: string,
  lu: { message: MessageEnFile; pieces: PieceJointe[] }
): void {
  if (!filParId(filId)) return
  publierMessage(filId, { type: 'utilisateur' }, lu.message.texte, lu.pieces, lu.message.reponses)
  noterAttente(filId, false)
}

/** Fin du tour : les messages remis que l'agent n'a pas lus (tour arrêté, en erreur, ou fini
 *  avant) reviennent en tête de la file, tels qu'envoyés ; leurs pièces rangées pour la remise
 *  sont retirées, elles le seront de nouveau au départ. Rien n'est perdu. */
function rendreLesMessagesNonLus(filId: string, remises: RemisesDuTour): void {
  if (remisesEnCours.get(filId) === remises) remisesEnCours.delete(filId)
  const nonLus = remises.entree
    .fermer()
    .map((remiseId) => remises.remis.get(remiseId))
    .filter((remis) => remis !== undefined)
  remises.remis.clear()
  for (const { pieces } of nonLus) supprimerPieces(filId, pieces)
  if (!filParId(filId)) return
  if (nonLus.length === 0) {
    rafraichirFile(filId)
    return
  }
  changerFile(
    filId,
    remettreDevant(
      fileDe(filId),
      nonLus.map(({ message }) => message)
    )
  )
}

/** L'agent relance une commande qui échoue : l'interface est prévenue et le fil le dit. Le tour
 *  continue, c'est à l'utilisateur de l'interrompre. */
function signalerBoucle(tour: TourDeFil, boucle: Boucle): void {
  diffuser({
    type: 'boucle_detectee',
    alerte: {
      agentId: tour.agent.id,
      filId: tour.filId,
      missionId: tour.mission?.id ?? null,
      commande: boucle.commande,
      echecs: boucle.echecs,
      date: new Date().toISOString()
    }
  })
  if (filParId(tour.filId)) {
    publierMessage(tour.filId, { type: 'application' }, texteAlerteBoucle(tour.agent.nom, boucle))
  }
}

/** Les pièces du fil, et pour une mission celles du fil d'où elle part : la consigne du chef
 *  peut citer une capture que l'utilisateur lui a donnée. */
function dossiersDePiecesDuTour(tour: TourDeFil): string[] {
  return dossiersDePiecesExistants(
    tour.mission ? [tour.filId, tour.mission.filOrigineId] : [tour.filId]
  )
}

/** `redaction` : le message du tour où écrire à cet instant ; il change quand l'agent lit un
 *  message que l'utilisateur a envoyé maintenant. */
function actionsDuTour(
  tour: TourDeFil,
  signal: AbortSignal,
  redaction: () => RedactionMessage
): ActionsDuTour {
  return {
    confierMission: (demande) => confierMission(tour, demande),
    demanderAUnCollegue: (agentId, question) =>
      demanderAUnCollegue(tour, agentId, question, signal),
    // Le questionnaire entre dans le message du chef : il s'affiche à sa place dans le fil et
    // s'écrit avec lui dans le journal.
    poserQuestionnaire: (questionnaire) => {
      if (!tour.agent.estChef) throw new Error("Seul le chef d'équipe pose un questionnaire.")
      redaction().joindreQuestionnaire(questionnaire)
    },
    proposer: (contenu) => redaction().joindreProposition(contenu)
  }
}

// ---------- Missions ----------

function confierMission(tour: TourDeFil, demande: DemandeMission): Mission {
  const chef = tour.agent
  if (!chef.estChef) throw new Error("Seul le chef d'équipe confie des missions.")
  const agent = agentParId(demande.agentId)
  if (!agent) throw new Error("Cet agent n'existe pas dans l'équipe.")
  if (agent.estChef) {
    throw new Error(
      "Le chef d'équipe ne se confie pas de mission : confie-la au collègue dont c'est le métier."
    )
  }
  if (agent.id === AGENT_TRANSVERSE_ID) {
    throw new Error(
      `${agent.nom} ne fait que répondre à l'utilisateur dans les sessions, hors projet : confie la mission à un autre collègue.`
    )
  }
  const titre = demande.titre.trim()
  const consigne = demande.consigne.trim()
  if (titre === '') throw new Error('La mission doit avoir un titre.')
  if (consigne === '') throw new Error('La mission doit avoir une consigne.')

  const fil = enregistrerFil(
    nouveauFil('direct', tour.projet.id, titreDepuisTexte(titre), [agent.id], 0)
  )
  publierMessage(fil.id, { type: 'agent', agentId: chef.id }, consigne)
  const mission = creerMission({
    titre,
    consigne,
    agentId: agent.id,
    projetId: tour.projet.id,
    filOrigineId: tour.filId,
    filId: fil.id,
    toucheInterface: demande.toucheInterface
  })
  lancerTour({
    filId: fil.id,
    agent,
    projet: tour.projet,
    // Les consignes de mission vont dans le premier message, pas dans le prompt système : figé au
    // premier appel de la séance (`snapshot`), il les garderait quand le fil continue hors mission.
    texte: `${CONSIGNES_DE_MISSION}\n\n# Mission « ${titre} », confiée par ${chef.nom}\n\n${consigne}`,
    mission
  })
  return mission
}

/** Enregistre la fin de la mission, avec les fichiers qu'elle a touchés, puis la rapporte au fil
 *  d'où elle est partie. */
async function finirMission(
  mission: Mission,
  agent: Agent,
  projet: Projet,
  fin: FinDeTour
): Promise<void> {
  const etat = etatFinalDeMission(fin.etat)
  const fichiersTouches = await fichiersTouchesParLaMission(mission.consigne, projet.chemin)
  const terminee = mettreAJourMission(mission.id, {
    etat,
    compteRendu: fin.texte.trim() || null,
    coutUsd: fin.coutUsd,
    fin: new Date().toISOString(),
    ...(fichiersTouches ? { fichiersTouches } : {}),
    ...(fin.duree ? { attenteAccordMs: fin.duree.attenteAccordMs } : {})
  })
  // La synthèse d'efficacité compte les missions terminées : elle est à relire.
  prevenirDesDurees()
  if (!filParId(mission.filOrigineId)) return
  const annonce = annonceDeRetour(terminee, agent.nom)
  // L'utilisateur a arrêté la mission : il le sait, le chef n'a pas à reprendre la main.
  if (etat === 'interrompue') {
    annoncerDansLeFil(mission.filOrigineId, annonce)
    const deja = arretsNonTransmis.get(mission.filOrigineId) ?? []
    arretsNonTransmis.set(mission.filOrigineId, [...deja, annonce])
  } else soumettreAuFil(mission.filOrigineId, annonce)
}

/** Publie une information de l'application dans le fil et le remonte dans la liste. */
function annoncerDansLeFil(filId: string, texte: string): void {
  const fil = filParId(filId)
  if (!fil) return
  publierMessage(filId, { type: 'application' }, texte)
  enregistrerFil(fil)
}

/** Annonce le texte dans le fil et relance son agent avec lui : tout de suite si le fil est au
 *  repos, sinon dès la fin du tour en cours. */
export function soumettreAuFil(filId: string, texte: string): void {
  annoncerDansLeFil(filId, texte)
  retoursEnAttente.set(filId, [...(retoursEnAttente.get(filId) ?? []), texte])
  if (!retoursDepuis.has(filId)) retoursDepuis.set(filId, Date.now())
  relancerSiAuRepos(filId)
}

/** Relance l'agent avec les retours de mission en attente si le fil est au repos. Rend vrai
 *  si un tour est parti. */
function relancerSiAuRepos(filId: string): boolean {
  if (toursEnCours.has(filId)) return false
  const retours = retoursEnAttente.get(filId)
  if (!retours) return false
  const enFileDepuis = retoursDepuis.get(filId)
  retoursEnAttente.delete(filId)
  retoursDepuis.delete(filId)
  const fil = filParId(filId)
  // Un salon ne se relance pas, et un agent ou un projet disparu non plus : l'annonce reste
  // dans le fil.
  if (fil?.type !== 'direct') return false
  const agent = agentParId(fil.participants[0] ?? '')
  const projet = projetDuFil(fil)
  if (!agent || !projet) return false
  lancerTour({
    filId,
    agent,
    projet,
    texte: avecArretsDeMission(prendreArrets(filId), regrouperRetours(retours)),
    mission: null,
    ...(enFileDepuis !== undefined ? { enFileDepuis } : {})
  })
  return true
}

/** Arrête le tour en cours du fil, s'il y en a un. Une mission menée dans ce fil se termine
 *  alors « interrompue ». */
export function interrompreTour(filId: string): void {
  toursEnCours.get(filId)?.abort()
}

/** Le bouton « Arrêter » d'un fil : son tour, et les missions encore en cours qu'il a confiées,
 *  qui sinon continueraient de consommer et relanceraient le fil à leur retour. Chacune se
 *  termine « interrompue » et l'annonce dans le fil, sans le relancer. Les sessions restent :
 *  le fil, comme le fil de chaque mission, reprend au message suivant. */
export function arreterLeFil(filId: string): void {
  interrompreTour(filId)
  for (const mission of listerMissions()) {
    if (mission.filOrigineId === filId && mission.etat === 'en_cours') {
      interrompreTour(mission.filId)
    }
  }
}

/** Rend les arrêts de mission que l'agent du fil n'a pas encore appris, et les oublie : ils
 *  partent avec le prochain tour, qu'il vienne de l'utilisateur ou d'un retour de mission. */
function prendreArrets(filId: string): string[] {
  const arrets = arretsNonTransmis.get(filId) ?? []
  arretsNonTransmis.delete(filId)
  return arrets
}

/** Le fil est supprimé : son tour s'arrête, ses retours et ses messages en attente sont oubliés. */
export function oublierFil(filId: string): void {
  interrompreTour(filId)
  toursEnCours.delete(filId)
  retoursEnAttente.delete(filId)
  retoursDepuis.delete(filId)
  arretsNonTransmis.delete(filId)
  files.delete(filId)
}

// ---------- Messages de l'utilisateur et file d'attente ----------

/** Fait partir le message de l'utilisateur, ou le met en file si le fil a un tour en cours ou
 *  des messages qui attendent déjà : l'ordre d'envoi est celui de la saisie. Une file en pause
 *  repart avec ce nouveau message, derrière les précédents. */
export function soumettreMessage(
  fil: Fil,
  texte: string,
  pieces: readonly PieceAEnvoyer[],
  reponses?: ReponsesQuestionnaire,
  maintenant = false
): void {
  const file = fileDe(fil.id)
  // Envoyé maintenant sans tour en cours : il part, devant une file en pause qui le reste.
  if (!toursEnCours.has(fil.id) && (file.messages.length === 0 || maintenant)) {
    demarrerLeTour(fil, texte, pieces, reponses)
    return
  }
  const message: MessageEnFile = {
    id: randomUUID(),
    texte,
    pieces: [...pieces],
    reponses,
    misEnFileLe: Date.now()
  }
  // Ce que le tour ne peut pas prendre va en file, où le bouton en dit la raison.
  if (
    maintenant &&
    toursEnCours.has(fil.id) &&
    pasPendantLeTour(message, tourPourUnMessage(fil.id)) === null
  ) {
    remettreAuTour(fil.id, message, file)
    return
  }
  changerFile(fil.id, ajouter(file, message))
  if (!toursEnCours.has(fil.id)) reprendreLaFile(fil.id)
}

/** « Envoyer maintenant » un message de la file : remis à l'agent pendant son tour, ou parti
 *  aussitôt s'il n'y a pas de tour. */
export function envoyerMaintenant(filId: string, messageId: string): void {
  const fil = filParId(filId)
  if (!fil) throw new Error("Ce fil n'existe plus.")
  const sortie = sortir(fileDe(filId), messageId)
  if (!sortie) {
    throw new Error("Ce message n'est plus en file d'attente : il est déjà parti ou a été retiré.")
  }
  if (!toursEnCours.has(filId)) {
    partirDepuisLaFile(fil, sortie.message, sortie.reste)
    return
  }
  const raison = pasPendantLeTour(sortie.message, tourPourUnMessage(filId))
  if (raison) throw new Error(raison)
  remettreAuTour(filId, sortie.message, sortie.reste)
}

/** Remet le message au tour en cours, hors de la file `reste`. Si le tour s'achève à cet
 *  instant, le message part le premier à sa fin, devant ceux qui attendaient. */
function remettreAuTour(filId: string, message: MessageEnFile, reste: FileDuFil): void {
  if (remettre(filId, message)) changerFile(filId, reste)
  else changerFile(filId, remettreDevant(reste, [message]))
}

/** Remet le message au tour en cours du fil. Ses pièces sont rangées tout de suite : l'agent les
 *  lit à leur chemin, cité dans le texte remis. Rend faux si le tour ne prend plus rien. */
function remettre(filId: string, message: MessageEnFile): boolean {
  const remises = remisesEnCours.get(filId)
  if (!remises || remises.entree.fermee) return false
  const pieces = enregistrerPieces(filId, message.pieces)
  const remiseId = remises.entree.remettre(
    texteAvecPieces(message.texte, piecesLisibles(filId, pieces))
  )
  if (!remiseId) {
    supprimerPieces(filId, pieces)
    return false
  }
  remises.remis.set(remiseId, { message, pieces })
  return true
}

function tourPourUnMessage(filId: string): TourPourUnMessage {
  return {
    salon: filParId(filId)?.type === 'salon',
    piecesLisibles: remisesEnCours.get(filId)?.piecesLisibles ?? false
  }
}

/** Vrai si une réponse à ce questionnaire attend déjà son départ dans la file du fil, ou a été
 *  remise à l'agent sans qu'il l'ait encore lue. */
export function reponseEnFile(filId: string, questionnaireId: string): boolean {
  const remises = [...(remisesEnCours.get(filId)?.remis.values() ?? [])].map(
    ({ message }) => message
  )
  return [...fileDe(filId).messages, ...remises].some(
    (message) => message.reponses?.questionnaireId === questionnaireId
  )
}

/** Nombre de tours en cours dans d'autres fils que celui-ci (directs ou salons). */
export function autresToursEnCours(filId: string): number {
  return [...toursEnCours.keys()].filter((id) => id !== filId).length
}

/** Ce que fermer l'application couperait : tours en cours (missions et salons compris) et messages
 *  de l'utilisateur encore en file. */
export function travauxEnCours(): { tours: number; messages: number } {
  return {
    tours: toursEnCours.size,
    messages: [...files.values()].reduce((somme, file) => somme + file.messages.length, 0)
  }
}

/** Vrai si le fil repartira seul à la fin de son tour : un retour de mission attend, ou un
 *  message de l'utilisateur est en file sans pause. */
export function suiteEnAttente(filId: string): boolean {
  const file = fileDe(filId)
  return retoursEnAttente.has(filId) || (file.messages.length > 0 && !file.enPause)
}

/** Commande `/clear` : oublie la session de l'agent et remet la taille du contexte à zéro. La
 *  file d'attente n'est pas touchée. Un tour en cours refuse : sa session serait réécrite à sa fin. */
export function viderContexteDuFil(fil: Fil): void {
  if (fil.type !== 'direct') throw new Error('Un salon n’a pas de contexte à vider.')
  const tour = toursEnCours.get(fil.id)
  if (tour?.signal.aborted) throw new Error('Le tour s’arrête : réessayez dans un instant.')
  if (tour) {
    throw new Error(
      'Un tour est en cours : arrêtez-le ou attendez sa fin avant de vider le contexte.'
    )
  }
  oublierSessionDuFil(fil.id)
  // Les arrêts de mission parlent d'un travail que la session oubliée connaissait seule.
  arretsNonTransmis.delete(fil.id)
  publierMessage(fil.id, { type: 'application' }, 'Contexte vidé : la suite repart de zéro.')
  // L'agent a oublié ce qu'il demandait : plus rien n'attend l'utilisateur.
  enregistrerFil({ ...fil, contexte: undefined, attendReponse: undefined })
}

/** Retire un message de la file avant son départ. */
export function retirerDeLaFile(filId: string, messageId: string): void {
  const file = files.get(filId)
  if (file) changerFile(filId, retirer(file, messageId))
}

/** Envoie le premier message d'une file au repos (en pause) ; les suivants repartent à la fin
 *  des tours. Sans effet pendant un tour : la file repartira seule. */
export function reprendreLaFile(filId: string): void {
  const file = files.get(filId)
  const fil = filParId(filId)
  if (!file || !fil || toursEnCours.has(filId)) return
  const sortie = prendre(file)
  if (!sortie) return
  partirDepuisLaFile(fil, sortie.suivant, sortie.reste)
}

/** Les files non vides, pour l'interface qui s'ouvre ou se recharge. */
export function filesEnAttente(): Record<string, FileDAttente> {
  return Object.fromEntries([...files].map(([filId, file]) => [filId, versContrat(filId, file)]))
}

/** Fin d'un tour sans retour de mission à rapporter : le message suivant part si le tour s'est
 *  bien terminé. Après un arrêt ou une erreur, la file passe en pause : l'utilisateur voit ses
 *  messages et décide, rien n'est envoyé ni effacé à sa place. */
function avancerLaFile(filId: string, issue: IssueDeTour): void {
  const fil = filParId(filId)
  const file = files.get(filId)
  if (!fil || !file) return
  const suite = apresTour(file, issue)
  if (!suite.suivant) {
    changerFile(filId, suite.file)
    return
  }
  partirDepuisLaFile(fil, suite.suivant, suite.file)
}

function partirDepuisLaFile(fil: Fil, message: MessageEnFile, reste: FileDuFil): void {
  changerFile(fil.id, reste)
  try {
    demarrerLeTour(fil, message.texte, message.pieces, message.reponses, message.misEnFileLe)
  } catch (erreur) {
    // L'agent ou le projet a disparu depuis l'envoi : le message reste en tête de file, avec
    // la raison dans le fil, plutôt que de se perdre.
    const raison = erreur instanceof Error ? erreur.message : 'erreur inattendue.'
    publierMessage(
      fil.id,
      { type: 'application' },
      `Un message en attente n'est pas parti : ${raison}`
    )
    changerFile(fil.id, remettreEnTete(reste, message))
  }
}

function fileDe(filId: string): FileDuFil {
  return files.get(filId) ?? FILE_VIDE
}

function versContrat(filId: string, file: FileDuFil): FileDAttente {
  const tour = tourPourUnMessage(filId)
  return {
    messages: file.messages.map((message) => ({
      id: message.id,
      texte: message.texte,
      nomsPieces: message.pieces.map((piece) => piece.nom),
      pasPendantLeTour: pasPendantLeTour(message, tour)
    })),
    enPause: file.enPause
  }
}

function changerFile(filId: string, file: FileDuFil): void {
  if (file.messages.length === 0) files.delete(filId)
  else files.set(filId, file)
  diffuser({ type: 'file_modifiee', filId, file: versContrat(filId, file) })
}

/** Annonce de nouveau la file du fil, inchangée : ce que le tour en cours permet a changé. */
function rafraichirFile(filId: string): void {
  const file = files.get(filId)
  if (file) changerFile(filId, file)
}

function demarrerLeTour(
  fil: Fil,
  texte: string,
  pieces: readonly PieceAEnvoyer[],
  reponses?: ReponsesQuestionnaire,
  enFileDepuis?: number
): void {
  switch (fil.type) {
    case 'direct':
      return demarrerDansUnFilDirect(fil, texte, pieces, reponses, enFileDepuis)
    case 'salon':
      return demarrerDansUnSalon(fil, texte, pieces, reponses)
  }
}

/** Range les pièces et publie le message de l'utilisateur ; le premier message d'un fil neuf
 *  lui donne un titre provisoire, tiré de son texte ou, sans texte, du nom de sa première pièce. */
function noterMessageDeLUtilisateur(
  fil: Fil,
  texte: string,
  aRanger: readonly PieceAEnvoyer[],
  reponses?: ReponsesQuestionnaire
): PieceJointe[] {
  const estLePremier = messagesDuFil(fil.id).length === 0
  const pieces = enregistrerPieces(fil.id, aRanger)
  publierMessage(fil.id, { type: 'utilisateur' }, texte, pieces, reponses)
  const titre =
    estLePremier && fil.titre === TITRE_NOUVEAU_FIL
      ? titreDepuisTexte(texte || (pieces[0]?.nom ?? '')) || TITRE_NOUVEAU_FIL
      : fil.titre
  enregistrerFil({ ...fil, titre, attendReponse: undefined })
  void nommerLeFil(fil.id)
  return pieces
}

function projetExistant(fil: Fil): Projet {
  const projet = projetDuFil(fil)
  if (!projet) throw new Error("Ce projet n'est plus importé dans l'application.")
  return projet
}

/** Un fil de mission est un fil direct comme un autre : l'utilisateur y parle ensuite à
 *  l'agent avec les règles habituelles, hors mission. */
function demarrerDansUnFilDirect(
  fil: Fil,
  texte: string,
  aRanger: readonly PieceAEnvoyer[],
  reponses?: ReponsesQuestionnaire,
  enFileDepuis?: number
): void {
  const agent = agentParId(fil.participants[0] ?? '')
  if (!agent) throw new Error("L'agent de ce fil ne fait plus partie de l'équipe.")
  const projet = projetExistant(fil)
  const pieces = noterMessageDeLUtilisateur(fil, texte, aRanger, reponses)
  lancerTour({
    filId: fil.id,
    agent,
    projet,
    texte: avecArretsDeMission(
      prendreArrets(fil.id),
      texteAvecPieces(texte, piecesLisibles(fil.id, pieces))
    ),
    mission: null,
    ...(enFileDepuis !== undefined ? { enFileDepuis } : {})
  })
}

/** Un passage d'automatisation dans son fil au repos. L'agent repart d'une session neuve, et ce que
 *  l'ancienne attendait encore (retours ou arrêts de mission) est oublié avec elle. */
export function lancerPassage(fil: Fil, texte: string): void {
  if (!filAuRepos(fil.id)) throw new Error('Un tour est déjà en cours dans le fil.')
  const agent = agentParId(fil.participants[0] ?? '')
  if (!agent) throw new Error("L'agent de ce fil ne fait plus partie de l'équipe.")
  const projet = projetExistant(fil)
  oublierSessionDuFil(fil.id)
  arretsNonTransmis.delete(fil.id)
  retoursEnAttente.delete(fil.id)
  retoursDepuis.delete(fil.id)
  // Une question posée au passage précédent attend toujours ; un échec, lui, est relayé par ce passage.
  const echec = messagesDuFil(fil.id).at(-1)?.etat === 'erreur'
  const attendReponse = echec ? undefined : fil.attendReponse
  enregistrerFil({ ...fil, contexte: undefined, attendReponse })
  publierDebutDePassage(fil.id)
  lancerTour({ filId: fil.id, agent, projet, texte, mission: null })
}

/** Lance la discussion du salon sans l'attendre : le modérateur et les invités répondent par
 *  les événements de leurs messages. Les pièces leur parviennent avec le message, que chacun
 *  lit dans le fil. */
function demarrerDansUnSalon(
  fil: Fil,
  texte: string,
  aRanger: readonly PieceAEnvoyer[],
  reponses?: ReponsesQuestionnaire
): void {
  const projet = projetExistant(fil)
  noterMessageDeLUtilisateur(fil, texte, aRanger, reponses)
  const controleur = new AbortController()
  toursEnCours.set(fil.id, controleur)
  let issue: IssueDeTour = 'termine'
  void conduireSalon(fil, projet, texte, controleur.signal)
    .catch((erreur: unknown) => {
      // Repli : l'anomalie s'affiche dans le salon au lieu de le laisser muet.
      console.error(erreur)
      issue = 'erreur'
      if (filParId(fil.id)) {
        publierMessage(
          fil.id,
          { type: 'application' },
          "La discussion s'est arrêtée sur une erreur inattendue."
        )
      }
    })
    .finally(() => {
      if (toursEnCours.get(fil.id) !== controleur) return
      toursEnCours.delete(fil.id)
      avancerLaFile(fil.id, controleur.signal.aborted ? 'interrompu' : issue)
    })
}

// ---------- Question à un collègue ----------

async function demanderAUnCollegue(
  tour: TourDeFil,
  agentId: string,
  question: string,
  signal: AbortSignal
): Promise<string> {
  const connu = agentParId(agentId)
  if (!connu) throw new Error("Cet agent n'existe pas dans l'équipe.")
  const collegue = agentPourLeFil(connu, filParId(tour.filId))
  if (collegue.id === tour.agent.id) {
    throw new Error('Tu ne peux pas te poser une question à toi-même.')
  }
  const resultat = await executerTour({
    agent: collegue,
    equipe: listerEquipe(),
    projet: tour.projet,
    profil: 'discussion',
    texte: `Question de ${tour.agent.nom}, ${tour.agent.role} :\n\n${question}`,
    sessionClaudeId: null,
    filId: tour.filId,
    // La question peut porter sur une pièce que le demandeur a sous les yeux.
    dossiersEnLecture: dossiersDePiecesDuTour(tour),
    missionId: tour.mission?.id ?? null,
    interfaceAutorisee: false,
    outils: outilsDeDiscussion(collegue),
    consignesDuTour: CONSIGNES_DE_REPONSE,
    signal,
    surTexte: ignorer,
    surAction: ignorer
  })
  switch (resultat.etat) {
    case 'termine': {
      const reponse = resultat.texte.trim()
      if (reponse === '') throw new Error(`${collegue.nom} n'a rien répondu.`)
      return reponse
    }
    case 'erreur':
      throw new Error(
        `${collegue.nom} n'a pas pu répondre : ${resultat.erreur ?? 'erreur sans explication.'}`
      )
    case 'interrompu':
      throw new Error(`La question à ${collegue.nom} a été interrompue.`)
  }
}
