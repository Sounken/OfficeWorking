import { randomUUID } from 'crypto'
import { rmSync } from 'fs'
import {
  PROPOSITIONS_MAX,
  type Action,
  type Auteur,
  type DureeTour,
  type EtatMessage,
  type Message,
  type ContenuProposition,
  type EtatProposition,
  type PieceJointe,
  type Proposition,
  type Questionnaire,
  type ReponsesQuestionnaire
} from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import {
  ajouterLigne,
  cheminDonnees,
  changerLignes,
  ecrireLignes,
  lireJournal,
  lireLignes
} from '../noyau/stockage'

// Un fil garde ses messages terminés dans un journal (un message par ligne). Un message d'agent
// en cours de rédaction reste en mémoire : il change à chaque morceau de texte, et il n'est
// écrit qu'une fois, terminé.

const enRedaction = new Map<string, Message>()

function journalDuFil(filId: string): string {
  return cheminDonnees('fils', `${filId}.jsonl`)
}

function nouveauMessage(
  filId: string,
  auteur: Auteur,
  texte: string,
  etat: EtatMessage,
  pieces: PieceJointe[] = []
): Message {
  return {
    id: randomUUID(),
    filId,
    auteur,
    texte,
    pieces,
    actions: [],
    etat,
    date: new Date().toISOString(),
    coutUsd: null
  }
}

/** Message complet d'un coup : celui de l'utilisateur, avec ses pièces jointes déjà rangées,
 *  ou une information de l'application. */
export function publierMessage(
  filId: string,
  auteur: Auteur,
  texte: string,
  pieces: PieceJointe[] = [],
  reponsesQuestionnaire?: ReponsesQuestionnaire
): Message {
  const message = nouveauMessage(filId, auteur, texte, 'termine', pieces)
  if (reponsesQuestionnaire) message.reponsesQuestionnaire = reponsesQuestionnaire
  ajouterLigne(journalDuFil(filId), message)
  diffuser({ type: 'message_ajoute', message })
  return message
}

/** Ouvre un passage d'automatisation dans son fil : un trait daté, sans répéter la consigne. */
export function publierDebutDePassage(filId: string): void {
  const message: Message = {
    ...nouveauMessage(filId, { type: 'application' }, 'Passage', 'termine'),
    debutDePassage: true
  }
  ajouterLigne(journalDuFil(filId), message)
  diffuser({ type: 'message_ajoute', message })
}

/** Retire des messages terminés du journal du fil et de l'affichage. */
export function retirerMessages(filId: string, retires: readonly Message[]): void {
  if (retires.length === 0) return
  const ids = new Set(retires.map((message) => message.id))
  const journal = journalDuFil(filId)
  ecrireLignes(
    journal,
    lireLignes<Message>(journal).filter((message) => !ids.has(message.id))
  )
  for (const messageId of ids) diffuser({ type: 'message_retire', filId, messageId })
}

/** Messages repris d'une conversation Claude Code, écrits sans être annoncés : le fil est neuf. */
export function enregistrerMessagesRepris(
  filId: string,
  repris: { auteur: Auteur; texte: string }[],
  date: string
): void {
  for (const { auteur, texte } of repris) {
    ajouterLigne(journalDuFil(filId), { ...nouveauMessage(filId, auteur, texte, 'termine'), date })
  }
}

/** Écrit au journal un message d'agent terminé. Si le disque refuse, le message reste en mémoire :
 *  il s'affiche jusqu'à la fermeture, et le tour de l'agent n'échoue pas pour autant. */
function rangerAuJournal(message: Message): void {
  try {
    ajouterLigne(journalDuFil(message.filId), message)
    enRedaction.delete(message.id)
  } catch (erreur) {
    console.error(`Message ${message.id} non écrit au journal du fil`, erreur)
  }
}

export interface RedactionMessage {
  readonly messageId: string
  ajouterTexte(ajout: string): void
  /** Ajoute l'action, ou la met à jour si une action de même `id` existe déjà. */
  noterAction(action: Action): void
  /** Joint le questionnaire au message ; un seul par message (lève une erreur en une phrase). */
  joindreQuestionnaire(questionnaire: Questionnaire): void
  /** Joint une proposition au message (lève une erreur en une phrase au-delà du nombre permis). */
  joindreProposition(contenu: ContenuProposition): void
  terminer(
    etat: Exclude<EtatMessage, 'en_cours'>,
    texte: string,
    coutUsd: number | null,
    duree?: DureeTour
  ): void
  /** Le tour continue dans un autre message (un message de l'utilisateur vient d'être lu) :
   *  celui-ci se clôt tel quel, sans coût ni durée, qui iront au dernier message du tour. Rend
   *  les actions encore en cours, retirées de celui-ci pour suivre dans le suivant. Un message
   *  resté vide est retiré du fil au lieu d'y rester sans contenu. */
  passerLaMain(): Action[]
}

/** Ouvre le message d'un agent qui répond ; il s'écrit au fil de la réponse. `actions` : celles
 *  encore en cours que lui passe le message précédent du même tour (`passerLaMain`). */
