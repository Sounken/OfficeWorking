import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance
} from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import {
  EFFORT_PAR_DEFAUT,
  EFFORTS_AGENT,
  MODELES_AGENT,
  TEINTES_AGENT,
  type ActiviteAgent,
  type Agent,
  type Mission,
  type Projet,
  type Questionnaire
} from '@shared/contrat'
import { identifiantDepuisPrenom } from '@shared/identifiant-agent'
import { demanderAccord } from '../accords/accords'
import type { ObjetAccord } from '../accords/attente'
import { enregistrerAgent, listerEquipe, supprimerAgent } from './equipe'
import { etatDe } from './etats'
import { designerAgent } from './prenoms'
import { construireQuestionnaire, FORME_QUESTIONNAIRE } from './questionnaire'
import { erreurSuppression } from './validation'

// Outils de l'équipe offerts aux agents : interroger un collègue, et pour le chef d'équipe,
// confier une mission et tenir l'équipe. Ce qui lance un tour (mission, question) passe par
// `ActionsEquipe`, fourni par celui qui mène les tours : ce module ne connaît pas les fils.

export interface ContexteEquipe {
  agent: Agent
  projet: Projet
  filId: string | null
}

export interface DemandeMission {
  agentId: string
  titre: string
  consigne: string
  toucheInterface: boolean
}

export interface ActionsEquipe {
  /** Lance la mission sans attendre sa fin. Lève une erreur en une phrase si elle ne peut pas partir. */
  confierMission(demande: DemandeMission): Mission
  /** Pose la question au collègue et rend sa réponse. */
  demanderAUnCollegue(agentId: string, question: string): Promise<string>
  /** Affiche le questionnaire dans le message en cours, sans attendre les réponses. Lève une
   *  erreur en une phrase si le tour en porte déjà un. */
  poserQuestionnaire(questionnaire: Questionnaire): void
}

/** Un collègue met deux ou trois minutes à répondre ; un changement d'équipe ou une mission
 *  d'interface attend la réponse de l'utilisateur. Au-delà, l'appel échoue et Claude Code l'annule. */
const DELAI_OUTIL_MS = 15 * 60_000

const LIBELLES_ACTIVITE: Record<ActiviteAgent, string> = {
  libre: 'libre',
  travaille: 'au travail',
  en_reunion: 'en discussion',
  attend_accord: "attend l'accord de l'utilisateur"
}

type ReponseOutil = { content: { type: 'text'; text: string }[]; isError?: true }

function reponse(texte: string): ReponseOutil {
  return { content: [{ type: 'text', text: texte }] }
}

function reponseEnErreur(texte: string): ReponseOutil {
  return { content: [{ type: 'text', text: texte }], isError: true }
}

/** Frontière avec l'agent : une action refusée lève une erreur en une phrase, que l'agent
 *  reçoit comme une erreur d'outil, comme le ferait le serveur MCP lui-même. */
async function repondre(action: () => Promise<string> | string): Promise<ReponseOutil> {
  try {
    return reponse(await action())
  } catch (erreur) {
    if (erreur instanceof Error) return reponseEnErreur(erreur.message)
    throw erreur
  }
}

/** Le SDK type `extra` en `unknown` ; à l'exécution, le serveur MCP y passe le `signal` de
 *  l'appel, annulé quand Claude Code annule l'appel ou que la séance se ferme. */
function signalDeLAppel(extra: unknown): AbortSignal {
  if (
    typeof extra === 'object' &&
    extra !== null &&
    'signal' in extra &&
    extra.signal instanceof AbortSignal
  ) {
    return extra.signal
  }
  return new AbortController().signal
}

/** Un champ facultatif non fourni ne doit pas écraser la valeur de la fiche par `undefined`. */
function sansChampsAbsents<T extends object>(champs: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(champs).filter(([, valeur]) => valeur !== undefined)
  ) as Partial<T>
}

function agentDesigne(prenom: string): Agent {
  const designe = designerAgent(prenom, listerEquipe())
  if (!designe.agent) throw new Error(designe.erreur)
  return designe.agent
}

/** La fiche telle que l'utilisateur la lit avant de l'accepter : ce sont ces consignes qui
 *  guideront l'agent dans toutes ses séances. */
function detaillerFiche(fiche: Partial<Agent>): string {
  const lignes = [
    fiche.role === undefined ? null : `Rôle : ${fiche.role}`,
    fiche.description === undefined ? null : `Quand faire appel à cet agent : ${fiche.description}`,
    fiche.modele === undefined ? null : `Modèle : ${fiche.modele}`,
    fiche.effort === undefined ? null : `Effort : ${fiche.effort}`,
    fiche.teinte === undefined ? null : `Teinte : ${fiche.teinte}`,
    fiche.consignes === undefined ? null : `Consignes :\n${fiche.consignes}`
  ]
  return lignes.filter((ligne) => ligne !== null).join('\n')
}

