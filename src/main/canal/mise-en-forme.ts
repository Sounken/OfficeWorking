import type { Agent, Evenement, Mission } from '@shared/contrat'
import { metierCanalDe } from '@shared/metiers'
import {
  collegues,
  dureeLisible,
  type BanqueCanal,
  type SituationCanal,
  type VariablesPhrase
} from '@shared/phrases-canal'
import { extraireFait } from '../tableau-de-bord/point-du-jour'

// Des événements du moteur aux messages du canal, sans Electron : les règles se testent seules.
//
// Le moteur parle au nom de l'agent, avec une phrase de la banque (aucun appel à Claude), dans le
// ton de son métier. Un message cite au plus des faits connus du moteur : titres de missions,
// durée, collègues occupés ou en attente d'un accord, et, à la livraison, la rubrique « Fait »
// du compte rendu, résumée. Jamais la consigne ni le reste du fil.

export interface ContexteCanal {
  agent(agentId: string): Agent | undefined
  equipe(): Agent[]
  /** Toutes les missions ; une liste vide si elle ne peut pas être lue. */
  missions(): Mission[]
}

export interface MessageDuMoteur {
  projetId: string
  agentId: string
  texte: string
  /** La situation de la banque d'où vient la phrase, quand la suite en dépend. */
  situation?: SituationCanal
}

/** Ce que l'on sait des missions en cours et des accords attendus depuis le lancement. */
export interface SuiviMissions {
  /** Mission par fil où elle se mène. */
  parFil: Map<string, Mission>
  commencees: Set<string>
  /** Agent qui attend, par demande d'accord. */
  accords: Map<string, string>
}

export function nouveauSuivi(): SuiviMissions {
  return { parFil: new Map(), commencees: new Set(), accords: new Map() }
}

/** Qui peut relire le travail de `agentId` : un testeur de l'équipe, s'il y en a un. */
export function relecteurPour(equipe: Agent[], agentId: string): Agent | undefined {
  return equipe.find((a) => a.id !== agentId && /test/i.test(a.role))
}

function chefDeLEquipe(equipe: Agent[]): Agent | undefined {
  return equipe.find((a) => a.estChef)
}

/** Collègues de `agentId` occupés par une mission en cours, quel que soit le projet. */
function occupes(suivi: SuiviMissions, agentId: string): string | undefined {
  const autres = new Set(
    [...suivi.parFil.values()].map((m) => m.agentId).filter((id) => id !== agentId)
  )
  return collegues(autres.size)
}

/** Prénom d'un collègue de `agentId` qui attend un accord, de préférence dans ce projet. */
function enAttente(
  suivi: SuiviMissions,
  contexte: ContexteCanal,
  agentId: string
): string | undefined {
  for (const id of suivi.accords.values()) {
    if (id === agentId) continue
    const nom = contexte.agent(id)?.nom
    if (nom) return nom
  }
  return undefined
}

/** Titre de la mission d'avant du même agent dans le même projet. */
function precedente(contexte: ContexteCanal, mission: Mission): string | undefined {
  return contexte
    .missions()
    .filter(
      (m) =>
        m.id !== mission.id &&
        m.agentId === mission.agentId &&
        m.projetId === mission.projetId &&
        m.debut < mission.debut
    )
    .sort((a, b) => b.debut.localeCompare(a.debut))[0]?.titre
}

