// Ce que les agents ont à se dire dans le bureau, tiré de l'état réel de l'équipe : celui qui
// confie une mission va la donner à son collègue, qui revient lui dire qu'elle est finie ; celui
// qui pose une question à un collègue va le voir à son poste ; le chef d'équipe passe au bureau
// de l'utilisateur quand celui-ci lui écrit. Rien n'est demandé à Claude : les phrases viennent
// de la grammaire du bureau (`repliques.ts`). Elles se tirent d'une graine faite de l'identifiant
// de l'échange, donc un même échange redit toujours les mêmes mots, quel que soit le nombre de
// fois où la liste est recalculée.
import type { Agent, EtatAgent, Fil, Message, Mission } from '@shared/contrat'
import { creerAlea, graineDepuis, type Faits } from './grammaire'
import { dit, type Intention } from './repliques'
import type { Echange, Reunion } from './simulation'
import { tirage } from './vie'
import { metierDe } from './vocabulaire'

const prenomDans =
  (equipe: readonly Agent[]) =>
  (id: string): string =>
    equipe.find((agent) => agent.id === id)?.nom ?? ''

/** L'heure de la journée à cet instant : l'appelant la passe en test. */
const heureActuelle = (): number => new Date().getHours()

/** Une phrase pour cet échange : `parleurId` la dit, `prenom` est celui à qui il parle. */
function phraseDe(
  equipe: readonly Agent[],
  echangeId: string,
  intention: Intention,
  parleurId: string,
  contexte: { prenom?: string; titre?: string; heure: number }
): { texte: string; cle: string } {
  const agent = equipe.find((a) => a.id === parleurId)
  const parleur = {
    id: parleurId,
    prenom: agent?.nom ?? '',
    metier: metierDe(agent?.role, agent?.nom ?? '')
  }
  return dit(intention, parleur, contexte, creerAlea(graineDepuis(`${echangeId}:${intention}`)))
}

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
  depuis: number,
  heure: number = heureActuelle()
): Echange[] {
  const prenom = prenomDans(equipe)
  const echanges: Echange[] = []
  for (const mission of missions) {
    const donneur = donneurDe(mission, fils, equipe)
    if (donneur === null || donneur === mission.agentId) continue
    if (Date.parse(mission.debut) >= depuis) {
      const id = `${mission.id}:confiee`
      const confier = phraseDe(equipe, id, 'confier', donneur, {
        prenom: prenom(mission.agentId),
        titre: mission.titre,
        heure
      })
      const accepter = phraseDe(equipe, id, 'accepter', mission.agentId, {
        prenom: prenom(donneur),
        heure
      })
      echanges.push({
        id,
        de: donneur,
        vers: { agentId: mission.agentId, reponse: accepter.texte },
        texte: confier.texte,
        cles: [confier.cle, accepter.cle]
      })
    }
    const rendue = mission.etat === 'livree' || mission.etat === 'echouee'
    if (!rendue || mission.fin === null || Date.parse(mission.fin) < depuis) continue
    if (mission.etat === 'echouee') {
      // Une mission échouée : le chef, ou le testeur, passe voir l'agent pour l'aider.
      const id = `${mission.id}:echouee`
      const visiteur = visiteurDeLEchec(mission, donneur, equipe)
      const aider = phraseDe(equipe, id, 'aider', visiteur, {
        prenom: prenom(mission.agentId),
        heure
      })
      const bloquer = phraseDe(equipe, id, 'bloquer', mission.agentId, {
        prenom: prenom(visiteur),
        titre: mission.titre,
        heure
      })
      echanges.push({
        id,
        de: visiteur,
        vers: { agentId: mission.agentId, reponse: bloquer.texte },
        texte: aider.texte,
        cles: [aider.cle, bloquer.cle]
      })
      continue
    }
    const id = `${mission.id}:rendue`
    const rendre = phraseDe(equipe, id, 'livrer', mission.agentId, {
      prenom: prenom(donneur),
      titre: mission.titre,
      heure
    })
    const repondre = phraseDe(equipe, id, 'remercier', donneur, {
      prenom: prenom(mission.agentId),
      heure
    })
    echanges.push({
      id,
      de: mission.agentId,
      vers: { agentId: donneur, reponse: repondre.texte },
      texte: rendre.texte,
      cles: [rendre.cle, repondre.cle]
    })
  }
  return echanges
}