function presenterAgent(agent: Agent): string {
  const etat = etatDe(agent.id)
  const activite = LIBELLES_ACTIVITE[etat.activite]
  const enCeMoment = etat.detail ? `${activite} (${etat.detail})` : activite
  const chef = agent.estChef ? ", chef d'équipe" : ''
  return [
    `- ${agent.nom}${chef} : ${agent.role}, modèle ${agent.modele}, effort ${agent.effort}, teinte ${agent.teinte}.`,
    `  Quand faire appel à cet agent : ${agent.description}`,
    `  En ce moment : ${enCeMoment}.`
  ].join('\n')
}

const PRENOM = z.string().min(1).describe('Prénom du collègue, par exemple « Léa ».')
const MODELE = z
  .enum(MODELES_AGENT)
  .describe(
    'claude-sonnet-5-6 par défaut, y compris pour écrire du code ou rédiger ; claude-opus-5-6 pour un agent qui relit la sécurité, juge la qualité du code ou conseille.'
  )
const EFFORT = z
  .enum(EFFORTS_AGENT)
  .describe(
    `Niveau de réflexion, du plus léger au plus poussé. Plus d'effort réfléchit mieux sur une tâche difficile, mais répond plus lentement et consomme plus. ${EFFORT_PAR_DEFAUT} si l'utilisateur n'en dit rien.`
  )
const TEINTE = z.enum(TEINTES_AGENT).describe('Couleur du personnage dans le bureau.')

const CONSEIL_CONSIGNES =
  "Les consignes décrivent un fonctionnement et une manière de réagir (méthode, exigences, ton, forme du compte rendu), en Markdown. Un agent n'a aucune mémoire : n'y mets ni historique, ni état d'un projet, ni tâche en cours."

