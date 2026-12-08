import type { Agent } from '@shared/contrat'

function sansAccents(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function avecPoint(phrase: string): string {
  return /[.!?…]$/.test(phrase) ? phrase : `${phrase}.`
}

/** Ce que disent de l'agent l'accueil d'un fil vide, la modale Nouveau fil et la page Équipe.
 *  La description des fiches commence souvent par le rôle (« Développeur .NET. À solliciter
 *  pour… ») : le rôle n'est alors pas redit. */
export function presentationAgent(agent: Pick<Agent, 'role' | 'description'>): string {
  const role = agent.role.trim().replace(/\.$/, '')
  const description = agent.description.trim()
  if (!role) return description
  if (!description) return avecPoint(role)
  if (sansAccents(description).startsWith(sansAccents(role))) return avecPoint(description)
  return `${avecPoint(role)} ${avecPoint(description)}`
}
