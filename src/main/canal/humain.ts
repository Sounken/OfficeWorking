import type { Agent, Evenement, Mission } from '@shared/contrat'
import { creerBanqueCanal, type BanqueCanal } from '@shared/phrases-canal'
import { agentParId, listerEquipe } from '../equipe/equipe'
import { listerMissions } from '../missions/registre'
import { observerEvenements } from '../noyau/diffusion'
import { cheminDonnees } from '../noyau/stockage'
import { listerProjets } from '../projets/registre'
import { posterDansLeCanal } from './canal'
import { creerEnregistreurMemoire, lireMemoire } from './memoire'
import {
  delaiReponseRelecteurMs,
  messagesPourEvenement,
  nouveauSuivi,
  reponseDuRelecteur,
  texteDeQuestion,
  texteDeReponse,
  type ContexteCanal,
  type MessageDuMoteur
} from './mise-en-forme'

// Le canal vu comme une discussion entre collègues : le moteur y écrit au nom des agents, avec
// des phrases de la banque (`@shared/banque-canal`), aux événements qu'il connaît déjà. Aucun
// appel à Claude : ni coût, ni oubli. Tout échec reste accessoire : le travail des agents ne
// dépend jamais de ces messages, l'anomalie part dans le journal du moteur.

const FICHIER_MEMOIRE = 'canal-memoire.json'

let banque: BanqueCanal | null = null
const suivi = nouveauSuivi()

function missions(): Mission[] {
  try {
    return listerMissions()
  } catch (erreur) {
    console.error('Missions illisibles pour le canal', erreur)
    return []
  }
}

const contexte: ContexteCanal = { agent: agentParId, equipe: listerEquipe, missions }

/** La banque, avec la mémoire du lancement précédent, sans les projets disparus. */
function laBanque(): BanqueCanal {
  if (banque) return banque
  const chemin = cheminDonnees(FICHIER_MEMOIRE)
  let recents = {}
  try {
    recents = lireMemoire(chemin, new Set(listerProjets().map((projet) => projet.id)))
  } catch (erreur) {
    console.error('Mémoire du canal illisible, elle repart vide', erreur)
  }
  const enregistreur = creerEnregistreurMemoire(chemin)
  banque = creerBanqueCanal({ recents, apresTirage: (etat) => enregistreur.enregistrer(etat) })
  return banque
}

function poster(projetId: string, agentId: string, texte: string, citeId?: string): string | null {
  try {
    return posterDansLeCanal(projetId, { type: 'agent', agentId }, texte, citeId).id
  } catch (erreur) {
    console.error('Message du canal en échec', erreur)
    return null
  }
}

function surEvenement(evenement: Evenement): void {
  for (const message of messagesPourEvenement(evenement, contexte, suivi, laBanque())) {
    const id = poster(message.projetId, message.agentId, message.texte)
    if (id) programmerReponseDuRelecteur(message, id)
  }
}

/** Le relecteur interpellé répond sous le message, après quelques secondes : une phrase de la
 *  banque, aucun tour d'agent. Le tirage se fait à l'envoi, pour que l'équipe soit celle d'alors. */
function programmerReponseDuRelecteur(message: MessageDuMoteur, citeId: string): void {
  if (message.situation !== 'mission_livree') return
  const minuteur = setTimeout(() => {
    try {
      const reponse = reponseDuRelecteur(message, contexte, laBanque())
      if (reponse) poster(reponse.projetId, reponse.agentId, reponse.texte, citeId)
    } catch (erreur) {
      console.error('Réponse du relecteur en échec', erreur)
    }
  }, delaiReponseRelecteurMs())
  minuteur.unref()
}

export function demarrerCanalHumain(): void {
  laBanque()
  observerEvenements(surEvenement)
}

/** Une question à un collègue entre dans le canal, résumée. Rend l'identifiant du message, à
 *  citer dans la réponse, ou `null`. */
export function annoncerQuestion(
  projetId: string,
  demandeur: Agent,
  collegue: Agent,
  question: string
): string | null {
  const texte = texteDeQuestion(laBanque(), projetId, demandeur, collegue, question)
  return texte ? poster(projetId, demandeur.id, texte) : null
}

/** La réponse du collègue, résumée, sous la question qu'elle cite. */
export function annoncerReponse(
  projetId: string,
  collegue: Agent,
  demandeur: Agent,
  reponse: string,
  questionId: string | null
): void {
  const texte = texteDeReponse(laBanque(), projetId, collegue, demandeur, reponse)
  if (texte) poster(projetId, collegue.id, texte, questionId ?? undefined)
}
