import type { Agent, Evenement } from '@shared/contrat'
import { creerBanqueCanal } from '@shared/phrases-canal'
import { agentParId, listerEquipe } from '../equipe/equipe'
import { observerEvenements } from '../noyau/diffusion'
import { posterDansLeCanal } from './canal'
import {
  messagesPourEvenement,
  nouveauSuivi,
  texteDeQuestion,
  texteDeReponse,
  type ContexteCanal
} from './mise-en-forme'

// Le canal vu comme une discussion entre collègues : le moteur y écrit au nom des agents, avec
// des phrases de la banque (`@shared/phrases-canal`), aux événements qu'il connaît déjà. Aucun
// appel à Claude : ni coût, ni oubli. Tout échec reste accessoire : le travail des agents ne
// dépend jamais de ces messages, l'anomalie part dans le journal du moteur.

const banque = creerBanqueCanal()
const suivi = nouveauSuivi()

const contexte: ContexteCanal = { agent: agentParId, equipe: listerEquipe }

function poster(projetId: string, agentId: string, texte: string, citeId?: string): string | null {
  try {
    return posterDansLeCanal(projetId, { type: 'agent', agentId }, texte, citeId).id
  } catch (erreur) {
    console.error('Message du canal en échec', erreur)
    return null
  }
}

function surEvenement(evenement: Evenement): void {
  for (const message of messagesPourEvenement(evenement, contexte, suivi, banque)) {
    poster(message.projetId, message.agentId, message.texte)
  }
}

export function demarrerCanalHumain(): void {
  observerEvenements(surEvenement)
}

/** Une question à un collègue entre dans le canal, résumée. Rend l'identifiant du message, à
 *  citer dans la réponse, ou `null`. */
export function annoncerQuestion(
  projetId: string,
  demandeur: Agent,
  collegue: Agent,
  question: string
): string | null {
  const texte = texteDeQuestion(banque, projetId, collegue, question)
  return texte ? poster(projetId, demandeur.id, texte) : null
}

/** La réponse du collègue, résumée, sous la question qu'elle cite. */
export function annoncerReponse(
  projetId: string,
  collegue: Agent,
  demandeur: Agent,
  reponse: string,
  questionId: string | null
): void {
  const texte = texteDeReponse(banque, projetId, demandeur, reponse)
  if (texte) poster(projetId, collegue.id, texte, questionId ?? undefined)
}
