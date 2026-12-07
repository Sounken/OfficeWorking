import type { Auteur, Message, PieceJointe } from '@shared/contrat'
import { texteAvecPieces, type PieceLisible } from '../fils/regles-pieces'

// Règles du tour de parole d'un salon : qui parle ensuite, ce que chacun n'a pas encore lu.
// Aucune dépendance au SDK ni à Electron : tout se teste sans lancer d'agent.

/** Au-delà, deux agents qui s'interpellent l'un l'autre ne sont plus surveillés : le
 *  modérateur reprend la main pour vérifier que la discussion ne dévie pas. */
export const PLAFOND_ECHANGES_DIRECTS = 2

/** Ce que les règles savent d'un invité : de quoi le reconnaître dans un texte. */
export interface Intervenant {
  id: string
  nom: string
}

/** Pourquoi un invité prend la parole : cela décide de ce qu'on lui demande de faire. */
export type Sollicitation =
  | { type: 'utilisateur' }
  /** La consigne est dans le message du chef, que l'invité lit avec le reste du fil. */
  | { type: 'moderateur' }
  | { type: 'collegue'; deId: string }

export interface PriseDeParole {
  agentId: string
  sollicitation: Sollicitation
}

/** Où en est la discussion depuis le dernier message de l'utilisateur. */
export interface Deroule {
  budgetRestant: number
  /** Prises de parole déjà décidées, servies dans l'ordre avant de consulter le modérateur. */
  enAttente: PriseDeParole[]
  /** Échanges directs d'agent à agent servis d'affilée, sans le modérateur entre eux. */
  echangesDirects: number
}

export type Etape =
  | ({ type: 'parole' } & PriseDeParole)
  | { type: 'moderateur' }
  /** Le budget est épuisé : le modérateur doit conclure, sans donner la parole. */
  | { type: 'conclusion_forcee' }

const CARACTERE_DE_MOT = /[\p{L}\p{N}_]/u

/** Sans accents ni majuscules : « @ines » vise Inès. */
function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Invités interpellés par `@Prénom` dans un texte, dans l'ordre de leur première mention.
 *  Une adresse mail (`@` collé à un mot) ou un `@` suivi d'un mot inconnu n'est pas une
 *  mention ; l'auteur du texte ne s'interpelle pas lui-même. */
export function trouverMentions(
  texte: string,
  presents: readonly Intervenant[],
  auteurId: string | null
): string[] {
  const normalise = normaliser(texte)
  // Le nom le plus long d'abord : « @Marie-Anne » ne doit pas viser Marie.
  const candidats = presents
    .filter((present) => present.id !== auteurId)
    .map((present) => ({ id: present.id, nom: normaliser(present.nom) }))
    .sort((a, b) => b.nom.length - a.nom.length)

  const trouves: string[] = []
  for (let rang = normalise.indexOf('@'); rang !== -1; rang = normalise.indexOf('@', rang + 1)) {
    const avant = normalise.charAt(rang - 1)
    if (avant !== '' && CARACTERE_DE_MOT.test(avant)) continue
    const suite = normalise.slice(rang + 1)
    const vise = candidats.find(
      (candidat) =>
        suite.startsWith(candidat.nom) && !CARACTERE_DE_MOT.test(suite.charAt(candidat.nom.length))
    )
    if (vise && !trouves.includes(vise.id)) trouves.push(vise.id)
  }
  return trouves
}

/** L'invité que le modérateur désigne par son prénom, avec ou sans `@`, accents ou majuscules. */
export function retrouverInvite(nom: string, invites: readonly Intervenant[]): string | null {
  const cherche = normaliser(nom.trim().replace(/^@/, ''))
  return invites.find((invite) => normaliser(invite.nom) === cherche)?.id ?? null
}

/** Le déroulé repart à neuf à chaque message de l'utilisateur : budget plein, et les invités
 *  qu'il interpelle parlent d'abord, dans l'ordre où il les nomme. */
export function ouvrirDeroule(
  budget: number,
  texteUtilisateur: string,
  invites: readonly Intervenant[]
): Deroule {
  return {
    budgetRestant: budget,
    enAttente: trouverMentions(texteUtilisateur, invites, null).map((agentId) => ({
      agentId,
      sollicitation: { type: 'utilisateur' }
    })),
    echangesDirects: 0
  }
}