export function ouvrirMessage(
  filId: string,
  auteur: Auteur,
  actions: readonly Action[] = []
): RedactionMessage {
  const message = { ...nouveauMessage(filId, auteur, '', 'en_cours'), actions: [...actions] }
  enRedaction.set(message.id, message)
  diffuser({ type: 'message_ajoute', message })

  let termine = false
  // Le fil a pu être supprimé pendant la réponse : ce qui arrive ensuite n'a plus où aller.
  const filSupprime = (): boolean => enRedaction.get(message.id) !== message
  const verifierOuvert = (): void => {
    if (termine) throw new Error(`Le message ${message.id} est déjà terminé.`)
  }

  return {
    messageId: message.id,

    ajouterTexte(ajout) {
      verifierOuvert()
      if (filSupprime()) return
      message.texte += ajout
      diffuser({ type: 'message_texte', filId, messageId: message.id, ajout })
    },

    noterAction(action) {
      verifierOuvert()
      if (filSupprime()) return
      const rang = message.actions.findIndex((existante) => existante.id === action.id)
      if (rang === -1) message.actions.push({ ...action })
      else message.actions[rang] = { ...action }
      diffuser({ type: 'message_action', filId, messageId: message.id, action })
    },

    joindreQuestionnaire(questionnaire) {
      verifierOuvert()
      if (message.questionnaire) {
        throw new Error('Un questionnaire est déjà posé dans ce message : un seul par tour.')
      }
      if (filSupprime()) return
      message.questionnaire = questionnaire
      diffuser({ type: 'message_questionnaire', filId, messageId: message.id, questionnaire })
    },

    joindreProposition(contenu) {
      verifierOuvert()
      const propositions = message.propositions ?? []
      if (propositions.length >= PROPOSITIONS_MAX) {
        throw new Error(
          `Ce message porte déjà ${PROPOSITIONS_MAX} propositions : laisse l'utilisateur les lire.`
        )
      }
      if (filSupprime()) return
      changerPropositions(message, [
        ...propositions,
        { ...contenu, id: randomUUID(), etat: 'a_valider' }
      ])
    },

    terminer(etat, texte, coutUsd, duree) {
      verifierOuvert()
      termine = true
      if (filSupprime()) return
      Object.assign(message, { etat, texte, coutUsd }, duree ? { duree } : {})
      rangerAuJournal(message)
      diffuser({
        type: 'message_termine',
        filId,
        messageId: message.id,
        etat,
        texte,
        coutUsd,
        ...(duree ? { duree } : {})
      })
    },

    passerLaMain() {
      verifierOuvert()
      termine = true
      const enCours = message.actions.filter((action) => action.etat === 'en_cours')
      if (filSupprime()) return enCours
      const faites = message.actions.filter((action) => action.etat !== 'en_cours')
      const vide = !message.texte && faites.length === 0
      if (vide && !message.questionnaire && !message.propositions) {
        enRedaction.delete(message.id)
        diffuser({ type: 'message_retire', filId, messageId: message.id })
        return enCours
      }
      Object.assign(message, { etat: 'termine', actions: faites })
      rangerAuJournal(message)
      // Annoncé en entier, pas par `message_termine` : la fenêtre reprend aussi les actions
      // passées au message suivant, et la fin d'un morceau de tour ne notifie pas l'utilisateur.
      diffuser({ type: 'message_ajoute', message: structuredClone(message) })
      return enCours
    }
  }
}

function changerPropositions(message: Message, propositions: Proposition[]): void {
  message.propositions = propositions
  const { filId, id: messageId } = message
  diffuser({ type: 'message_propositions', filId, messageId, propositions })
}

/** L'utilisateur a enregistré ou écarté la proposition. */
export function classerProposition(
  filId: string,
  messageId: string,
  propositionId: string,
  etat: Exclude<EtatProposition, 'a_valider'>
): void {
  const enCours = enRedaction.get(messageId)
  const message =
    enCours ?? lireLignes<Message>(journalDuFil(filId)).find(({ id }) => id === messageId)
  const propositions = message?.filId === filId ? (message.propositions ?? []) : []
  if (!message || !propositions.some(({ id }) => id === propositionId)) {
    throw new Error("Cette proposition n'existe plus dans ce fil.")
  }
  const suivantes = propositions.map((proposition) =>
    proposition.id === propositionId ? { ...proposition, etat } : proposition
  )
  if (!enCours) {
    changerLignes<Message>(journalDuFil(filId), (ligne) =>
      ligne.id === messageId ? { ...ligne, propositions: suivantes } : ligne
    )
  }
  changerPropositions(message, suivantes)
}

/** Messages du fil dans l'ordre : les terminés, puis ceux en cours de rédaction. */
export function messagesDuFil(filId: string): Message[] {
  const enCours = [...enRedaction.values()].filter((message) => message.filId === filId)
  // Un message écrit avant les pièces jointes n'a pas la clé `pieces`.
  const termines = lireLignes<Message>(journalDuFil(filId)).map((message) => ({
    ...message,
    pieces: message.pieces ?? []
  }))
  return [...termines, ...structuredClone(enCours)]
}

/** Les messages du fil pour l'affichage : si son journal a des lignes abîmées, le fil le dit, au
 *  lieu de laisser croire que rien ne manque. Cette mention n'est pas écrite au journal. */
export function messagesAAfficher(filId: string): Message[] {
  const messages = messagesDuFil(filId)
  const { illisibles } = lireJournal<Message>(journalDuFil(filId))
  if (illisibles === 0) return messages
  const mention = nouveauMessage(
    filId,
    { type: 'application' },
    illisibles === 1
      ? "Un message de ce fil est illisible et n'est pas affiché : son écriture a été coupée."
      : `${illisibles} messages de ce fil sont illisibles et ne sont pas affichés : leur écriture a été coupée.`,
    'termine'
  )
  return [
    { ...mention, id: `illisible-${filId}`, date: messages[0]?.date ?? mention.date },
    ...messages
  ]
}

export function supprimerMessagesDuFil(filId: string): void {
  for (const [id, message] of enRedaction) {
    if (message.filId === filId) enRedaction.delete(id)
  }
  rmSync(journalDuFil(filId), { force: true })
}
