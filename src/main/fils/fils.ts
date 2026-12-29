import { getSessionInfo, getSessionMessages } from '@anthropic-ai/claude-agent-sdk'
import {
  AGENT_TRANSVERSE_ID,
  PROJET_TRANSVERSE_ID,
  type Api,
  type Auteur,
  type Fil,
  type Message,
  type Projet
} from '@shared/contrat'
import { agentParId, listerEquipe } from '../equipe/equipe'
import { espaceParId } from '../espaces/espaces'
import { diffuser } from '../noyau/diffusion'
import { projetParId } from '../projets/registre'
import { oublierSalon } from '../salons/salons'
import { effacerLesImages } from '../seance/images-vues'
import { attendUneReponse } from '../tableau-de-bord/point-du-jour'
import {
  arreterLeFil,
  envoyerMaintenant,
  filesEnAttente,
  viderContexteDuFil,
  oublierFil,
  reponseEnFile,
  reprendreLaFile,
  retirerDeLaFile,
  soumettreMessage
} from './conduite'
import { echangeDepuisSession } from './historique'
import { lireContenuPiece, supprimerPiecesDuFil } from './pieces'
import {
  classerProposition,
  enregistrerMessagesRepris,
  messagesAAfficher,
  messagesDuFil,
  supprimerMessagesDuFil
} from './messages'
import { rechercherDansLesFils } from './recherche'
import {
  definirSessionDuFil,
  enregistrerFil,
  filParId,
  listerFils,
  noterAttente,
  nouveauFil,
  rangerFil,
  renommerFil,
  retirerFil
} from './registre'
import { validerTitreFil } from '@shared/titre-fil'
import { TITRE_NOUVEAU_FIL, titreDepuisTexte, validerSalon } from './regles'
import { texteDesReponses, validerReponses } from './reponses-questionnaire'
import { validerPieces } from './regles-pieces'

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

function verifierEspace(espaceId: string, projetId: string): void {
  if (espaceParId(espaceId)?.projetId !== projetId) {
    throw new Error("Cet espace n'existe plus dans ce projet.")
  }
}

