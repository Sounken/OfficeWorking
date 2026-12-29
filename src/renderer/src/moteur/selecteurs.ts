import type {
  ActiviteAgent,
  Agent,
  AlerteBoucle,
  EtatAgent,
  Fil,
  Message,
  Mission,
  Projet
} from '@shared/contrat'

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

/** Ce que l'agent fait dans ce fil, même s'il est aussi pris ailleurs ; un accord attendu passe
 *  avant le reste. */
export function activiteDansLeFil(etat: EtatAgent, filId: string): ActiviteAgent {
  const ici = [etat, ...(etat.ailleurs ?? [])]
    .filter((occupation) => occupation.filId === filId)
    .map(({ activite }) => activite)
  return ici.includes('attend_accord') ? 'attend_accord' : (ici[0] ?? 'libre')
}

/** Un tour est en cours tant qu'une réponse s'écrit ou que l'agent est occupé dans le fil. */
export function tourEnCours(messages: Message[], etat: EtatAgent, filId: string): boolean {
  return occupeDansLeFil(etat, filId) || messages.some((message) => message.etat === 'en_cours')
}

/** Les fils directs avec le chef d'équipe : ceux que la colonne de gauche liste, avec leurs
 *  missions dessous (`missionsAMontrer`). Ceux des autres agents s'ouvrent depuis le bureau. */
export function filsDuChef(fils: Fil[], equipe: Agent[]): Fil[] {
  const chef = equipe.find((agent) => agent.estChef)
  if (!chef) return []
  return fils.filter((fil) => fil.type === 'direct' && fil.participants[0] === chef.id)
}

/** Fils du plus récent au plus ancien. */
export function filsRecents(fils: Fil[]): Fil[] {
  return [...fils].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
}

/** Le fil à ouvrir quand on choisit un agent dans le bureau : celui où il est occupé, sinon son
 *  fil direct le plus récent ; `undefined` s'il n'en a aucun (il faut alors en créer un). */
export function filAOuvrirPour(
  etats: Record<string, EtatAgent>,
  fils: Fil[],
  agentId: string
): string | undefined {
  const filOccupe = etatDe(etats, agentId).filId
  const filDirect = filsRecents(fils).find(
    (fil) => fil.type === 'direct' && fil.participants[0] === agentId
  )
  return filOccupe ?? filDirect?.id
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

/** Les missions parties d'un fil, de la plus ancienne à la plus récente. */
export function missionsDuFil(missions: Mission[], filId: string): Mission[] {
  return missions
    .filter((mission) => mission.filOrigineId === filId)
    .sort((a, b) => a.debut.localeCompare(b.debut))
}

/** Les missions à montrer sous un fil de la colonne de gauche : celles qui courent, et celle qu'on
 *  lit. Un fil du chef peut en porter des dizaines : les autres sont dans le menu du fil. Une
 *  mission dont le fil n'existe plus ne mène à rien : elle n'y est pas. */
export function missionsAMontrer(
  missions: Mission[],
  fils: Fil[],
  filId: string,
  filOuvert: string | undefined
): Mission[] {
  return missionsDuFil(missions, filId).filter(
    (mission) =>
      (mission.etat === 'en_cours' || mission.filId === filOuvert) &&
      fils.some((fil) => fil.id === mission.filId)
  )
}

/** L'alerte de boucle à montrer sur un fil : la sienne, sinon la plus récente des missions parties
 *  de ce fil (la colonne ne montre pas toujours les missions : leur alerte remonte au fil du chef). */
export function alerteDuFil(
  filId: string,
  alertes: Record<string, AlerteBoucle>,
  missions: Mission[]
): AlerteBoucle | undefined {
  if (alertes[filId]) return alertes[filId]
  const missionsDuFil = new Set(
    missions.filter((mission) => mission.filOrigineId === filId).map((mission) => mission.id)
  )
  return Object.values(alertes)
    .filter((alerte) => alerte.missionId !== null && missionsDuFil.has(alerte.missionId))
    .reduce<AlerteBoucle | undefined>(
      (recente, alerte) => (!recente || alerte.date > recente.date ? alerte : recente),
      undefined
    )
}

/** Projet choisi d'avance pour un nouveau fil : celui de l'écran d'où l'on vient (fil,
 *  tâche de l'agent visé), sinon celui du fil modifié en dernier, sinon le premier. */
export function projetParDefaut({
  projets,
  fils,
  missions,
  filOuvert,
  agentId,
  etatAgent
}: {
  projets: Projet[]
  fils: Fil[]
  missions: Mission[]
  filOuvert: string | undefined
  agentId: string | null
  etatAgent: EtatAgent | undefined
}): string {
  const existe = (id: string | undefined): id is string =>
    id !== undefined && projets.some((projet) => projet.id === id)
  const tacheAgent = agentId && etatAgent ? tacheDe(agentId, etatAgent, missions, fils) : undefined
  // Le fil de tous les projets n'en désigne aucun : il ne cache pas le dernier projet utilisé.
  const recent = filsRecents(fils).find((fil) => existe(fil.projetId))
  const candidats = [
    fils.find((fil) => fil.id === filOuvert)?.projetId,
    tacheAgent?.mission?.projetId ?? tacheAgent?.fil?.projetId,
    recent?.projetId
  ]
  return candidats.find(existe) ?? projets[0]?.id ?? ''
}
