import { randomUUID } from 'crypto'
import { rmSync } from 'fs'
import type { Api, AuteurCanal, MessageCanal } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { projetParId } from '../projets/registre'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import {
  ajouterEnGardantLesDerniers,
  basculerReaction,
  erreurReactions,
  erreurTexte
} from '@shared/regles-canal'

// Canal de l'équipe : un fil de messages très courts par projet, lu par l'utilisateur, un
// fichier JSON par projet. Les refus de règle sont des erreurs en une phrase : l'agent les
// reçoit comme une erreur d'outil, l'utilisateur dans son écran.

function fichierCanal(projetId: string): string {
  return cheminDonnees('canaux', `${projetId}.json`)
}

/** Un identifiant qui n'est pas celui d'un projet importé n'atteint jamais un chemin de fichier. */
function exigerProjet(projetId: string): void {
  if (!projetParId(projetId)) throw new Error("Ce projet n'existe pas dans l'application.")
}

export function lireCanal(projetId: string): MessageCanal[] {
  if (!projetParId(projetId)) return []
  return lireJson<MessageCanal[]>(fichierCanal(projetId), [])
}

function enregistrer(projetId: string, messages: MessageCanal[]): void {
  ecrireJson(fichierCanal(projetId), messages)
  diffuser({ type: 'canal_modifie', projetId, messages })
}

export function posterDansLeCanal(
  projetId: string,
  auteur: AuteurCanal,
  texte: string,
  citeId?: string
): MessageCanal {
  exigerProjet(projetId)
  const refus = erreurTexte(texte)
  if (refus) throw new Error(refus)
  const existants = lireCanal(projetId)
  if (citeId !== undefined && !existants.some((m) => m.id === citeId)) {
    throw new Error("Le message auquel tu réponds n'existe plus dans le canal.")
  }
  const message: MessageCanal = {
    id: randomUUID(),
    auteur,
    texte: texte.trim(),
    date: new Date().toISOString(),
    reactions: [],
    ...(citeId !== undefined ? { citeId } : {})
  }
  enregistrer(projetId, ajouterEnGardantLesDerniers(existants, message))
  return message
}

export function reagirDansLeCanal(
  projetId: string,
  messageId: string,
  emoji: string,
  auteur: AuteurCanal
): void {
  exigerProjet(projetId)
  const messages = lireCanal(projetId)
  const cible = messages.find((message) => message.id === messageId)
  if (!cible) throw new Error("Ce message n'existe plus dans le canal.")
  const refus = erreurReactions(cible.reactions, emoji)
  if (refus) throw new Error(refus)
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
  async poster(projetId, texte, citeId) {
    posterDansLeCanal(projetId, UTILISATEUR, texte, typeof citeId === 'string' ? citeId : undefined)
  },
  async reagir(projetId, messageId, emoji) {
    reagirDansLeCanal(projetId, messageId, emoji, UTILISATEUR)
  }
}
