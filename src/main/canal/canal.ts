import { randomUUID } from 'crypto'
import { rmSync } from 'fs'
import type { Api, AuteurCanal, MessageCanal } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import {
  ajouterEnGardantLesDerniers,
  basculerReaction,
  erreurEmoji,
  erreurTexte
} from '@shared/regles-canal'

// Canal de l'équipe : un fil de messages très courts par projet, lu par l'utilisateur, un
// fichier JSON par projet. Les refus de règle sont des erreurs en une phrase : l'agent les
// reçoit comme une erreur d'outil, l'utilisateur dans son écran.

function fichierCanal(projetId: string): string {
  return cheminDonnees('canaux', `${projetId}.json`)
}

export function lireCanal(projetId: string): MessageCanal[] {
  return lireJson<MessageCanal[]>(fichierCanal(projetId), [])
}

function enregistrer(projetId: string, messages: MessageCanal[]): void {
  ecrireJson(fichierCanal(projetId), messages)
  diffuser({ type: 'canal_modifie', projetId, messages })
}

export function posterDansLeCanal(
  projetId: string,
  auteur: AuteurCanal,
  texte: string
): MessageCanal {
  const refus = erreurTexte(texte)
  if (refus) throw new Error(refus)
  const message: MessageCanal = {
    id: randomUUID(),
    auteur,
    texte: texte.trim(),
    date: new Date().toISOString(),
    reactions: []
  }
  enregistrer(projetId, ajouterEnGardantLesDerniers(lireCanal(projetId), message))
  return message
}

export function reagirDansLeCanal(
  projetId: string,
  messageId: string,
  emoji: string,
  auteur: AuteurCanal
): void {
  const refus = erreurEmoji(emoji)
  if (refus) throw new Error(refus)
  const messages = lireCanal(projetId)
  if (!messages.some((message) => message.id === messageId)) {
    throw new Error("Ce message n'existe plus dans le canal.")
  }
  enregistrer(
    projetId,
    messages.map((message) =>
      message.id === messageId
        ? { ...message, reactions: basculerReaction(message.reactions, emoji, auteur) }
        : message
    )
  )
}

/** Le projet quitte l'application : son canal part avec lui. */
export function supprimerCanal(projetId: string): void {
  rmSync(fichierCanal(projetId), { force: true })
}

const UTILISATEUR: AuteurCanal = { type: 'utilisateur' }

export const serviceCanal: Api['canal'] = {
  async lire(projetId) {
    return lireCanal(projetId)
  },
  async poster(projetId, texte) {
    posterDansLeCanal(projetId, UTILISATEUR, texte)
  },
  async reagir(projetId, messageId, emoji) {
    reagirDansLeCanal(projetId, messageId, emoji, UTILISATEUR)
  }
}
