import { randomUUID } from 'crypto'
import { rmSync } from 'fs'
import type {
  Action,
  Auteur,
  DureeTour,
  EtatMessage,
  Message,
  PieceJointe,
  Questionnaire,
  ReponsesQuestionnaire
} from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { ajouterLigne, cheminDonnees, lireLignes } from '../noyau/stockage'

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

export interface RedactionMessage {
  readonly messageId: string
  ajouterTexte(ajout: string): void
  /** Ajoute l'action, ou la met à jour si une action de même `id` existe déjà. */
  noterAction(action: Action): void
  /** Joint le questionnaire au message ; un seul par message (lève une erreur en une phrase). */
  joindreQuestionnaire(questionnaire: Questionnaire): void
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

    terminer(etat, texte, coutUsd, duree) {
      verifierOuvert()
      termine = true
      if (filSupprime()) return
      enRedaction.delete(message.id)
      Object.assign(message, { etat, texte, coutUsd }, duree ? { duree } : {})
      ajouterLigne(journalDuFil(filId), message)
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
      enRedaction.delete(message.id)
      const faites = message.actions.filter((action) => action.etat !== 'en_cours')
      if (!message.texte && faites.length === 0 && !message.questionnaire) {
        diffuser({ type: 'message_retire', filId, messageId: message.id })
        return enCours
      }
      Object.assign(message, { etat: 'termine', actions: faites })
      ajouterLigne(journalDuFil(filId), message)
      // Annoncé en entier, pas par `message_termine` : la fenêtre reprend aussi les actions
      // passées au message suivant, et la fin d'un morceau de tour ne notifie pas l'utilisateur.
      diffuser({ type: 'message_ajoute', message: structuredClone(message) })
      return enCours
    }
  }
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

export function supprimerMessagesDuFil(filId: string): void {
  for (const [id, message] of enRedaction) {
    if (message.filId === filId) enRedaction.delete(id)
  }
  rmSync(journalDuFil(filId), { force: true })
}
