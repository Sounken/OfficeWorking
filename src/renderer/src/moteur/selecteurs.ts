import type { Agent, EtatAgent, Fil, Message, Mission, Projet } from '@shared/contrat'

const LIBRE: EtatAgent = { activite: 'libre', filId: null, detail: null }

export function agentParId(equipe: Agent[], agentId: string | undefined): Agent | undefined {
  return equipe.find((agent) => agent.id === agentId)
}

/** L'agent d'un fil direct ; pour un salon, son premier invité. */
export function agentDuFil(equipe: Agent[], fil: Fil): Agent | undefined {
  return agentParId(equipe, fil.participants[0])
}

export function etatDe(etats: Record<string, EtatAgent>, agentId: string | undefined): EtatAgent {
  return (agentId && etats[agentId]) || LIBRE
}

/** Vrai si l'agent est occupé dans ce fil précis (il peut l'être ailleurs). */
export function occupeDansLeFil(etat: EtatAgent, filId: string): boolean {
  return etat.activite !== 'libre' && etat.filId === filId
}

/** Un tour est en cours tant qu'une réponse s'écrit ou que l'agent est occupé dans le fil. */
export function tourEnCours(messages: Message[], etat: EtatAgent, filId: string): boolean {
  return occupeDansLeFil(etat, filId) || messages.some((message) => message.etat === 'en_cours')
}

/** Les fils directs avec le chef d'équipe : les seuls que la colonne de gauche liste. Ceux des
 *  autres agents et des missions s'ouvrent depuis le bureau. */
export function filsDuChef(fils: Fil[], equipe: Agent[]): Fil[] {
  const chef = equipe.find((agent) => agent.estChef)
  if (!chef) return []
  return fils.filter((fil) => fil.type === 'direct' && fil.participants[0] === chef.id)
}

/** Fils du plus récent au plus ancien. */
export function filsRecents(fils: Fil[]): Fil[] {
  return [...fils].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
}

/** Ce qu'un agent fait : sa mission en cours, sinon le fil où il répond. Le fil est celui où lui
 *  écrire ; absent quand l'agent n'a rien en cours. */
export interface TacheAgent {
  mission: Mission | undefined
  fil: Fil | undefined
}

export function tacheDe(
  agentId: string,
  etat: EtatAgent,
  missions: Mission[],
  fils: Fil[]
): TacheAgent {
  const mission = missions.find((m) => m.agentId === agentId && m.etat === 'en_cours')
  const filId = mission?.filId ?? etat.filId
  return { mission, fil: fils.find((fil) => fil.id === filId) }
}

/** Projet choisi d'avance pour un nouveau fil : celui de l'écran d'où l'on vient (fil, canal,
 *  tâche de l'agent visé), sinon celui du fil modifié en dernier, sinon le premier. */
export function projetParDefaut({
  projets,
  fils,
  missions,
  filOuvert,
  canalOuvert,
  agentId,
  etatAgent
}: {
  projets: Projet[]
  fils: Fil[]
  missions: Mission[]
  filOuvert: string | undefined
  canalOuvert: string | undefined
  agentId: string | null
  etatAgent: EtatAgent | undefined
}): string {
  const existe = (id: string | undefined): id is string =>
    id !== undefined && projets.some((projet) => projet.id === id)
  const tacheAgent = agentId && etatAgent ? tacheDe(agentId, etatAgent, missions, fils) : undefined
  const recent = fils.reduce<Fil | undefined>(
    (dernier, fil) => (!dernier || fil.modifieLe > dernier.modifieLe ? fil : dernier),
    undefined
  )
  const candidats = [
    fils.find((fil) => fil.id === filOuvert)?.projetId,
    canalOuvert,
    tacheAgent?.mission?.projetId ?? tacheAgent?.fil?.projetId,
    recent?.projetId
  ]
  return candidats.find(existe) ?? projets[0]?.id ?? ''
}
