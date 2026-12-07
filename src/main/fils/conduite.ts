import type { Agent, EtatMessage, Mission, Projet } from '@shared/contrat'
import { agentParId, listerEquipe } from '../equipe/equipe'
import type { ActionsEquipe, DemandeMission } from '../equipe/outils-equipe'
import { creerMission, mettreAJourMission } from '../missions/registre'
import { annonceDeRetour, etatFinalDeMission } from '../missions/regles'
import { projetParId } from '../projets/registre'
import { outilsDeDiscussion, outilsDeTravail } from '../seance/outils'
import { executerTour } from '../seance/seance'
import { ouvrirMessage, publierMessage } from './messages'
import { dossiersDePiecesExistants } from './pieces'
import { definirSessionDuFil, enregistrerFil, filParId, nouveauFil, sessionDuFil } from './registre'
import { regrouperRetours, titreDepuisTexte } from './regles'

// Conduite des tours d'un fil direct : lancer le tour d'un agent, lui donner de quoi confier
// une mission ou interroger un collègue, terminer la mission qu'il menait, et rendre la main
// au fil d'origine quand une mission revient.

/** Un seul tour à la fois par fil : le contrôleur du tour en cours, pour l'interrompre. */
export const toursEnCours = new Map<string, AbortController>()

/** Retours de mission arrivés pendant un tour du fil : ils partent ensemble à la fin du tour. */
const retoursEnAttente = new Map<string, string[]>()

export interface TourDeFil {
  filId: string
  agent: Agent
  projet: Projet
  texte: string
  /** La mission que mène ce tour ; `null` pour un tour ordinaire du fil. */
  mission: Mission | null
}

/** Ce que le tour laisse dans le fil : son état, le texte affiché, son coût. */
interface FinDeTour {
  etat: Exclude<EtatMessage, 'en_cours'>
  texte: string
  coutUsd: number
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
  try {
    const fin = await redigerTour(tour, controleur.signal)
    if (tour.mission) finirMission(tour.mission, tour.agent, fin)
  } finally {
    if (toursEnCours.get(tour.filId) === controleur) toursEnCours.delete(tour.filId)
  }
  relancerSiAuRepos(tour.filId)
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
      outils: outilsDeTravail({ agent, projet, filId }, actionsDuTour(tour, signal)),
      consignesDuTour: mission ? CONSIGNES_DE_MISSION : null,
      signal,
      surTexte: (ajout) => redaction.ajouterTexte(ajout),
      surAction: (action) => redaction.noterAction(action)
    })
    // Fil supprimé pendant le tour : sa session n'a plus où être gardée.
    if (filParId(filId) && resultat.sessionClaudeId) {
      definirSessionDuFil(filId, resultat.sessionClaudeId)
    }
    const texte =
      resultat.etat === 'erreur'
        ? (resultat.erreur ?? `Le tour de ${agent.nom} a échoué sans explication.`)
        : resultat.texte
    redaction.terminer(resultat.etat, texte, resultat.coutUsd)
    return { etat: resultat.etat, texte, coutUsd: resultat.coutUsd }
  } catch (erreur) {
    // Repli : une anomalie ne doit pas laisser le message « en cours » pour toujours. Le
    // message porte l'échec pour l'utilisateur ; la pile part dans le journal du moteur.
    console.error(erreur)
    const texte = `Le tour de ${agent.nom} s'est arrêté sur une erreur inattendue.`
    redaction.terminer('erreur', texte, null)
    return { etat: 'erreur', texte, coutUsd: 0 }
  }
}

/** Les pièces du fil, et pour une mission celles du fil d'où elle part : la consigne du chef
 *  peut citer une capture que l'utilisateur lui a donnée. */
function dossiersDePiecesDuTour(tour: TourDeFil): string[] {
  return dossiersDePiecesExistants(
    tour.mission ? [tour.filId, tour.mission.filOrigineId] : [tour.filId]
  )
}

function actionsDuTour(tour: TourDeFil, signal: AbortSignal): ActionsEquipe {
  return {
    confierMission: (demande) => confierMission(tour, demande),
    demanderAUnCollegue: (agentId, question) => demanderAUnCollegue(tour, agentId, question, signal)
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
  return mission
}

/** Enregistre la fin de la mission, puis la rapporte au fil d'où elle est partie. */
function finirMission(mission: Mission, agent: Agent, fin: FinDeTour): void {
  const etat = etatFinalDeMission(fin.etat)
  const terminee = mettreAJourMission(mission.id, {
    etat,
    compteRendu: fin.texte.trim() || null,
    coutUsd: fin.coutUsd,
    fin: new Date().toISOString()
  })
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
  relancerSiAuRepos(filId)
}

function relancerSiAuRepos(filId: string): void {
  if (toursEnCours.has(filId)) return
  const retours = retoursEnAttente.get(filId)
  if (!retours) return
  retoursEnAttente.delete(filId)
  const fil = filParId(filId)
  // Un salon ne se relance pas, et un agent ou un projet disparu non plus : l'annonce reste
  // dans le fil.
  if (fil?.type !== 'direct') return
  const agent = agentParId(fil.participants[0] ?? '')
  const projet = projetParId(fil.projetId)
  if (!agent || !projet) return
  lancerTour({ filId, agent, projet, texte: regrouperRetours(retours), mission: null })
}

/** Arrête le tour en cours du fil, s'il y en a un. Une mission menée dans ce fil se termine
 *  alors « interrompue ». */
export function interrompreTour(filId: string): void {
  toursEnCours.get(filId)?.abort()
}

/** Le fil est supprimé : son tour s'arrête et ses retours en attente sont oubliés. */
export function oublierFil(filId: string): void {
  interrompreTour(filId)
  toursEnCours.delete(filId)
  retoursEnAttente.delete(filId)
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
