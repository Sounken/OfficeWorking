import { randomUUID } from 'crypto'
import { getSessionInfo, getSessionMessages } from '@anthropic-ai/claude-agent-sdk'
import type { Agent, Api, Auteur, Fil, Message, Projet, TypeFil } from '@shared/contrat'
import { agentParId, listerEquipe } from '../equipe/equipe'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { projetParId } from '../projets/registre'
import { conduireSalon, oublierSalon } from '../salons/salons'
import { outilsDuTour } from '../seance/outils'
import { executerTour } from '../seance/seance'
import { echangeDepuisSession } from './historique'
import {
  enregistrerMessagesRepris,
  messagesDuFil,
  ouvrirMessage,
  publierMessage,
  supprimerMessagesDuFil
} from './messages'
import { TITRE_NOUVEAU_FIL, titreDepuisTexte, validerSalon } from './regles'

/** La session Claude Code de chaque fil direct est gardée à part des fils : l'interface n'en a
 *  pas l'usage, elle ne lui est jamais envoyée. */
interface DonneesFils {
  fils: Fil[]
  sessions: Record<string, string>
}

/** Un seul tour à la fois par fil : le contrôleur du tour en cours, pour l'interrompre. */
const toursEnCours = new Map<string, AbortController>()

function fichierFils(): string {
  return cheminDonnees('fils.json')
}

function lireDonnees(): DonneesFils {
  return lireJson<DonneesFils>(fichierFils(), { fils: [], sessions: {} })
}

export function listerFils(): Fil[] {
  return lireDonnees().fils.sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
}

export function filParId(filId: string): Fil | undefined {
  return lireDonnees().fils.find((fil) => fil.id === filId)
}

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

export function sessionDuFil(filId: string): string | null {
  return lireDonnees().sessions[filId] ?? null
}

export function definirSessionDuFil(filId: string, sessionId: string): void {
  const donnees = lireDonnees()
  if (!donnees.fils.some((fil) => fil.id === filId)) {
    throw new Error(`Le fil ${filId} n'existe pas : sa session ne peut pas être enregistrée.`)
  }
  donnees.sessions[filId] = sessionId
  ecrireJson(fichierFils(), donnees)
}

/** Enregistre le fil créé ou modifié, date la modification et l'annonce à l'interface. */
function enregistrerFil(fil: Fil): Fil {
  const donnees = lireDonnees()
  const misAJour: Fil = { ...fil, modifieLe: new Date().toISOString() }
  const rang = donnees.fils.findIndex((existant) => existant.id === fil.id)
  if (rang === -1) donnees.fils.push(misAJour)
  else donnees.fils[rang] = misAJour
  ecrireJson(fichierFils(), donnees)
  diffuser({ type: 'fil_modifie', fil: misAJour })
  return misAJour
}

function nouveauFil(
  type: TypeFil,
  projetId: string,
  titre: string,
  participants: string[],
  budgetTours: number
): Fil {
  const maintenant = new Date().toISOString()
  return {
    id: randomUUID(),
    type,
    projetId,
    titre,
    participants,
    budgetTours,
    creeLe: maintenant,
    modifieLe: maintenant
  }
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

/** Lance le tour de l'agent sans l'attendre : sa réponse arrive par les événements du message. */
function lancerTour(filId: string, agent: Agent, projet: Projet, texte: string): void {
  const controleur = new AbortController()
  toursEnCours.set(filId, controleur)
  const redaction = ouvrirMessage(filId, { type: 'agent', agentId: agent.id })

  // Passer par `then` range aussi une exception levée en préparant le tour dans le `catch`.
  void Promise.resolve()
    .then(() =>
      executerTour({
        agent,
        equipe: listerEquipe(),
        projet,
        profil: 'travail',
        texte,
        sessionClaudeId: sessionDuFil(filId),
        filId,
        missionId: null,
        interfaceAutorisee: false,
        outils: outilsDuTour({ agent, projet, filId }),
        consignesDuTour: null,
        signal: controleur.signal,
        surTexte: (ajout) => redaction.ajouterTexte(ajout),
        surAction: (action) => redaction.noterAction(action)
      })
    )
    .then((resultat) => {
      if (!filParId(filId)) return // supprimé pendant le tour : il n'y a plus rien à mettre à jour
      if (resultat.sessionClaudeId) definirSessionDuFil(filId, resultat.sessionClaudeId)
      const texteFinal =
        resultat.etat === 'erreur'
          ? (resultat.erreur ?? `Le tour de ${agent.nom} a échoué sans explication.`)
          : resultat.texte
      redaction.terminer(resultat.etat, texteFinal, resultat.coutUsd)
    })
    .catch((erreur: unknown) => {
      // Repli : une anomalie ne doit pas laisser le message « en cours » pour toujours. Le
      // message porte l'échec pour l'utilisateur ; la pile part dans le journal du moteur.
      console.error(erreur)
      redaction.terminer(
        'erreur',
        `Le tour de ${agent.nom} s'est arrêté sur une erreur inattendue.`,
        null
      )
    })
    .finally(() => {
      if (toursEnCours.get(filId) === controleur) toursEnCours.delete(filId)
    })
}

function envoyerDansUnFilDirect(fil: Fil, texte: string): void {
  const agent = agentParId(fil.participants[0] ?? '')
  if (!agent) throw new Error("L'agent de ce fil ne fait plus partie de l'équipe.")
  const projet = projetExistant(fil.projetId)
  noterMessageDeLUtilisateur(fil, texte)
  lancerTour(fil.id, agent, projet, texte)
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
  toursEnCours.get(filId)?.abort()
  toursEnCours.delete(filId)
  const donnees = lireDonnees()
  donnees.fils = donnees.fils.filter((fil) => fil.id !== filId)
  delete donnees.sessions[filId]
  ecrireJson(fichierFils(), donnees)
  supprimerMessagesDuFil(filId)
  oublierSalon(filId)
  diffuser({ type: 'fil_supprime', filId })
}

/** Appelé quand un projet est retiré : ses fils et leurs messages partent avec lui. */
export function supprimerFilsDuProjet(projetId: string): void {
  for (const fil of lireDonnees().fils) {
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
  async interrompre(filId) {
    toursEnCours.get(filId)?.abort()
  },
  async supprimer(filId) {
    supprimerFil(filId)
  }
}
