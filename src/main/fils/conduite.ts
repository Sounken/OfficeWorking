import { randomUUID } from 'crypto'
import type {
  Agent,
  DureeTour,
  EtatMessage,
  Fil,
  FileDAttente,
  Mission,
  PieceAEnvoyer,
  PieceJointe,
  Projet,
  ReponsesQuestionnaire
} from '@shared/contrat'
import { agentParId, listerEquipe } from '../equipe/equipe'
import type { ActionsEquipe, DemandeMission } from '../equipe/outils-equipe'
import { annoncerQuestion, annoncerReponse } from '../canal/humain'
import { creerMission, mettreAJourMission } from '../missions/registre'
import { fichiersTouchesParLaMission } from '../missions/fichiers-touches-acces'
import { annonceDeRetour, etatFinalDeMission } from '../missions/regles'
import { diffuser } from '../noyau/diffusion'
import { projetParId } from '../projets/registre'
import { prevenirDesDurees } from '../tableau-de-bord/durees'
import { conduireSalon } from '../salons/salons'
import { outilsDeDiscussion, outilsDeTravail } from '../seance/outils'
import { texteAlerteBoucle, type Boucle } from '../seance/boucle'
import { executerTour } from '../seance/seance'
import {
  FILE_VIDE,
  ajouter,
  apresTour,
  prendre,
  remettreEnTete,
  retirer,
  type FileDuFil,
  type IssueDeTour,
  type MessageEnFile
} from './file-attente'
import {
  messagesDuFil,
  ouvrirMessage,
  publierMessage,
  type RedactionMessage
} from './messages'
import { dossiersDePiecesExistants, enregistrerPieces, piecesLisibles } from './pieces'
import {
  definirSessionDuFil,
  enregistrerFil,
  filParId,
  nouveauFil,
  oublierSessionDuFil,
  sessionDuFil
} from './registre'
import { TITRE_NOUVEAU_FIL, regrouperRetours, titreDepuisTexte } from './regles'
import { texteAvecPieces } from './regles-pieces'

// Conduite des tours d'un fil : y faire partir le message de l'utilisateur, ou le garder en
// file d'attente pendant un tour ; lancer le tour d'un agent, lui donner de quoi confier une
// mission ou interroger un collègue, terminer la mission qu'il menait, et rendre la main au fil
// d'origine quand une mission revient.

/** Un seul tour à la fois par fil : le contrôleur du tour en cours, pour l'interrompre. */
const toursEnCours = new Map<string, AbortController>()

/** Messages de l'utilisateur envoyés pendant un tour : ils partent un par un à la fin de
 *  chaque tour. Gardés en mémoire du moteur, ils survivent à un changement de fil mais pas à
 *  la fermeture de l'application. */
const files = new Map<string, FileDuFil>()

/** Retours de mission arrivés pendant un tour du fil : ils partent ensemble à la fin du tour. */
const retoursEnAttente = new Map<string, string[]>()
/** Arrivée du premier retour en attente de chaque fil, pour le temps passé en file. */
const retoursDepuis = new Map<string, number>()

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
- Termine par un compte rendu court, en quatre points : ce qui est fait ; ce qui est vérifié, et comment (compilation, tests, capture, cas rejoué) ; ce qui reste ; ce que l'utilisateur doit décider.
- Ne prétends jamais vérifié ce qui ne l'est pas : écris « non vérifié » et pourquoi.`

const CONSIGNES_DE_REPONSE = `# Une question d'un collègue
Un collègue te pose une question pendant son travail. Réponds-lui en quelques phrases, directement, avec ce que tu sais et ce que tu lis dans le projet. Tu es en lecture seule : tu ne modifies rien. Si tu ne sais pas, dis-le en une phrase.`

function ignorer(): void {
  // La réponse à un collègue n'est pas écrite dans le fil : l'appel d'outil du demandeur y
  // figure déjà comme une action.
}

