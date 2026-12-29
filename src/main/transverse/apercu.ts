import type { Agent, Auteur, DemandeAccord, Fil, Message, Mission, Projet } from '@shared/contrat'
import { propositionsAValider } from '../tableau-de-bord/point-du-jour'

// Ce que l'agent transverse lit de l'application, mis en texte. Fonctions pures : la situation
// est rassemblée par `outil.ts`.

export interface Situation {
  projets: readonly Projet[]
  /** Tous les fils de l'application, sauf celui de l'agent transverse. */
  fils: readonly Fil[]
  missions: readonly Mission[]
  equipe: readonly Agent[]
  accords: readonly DemandeAccord[]
  /** Vrai si un tour est en cours dans le fil. */
  enTour(filId: string): boolean
  /** Nombre de messages de l'utilisateur qui attendent leur départ dans le fil. */
  enFile(filId: string): number
  messages(filId: string): readonly Message[]
  /** Vrai si un questionnaire du fil attend encore les réponses de l'utilisateur. */
  questionnaireSansReponse(fil: Fil, messages: readonly Message[]): boolean
}

/** Fils détaillés par projet dans la vue d'ensemble ; un projet demandé seul en montre plus. */
export const FILS_PAR_PROJET = 6
export const FILS_D_UN_PROJET = 40
const EXTRAIT_MAX = 500
const MESSAGE_MAX = 6000
/** Une réponse d'outil trop longue n'atteint pas l'agent en entier : elle se borne ici, où l'on sait
 *  quoi garder. */
export const REPONSE_MAX = 60_000

/** Une demande qui ne convient pas : sa phrase est pour l'agent. */
export class DemandeImpossible extends Error {}

/** Garde le début et la fin : la question ou la conclusion d'un message est souvent au bout. */
export function abreger(texte: string, max: number): string {
  if (texte.length <= max) return texte
  const debut = Math.floor(max / 3)
  return `${texte.slice(0, debut).trimEnd()} […] ${texte.slice(texte.length - (max - debut)).trimStart()}`
}

function date(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
}

function nomDeLAgent(equipe: readonly Agent[], agentId: string | undefined): string {
  return equipe.find((agent) => agent.id === agentId)?.nom ?? 'Agent retiré'
}

function nomDeLAuteur(equipe: readonly Agent[], auteur: Auteur): string {
  switch (auteur.type) {
    case 'utilisateur':
      return "L'utilisateur"
    case 'application':
      return 'Application'
    case 'agent':
      return nomDeLAgent(equipe, auteur.agentId)
  }
}

function etatDuFil(situation: Situation, fil: Fil, messages: readonly Message[]): string {
  const accords = situation.accords.filter((accord) => accord.filId === fil.id)
  const enFile = situation.enFile(fil.id)
  const propositions = propositionsAValider(messages)
  const etats = [
    ...accords.map((accord) => `ATTEND L'ACCORD de l'utilisateur : ${accord.resume}`),
    ...(situation.questionnaireSansReponse(fil, messages)
      ? ["QUESTIONNAIRE SANS RÉPONSE de l'utilisateur"]
      : []),
    ...(propositions > 0 ? [`${propositions} PROPOSITION(S) À ENREGISTRER par l'utilisateur`] : []),
    ...(situation.enTour(fil.id) && accords.length === 0 ? ['un agent y travaille'] : []),
    ...(enFile > 0 ? [`${enFile} message(s) de l'utilisateur en file`] : [])
  ]
  return etats.length > 0 ? etats.join(' ; ') : 'au repos'
}

function presenterFil(situation: Situation, fil: Fil): string {
  const messages = situation.messages(fil.id)
  const avec = fil.participants.map((id) => nomDeLAgent(situation.equipe, id)).join(', ')
  const lignes = [
    `- « ${fil.titre} » (${fil.type === 'salon' ? 'salon avec' : 'avec'} ${avec}), modifié le ${date(fil.modifieLe)}, fil ${fil.id}`,
    `  État : ${etatDuFil(situation, fil, messages)}`
  ]
  for (const mission of situation.missions) {
    if (mission.filOrigineId !== fil.id || mission.etat !== 'en_cours') continue
    const accord = situation.accords.find((demande) => demande.filId === mission.filId)
    lignes.push(
      `  Mission en cours : « ${mission.titre} » par ${nomDeLAgent(situation.equipe, mission.agentId)}, depuis le ${date(mission.debut)}, fil ${mission.filId}${accord ? ` ; ATTEND L'ACCORD de l'utilisateur : ${accord.resume}` : ''}`
    )
  }
  const dernier = messages.at(-1)
  if (dernier) {
    const texte = abreger(dernier.texte.replace(/\s+/g, ' ').trim(), EXTRAIT_MAX)
    lignes.push(
      `  Dernier message (${nomDeLAuteur(situation.equipe, dernier.auteur)}, ${date(dernier.date)}) : ${texte || '(sans texte)'}`
    )
  }
  return lignes.join('\n')
}