export function prochaineEtape(deroule: Deroule): Etape {
  if (deroule.budgetRestant <= 0) return { type: 'conclusion_forcee' }
  const suivante = deroule.enAttente[0]
  return suivante ? { type: 'parole', ...suivante } : { type: 'moderateur' }
}

/** Après la réponse d'un invité : une unité de budget en moins, et les collègues qu'il
 *  interpelle répondent aussitôt, tant que le plafond d'échanges directs n'est pas atteint.
 *  Une interpellation au-delà du plafond est ignorée : le modérateur la lira et décidera. */
export function apresPriseDeParole(
  deroule: Deroule,
  parole: PriseDeParole,
  reponse: string,
  invites: readonly Intervenant[]
): Deroule {
  const servie = deroule.enAttente.findIndex((attente) => attente.agentId === parole.agentId)
  const reste = deroule.enAttente.filter((_, rang) => rang !== servie)
  const echangesDirects = parole.sollicitation.type === 'collegue' ? deroule.echangesDirects + 1 : 0
  const directsEnAttente = reste.filter((attente) => attente.sollicitation.type === 'collegue')
  const place = PLAFOND_ECHANGES_DIRECTS - echangesDirects - directsEnAttente.length
  const interpelles = trouverMentions(reponse, invites, parole.agentId)
    .filter((agentId) => !reste.some((attente) => attente.agentId === agentId))
    .slice(0, Math.max(place, 0))
    .map((agentId): PriseDeParole => ({
      agentId,
      sollicitation: { type: 'collegue', deId: parole.agentId }
    }))
  return {
    budgetRestant: deroule.budgetRestant - 1,
    // Devant les autres : la question vient d'être posée, la réponse doit la suivre.
    enAttente: [...interpelles, ...reste],
    echangesDirects
  }
}

/** Le modérateur donne la parole : les échanges directs repartent de zéro sous son contrôle. */
export function apresDecision(deroule: Deroule, agentId: string): Deroule {
  return {
    ...deroule,
    enAttente: [{ agentId, sollicitation: { type: 'moderateur' } }, ...deroule.enAttente],
    echangesDirects: 0
  }
}

// ---------- Ce qu'un intervenant n'a pas encore lu ----------

/** Les noms tels que les intervenants les lisent dans le fil. */
export interface NomsDuFil {
  utilisateur: string
  /** Prénom de chaque agent, par identifiant. */
  agents: ReadonlyMap<string, string>
}

function estDe(auteur: Auteur, agentId: string): boolean {
  return auteur.type === 'agent' && auteur.agentId === agentId
}

/** Messages publiés après le dernier que l'intervenant a vu, sans les siens (sa session les
 *  garde déjà). Un dernier message vu introuvable fait tout relire : mieux vaut un doublon
 *  qu'un trou dans ce qu'il sait. */
export function messagesNonVus(
  messages: readonly Message[],
  lecteurId: string,
  dernierVuId: string | null
): Message[] {
  const rang = dernierVuId === null ? -1 : messages.findIndex((m) => m.id === dernierVuId)
  return messages
    .slice(rang + 1)
    .filter(
      (m) =>
        m.etat !== 'en_cours' &&
        !estDe(m.auteur, lecteurId) &&
        (m.texte.trim() !== '' || m.pieces.length > 0)
    )
}

function nommer(auteur: Auteur, noms: NomsDuFil): string {
  switch (auteur.type) {
    case 'utilisateur':
      return noms.utilisateur
    case 'agent':
      return `@${noms.agents.get(auteur.agentId) ?? auteur.agentId}`
    case 'application':
      return 'Application'
  }
}

const MENTION_D_ETAT: Record<Message['etat'], string> = {
  en_cours: '',
  termine: '',
  interrompu: ' (interrompu)',
  erreur: ' (en erreur)'
}

/** Où lire les pièces jointes d'un message du fil. */
export type LirePieces = (filId: string, pieces: readonly PieceJointe[]) => PieceLisible[]

/** Les messages, chacun précédé de son auteur et suivi de ses pièces jointes, prêts à être
 *  lus par un agent. */
export function transcrire(
  messages: readonly Message[],
  noms: NomsDuFil,
  lisibles: LirePieces
): string {
  return messages
    .map((m) => {
      const contenu = texteAvecPieces(m.texte, lisibles(m.filId, m.pieces))
      return `${nommer(m.auteur, noms)}${MENTION_D_ETAT[m.etat]} :\n${contenu}`
    })
    .join('\n\n')
}