/** Lance le tour de l'agent sans l'attendre : sa réponse arrive par les événements du message. */
export function lancerTour(tour: TourDeFil): void {
  const controleur = new AbortController()
  toursEnCours.set(tour.filId, controleur)
  void menerTour(tour, controleur).catch((erreur: unknown) => {
    // Bout d'une chaîne que personne n'attend : l'anomalie part dans le journal du moteur.
    console.error('Fin de tour en échec', erreur)
  })
}

async function menerTour(tour: TourDeFil, controleur: AbortController): Promise<void> {
  let issue: IssueDeTour
  try {
    const fin = await redigerTour(tour, controleur.signal)
    issue = fin.etat
    if (tour.mission) await finirMission(tour.mission, tour.agent, tour.projet, fin)
  } finally {
    if (toursEnCours.get(tour.filId) === controleur) toursEnCours.delete(tour.filId)
  }
  // Les retours de mission passent avant la file : ils lancent le tour suivant, dont la fin
  // décidera du départ du message en attente.
  if (!relancerSiAuRepos(tour.filId)) avancerLaFile(tour.filId, issue)
}

/** Mène le tour en écrivant la réponse de l'agent dans le fil, au fil de l'eau. */
async function redigerTour(tour: TourDeFil, signal: AbortSignal): Promise<FinDeTour> {
  const { filId, agent, projet, mission } = tour
  const redaction = ouvrirMessage(filId, { type: 'agent', agentId: agent.id })
  try {
    const resultat = await executerTour({
      agent,
      equipe: listerEquipe(),
      projet,
      profil: 'travail',
      texte: tour.texte,
      sessionClaudeId: sessionDuFil(filId),
      filId,
      dossiersEnLecture: dossiersDePiecesDuTour(tour),
      missionId: mission?.id ?? null,
      interfaceAutorisee: mission?.toucheInterface ?? false,
      outils: outilsDeTravail({ agent, projet, filId }, actionsDuTour(tour, signal, redaction)),
      consignesDuTour: mission ? CONSIGNES_DE_MISSION : null,
      ...(tour.enFileDepuis !== undefined ? { enFileDepuis: tour.enFileDepuis } : {}),
      signal,
      surTexte: (ajout) => redaction.ajouterTexte(ajout),
      surAction: (action) => redaction.noterAction(action),
      surBoucle: (boucle) => signalerBoucle(tour, boucle)
    })
    // Fil supprimé pendant le tour : sa session n'a plus où être gardée.
    if (filParId(filId) && resultat.sessionClaudeId) {
      definirSessionDuFil(filId, resultat.sessionClaudeId)
    }
    const fil = filParId(filId)
    if (fil && resultat.contexte) enregistrerFil({ ...fil, contexte: resultat.contexte })
    const texte =
      resultat.etat === 'erreur'
        ? (resultat.erreur ?? `Le tour de ${agent.nom} a échoué sans explication.`)
        : resultat.texte
    redaction.terminer(resultat.etat, texte, resultat.coutUsd, resultat.duree)
    return { etat: resultat.etat, texte, coutUsd: resultat.coutUsd, duree: resultat.duree }
  } catch (erreur) {
    // Repli : une anomalie ne doit pas laisser le message « en cours » pour toujours. Le
    // message porte l'échec pour l'utilisateur ; la pile part dans le journal du moteur.
    console.error(erreur)
    const texte = `Le tour de ${agent.nom} s'est arrêté sur une erreur inattendue.`
    redaction.terminer('erreur', texte, null)
    return { etat: 'erreur', texte, coutUsd: 0, duree: null }
  }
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

function actionsDuTour(
  tour: TourDeFil,
  signal: AbortSignal,
  redaction: RedactionMessage
): ActionsEquipe {
  return {
    confierMission: (demande) => confierMission(tour, demande),
    demanderAUnCollegue: (agentId, question) =>
      demanderAUnCollegue(tour, agentId, question, signal),
    // Le questionnaire entre dans le message du chef : il s'affiche à sa place dans le fil et
    // s'écrit avec lui dans le journal.
    poserQuestionnaire: (questionnaire) => {
      if (!tour.agent.estChef) throw new Error("Seul le chef d'équipe pose un questionnaire.")
      redaction.joindreQuestionnaire(questionnaire)
    }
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
    texte: `Mission « ${titre} », confiée par ${chef.nom} :\n\n${consigne}`,
    mission
  })
  // Le canal s'en charge seul : `canal/humain.ts` écoute `mission_modifiee`.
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
  if (etat === 'interrompue') annoncerDansLeFil(mission.filOrigineId, annonce)
  else soumettreAuFil(mission.filOrigineId, annonce)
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
  const projet = projetParId(fil.projetId)
  if (!agent || !projet) return false
  lancerTour({
    filId,
    agent,
    projet,
    texte: regrouperRetours(retours),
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

/** Le fil est supprimé : son tour s'arrête, ses retours et ses messages en attente sont oubliés. */
export function oublierFil(filId: string): void {
  interrompreTour(filId)
  toursEnCours.delete(filId)
  retoursEnAttente.delete(filId)
  retoursDepuis.delete(filId)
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
  reponses?: ReponsesQuestionnaire
): void {
  const file = fileDe(fil.id)
  if (!toursEnCours.has(fil.id) && file.messages.length === 0) {
    demarrerLeTour(fil, texte, pieces, reponses)
    return
  }
  changerFile(
    fil.id,
    ajouter(file, {
      id: randomUUID(),
      texte,
      pieces: [...pieces],
      reponses,
      misEnFileLe: Date.now()
    })
  )
  if (!toursEnCours.has(fil.id)) reprendreLaFile(fil.id)
}

/** Vrai si une réponse à ce questionnaire attend déjà son départ dans la file du fil. */
export function reponseEnFile(filId: string, questionnaireId: string): boolean {
  return fileDe(filId).messages.some(
    (message) => message.reponses?.questionnaireId === questionnaireId
  )
}

/** Nombre de tours en cours dans d'autres fils que celui-ci (directs ou salons). */
export function autresToursEnCours(filId: string): number {
  return [...toursEnCours.keys()].filter((id) => id !== filId).length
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
  publierMessage(fil.id, { type: 'application' }, 'Contexte vidé : la suite repart de zéro.')
  enregistrerFil({ ...fil, contexte: undefined })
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
  return Object.fromEntries([...files].map(([filId, file]) => [filId, versContrat(file)]))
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

function versContrat(file: FileDuFil): FileDAttente {
  return {
    messages: file.messages.map((message) => ({
      id: message.id,
      texte: message.texte,
      nomsPieces: message.pieces.map((piece) => piece.nom)
    })),
    enPause: file.enPause
  }
}

function changerFile(filId: string, file: FileDuFil): void {
  if (file.messages.length === 0) files.delete(filId)
  else files.set(filId, file)
  diffuser({ type: 'file_modifiee', filId, file: versContrat(file) })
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
 *  lui donne son titre, tiré de son texte ou, sans texte, du nom de sa première pièce. */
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
  enregistrerFil({ ...fil, titre })
  return pieces
}

function projetExistant(projetId: string): Projet {
  const projet = projetParId(projetId)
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
  const projet = projetExistant(fil.projetId)
  const pieces = noterMessageDeLUtilisateur(fil, texte, aRanger, reponses)
  lancerTour({
    filId: fil.id,
    agent,
    projet,
    texte: texteAvecPieces(texte, piecesLisibles(fil.id, pieces)),
    mission: null,
    ...(enFileDepuis !== undefined ? { enFileDepuis } : {})
  })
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
  const projet = projetExistant(fil.projetId)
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
  const collegue = agentParId(agentId)
  if (!collegue) throw new Error("Cet agent n'existe pas dans l'équipe.")
  if (collegue.id === tour.agent.id) {
    throw new Error('Tu ne peux pas te poser une question à toi-même.')
  }
  const questionId = annoncerQuestion(tour.projet.id, tour.agent, collegue, question)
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
      annoncerReponse(tour.projet.id, collegue, tour.agent, reponse, questionId)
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