/** Un fil où il se passe quelque chose est montré même s'il est ancien. */
function estActif(situation: Situation, fil: Fil): boolean {
  const messages = situation.messages(fil.id)
  return (
    situation.questionnaireSansReponse(fil, messages) ||
    propositionsAValider(messages) > 0 ||
    situation.enTour(fil.id) ||
    situation.enFile(fil.id) > 0 ||
    situation.accords.some((accord) => accord.filId === fil.id) ||
    situation.missions.some(
      (mission) => mission.filOrigineId === fil.id && mission.etat === 'en_cours'
    )
  )
}

function presenterProjet(situation: Situation, projet: Projet, max: number): string {
  // Le fil d'une mission en cours se lit sous celui d'où elle est partie ; finie, ou orpheline, il
  // est un fil comme un autre.
  const connus = new Set(situation.fils.map((fil) => fil.id))
  const filsDeMission = new Set(
    situation.missions
      .filter((mission) => mission.etat === 'en_cours' && connus.has(mission.filOrigineId))
      .map((mission) => mission.filId)
  )
  const fils = situation.fils
    .filter((fil) => fil.projetId === projet.id && !filsDeMission.has(fil.id))
    .sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
  const montres = fils.filter((fil, rang) => rang < max || estActif(situation, fil))
  const caches = fils.length - montres.length
  return [
    `## ${projet.nom} (${projet.chemin})`,
    ...(fils.length === 0 ? ['Aucun fil.'] : montres.map((fil) => presenterFil(situation, fil))),
    ...(caches > 0 ? [`(${caches} fil(s) plus ancien(s) non montré(s))`] : [])
  ].join('\n')
}

/** Les projets de ce nom, sans tenir compte des majuscules : deux dossiers peuvent porter le même. */
function projetsNommes(projets: readonly Projet[], nom: string): Projet[] {
  const cherche = nom.trim().toLowerCase()
  const trouves = projets.filter((projet) => projet.nom.toLowerCase() === cherche)
  if (trouves.length > 0) return trouves
  throw new DemandeImpossible(
    `Aucun projet ne s'appelle « ${nom} ». Projets : ${projets.map((projet) => projet.nom).join(', ')}.`
  )
}

/** Tous les projets et leurs fils récents, ou un seul projet avec plus de fils. */
export function presenterApplication(situation: Situation, nomDuProjet?: string): string {
  if (situation.projets.length === 0) return "Aucun projet n'est importé dans l'application."
  const seul = nomDuProjet !== undefined
  const projets = seul ? projetsNommes(situation.projets, nomDuProjet) : situation.projets
  const presenter = (max: number): string =>
    projets.map((projet) => presenterProjet(situation, projet, max)).join('\n\n')
  // Trop long, l'aperçu perd d'abord des fils au repos : ceux qui attendent ou travaillent restent.
  let max = seul ? FILS_D_UN_PROJET : FILS_PAR_PROJET
  let texte = presenter(max)
  while (texte.length > REPONSE_MAX && max > 0) {
    max = Math.floor(max / 2)
    texte = presenter(max)
  }
  if (texte.length <= REPONSE_MAX) return texte
  return `${texte.slice(0, REPONSE_MAX)}\n(Réponse coupée ici : demande les projets un par un.)`
}

/** Les derniers messages d'un fil, dans l'ordre. */
export function presenterMessages(situation: Situation, filId: string, nombre: number): string {
  const fil = situation.fils.find((candidat) => candidat.id === filId)
  if (!fil) throw new DemandeImpossible(`Aucun fil n'a l'identifiant « ${filId} ».`)
  const messages = situation.messages(fil.id)
  const presenter = (message: Message): string => {
    const questions = message.questionnaire?.questions.map(
      (question) => `- Question posée : ${question.intitule}`
    )
    return [
      `## ${nomDeLAuteur(situation.equipe, message.auteur)}, ${date(message.date)}`,
      abreger(message.texte.trim(), MESSAGE_MAX) || '(sans texte)',
      ...(questions ?? [])
    ].join('\n')
  }
  const montres: string[] = []
  let taille = 0
  let coupe = false
  // Du plus récent au plus ancien : ce qui ne tient pas est ce qui date le plus.
  for (const message of messages.slice(-nombre).reverse()) {
    const texte = presenter(message)
    taille += texte.length
    if (taille > REPONSE_MAX && montres.length > 0) {
      coupe = true
      break
    }
    montres.unshift(texte)
  }
  const projet = situation.projets.find((candidat) => candidat.id === fil.projetId)
  return [
    `# « ${fil.titre} », projet ${projet?.nom ?? 'retiré'}`,
    `État : ${etatDuFil(situation, fil, messages)}. ${montres.length} message(s) sur ${messages.length}${coupe ? ' (les plus anciens demandés ne tiennent pas dans la réponse)' : ''}.`,
    ...montres
  ].join('\n\n')
}
