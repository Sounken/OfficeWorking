import type { Agent } from '@shared/contrat'

// Les agents se désignent entre eux par leur prénom, tel qu'un agent l'écrit : avec ou sans
// accent, en minuscules, parfois précédé de « @ ».

export type AgentDesigne = { agent: Agent; erreur: null } | { agent: null; erreur: string }

/** « Léa », « lea », « LEA » et « @Léa » désignent le même agent. */
export function designerAgent(prenom: string, equipe: Agent[]): AgentDesigne {
  const cherche = prenom.trim().replace(/^@/, '')
  const agent = equipe.find(
    (membre) => membre.nom.localeCompare(cherche, 'fr', { sensitivity: 'base' }) === 0
  )
  if (agent) return { agent, erreur: null }
  const prenoms = equipe.map((membre) => membre.nom).join(', ')
  return {
    agent: null,
    erreur: `Aucun agent ne s'appelle « ${cherche} ». Prénoms de l'équipe : ${prenoms}.`
  }
}

/** Identifiant d'un agent tiré de son prénom : « Léa-Marie » donne « lea-marie ». Vide si le
 *  prénom n'a aucune lettre latine ni aucun chiffre. */
export function identifiantDepuisPrenom(prenom: string): string {
  return prenom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