export function serveurEquipe(
  contexte: ContexteEquipe,
  actions: ActionsEquipe
): McpSdkServerConfigWithInstance {
  const moi = contexte.agent

  /** Ce que le chef d'équipe ne décide pas seul : l'appel attend la réponse de l'utilisateur. */
  async function accordDeLUtilisateur(objet: ObjetAccord, extra: unknown): Promise<boolean> {
    const reponse = await demanderAccord(
      { agentId: moi.id, projetId: contexte.projet.id, filId: contexte.filId, missionId: null },
      objet,
      signalDeLAppel(extra)
    )
    return reponse !== 'refuser'
  }

  const demanderAUnCollegue = tool(
    'demander_a_un_collegue',
    "Pose une question à un collègue et attend sa réponse (quelques minutes au plus) : savoir si un travail est fini, obtenir un avis de spécialiste, une information sur le projet. Le collègue répond en lecture seule, sans rien modifier, et ne voit pas ce fil : la question doit se suffire à elle-même. Ce n'est pas une mission : pour lui faire faire un travail, passe par le chef d'équipe.",
    {
      collegue: PRENOM,
      question: z
        .string()
        .min(1)
        .describe('La question, complète : le collègue ne connaît que ce texte et le projet.')
    },
    async ({ collegue, question }) =>
      repondre(async () => {
        const agent = agentDesigne(collegue)
        if (agent.id === moi.id) throw new Error('Tu ne peux pas te poser une question à toi-même.')
        return actions.demanderAUnCollegue(agent.id, question)
      })
  )

  const outils = [demanderAUnCollegue]
  if (!moi.estChef) {
    return createSdkMcpServer({
      name: 'equipe',
      version: '1.0.0',
      alwaysLoad: true,
      timeout: DELAI_OUTIL_MS,
      tools: outils
    })
  }

  const listerEquipeOutil = tool(
    'lister_equipe',
    "Liste l'équipe : prénom, rôle, quand faire appel à chacun, modèle, effort, teinte, et ce que chacun fait en ce moment.",
    {},
    async () => repondre(() => listerEquipe().map(presenterAgent).join('\n')),
    { annotations: { readOnlyHint: true } }
  )

  const creerAgent = tool(
    'creer_agent',
    [
      "Ajoute un agent à l'équipe, à la demande de l'utilisateur. Si le mode d'accord le demande, l'utilisateur lit la fiche et donne son accord : l'appel attend alors sa réponse.",
      CONSEIL_CONSIGNES,
      `Modèle : ${MODELES_AGENT.join(' ou ')}, rien d'autre.`,
      `Teinte : ${TEINTES_AGENT.join(', ')} ; de préférence une teinte peu portée dans l'équipe.`
    ].join(' '),
    {
      prenom: z
        .string()
        .min(1)
        .describe("Prénom, sans espace : il sert à interpeller l'agent avec « @Prénom »."),
      role: z.string().min(1).describe('Métier, en quelques mots : « Développeuse React ».'),
      description: z
        .string()
        .min(1)
        .describe('Quand faire appel à cet agent, en une phrase : sert à distribuer les missions.'),
      consignes: z.string().min(1).describe(CONSEIL_CONSIGNES),
      modele: MODELE,
      effort: EFFORT.optional(),
      teinte: TEINTE
    },
    async ({ prenom, role, description, consignes, modele, effort, teinte }, extra) =>
      repondre(async () => {
        const id = identifiantDepuisPrenom(prenom)
        if (id === '') {
          throw new Error(
            `Le prénom « ${prenom} » ne donne aucun identifiant : il doit contenir des lettres latines.`
          )
        }
        const homonyme = listerEquipe().find((membre) => membre.id === id)
        if (homonyme) {
          throw new Error(
            `L'identifiant « ${id} » est déjà celui de ${homonyme.nom} : choisis un autre prénom.`
          )
        }
        const fiche: Agent = {
          id,
          nom: prenom,
          role,
          description,
          consignes,
          modele,
          effort: effort ?? EFFORT_PAR_DEFAUT,
          teinte,
          estChef: false,
          // Ce qu'un agent sait du lieu se décide dans sa fiche, pas par un autre agent.
          connaissances: [],
          skills: [],
          lectureSeule: false
        }
        const accorde = await accordDeLUtilisateur(
          {
            motif: 'equipe',
            resume: `Ajouter ${prenom} à l'équipe`,
            detail: detaillerFiche(fiche)
          },
          extra
        )
        if (!accorde) {
          throw new Error(
            `L'utilisateur a refusé : ${prenom} n'est pas ajouté. Demande-lui ce qu'il veut changer à la fiche.`
          )
        }
        const agent = enregistrerAgent(fiche)
        return `${agent.nom} rejoint l'équipe : ${agent.role}, modèle ${agent.modele}, effort ${agent.effort}.`
      })
  )

  const modifierAgent = tool(
    'modifier_agent',
    [
      "Modifie un agent de l'équipe, à la demande de l'utilisateur. Si le mode d'accord le demande, l'utilisateur lit le changement et donne son accord : l'appel attend alors sa réponse. Seuls les champs fournis changent. Le prénom ne change pas.",
      CONSEIL_CONSIGNES,
      `Modèle : ${MODELES_AGENT.join(' ou ')}, rien d'autre.`
    ].join(' '),
    {
      agent: PRENOM,
      role: z.string().min(1).optional(),
      description: z.string().min(1).optional(),
      consignes: z
        .string()
        .min(1)
        .optional()
        .describe('Remplacent les consignes actuelles en entier.'),
      modele: MODELE.optional(),
      effort: EFFORT.optional(),
      teinte: TEINTE.optional()
    },
    async ({ agent: prenom, ...champs }, extra) =>
      repondre(async () => {
        const agent = agentDesigne(prenom)
        const changement = sansChampsAbsents(champs)
        if (Object.keys(changement).length === 0) {
          throw new Error(
            `Rien à modifier : indique au moins un champ à changer pour ${agent.nom}.`
          )
        }
        const accorde = await accordDeLUtilisateur(
          {
            motif: 'equipe',
            resume: `Modifier la fiche de ${agent.nom}`,
            detail: detaillerFiche(changement)
          },
          extra
        )
        if (!accorde) {
          throw new Error(
            `L'utilisateur a refusé : la fiche de ${agent.nom} ne change pas. Ne la modifie par aucun autre moyen.`
          )
        }
        // `estChef` reste celui de la fiche : personne ne se nomme ni ne se destitue ici.
        const modifie = enregistrerAgent({ ...agent, ...changement, estChef: agent.estChef })
        return `${modifie.nom} est modifié : ${Object.keys(changement).join(', ')}.`
      })
  )

  const supprimerAgentOutil = tool(
    'supprimer_agent',
    "Retire un agent de l'équipe, à la demande de l'utilisateur. Si le mode d'accord le demande, l'appel attend son accord.",
    { agent: PRENOM },
    async ({ agent: prenom }, extra) =>
      repondre(async () => {
        const agent = agentDesigne(prenom)
        const impossible = erreurSuppression(agent.id, listerEquipe())
        if (impossible) throw new Error(impossible)
        const accorde = await accordDeLUtilisateur(
          {
            motif: 'suppression',
            resume: `Retirer ${agent.nom} de l'équipe`,
            detail: `Fiche ${agent.id}.md : ${agent.nom}, ${agent.role}`
          },
          extra
        )
        if (!accorde) {
          throw new Error(
            `L'utilisateur a refusé : ${agent.nom} reste dans l'équipe. Ne le retire par aucun autre moyen.`
          )
        }
        supprimerAgent(agent.id)
        return `${agent.nom} ne fait plus partie de l'équipe.`
      }),
    { annotations: { destructiveHint: true } }
  )

  const confierMission = tool(
    'confier_mission',
    [
      "Confie une mission à un collègue : un travail autonome, mené dans son propre fil, que l'utilisateur peut suivre.",
      "À utiliser pour un travail important et indépendant, un métier qui n'est pas le tien, ou des pistes à mener en parallèle. Pas pour ce que tu finis toi-même en quelques actions, ni pour vérifier ton propre travail.",
      "Le collègue n'a aucune mémoire et ne voit pas ce fil : la consigne doit porter tout le contexte, le résultat attendu et la façon de le vérifier.",
      "touche_interface : vrai seulement si l'utilisateur a demandé un changement d'interface. Si le mode d'accord le demande, il le confirme lui-même avant le départ de la mission (l'appel attend alors sa réponse) ; sans ce drapeau, une écriture dans un fichier d'interface suit aussi le mode d'accord.",
      "La mission part en arrière-plan et son compte rendu reviendra dans ce fil, qui te rendra la main : inutile d'attendre ni de relancer. Plusieurs missions peuvent tourner en même temps."
    ].join(' '),
    {
      agent: PRENOM,
      titre: z.string().min(1).describe('Titre court de la mission, qui nomme aussi son fil.'),
      consigne: z
        .string()
        .min(1)
        .describe('Consigne complète : contexte, résultat attendu, vérification attendue.'),
      touche_interface: z
        .boolean()
        .describe("Vrai seulement si l'utilisateur a demandé un changement d'interface.")
    },
    async ({ agent: prenom, titre, consigne, touche_interface }, extra) =>
      repondre(async () => {
        const agent = agentDesigne(prenom)
        // Dire qu'un changement d'interface a été demandé lève la garde de toute la mission :
        // seul l'utilisateur peut le confirmer, pas l'agent qui la confie.
        if (touche_interface) {
          const accorde = await accordDeLUtilisateur(
            {
              motif: 'interface_hors_mission',
              resume: `Confier à ${agent.nom} une mission qui modifie l'interface`,
              detail: `${titre}\n\n${consigne}`
            },
            extra
          )
          if (!accorde) {
            throw new Error(
              "L'utilisateur n'a pas confirmé ce changement d'interface : la mission n'est pas partie. Demande-lui ce qu'il veut."
            )
          }
        }
        const mission = actions.confierMission({
          agentId: agent.id,
          titre,
          consigne,
          toucheInterface: touche_interface
        })
        return `Mission « ${mission.titre} » confiée à ${agent.nom}. Son compte rendu reviendra dans ce fil.`
      })
  )

  const poserQuestionnaire = tool(
    'poser_questionnaire',
    [
      "Pose tes décisions à l'utilisateur sous forme de questionnaire à cocher, au lieu d'un texte à lire : c'est ainsi que tu lui demandes un arbitrage.",
      "Une question par décision, avec ses options ; marque `recommandee` l'option que tu conseilles (elle est cochée d'avance) ; `choixMultiple` si plusieurs options peuvent se cumuler. Une zone de texte libre suit chaque question : n'ajoute pas d'option « Autre ».",
      "L'appel n'attend pas les réponses : le questionnaire s'affiche dans ce fil. Après l'appel, termine ton tour sans rien ajouter ; ses réponses reviendront dans ce fil, comme un message de l'utilisateur. Un seul questionnaire par tour."
    ].join(' '),
    FORME_QUESTIONNAIRE,
    async (entree) =>
      repondre(() => {
        const questionnaire = construireQuestionnaire(entree)
        actions.poserQuestionnaire(questionnaire)
        const nombre = questionnaire.questions.length
        return `Questionnaire affiché à l'utilisateur (${nombre} question${nombre > 1 ? 's' : ''}). Termine ton tour maintenant, sans rien ajouter : ses réponses reviendront dans ce fil.`
      })
  )

  return createSdkMcpServer({
    name: 'equipe',
    version: '1.0.0',
    alwaysLoad: true,
    timeout: DELAI_OUTIL_MS,
    tools: [
      ...outils,
      listerEquipeOutil,
      creerAgent,
      modifierAgent,
      supprimerAgentOutil,
      confierMission,
      poserQuestionnaire
    ]
  })
}
