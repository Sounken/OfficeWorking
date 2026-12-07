import { getSessionInfo, getSessionMessages } from '@anthropic-ai/claude-agent-sdk'
import type { Api, Auteur, Fil, Message, Projet } from '@shared/contrat'
import { agentParId, listerEquipe } from '../equipe/equipe'
import { diffuser } from '../noyau/diffusion'
import { projetParId } from '../projets/registre'
import { conduireSalon, oublierSalon } from '../salons/salons'
import { interrompreTour, lancerTour, oublierFil, toursEnCours } from './conduite'
import { echangeDepuisSession } from './historique'
import {
  enregistrerMessagesRepris,
  messagesDuFil,
  publierMessage,
  supprimerMessagesDuFil
} from './messages'
import {
  definirSessionDuFil,
  enregistrerFil,
  filParId,
  listerFils,
  nouveauFil,
  retirerFil
} from './registre'
import { TITRE_NOUVEAU_FIL, titreDepuisTexte, validerSalon } from './regles'

export { definirSessionDuFil, filParId, listerFils, sessionDuFil } from './registre'

function filExistant(filId: string): Fil {
  const fil = filParId(filId)
  if (!fil) throw new Error("Ce fil n'existe plus.")
  return fil
}

function projetExistant(projetId: string): Projet {
  const projet = projetParId(projetId)
  if (!projet) throw new Error("Ce projet n'est plus importé dans l'application.")
  return projet
}

async function creerDirect(
  projetId: string,
  agentId: string,
  sessionClaudeId?: string
): Promise<Fil> {
  const projet = projetExistant(projetId)
  const agent = agentParId(agentId)
  if (!agent) throw new Error("Cet agent n'existe pas dans l'équipe.")
  // Un fil direct n'a pas de tour de parole : son budget ne sert pas.
  if (sessionClaudeId === undefined) {
    return enregistrerFil(nouveauFil('direct', projet.id, TITRE_NOUVEAU_FIL, [agent.id], 0))
  }

  const session = await getSessionInfo(sessionClaudeId, { dir: projet.chemin })
  if (!session) {
    throw new Error(
      `Cette conversation Claude Code est introuvable dans le projet « ${projet.nom} ».`
    )
  }
  const titre = titreDepuisTexte(session.summary) || TITRE_NOUVEAU_FIL
  const fil = nouveauFil('direct', projet.id, titre, [agent.id], 0)
  const repris = (await getSessionMessages(session.sessionId, { dir: projet.chemin }))
    .map(echangeDepuisSession)
    .filter((echange) => echange !== null)
    .map((echange): { auteur: Auteur; texte: string } => ({
      auteur: echange.deLUtilisateur
        ? { type: 'utilisateur' }
        : { type: 'agent', agentId: agent.id },
      texte: echange.texte
    }))
  // Le SDK ne date pas chaque message : tous prennent la date de la dernière activité.
  enregistrerMessagesRepris(fil.id, repris, new Date(session.lastModified).toISOString())
  const enregistre = enregistrerFil(fil)
  definirSessionDuFil(fil.id, session.sessionId)
  return enregistre
}

async function creerSalon(
  projetId: string,
  titre: string,
  participants: string[],
  budgetTours: number
): Promise<Fil> {
  const projet = projetExistant(projetId)
  const salon = validerSalon(titre, participants, budgetTours, listerEquipe())
  if (!salon.valide) throw new Error(salon.erreur)
  return enregistrerFil(
    nouveauFil('salon', projet.id, salon.titre, salon.participants, budgetTours)
  )
}

/** Publie le message de l'utilisateur ; le premier message d'un fil neuf lui donne son titre. */
function noterMessageDeLUtilisateur(fil: Fil, texte: string): void {
  const estLePremier = messagesDuFil(fil.id).length === 0
  publierMessage(fil.id, { type: 'utilisateur' }, texte)
  const titre =
    estLePremier && fil.titre === TITRE_NOUVEAU_FIL ? titreDepuisTexte(texte) : fil.titre
  enregistrerFil({ ...fil, titre })
}

/** Un fil de mission est un fil direct comme un autre : l'utilisateur y parle ensuite à
 *  l'agent avec les règles habituelles, hors mission. */
function envoyerDansUnFilDirect(fil: Fil, texte: string): void {
  const agent = agentParId(fil.participants[0] ?? '')
  if (!agent) throw new Error("L'agent de ce fil ne fait plus partie de l'équipe.")
  const projet = projetExistant(fil.projetId)
  noterMessageDeLUtilisateur(fil, texte)
  lancerTour({ filId: fil.id, agent, projet, texte, mission: null })
}

/** Lance la discussion du salon sans l'attendre : le modérateur et les invités répondent par
 *  les événements de leurs messages. */
function envoyerDansUnSalon(fil: Fil, texte: string): void {
  const projet = projetExistant(fil.projetId)
  noterMessageDeLUtilisateur(fil, texte)
  const controleur = new AbortController()
  toursEnCours.set(fil.id, controleur)
  void conduireSalon(fil, projet, texte, controleur.signal)
    .catch((erreur: unknown) => {
      // Repli : l'anomalie s'affiche dans le salon au lieu de le laisser muet.
      console.error(erreur)
      if (filParId(fil.id)) {
        publierMessage(
          fil.id,
          { type: 'application' },
          "La discussion s'est arrêtée sur une erreur inattendue."
        )
      }
    })
    .finally(() => {
      if (toursEnCours.get(fil.id) === controleur) toursEnCours.delete(fil.id)
    })
}

async function envoyer(filId: string, texte: string): Promise<void> {
  const fil = filExistant(filId)
  const message = texte.trim()
  if (message === '') throw new Error('Le message est vide.')
  if (toursEnCours.has(fil.id)) {
    throw new Error('Une réponse est déjà en cours dans ce fil : attendez-la ou interrompez-la.')
  }
  switch (fil.type) {
    case 'direct':
      return envoyerDansUnFilDirect(fil, message)
    case 'salon':
      return envoyerDansUnSalon(fil, message)
  }
}

function supprimerFil(filId: string): void {
  // Un identifiant inconnu ne touche à rien : il sert aussi à nommer le journal des messages.
  if (!filParId(filId)) return
  oublierFil(filId)
  retirerFil(filId)
  supprimerMessagesDuFil(filId)
  oublierSalon(filId)
  diffuser({ type: 'fil_supprime', filId })
}

/** Appelé quand un projet est retiré : ses fils et leurs messages partent avec lui. */
export function supprimerFilsDuProjet(projetId: string): void {
  for (const fil of listerFils()) {
    if (fil.projetId === projetId) supprimerFil(fil.id)
  }
}

export const serviceFils: Api['fils'] = {
  async lister() {
    return listerFils()
  },
  creerDirect,
  creerSalon,
  async messages(filId): Promise<Message[]> {
    return messagesDuFil(filExistant(filId).id)
  },
  envoyer,
  async contenuPiece() {
    throw new Error('Les pièces jointes ne sont pas encore prises en charge.')
  },
  async interrompre(filId) {
    interrompreTour(filId)
  },
  async supprimer(filId) {
    supprimerFil(filId)
  }
}
