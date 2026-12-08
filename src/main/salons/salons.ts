import type { Agent, Auteur, Fil, Projet } from '@shared/contrat'
import { chefDEquipe, listerEquipe } from '../equipe/equipe'
import { occuper } from '../equipe/etats'
import { messagesDuFil, ouvrirMessage, publierMessage } from '../fils/messages'
import { dossiersDePiecesExistants, piecesLisibles } from '../fils/pieces'
import { lireReglages } from '../reglages/reglages'
import { outilsDeDiscussion } from '../seance/outils'
import { executerTour } from '../seance/seance'
import type { ResultatTour } from '../seance/types'
import { memoireDe, oublierMemoire, retenirIntervenant } from './memoire'
import {
  SERVEUR_MODERATION,
  consignesDuModerateur,
  demandeAuModerateur,
  outilsDeModeration,
  type DecisionModerateur
} from './moderation'
import {
  apresDecision,
  apresPriseDeParole,
  messagesNonVus,
  ouvrirDeroule,
  prochaineEtape,
  retrouverInvite,
  transcrire,
  type NomsDuFil,
  type PriseDeParole,
  type Sollicitation
} from './tour-de-parole'

// Conduite d'un salon : le chef d'équipe modère, les invités parlent à tour de rôle, jusqu'à
// ce que la main revienne à l'utilisateur. Chaque intervenant garde sa propre session Claude
// Code dans le salon et ne reçoit que ce qu'il n'a pas encore lu : le contexte reste court.

const APPLICATION: Auteur = { type: 'application' }

interface Salon {
  fil: Fil
  projet: Projet
  chef: Agent
  invites: Agent[]
  /** Le chef et les invités : les seuls collègues que chacun voit pendant la discussion. */
  presents: Agent[]
  noms: NomsDuFil
  signal: AbortSignal
}

type IssueParole = { type: 'repondu'; texte: string } | { type: 'arret' }
type IssueModeration = { type: 'parole'; agentId: string } | { type: 'arret' }
type AvisModerateur =
  | { type: 'decision'; decision: DecisionModerateur; coutUsd: number }
  /** Aucun outil appelé : son texte vaut conclusion. */
  | { type: 'texte'; texte: string; coutUsd: number }
  /** Interrompu, ou en erreur : ce qu'il fallait dire est déjà publié. */
  | { type: 'arret' }

const ARRET = { type: 'arret' } as const

/** Mène la discussion déclenchée par un message de l'utilisateur, jusqu'à ce que la main lui
 *  revienne. Le message de l'utilisateur est déjà publié dans le fil. */
export async function conduireSalon(
  fil: Fil,
  projet: Projet,
  texte: string,
  signal: AbortSignal
): Promise<void> {
  const equipe = listerEquipe()
  const chef = chefDEquipe()
  const invites = fil.participants
    .map((id) => equipe.find((agent) => agent.id === id))
    .filter((agent): agent is Agent => agent !== undefined && !agent.estChef)
  if (invites.length === 0) {
    publierMessage(
      fil.id,
      APPLICATION,
      "Aucun des agents invités dans ce salon ne fait encore partie de l'équipe : la discussion ne peut pas partir."
    )
    return
  }

  const salon: Salon = {
    fil,
    projet,
    chef,
    invites,
    presents: [chef, ...invites],
    noms: {
      utilisateur: lireReglages().nomUtilisateur,
      agents: new Map(equipe.map((agent) => [agent.id, agent.nom]))
    },
    signal
  }
  // Tout le salon est en réunion pendant toute la discussion, pas seulement celui qui parle.
  const occupations = salon.presents.map((agent) => occuper(agent.id, 'en_reunion', fil.id))
  try {
    await mener(salon, texte)
  } finally {
    for (const occupation of occupations) occupation.liberer()
  }
}

/** Le fil est supprimé : oublie ce que le salon gardait pour lui. */
export function oublierSalon(filId: string): void {
  oublierMemoire(filId)
}

async function mener(salon: Salon, texte: string): Promise<void> {
  let deroule = ouvrirDeroule(salon.fil.budgetTours, texte, salon.invites)
  for (;;) {
    if (salon.signal.aborted) return
    const etape = prochaineEtape(deroule)
    switch (etape.type) {
      case 'parole': {
        const issue = await faireParler(salon, etape)
        if (issue.type === 'arret') return
        deroule = apresPriseDeParole(deroule, etape, issue.texte, salon.invites)
        break
      }
      case 'moderateur': {
        const issue = await decider(salon, deroule.budgetRestant)
        if (issue.type === 'arret') return
        deroule = apresDecision(deroule, issue.agentId)
        break
      }
      case 'conclusion_forcee':
        await conclureALaLimite(salon)
        return
    }
  }
}

// ---------- Les invités ----------