/** Un fait de mission reste vrai, pour les échanges du bureau, ce délai après sa fin. */
export const FRAICHEUR_DES_FAITS_MS = 20 * 60_000

/** Les missions livrées ou échouées depuis moins de 20 minutes à `maintenant` (millisecondes) :
 *  les seuls faits de mission que le bureau peut raconter. */
export function faitsDesMissions(
  missions: readonly Mission[],
  equipe: readonly Agent[],
  maintenant: number
): Pick<Faits, 'livrees' | 'echecs'> {
  const prenom = prenomDans(equipe)
  const recentes = missions.filter((m) => {
    if (m.fin === null || !equipe.some((a) => a.id === m.agentId)) return false
    const fin = Date.parse(m.fin)
    return fin <= maintenant && maintenant - fin < FRAICHEUR_DES_FAITS_MS
  })
  return {
    livrees: recentes
      .filter((m) => m.etat === 'livree')
      .map((m) => ({ id: m.id, agentId: m.agentId, titre: m.titre })),
    echecs: recentes
      .filter((m) => m.etat === 'echouee')
      .map((m) => ({ id: m.id, agentId: m.agentId, prenom: prenom(m.agentId) }))
  }
}

/** Qui passe voir l'agent dont la mission a échoué : le testeur de l'équipe une fois sur deux
 *  (selon la mission, toujours le même pour elle), sinon celui qui l'avait confiée. */
function visiteurDeLEchec(mission: Mission, donneur: string, equipe: readonly Agent[]): string {
  const testeur = equipe.find(
    (a) => a.id !== mission.agentId && a.id !== donneur && metierDe(a.role, a.nom) === 'test'
  )
  if (!testeur) return donneur
  return tirage(`${mission.id}:visiteur`) < 0.5 ? testeur.id : donneur
}

/** Les réunions en cours : les agents en réunion sur un même fil (un salon) sont ensemble. Un
 *  agent seul en discussion avec l'utilisateur forme une réunion d'une personne. */
export function reunionsDuBureau(etats: Readonly<Record<string, EtatAgent>>): Reunion[] {
  const parFil = new Map<string, string[]>()
  for (const [agentId, etat] of Object.entries(etats)) {
    if (etat.activite !== 'en_reunion') continue
    const cle = etat.filId ?? `seul:${agentId}`
    parFil.set(cle, [...(parFil.get(cle) ?? []), agentId])
  }
  return [...parFil].map(([id, participants]) => ({ id, participants }))
}

/** Les messages que l'utilisateur a écrits au chef d'équipe depuis `depuis`, dans les fils
 *  chargés : le chef passe à son bureau pour chacun. L'utilisateur écrit depuis un fil ouvert,
 *  dont les messages sont donc chargés. */
export function echangesDesMessages(
  messages: Readonly<Record<string, readonly Message[]>>,
  fils: readonly Fil[],
  equipe: readonly Agent[],
  depuis: number,
  heure: number = heureActuelle()
): Echange[] {
  const chef = equipe.find((agent) => agent.estChef)
  if (!chef) return []
  return fils
    .filter((fil) => fil.type === 'direct' && fil.participants[0] === chef.id)
    .flatMap((fil) => messages[fil.id] ?? [])
    .filter((message) => message.auteur.type === 'utilisateur')
    .filter((message) => Date.parse(message.date) >= depuis)
    .map((message) => {
      const id = `${message.id}:recu`
      const recu = phraseDe(equipe, id, 'recevoir', chef.id, { heure })
      return {
        id,
        de: chef.id,
        vers: 'utilisateur' as const,
        texte: recu.texte,
        cles: [recu.cle]
      }
    })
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
  equipe: readonly Agent[],
  heure: number = heureActuelle()
): Echange[] {
  const prenom = prenomDans(equipe)
  return questions.map((question) => {
    const id = `${question.filId}:question:${question.vers}`
    const demander = phraseDe(equipe, id, 'questionner', question.de, {
      prenom: prenom(question.vers),
      heure
    })
    const ecouter = phraseDe(equipe, id, 'ecouter', question.vers, {
      prenom: prenom(question.de),
      heure
    })
    return {
      id,
      de: question.de,
      vers: { agentId: question.vers, reponse: ecouter.texte },
      texte: demander.texte,
      cles: [demander.cle, ecouter.cle]
    }
  })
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