function duree(mission: Mission): string | undefined {
  if (!mission.fin) return undefined
  return dureeLisible(Date.parse(mission.fin) - Date.parse(mission.debut))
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
      const agent = contexte.agent(mission.agentId)
      const texte = banque.dire(
        mission.projetId,
        'mission_commencee',
        {
          occupes: occupes(suivi, mission.agentId),
          attente: enAttente(suivi, contexte, mission.agentId)
        },
        agent ? metierCanalDe(agent) : null
      )
      return texte ? [{ projetId: mission.projetId, agentId: mission.agentId, texte }] : []
    }
    case 'accord_demande': {
      const { id, agentId, projetId } = evenement.demande
      const agent = contexte.agent(agentId)
      if (!agent) return []
      const attente = enAttente(suivi, contexte, agentId)
      suivi.accords.set(id, agentId)
      const texte = banque.dire(projetId, 'accord_attendu', { attente }, metierCanalDe(agent))
      return texte ? [{ projetId, agentId, texte }] : []
    }
    case 'accord_resolu':
      suivi.accords.delete(evenement.demandeId)
      return []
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
  const metier = metierCanalDe(agent)
  const { projetId } = mission

  if (mission.etat === 'en_cours') {
    if (suivi.parFil.has(mission.filId)) return []
    const faits: VariablesPhrase = {
      occupes: occupes(suivi, agent.id),
      attente: enAttente(suivi, contexte, agent.id),
      precedente: precedente(contexte, mission)
    }
    suivi.parFil.set(mission.filId, mission)
    const messages: MessageDuMoteur[] = []
    const confiee = chef
      ? banque.dire(
          projetId,
          'mission_confiee',
          { ...faits, agent: agent.nom, titre: mission.titre },
          metierCanalDe(chef)
        )
      : null
    if (chef && confiee) messages.push({ projetId, agentId: chef.id, texte: confiee })
    const recue = banque.dire(projetId, 'mission_recue', { ...faits, chef: prenomChef }, metier)
    if (recue) messages.push({ projetId, agentId: agent.id, texte: recue })
    return messages
  }

  suivi.parFil.delete(mission.filId)
  suivi.commencees.delete(mission.id)

  if (mission.etat === 'livree') {
    const texte = banque.dire(
      projetId,
      'mission_livree',
      {
        titre: mission.titre,
        chef: prenomChef,
        relecteur: relecteurPour(equipe, agent.id)?.nom,
        duree: duree(mission),
        fait: extraireFait(mission.compteRendu) ?? undefined
      },
      metier
    )
    return texte ? [{ projetId, agentId: agent.id, texte, situation: 'mission_livree' }] : []
  }
  if (mission.etat === 'echouee') {
    const texte = banque.dire(
      projetId,
      'mission_echouee',
      { titre: mission.titre, chef: prenomChef, duree: duree(mission) },
      metier
    )
    return texte ? [{ projetId, agentId: agent.id, texte }] : []
  }
  // Interrompue : l'utilisateur l'a arrêtée lui-même, il n'a pas besoin qu'on le lui dise.
  return []
}

/** Délai avant la réponse du relecteur : quelques secondes, au hasard (2 à 6 s). */
export function delaiReponseRelecteurMs(aleatoire: () => number = Math.random): number {
  return 2000 + Math.floor(Math.min(0.999, Math.max(0, aleatoire())) * 4000)
}

function interpelle(texte: string, prenom: string): boolean {
  const echappe = prenom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`@${echappe}(?![\\p{L}\\p{N}_])`, 'u').test(texte)
}

/**
 * La réponse du relecteur à une phrase de livraison qui l'interpelle, ou `null`. Une phrase écrite
 * d'avance : aucune relecture n'est lancée, la banque ne promet donc rien. Pas de réponse si le
 * message n'est pas une livraison, s'il n'y a pas de relecteur (testeur autre que l'auteur), ou si
 * la phrase tirée ne contient pas `@relecteur`.
 */
export function reponseDuRelecteur(
  message: MessageDuMoteur,
  contexte: ContexteCanal,
  banque: BanqueCanal
): MessageDuMoteur | null {
  if (message.situation !== 'mission_livree') return null
  const equipe = contexte.equipe()
  const relecteur = relecteurPour(equipe, message.agentId)
  if (!relecteur || relecteur.id === message.agentId) return null
  if (!interpelle(message.texte, relecteur.nom)) return null
  const livreur = contexte.agent(message.agentId)
  if (!livreur) return null
  const chef = chefDeLEquipe(equipe)
  const texte = banque.dire(
    message.projetId,
    'reponse_relecteur',
    { livreur: livreur.nom, chef: chef && chef.id !== relecteur.id ? chef.nom : undefined },
    metierCanalDe(relecteur)
  )
  return texte ? { projetId: message.projetId, agentId: relecteur.id, texte } : null
}

/** La question que `demandeur` pose à `collegue`, telle qu'elle apparaît dans le canal. */
export function texteDeQuestion(
  banque: BanqueCanal,
  projetId: string,
  demandeur: Agent,
  collegue: Agent,
  question: string
): string | null {
  return banque.dire(
    projetId,
    'question_posee',
    { collegue: collegue.nom, resume: question },
    metierCanalDe(demandeur)
  )
}

/** La réponse de `collegue`, adressée à `demandeur`. */
export function texteDeReponse(
  banque: BanqueCanal,
  projetId: string,
  collegue: Agent,
  demandeur: Agent,
  reponse: string
): string | null {
  return banque.dire(
    projetId,
    'question_repondue',
    { demandeur: demandeur.nom, resume: reponse },
    metierCanalDe(collegue)
  )
}