async function faireParler(salon: Salon, parole: PriseDeParole): Promise<IssueParole> {
  const { fil } = salon
  const agent = salon.invites.find((invite) => invite.id === parole.agentId)
  if (!agent) throw new Error(`Le tour de parole désigne « ${parole.agentId} », absent du salon.`)

  const memoire = memoireDe(fil.id, agent.id)
  const messages = messagesDuFil(fil.id)
  const nouveautes = transcrire(
    messagesNonVus(messages, agent.id, memoire.dernierVuId),
    salon.noms,
    piecesLisibles
  )
  const demande = [nouveautes, ceQueLOnAttend(parole.sollicitation, salon)]
    .filter((partie) => partie !== '')
    .join('\n\n')

  const redaction = ouvrirMessage(fil.id, { type: 'agent', agentId: agent.id })
  let resultat: ResultatTour
  try {
    resultat = await executerTour({
      agent,
      equipe: salon.presents,
      projet: salon.projet,
      profil: 'discussion',
      texte: demande,
      sessionClaudeId: memoire.sessionClaudeId,
      filId: fil.id,
      dossiersEnLecture: dossiersDePiecesExistants([fil.id]),
      missionId: null,
      interfaceAutorisee: false,
      outils: outilsDeDiscussion(agent),
      consignesDuTour: consignesDeLInvite(salon),
      signal: salon.signal,
      surTexte: (ajout) => redaction.ajouterTexte(ajout),
      surAction: (action) => redaction.noterAction(action)
    })
  } catch (erreur) {
    // Le message ne doit pas rester « en cours » pour toujours ; l'anomalie remonte ensuite
    // à `fils.ts`, qui l'annonce dans le salon.
    redaction.terminer(
      'erreur',
      `La prise de parole de ${agent.nom} s'est arrêtée sur une erreur inattendue.`,
      null
    )
    throw erreur
  }

  if (salon.signal.aborted || resultat.etat === 'interrompu') {
    redaction.terminer('interrompu', resultat.texte, resultat.coutUsd, resultat.duree)
    return ARRET
  }
  if (resultat.etat === 'erreur') {
    redaction.terminer('erreur', phraseDErreur(resultat, agent), resultat.coutUsd, resultat.duree)
    annoncerArret(salon)
    return ARRET
  }
  redaction.terminer('termine', resultat.texte, resultat.coutUsd, resultat.duree)
  retenir(salon, agent.id, resultat, messages.at(-1)?.id ?? null)
  return { type: 'repondu', texte: resultat.texte }
}

/** Ce que l'invité doit faire, après ce qu'il vient de lire : le message qui l'interpelle est
 *  le dernier lu, il n'est pas répété. */
function ceQueLOnAttend(sollicitation: Sollicitation, salon: Salon): string {
  switch (sollicitation.type) {
    case 'utilisateur':
      return `À toi : ${salon.noms.utilisateur} t'interpelle dans son message ci-dessus, réponds-lui.`
    case 'moderateur':
      return `À toi : réponds à la consigne de @${salon.chef.nom} ci-dessus.`
    case 'collegue': {
      const collegue = salon.noms.agents.get(sollicitation.deId) ?? sollicitation.deId
      return `À toi : @${collegue} t'interpelle dans son message ci-dessus, réponds à sa question.`
    }
  }
}

function consignesDeLInvite(salon: Salon): string {
  const chef = `@${salon.chef.nom}`
  const invites = salon.invites.map((invite) => `@${invite.nom}`).join(', ')
  return `# Ce salon
Tu participes à un salon de discussion sur le projet « ${salon.projet.nom} », avec ${salon.noms.utilisateur}. Présents : ${invites} ; ${chef} modère et donne la parole avec une consigne précise. À chaque prise de parole, tu reçois ce qui s'est dit depuis ta dernière intervention, puis ce que l'on attend de toi.

# Comment répondre
- Va droit au but : 120 mots au plus, sauf si l'on te demande explicitement plus long.
- Ni politesse, ni remerciement, ni reformulation de la question : commence par la réponse.
- Réponds au point demandé, et seulement à lui.
- Si une lecture du projet étaye ta réponse, fais-la et cite le fichier. Tu es en lecture seule : tu ne modifies rien.
- Pour obtenir une information d'un collègue présent, finis ton message par @Prénom suivi d'une question précise : il te répondra aussitôt. Un @ donne la parole : n'en mets aucun pour simplement citer quelqu'un, et n'interpelle ni ${chef} ni toi-même.
- Si tu n'as rien à ajouter, dis-le en une ligne.`
}

// ---------- Le modérateur ----------

