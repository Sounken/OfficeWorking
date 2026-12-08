// Ce que les agents ont à se dire dans le bureau, tiré de l'état réel de l'équipe : celui qui
// confie une mission va la donner à son collègue, qui revient lui dire qu'elle est finie ; celui
// qui pose une question à un collègue va le voir à son poste ; le chef d'équipe passe au bureau
// de l'utilisateur quand celui-ci lui écrit. Rien n'est demandé à Claude.
import type { Agent, EtatAgent, Fil, Message, Mission } from '@shared/contrat'
import type { Echange } from './simulation'

const prenomDans =
  (equipe: readonly Agent[]) =>
  (id: string): string =>
    equipe.find((agent) => agent.id === id)?.nom ?? ''

/** Celui qui a confié la mission : l'agent du fil d'où elle est partie ; dans un salon, le chef
 *  d'équipe, qui le modère. */
function donneurDe(
  mission: Mission,
  fils: readonly Fil[],
  equipe: readonly Agent[]
): string | null {
  const origine = fils.find((fil) => fil.id === mission.filOrigineId)
  const direct = origine?.type === 'direct' ? origine.participants[0] : undefined
  return direct ?? equipe.find((agent) => agent.estChef)?.id ?? null
}

/** Les échanges des missions confiées ou rendues depuis `depuis` (millisecondes) : celles
 *  d'avant le lancement ne se rejouent pas. */
export function echangesDesMissions(
  missions: readonly Mission[],
  fils: readonly Fil[],
  equipe: readonly Agent[],
  depuis: number
): Echange[] {
  const prenom = prenomDans(equipe)
  const echanges: Echange[] = []
  for (const mission of missions) {
    const donneur = donneurDe(mission, fils, equipe)
    if (donneur === null || donneur === mission.agentId) continue
    if (Date.parse(mission.debut) >= depuis) {
      echanges.push({
        id: `${mission.id}:confiee`,
        de: donneur,
        vers: { agentId: mission.agentId, reponse: 'Je m’en occupe.' },
        texte: `${prenom(mission.agentId)}, une mission : ${mission.titre}`
      })
    }
    const rendue = mission.etat === 'livree' || mission.etat === 'echouee'
    if (!rendue || mission.fin === null || Date.parse(mission.fin) < depuis) continue
    const livree = mission.etat === 'livree'
    echanges.push({
      id: `${mission.id}:rendue`,
      de: mission.agentId,
      vers: {
        agentId: donneur,
        reponse: livree ? `Merci ${prenom(mission.agentId)}.` : 'On regarde ça ensemble.'
      },
      texte: livree ? `C’est fait : ${mission.titre}` : `Je bloque sur : ${mission.titre}`
    })
  }
  return echanges
}

/** Les messages que l'utilisateur a écrits au chef d'équipe depuis `depuis`, dans les fils
 *  chargés : le chef passe à son bureau pour chacun. L'utilisateur écrit depuis un fil ouvert,
 *  dont les messages sont donc chargés. */
export function echangesDesMessages(
  messages: Readonly<Record<string, readonly Message[]>>,
  fils: readonly Fil[],
  equipe: readonly Agent[],
  depuis: number
): Echange[] {
  const chef = equipe.find((agent) => agent.estChef)
  if (!chef) return []
  return fils
    .filter((fil) => fil.type === 'direct' && fil.participants[0] === chef.id)
    .flatMap((fil) => messages[fil.id] ?? [])
    .filter((message) => message.auteur.type === 'utilisateur')
    .filter((message) => Date.parse(message.date) >= depuis)
    .map((message) => ({
      id: `${message.id}:recu`,
      de: chef.id,
      vers: 'utilisateur' as const,
      texte: 'Bien reçu, je m’en occupe.'
    }))
}

/** Une question en cours : `de` l'a posée depuis son fil, `vers` y répond. */
export interface Question {
  de: string
  vers: string
  filId: string
}

/** Les questions en cours entre collègues. Celui qui répond à une question est en discussion
 *  sur le fil direct de celui qui la pose, dont il n'est pas l'agent : rien d'autre ne met un
 *  agent en discussion sur le fil direct d'un autre. */
export function questionsEnCours(
  etats: Readonly<Record<string, EtatAgent>>,
  fils: readonly Fil[]
): Question[] {
  const questions: Question[] = []
  for (const [agentId, etat] of Object.entries(etats)) {
    if (etat.activite !== 'en_reunion' || etat.filId === null) continue
    const fil = fils.find((f) => f.id === etat.filId)
    const demandeur = fil?.type === 'direct' ? fil.participants[0] : undefined
    if (demandeur === undefined || demandeur === agentId) continue
    questions.push({ de: demandeur, vers: agentId, filId: fil?.id ?? etat.filId })
  }
  return questions
}

/** Celui qui pose la question va voir son collègue à son poste. */
export function echangesDesQuestions(
  questions: readonly Question[],
  equipe: readonly Agent[]
): Echange[] {
  const prenom = prenomDans(equipe)
  return questions.map((question) => ({
    id: `${question.filId}:question:${question.vers}`,
    de: question.de,
    vers: { agentId: question.vers, reponse: 'Je regarde.' },
    texte: `${prenom(question.vers)}, une question pour toi.`
  }))
}

/** Dans le bureau, celui qui répond à une question reste à son poste et y travaille, au lieu
 *  de partir en salle de réunion : c'est son collègue qui vient le voir. */
export function etatsPourLeBureau(
  etats: Readonly<Record<string, EtatAgent>>,
  questions: readonly Question[],
  equipe: readonly Agent[]
): Record<string, EtatAgent> {
  const prenom = prenomDans(equipe)
  const ajustes = { ...etats }
  for (const question of questions) {
    ajustes[question.vers] = {
      activite: 'travaille',
      filId: question.filId,
      detail: `répond à ${prenom(question.de)}`
    }
  }
  return ajustes
}
