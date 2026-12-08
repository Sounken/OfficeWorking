import type { Agent, Evenement, Mission } from '@shared/contrat'
import type { BanqueCanal } from '@shared/phrases-canal'

// Des événements du moteur aux messages du canal, sans Electron : les règles se testent seules.
//
// Le moteur parle au nom de l'agent, avec une phrase de la banque (aucun appel à Claude). Un
// message ne cite jamais le contenu d'un fil : au plus le titre de la mission, comme avant.

export interface ContexteCanal {
  agent(agentId: string): Agent | undefined
  equipe(): Agent[]
}

export interface MessageDuMoteur {
  projetId: string
  agentId: string
  texte: string
}

/** Ce que l'on sait des missions en cours, pour ne dire « j'ai commencé » qu'une fois. */
export interface SuiviMissions {
  /** Mission par fil où elle se mène. */
  parFil: Map<string, Mission>
  commencees: Set<string>
}

export function nouveauSuivi(): SuiviMissions {
  return { parFil: new Map(), commencees: new Set() }
}

/** Qui peut relire le travail de `agentId` : un testeur de l'équipe, s'il y en a un. */
export function relecteurPour(equipe: Agent[], agentId: string): Agent | undefined {
  return equipe.find((a) => a.id !== agentId && /test/i.test(a.role))
}

function chefDeLEquipe(equipe: Agent[]): Agent | undefined {
  return equipe.find((a) => a.estChef)
}

/** Les messages à poster pour cet événement : aucun, un ou deux. Le suivi est mis à jour. */
export function messagesPourEvenement(
  evenement: Evenement,
  contexte: ContexteCanal,
  suivi: SuiviMissions,
  banque: BanqueCanal
): MessageDuMoteur[] {
  switch (evenement.type) {
    case 'mission_modifiee':
      return pourMission(evenement.mission, contexte, suivi, banque)
    case 'message_action': {
      const mission = suivi.parFil.get(evenement.filId)
      if (!mission || suivi.commencees.has(mission.id)) return []
      suivi.commencees.add(mission.id)
      const texte = banque.dire(mission.projetId, 'mission_commencee', {})
      return texte ? [{ projetId: mission.projetId, agentId: mission.agentId, texte }] : []
    }
    case 'accord_demande': {
      const { agentId, projetId } = evenement.demande
      if (!contexte.agent(agentId)) return []
      const texte = banque.dire(projetId, 'accord_attendu', {})
      return texte ? [{ projetId, agentId, texte }] : []
    }
    default:
      return []
  }
}

function pourMission(
  mission: Mission,
  contexte: ContexteCanal,
  suivi: SuiviMissions,
  banque: BanqueCanal
): MessageDuMoteur[] {
  const agent = contexte.agent(mission.agentId)
  if (!agent) return []
  const equipe = contexte.equipe()
  const chef = chefDeLEquipe(equipe)
  const prenomChef = chef && chef.id !== agent.id ? chef.nom : undefined
  const { projetId } = mission

  if (mission.etat === 'en_cours') {
    if (suivi.parFil.has(mission.filId)) return []
    suivi.parFil.set(mission.filId, mission)
    const messages: MessageDuMoteur[] = []
    const confiee = banque.dire(projetId, 'mission_confiee', {
      agent: agent.nom,
      titre: mission.titre
    })
    if (chef && confiee) messages.push({ projetId, agentId: chef.id, texte: confiee })
    const recue = banque.dire(projetId, 'mission_recue', { chef: prenomChef })
    if (recue) messages.push({ projetId, agentId: agent.id, texte: recue })
    return messages
  }

  suivi.parFil.delete(mission.filId)
  suivi.commencees.delete(mission.id)

  if (mission.etat === 'livree') {
    const texte = banque.dire(projetId, 'mission_livree', {
      titre: mission.titre,
      chef: prenomChef,
      relecteur: relecteurPour(equipe, agent.id)?.nom
    })
    return texte ? [{ projetId, agentId: agent.id, texte }] : []
  }
  if (mission.etat === 'echouee') {
    const texte = banque.dire(projetId, 'mission_echouee', {
      titre: mission.titre,
      chef: prenomChef
    })
    return texte ? [{ projetId, agentId: agent.id, texte }] : []
  }
  // Interrompue : l'utilisateur l'a arrêtée lui-même, il n'a pas besoin qu'on le lui dise.
  return []
}

/** La question que `demandeur` pose à `collegue`, telle qu'elle apparaît dans le canal. */
export function texteDeQuestion(
  banque: BanqueCanal,
  projetId: string,
  collegue: Agent,
  question: string
): string | null {
  return banque.dire(projetId, 'question_posee', { collegue: collegue.nom, resume: question })
}

/** La réponse de `collegue`, adressée à `demandeur`. */
export function texteDeReponse(
  banque: BanqueCanal,
  projetId: string,
  demandeur: Agent,
  reponse: string
): string | null {
  return banque.dire(projetId, 'question_repondue', { demandeur: demandeur.nom, resume: reponse })
}
