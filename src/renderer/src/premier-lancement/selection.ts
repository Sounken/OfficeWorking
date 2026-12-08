import {
  COMPOSITION_ECHANGES_MAX,
  COMPOSITION_TEXTE_MAX,
  type AgentDeDepart,
  type EchangeComposition
} from '@shared/contrat'

// Les règles de l'écran du premier lancement : qui est coché, et ce que la discussion avec le
// chef peut encore envoyer. Pures, sans React : elles se testent seules.

/** Le chef est toujours dans l'équipe : une sélection le contient d'office. */
function avecLeChef(departs: readonly AgentDeDepart[], ids: Iterable<string>): ReadonlySet<string> {
  const choix = new Set(ids)
  for (const agent of departs) if (agent.estChef) choix.add(agent.id)
  return choix
}

/** Au départ, seul le chef est coché. */
export function selectionInitiale(departs: readonly AgentDeDepart[]): ReadonlySet<string> {
  return avecLeChef(departs, [])
}

/** Coche ou décoche un agent. La case du chef ne bouge pas ; un identifiant inconnu est ignoré. */
export function basculer(
  departs: readonly AgentDeDepart[],
  selection: ReadonlySet<string>,
  id: string
): ReadonlySet<string> {
  const agent = departs.find((candidat) => candidat.id === id)
  if (!agent || agent.estChef) return selection
  const suivante = new Set(selection)
  if (suivante.has(id)) suivante.delete(id)
  else suivante.add(id)
  return avecLeChef(departs, suivante)
}

/** La sélection que propose le chef : les identifiants qu'il cite et que la liste connaît. */
export function selectionProposee(
  departs: readonly AgentDeDepart[],
  agentIds: readonly string[]
): ReadonlySet<string> {
  const connus = new Set(departs.map((agent) => agent.id))
  return avecLeChef(
    departs,
    agentIds.filter((id) => connus.has(id))
  )
}

/** Les identifiants à enregistrer, dans l'ordre de la liste de départ. */
export function identifiantsChoisis(
  departs: readonly AgentDeDepart[],
  selection: ReadonlySet<string>
): string[] {
  return departs.filter((agent) => agent.estChef || selection.has(agent.id)).map((a) => a.id)
}

export type VerdictMessage =
  | { type: 'ok'; discussion: EchangeComposition[] }
  | { type: 'vide' }
  | { type: 'trop_long' }
  | { type: 'discussion_pleine' }

/** Ajoute le message de l'utilisateur à la discussion, si le moteur l'acceptera : il refuse un
 *  message vide ou trop long, et une discussion de plus de `COMPOSITION_ECHANGES_MAX` messages. */
export function ajouterMessage(
  discussion: readonly EchangeComposition[],
  texte: string
): VerdictMessage {
  const propre = texte.trim()
  if (propre === '') return { type: 'vide' }
  if (propre.length > COMPOSITION_TEXTE_MAX) return { type: 'trop_long' }
  if (discussion.length >= COMPOSITION_ECHANGES_MAX) return { type: 'discussion_pleine' }
  return { type: 'ok', discussion: [...discussion, { auteur: 'utilisateur', texte: propre }] }
}

/** Plus de place pour un message de l'utilisateur : le choix se termine dans la liste. */
export function discussionPleine(discussion: readonly EchangeComposition[]): boolean {
  return discussion.length >= COMPOSITION_ECHANGES_MAX
}
