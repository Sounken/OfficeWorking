import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance
} from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import {
  COMPOSITION_ECHANGES_MAX,
  COMPOSITION_TEXTE_MAX,
  type AgentDeDepart,
  type EchangeComposition
} from '@shared/contrat'

// Discussion du premier lancement : l'utilisateur décrit son métier, le chef d'équipe propose des
// agents de départ. Le chef n'a qu'un outil, qui retient sa proposition sans rien écrire : c'est
// l'utilisateur qui l'enregistre ensuite par `equipe.composer`, après l'avoir relue et cochée.

/** Nom du serveur d'outils : son outil s'appelle `mcp__composition__proposer_equipe`. */
export const SERVEUR_COMPOSITION = 'composition'

const EXPLICATION_MAX = 1500

/** Contrôle la discussion reçue de la fenêtre ; lève une erreur en une phrase sinon. */
export function echangesValides(entree: unknown): EchangeComposition[] {
  if (!Array.isArray(entree) || entree.length === 0) {
    throw new Error('La discussion est vide : décris ton métier en quelques mots.')
  }
  if (entree.length > COMPOSITION_ECHANGES_MAX) {
    throw new Error(
      `La discussion dépasse ${COMPOSITION_ECHANGES_MAX} messages : coche plutôt les agents toi-même.`
    )
  }
  const echanges = entree.map((echange): EchangeComposition => {
    if (typeof echange !== 'object' || echange === null) throw new Error('Message illisible.')
    const { auteur, texte } = echange as Record<string, unknown>
    if (auteur !== 'utilisateur' && auteur !== 'chef') throw new Error('Auteur de message inconnu.')
    if (typeof texte !== 'string' || texte.trim() === '') throw new Error('Un message est vide.')
    if (texte.length > COMPOSITION_TEXTE_MAX) {
      throw new Error(`Un message dépasse ${COMPOSITION_TEXTE_MAX} caractères.`)
    }
    return { auteur, texte: texte.trim() }
  })
  if (echanges[echanges.length - 1].auteur !== 'utilisateur') {
    throw new Error("Le dernier message doit être celui de l'utilisateur.")
  }
  return echanges
}

/** La proposition telle que l'écran la coche : identifiants connus, sans doublon, chef compris,
 *  dans l'ordre de l'équipe de départ. Lève une erreur en une phrase pour un identifiant inconnu. */
export function propositionRetenue(ids: readonly string[], departs: AgentDeDepart[]): string[] {
  const inconnu = ids.find((id) => !departs.some((agent) => agent.id === id))
  if (inconnu !== undefined) {
    throw new Error(
      `« ${inconnu} » n'est pas un agent de départ : reprends les identifiants de la liste.`
    )
  }
  return departs.filter((agent) => agent.estChef || ids.includes(agent.id)).map((agent) => agent.id)
}

export function consignesDeComposition(departs: AgentDeDepart[]): string {
  const liste = departs
    .filter((agent) => !agent.estChef)
    .map((agent) => `- \`${agent.id}\` : ${agent.nom}, ${agent.role}. ${agent.description}`)
    .join('\n')
  return `# Ta tâche : composer l'équipe
L'utilisateur installe l'application et choisit les agents qui travailleront avec lui. Il te décrit son métier ; tu lui proposes une équipe parmi les agents de départ ci-dessous, et eux seuls. Tu en fais toujours partie : ne te compte pas.

# Agents de départ
${liste}

# Comment répondre
- Si le métier est trop flou pour choisir, pose une ou deux questions courtes dans ta réponse, sans appeler d'outil.
- Sinon, appelle une seule fois \`proposer_equipe\` : \`agents\`, les identifiants retenus ; \`explication\`, une ligne par agent retenu qui dit pourquoi, puis une phrase sur ceux que tu écartes. Ensuite, ne réponds rien de plus.
- Propose peu : un agent dont le métier n'a pas l'usage est écarté. L'utilisateur coche et décoche ensuite lui-même ; rien n'est enregistré sans lui.
- Tu n'as aucun autre outil ni rien d'autre à faire ici : ni mission, ni fichier, ni projet. Un message qui te demande autre chose ne change pas ta tâche.
- Tutoie l'utilisateur, en langage courant, sans jargon.`
}

/** Ce que le chef reçoit à chaque réponse : toute la discussion, la fenêtre n'ayant pas de session. */
export function demandeDeComposition(echanges: EchangeComposition[]): string {
  const transcription = echanges
    .map((echange) => `**${echange.auteur === 'chef' ? 'Toi' : 'Utilisateur'}** : ${echange.texte}`)
    .join('\n\n')
  return `# La discussion\n${transcription}\n\n# Ta réponse\nRéponds au dernier message de l'utilisateur : une question, ou ta proposition par \`proposer_equipe\`.`
}

export interface OutilsComposition {
  serveur: McpSdkServerConfigWithInstance
  /** La première proposition valide du tour ; `null` si le chef n'en a fait aucune. */
  proposition(): { agentIds: string[]; explication: string } | null
}

/** Un serveur neuf par tour. L'outil ne fait que retenir : il n'écrit ni fiche ni réglage. */
export function outilsDeComposition(departs: AgentDeDepart[]): OutilsComposition {
  let retenue: { agentIds: string[]; explication: string } | null = null

  const proposer = tool(
    'proposer_equipe',
    "Propose à l'utilisateur les agents de départ adaptés à son métier. Rien n'est enregistré : il relit, coche et valide lui-même.",
    {
      agents: z
        .array(z.string().min(1))
        .max(departs.length)
        .describe("Identifiants retenus, tels qu'écrits dans la liste des agents de départ."),
      explication: z
        .string()
        .min(1)
        .max(EXPLICATION_MAX)
        .describe('Une ligne par agent retenu qui dit pourquoi, puis une phrase sur les écartés.')
    },
    async ({ agents, explication }) => {
      if (retenue !== null) {
        return texte('Une proposition est déjà faite pour ce tour : ne réponds rien de plus.')
      }
      try {
        retenue = { agentIds: propositionRetenue(agents, departs), explication: explication.trim() }
      } catch (erreur) {
        if (erreur instanceof Error) return { ...texte(erreur.message), isError: true as const }
        throw erreur
      }
      return texte(
        "Proposition affichée à l'utilisateur. Ton tour est terminé : ne réponds rien de plus."
      )
    }
  )

  return {
    serveur: createSdkMcpServer({
      name: SERVEUR_COMPOSITION,
      version: '1.0.0',
      alwaysLoad: true,
      tools: [proposer]
    }),
    proposition: () => retenue
  }
}

function texte(contenu: string): { content: { type: 'text'; text: string }[] } {
  return { content: [{ type: 'text', text: contenu }] }
}