async function creerDirect(
  projetId: string,
  agentId: string,
  sessionClaudeId?: string,
  espaceId?: string
): Promise<Fil> {
  const projet = projetExistant(projetId)
  if (espaceId !== undefined) verifierEspace(espaceId, projet.id)
  const agent = agentParId(agentId)
  if (!agent) throw new Error("Cet agent n'existe pas dans l'équipe.")
  // Un fil direct n'a pas de tour de parole : son budget ne sert pas.
  if (sessionClaudeId === undefined) {
    return enregistrerFil({
      ...nouveauFil('direct', projet.id, TITRE_NOUVEAU_FIL, [agent.id], 0),
      ...(espaceId !== undefined ? { espaceId } : {})
    })
  }

  const session = await getSessionInfo(sessionClaudeId, { dir: projet.chemin })
  if (!session) {
    throw new Error(
      `Cette conversation Claude Code est introuvable dans le projet « ${projet.nom} ».`
    )
  }
  const titre = titreDepuisTexte(session.summary) || TITRE_NOUVEAU_FIL
  const fil: Fil = {
    ...nouveauFil('direct', projet.id, titre, [agent.id], 0),
    ...(espaceId !== undefined ? { espaceId } : {})
  }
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

/** Les moyens d'une session tiennent à son projet (`moyensTransverses`), pas à son agent : le chef
 *  qui en tient une n'y a que la lecture, comme l'agent transverse. */
async function creerSession(): Promise<Fil> {
  const agent = agentParId(AGENT_TRANSVERSE_ID) ?? listerEquipe().find(({ estChef }) => estChef)
  if (!agent) throw new Error("L'équipe n'a personne pour tenir une session.")
  const vide = listerFils().find(
    (fil) =>
      fil.projetId === PROJET_TRANSVERSE_ID &&
      fil.participants[0] === agent.id &&
      messagesDuFil(fil.id).length === 0
  )
  return (
    vide ??
    enregistrerFil(nouveauFil('direct', PROJET_TRANSVERSE_ID, TITRE_NOUVEAU_FIL, [agent.id], 0))
  )
}

async function envoyer(
  filId: string,
  texte: unknown,
  pieces?: unknown,
  maintenant?: unknown
): Promise<void> {
  const fil = filExistant(filId)
  if (typeof texte !== 'string') throw new Error('Le message est illisible.')
  const message = texte.trim()
  const recues = validerPieces(pieces)
  if (!recues.valide) throw new Error(recues.erreur)
  if (message === '' && recues.pieces.length === 0) throw new Error('Le message est vide.')
  soumettreMessage(fil, message, recues.pieces, undefined, maintenant === true)
}

/** Le questionnaire est celui d'un message du fil, et personne n'y a encore répondu : ni un
 *  message du fil, ni une réponse qui attend son départ dans la file. */
async function repondreQuestionnaire(
  filId: string,
  questionnaireId: string,
  reponses: unknown
): Promise<void> {
  const fil = filExistant(filId)
  const messages = messagesDuFil(fil.id)
  const questionnaire = messages.find((message) => message.id === questionnaireId)?.questionnaire
  if (!questionnaire) throw new Error("Ce questionnaire n'existe plus dans ce fil.")
  const dejaRepondu =
    messages.some(
      (message) => message.reponsesQuestionnaire?.questionnaireId === questionnaireId
    ) || reponseEnFile(fil.id, questionnaireId)
  if (dejaRepondu) throw new Error('Ce questionnaire a déjà reçu ses réponses.')
  const validees = validerReponses(questionnaire, reponses)
  if (!validees.valide) throw new Error(validees.erreur)
  soumettreMessage(fil, texteDesReponses(questionnaire, validees.reponses), [], {
    questionnaireId,
    reponses: validees.reponses
  })
}

/** Seule une pièce d'un message de ce fil est rendue : l'identifiant vient de la fenêtre. */
async function contenuPiece(filId: string, pieceId: string): Promise<Uint8Array> {
  const fil = filExistant(filId)
  const piece = messagesDuFil(fil.id)
    .flatMap((message) => message.pieces)
    .find((candidate) => candidate.id === pieceId)
  if (!piece) throw new Error("Cette pièce jointe n'appartient pas à ce fil.")
  return lireContenuPiece(fil.id, piece)
}

function supprimerFil(filId: string): void {
  // Un identifiant inconnu ne touche à rien : il sert aussi à nommer le journal des messages.
  if (!filParId(filId)) return
  const images = messagesDuFil(filId).flatMap(({ actions }) =>
    actions.flatMap((action) => action.images ?? [])
  )
  oublierFil(filId)
  retirerFil(filId)
  supprimerMessagesDuFil(filId)
  supprimerPiecesDuFil(filId)
  effacerLesImages(images)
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
  creerSession,
  async messages(filId): Promise<Message[]> {
    return messagesAAfficher(filExistant(filId).id)
  },
  envoyer,
  repondreQuestionnaire,
  async classerProposition(filId, messageId, propositionId, etat) {
    if (etat !== 'enregistree' && etat !== 'ecartee') throw new Error('Cet état est inconnu.')
    classerProposition(filExistant(filId).id, messageId, propositionId, etat)
    // Le fil n'attend plus rien si aucun message ne demande plus rien depuis le dernier de
    // l'utilisateur. Pendant un tour, c'est la fin du tour qui le dira.
    const messages = messagesDuFil(filId)
    const depuis = messages.findLastIndex(({ auteur }) => auteur.type === 'utilisateur') + 1
    const recents = messages.slice(depuis)
    if (!recents.some((m) => m.etat === 'en_cours' || attendUneReponse(m))) {
      noterAttente(filId, false)
    }
  },
  async files() {
    return filesEnAttente()
  },
  async retirerDeLaFile(filId, messageId) {
    retirerDeLaFile(filId, messageId)
  },
  async reprendreLaFile(filId) {
    reprendreLaFile(filId)
  },
  async envoyerMaintenant(filId, messageId) {
    envoyerMaintenant(filExistant(filId).id, messageId)
  },
  contenuPiece,
  async interrompre(filId) {
    arreterLeFil(filId)
  },
  async viderContexte(filId) {
    viderContexteDuFil(filExistant(filId))
  },
  async renommer(filId, titre: unknown) {
    const fil = filExistant(filId)
    const valide = validerTitreFil(titre)
    if (!valide.valide) throw new Error(valide.erreur)
    return renommerFil(fil.id, valide.titre)
  },
  async deplacer(filId, espaceId) {
    const fil = filExistant(filId)
    if (espaceId !== null) verifierEspace(espaceId, fil.projetId)
    return rangerFil(fil.id, espaceId ?? undefined)
  },
  async supprimer(filId) {
    supprimerFil(filId)
  },
  async rechercher(texte) {
    return rechercherDansLesFils(listerFils(), messagesDuFil, texte)
  }
}
