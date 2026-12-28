import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance
} from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import type { ContexteAccord } from '../accords/accords'
import { signalDeLAppel } from '../accords/signal'
import { listerServeurs } from './coffre'
import { ErreurServeur } from './erreurs'
import { executerPourAgent } from './execution'
import { mettreEnFormeCommande } from './mise-en-forme'

// Outil d'exécution sur un serveur offert aux agents. Un agent ne voit que le nom donné au
// serveur et ses comptes : ni l'adresse, ni les mots de passe.

const DELAI_COMMANDE_DEFAUT_S = 60
const DELAI_COMMANDE_MAX_S = 600
/** Délai de tout l'appel : une demi-heure pour répondre, plus la commande la plus longue. Au-delà,
 *  l'appel est annulé : la demande d'accord est retirée, ou la commande en cours arrêtée. */
const DELAI_OUTIL_MS = (30 * 60 + DELAI_COMMANDE_MAX_S) * 1000

type ReponseOutil = { content: { type: 'text'; text: string }[]; isError?: true }

export function serveurServeurs(contexte: ContexteAccord): McpSdkServerConfigWithInstance {
  const lister = tool(
    'lister_serveurs',
    "Liste les serveurs enregistrés dans l'application : leur nom et leurs comptes, à passer à l'outil executer.",
    {},
    async () => {
      const serveurs = listerServeurs()
      if (serveurs.length === 0) {
        return reponse("Aucun serveur n'est enregistré dans l'application.")
      }
      return reponse(
        serveurs
          .map((s) => {
            const comptes = s.comptes.map((c) => c.utilisateur).join(', ')
            const reserve =
              s.empreinte === null ? " — identité à reconnaître par l'utilisateur" : ''
            return `${s.nom} — comptes : ${comptes}${reserve}`
          })
          .join('\n')
      )
    },
    { annotations: { readOnlyHint: true } }
  )

  const executer = tool(
    'executer',
    [
      "Exécute une commande sur un serveur, par SSH, avec un compte enregistré dans l'application. S'il y en a plusieurs, prends le moins puissant qui suffit.",
      "Chaque appel attend l'accord de l'utilisateur, qui lit la commande exacte : une seule chose à la fois, courte et lisible.",
      "Pas de terminal ni de saisie possible : une commande qui pose une question ou demande un mot de passe échoue (su, sudo avec mot de passe, éditeur). Chaque appel est une session neuve : le dossier courant et les variables ne se gardent pas d'un appel à l'autre.",
      'Rend le code de retour, la sortie et la sortie d’erreur ; une longue sortie est coupée en son milieu.'
    ].join(' '),
    {
      serveur: z.string().min(1).describe('Nom du serveur, tel que lister_serveurs le donne.'),
      compte: z
        .string()
        .min(1)
        .optional()
        .describe('Compte du serveur ; à préciser quand il en a plusieurs.'),
      commande: z.string().min(1).describe('La commande exacte, pour le shell du compte.'),
      raison: z
        .string()
        .min(1)
        .max(200)
        .describe("Ce que fait la commande et pourquoi, en une phrase simple pour l'utilisateur."),
      delai_secondes: z
        .number()
        .int()
        .min(1)
        .max(DELAI_COMMANDE_MAX_S)
        .optional()
        .describe(
          `Arrêt de la commande après ce délai : ${DELAI_COMMANDE_DEFAUT_S} par défaut, ${DELAI_COMMANDE_MAX_S} au plus.`
        )
    },
    async ({ serveur, compte, commande, raison, delai_secondes }, extra) => {
      try {
        const resultat = await executerPourAgent(
          contexte,
          {
            serveur,
            compte: compte ?? null,
            commande,
            raison,
            delaiMs: (delai_secondes ?? DELAI_COMMANDE_DEFAUT_S) * 1000
          },
          signalDeLAppel(extra)
        )
        return reponse(mettreEnFormeCommande(resultat))
      } catch (erreur) {
        if (erreur instanceof ErreurServeur) return reponseEnErreur(erreur.message)
        // Frontière avec l'agent, comme un intercepteur global : l'anomalie est consignée pour
        // l'utilisateur, et l'agent ne reçoit pas son texte, qui peut citer l'adresse.
        console.error('Commande sur un serveur : anomalie', erreur)
        return reponseEnErreur("La commande a échoué sur une erreur inattendue de l'application.")
      }
    },
    { annotations: { destructiveHint: true } }
  )

  return createSdkMcpServer({
    name: 'serveurs',
    version: '1.0.0',
    alwaysLoad: true,
    timeout: DELAI_OUTIL_MS,
    tools: [lister, executer]
  })
}

function reponse(texte: string): ReponseOutil {
  return { content: [{ type: 'text', text: texte }] }
}

function reponseEnErreur(texte: string): ReponseOutil {
  return { content: [{ type: 'text', text: texte }], isError: true }
}
