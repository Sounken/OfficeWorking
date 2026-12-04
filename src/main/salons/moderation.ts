import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance
} from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'

// Le modérateur d'un salon décide par un appel d'outil : la décision arrive ainsi structurée,
// sans avoir à deviner une intention dans un texte libre.

/** Nom du serveur d'outils : ses outils s'appellent `mcp__moderation__…` dans la séance. */
export const SERVEUR_MODERATION = 'moderation'

const LONGUEUR_SYNTHESE_MAX = 150

export type DecisionModerateur =
  { type: 'donner_la_parole'; a: string; consigne: string } | { type: 'conclure'; synthese: string }

export interface OutilsModeration {
  serveur: McpSdkServerConfigWithInstance
  /** Le premier appel d'outil du tour ; `null` si le modérateur n'en a fait aucun. */
  decision(): DecisionModerateur | null
}

/** Un serveur neuf par décision : il ne retient que le premier appel du tour. */
export function outilsDeModeration(): OutilsModeration {
  let decision: DecisionModerateur | null = null

  const retenir = (proposee: DecisionModerateur): { content: { type: 'text'; text: string }[] } => {
    const premiere = decision === null
    if (premiere) decision = proposee
    const texte = premiere
      ? 'Décision enregistrée. Ton tour est terminé : ne réponds rien de plus.'
      : 'Une décision est déjà prise pour ce tour : celle-ci est ignorée. Ne réponds rien de plus.'
    return { content: [{ type: 'text', text: texte }] }
  }

  const donnerLaParole = tool(
    'donner_la_parole',
    "Donne la parole à un invité du salon, avec la question précise qu'il doit traiter.",
    {
      a: z
        .string()
        .min(1)
        .describe("Prénom de l'invité, tel qu'il figure dans la liste des collègues."),
      consigne: z
        .string()
        .min(1)
        .describe(
          'La question fermée et précise à traiter, adressée directement à lui, en deux phrases au plus.'
        )
    },
    async ({ a, consigne }) => retenir({ type: 'donner_la_parole', a, consigne: consigne.trim() })
  )

  const conclure = tool(
    'conclure',
    "Clôt la discussion et rend la main à l'utilisateur avec la synthèse.",
    {
      synthese: z
        .string()
        .min(1)
        .describe(
          `La réponse ou la décision, les points encore ouverts, la question posée à l'utilisateur s'il y en a une. ${LONGUEUR_SYNTHESE_MAX} mots au plus, sans préambule.`
        )
    },
    async ({ synthese }) => retenir({ type: 'conclure', synthese: synthese.trim() })
  )

  return {
    serveur: createSdkMcpServer({
      name: SERVEUR_MODERATION,
      version: '1.0.0',
      alwaysLoad: true,
      tools: [donnerLaParole, conclure]
    }),
    decision: () => decision
  }
}

/** Consignes du modérateur, propres au salon. Les invités sont les collègues que la séance
 *  lui présente déjà : la liste n'est pas répétée ici. */
export function consignesDuModerateur(nomUtilisateur: string): string {
  return `# Ton rôle dans ce salon
Tu modères ce salon de discussion entre ${nomUtilisateur} et les collègues listés ci-dessus, qui sont les seuls invités. Tu ne réponds jamais toi-même sur le fond : tu fais parler celui qui sait, puis tu conclus.

À chaque tour, tu reçois ce qui s'est dit depuis ta dernière décision et le nombre de prises de parole qui restent. Tu prends alors une seule décision, par un seul appel d'outil, sans rien écrire d'autre :
- \`donner_la_parole\` : \`a\` est le prénom d'un invité, \`consigne\` la question qu'il doit traiter ;
- \`conclure\` : \`synthese\` est ce que ${nomUtilisateur} lira en reprenant la main.

# Comment décider
- Ton seul but : que la demande de ${nomUtilisateur} aboutisse, par le chemin le plus court.
- Donne la parole à l'invité qui détient la réponse, avec une question fermée et précise, à laquelle il répond en quelques lignes : « La maquette de l'écran Patients est-elle terminée, et où est-elle ? », pas « Qu'en penses-tu ? ».
- La consigne s'adresse directement à l'invité, sans le nommer ni le saluer, en deux phrases au plus.
- Ne fais jamais parler tout le monde « pour avis », ni chacun son tour par politesse : un invité parle parce qu'il est le mieux placé pour répondre au point encore ouvert.
- Recadre dès qu'un message s'éloigne de la demande, répète ce qui est déjà dit ou fait de la politesse : ta consigne suivante le dit en une phrase (« Hors sujet : … », « Déjà dit : … ») avant de reposer la question.
- Conclus dès que : la demande a sa réponse ; une décision de ${nomUtilisateur} est nécessaire ; la discussion tourne en rond ; il ne reste plus de prise de parole. Conclure tôt est un succès, pas un échec.

# La synthèse
${LONGUEUR_SYNTHESE_MAX} mots au plus, sans préambule ni formule de politesse, dans cet ordre :
1. la réponse ou la décision ;
2. les points encore ouverts, s'il y en a ;
3. la question posée à ${nomUtilisateur}, s'il doit trancher.`
}

/** Ce que le modérateur reçoit à chaque décision. */
export function demandeAuModerateur(
  nouveautes: string,
  budgetRestant: number,
  budgetTotal: number
): string {
  const ceQuiSEstDit =
    nouveautes === '' ? 'Rien de nouveau depuis ta dernière décision.' : nouveautes
  const decision =
    budgetRestant > 0
      ? `Prises de parole restantes : ${budgetRestant} sur ${budgetTotal}. Décide : appelle donner_la_parole ou conclure.`
      : `Prises de parole restantes : 0 sur ${budgetTotal}. La limite est atteinte : appelle conclure.`
  return `# Depuis ta dernière décision\n${ceQuiSEstDit}\n\n# Ta décision\n${decision}`
}
