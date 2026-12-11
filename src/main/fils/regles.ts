import type { Agent } from '@shared/contrat'
import { erreurBudgetTours } from '../reglages/bornes'

export const TITRE_NOUVEAU_FIL = 'Nouveau fil'

const LONGUEUR_TITRE = 60
/** En deçà, couper au dernier mot laisserait un titre trop court : on coupe dans le mot. */
const LONGUEUR_MIN_COUPE_AU_MOT = 30

/** Titre d'un fil tiré d'un texte : son début sur une ligne, coupé à un mot, 60 caractères au plus. */
export function titreDepuisTexte(texte: string): string {
  const surUneLigne = texte.replace(/\s+/g, ' ').trim()
  if (surUneLigne.length <= LONGUEUR_TITRE) return surUneLigne
  const debut = surUneLigne.slice(0, LONGUEUR_TITRE - 1)
  const dernierEspace = debut.lastIndexOf(' ')
  const coupe = dernierEspace >= LONGUEUR_MIN_COUPE_AU_MOT ? debut.slice(0, dernierEspace) : debut
  return `${coupe.trimEnd()}…`
}

/** Ce que lit l'agent d'un fil relancé par des retours de mission arrivés pendant qu'il
 *  travaillait : tous dans un seul tour, dans leur ordre d'arrivée. */
export function regrouperRetours(retours: readonly string[]): string {
  if (retours.length === 0) throw new Error('Aucun retour de mission à transmettre.')
  const entete =
    retours.length === 1
      ? "Retour de mission (message de l'application, pas de l'utilisateur)."
      : `${retours.length} retours de mission, dans leur ordre d'arrivée (messages de l'application, pas de l'utilisateur).`
  return [
    `${entete} Lis la preuve que donne le compte rendu (commande et sortie brute) sans relancer ce qu'elle montre ; renvoie l'agent seulement si elle manque ou ne colle pas. Puis rends compte à l'utilisateur.`,
    ...retours
  ].join('\n\n---\n\n')
}

export type SalonValide =
  { valide: true; titre: string; participants: string[] } | { valide: false; erreur: string }

/** Vérifie la création d'un salon. Le chef d'équipe est retiré des invités : il modère d'office. */
export function validerSalon(
  titre: string,
  participants: string[],
  budgetTours: number,
  equipe: Agent[]
): SalonValide {
  const titrePropre = titre.trim()
  if (titrePropre === '') return { valide: false, erreur: 'Le salon doit avoir un titre.' }

  const inconnu = participants.find((id) => !equipe.some((agent) => agent.id === id))
  if (inconnu !== undefined) {
    return { valide: false, erreur: `L'agent « ${inconnu} » n'existe pas dans l'équipe.` }
  }
  const invites = [...new Set(participants)].filter(
    (id) => !equipe.some((agent) => agent.id === id && agent.estChef)
  )
  if (invites.length < 2) {
    return {
      valide: false,
      erreur: "Un salon réunit au moins deux agents, en plus du chef d'équipe."
    }
  }

  const erreurBudget = erreurBudgetTours(budgetTours)
  if (erreurBudget) return { valide: false, erreur: erreurBudget }
  return { valide: true, titre: titrePropre, participants: invites }
}

/** Joint au message de l'utilisateur les arrêts de mission que l'agent n'a pas encore appris :
 *  ils ont été annoncés dans le fil, que la séance de l'agent ne reçoit pas. */
export function avecArretsDeMission(arrets: readonly string[], texte: string): string {
  if (arrets.length === 0) return texte
  const annonces = arrets.map((arret) => `Message de l'application : ${arret}`)
  return [...annonces, texte].join('\n\n---\n\n')
}