async function tourDuModerateur(salon: Salon, budgetRestant: number): Promise<AvisModerateur> {
  const { fil, chef } = salon
  const memoire = memoireDe(fil.id, chef.id)
  const messages = messagesDuFil(fil.id)
  const nouveautes = transcrire(
    messagesNonVus(messages, chef.id, memoire.dernierVuId),
    salon.noms,
    piecesLisibles
  )
  const moderation = outilsDeModeration()

  const resultat = await executerTour({
    agent: chef,
    equipe: salon.presents,
    projet: salon.projet,
    profil: 'moderation',
    texte: demandeAuModerateur(nouveautes, budgetRestant, fil.budgetTours),
    sessionClaudeId: memoire.sessionClaudeId,
    filId: fil.id,
    // Le modérateur n'a aucun outil de lecture : il voit le nom des pièces, et donne la parole
    // à qui saura les lire.
    dossiersEnLecture: [],
    missionId: null,
    interfaceAutorisee: false,
    outils: { [SERVEUR_MODERATION]: moderation.serveur },
    consignesDuTour: consignesDuModerateur(salon.noms.utilisateur),
    signal: salon.signal,
    // Le cheminement du modérateur ne s'affiche pas : seule sa décision devient un message.
    surTexte: () => undefined,
    surAction: () => undefined
  })

  if (salon.signal.aborted || resultat.etat === 'interrompu') return ARRET
  if (resultat.etat === 'erreur') {
    ouvrirMessage(fil.id, { type: 'agent', agentId: chef.id }).terminer(
      'erreur',
      phraseDErreur(resultat, chef),
      resultat.coutUsd
    )
    annoncerArret(salon)
    return ARRET
  }
  retenir(salon, chef.id, resultat, messages.at(-1)?.id ?? null)
  const decision = moderation.decision()
  return decision
    ? { type: 'decision', decision, coutUsd: resultat.coutUsd }
    : { type: 'texte', texte: resultat.texte, coutUsd: resultat.coutUsd }
}

/** Le modérateur donne la parole ou conclut. Une parole donnée à quelqu'un qui n'est pas
 *  invité clôt la discussion plutôt que de redemander : un modérateur qui se trompe de nom
 *  risquerait de tourner en rond aux frais de l'utilisateur. */
async function decider(salon: Salon, budgetRestant: number): Promise<IssueModeration> {
  const avis = await tourDuModerateur(salon, budgetRestant)
  switch (avis.type) {
    case 'arret':
      return ARRET
    case 'texte':
      publierConclusion(salon, avis.texte, avis.coutUsd)
      return ARRET
    case 'decision':
      break
  }
  const { decision, coutUsd } = avis
  if (decision.type === 'conclure') {
    publierConclusion(salon, decision.synthese, coutUsd)
    return ARRET
  }
  const agentId = retrouverInvite(decision.a, salon.invites)
  if (agentId === null) {
    publierMessage(
      salon.fil.id,
      APPLICATION,
      `Le modérateur a donné la parole à « ${decision.a} », qui ne participe pas à ce salon : la discussion s'arrête là.`
    )
    return ARRET
  }
  const nom = salon.noms.agents.get(agentId) ?? agentId
  publierDuChef(salon, `@${nom} — ${decision.consigne}`, coutUsd)
  return { type: 'parole', agentId }
}

/** Le budget est épuisé : le modérateur conclut, puis la limite est annoncée. Une parole
 *  donnée malgré la limite n'est pas servie. */
async function conclureALaLimite(salon: Salon): Promise<void> {
  const avis = await tourDuModerateur(salon, 0)
  if (avis.type === 'arret') return
  if (avis.type === 'texte') publierConclusion(salon, avis.texte, avis.coutUsd)
  else if (avis.decision.type === 'conclure') {
    publierConclusion(salon, avis.decision.synthese, avis.coutUsd)
  }
  publierMessage(
    salon.fil.id,
    APPLICATION,
    `La limite de ${salon.fil.budgetTours} prises de parole est atteinte : la main revient à ${salon.noms.utilisateur}.`
  )
}

// ---------- Publication et mémoire ----------

/** Message complet du chef, avec le coût de la décision qui l'a produit. */
function publierDuChef(salon: Salon, texte: string, coutUsd: number): void {
  ouvrirMessage(salon.fil.id, { type: 'agent', agentId: salon.chef.id }).terminer(
    'termine',
    texte,
    coutUsd
  )
}

function publierConclusion(salon: Salon, synthese: string, coutUsd: number): void {
  if (synthese.trim() === '') {
    publierMessage(salon.fil.id, APPLICATION, 'Le modérateur a clos la discussion sans synthèse.')
    return
  }
  publierDuChef(salon, synthese.trim(), coutUsd)
}

function annoncerArret(salon: Salon): void {
  publierMessage(
    salon.fil.id,
    APPLICATION,
    `La discussion s'arrête là : la main revient à ${salon.noms.utilisateur}.`
  )
}

function phraseDErreur(resultat: ResultatTour, agent: Agent): string {
  return resultat.erreur ?? `Le tour de ${agent.nom} a échoué sans explication.`
}

/** Seul un tour mené à bien est retenu : après un échec, l'intervenant relira ces messages
 *  plutôt que de risquer un trou dans ce qu'il sait. Rien n'est écrit après une interruption,
 *  qui peut venir de la suppression du fil. */
function retenir(
  salon: Salon,
  agentId: string,
  resultat: ResultatTour,
  dernierVuId: string | null
): void {
  if (salon.signal.aborted || resultat.sessionClaudeId === null) return
  retenirIntervenant(salon.fil.id, agentId, {
    sessionClaudeId: resultat.sessionClaudeId,
    dernierVuId
  })
}
