import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance
} from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import { lireReglages } from '../reglages/reglages'
import { listerConnexions } from './coffre'
import { DELAI_REQUETE_MS, ErreurConnexion } from './erreurs'
import { lireBase } from './lecture'
import { mettreEnFormeResultat } from './mise-en-forme'

// Outil de lecture des bases offert aux agents. Un agent ne voit que le nom donné à une
// connexion et sa base par défaut : ni le serveur, ni le compte, ni le mot de passe.

/** Au-delà, la lecture a forcément échoué : délai de connexion et de requête, plus une marge. */
const DELAI_OUTIL_MS = 60_000

export function serveurBases(agentId: string): McpSdkServerConfigWithInstance {
  const plafond = lireReglages().plafondLignesLecture

  const listerConnexionsOutil = tool(
    'lister_connexions',
    "Liste les connexions aux bases SQL Server enregistrées dans l'application : leur nom, à passer à l'outil lire, et leur base par défaut.",
    {},
    async () => {
      const connexions = listerConnexions()
      if (connexions.length === 0) {
        return reponse("Aucune connexion n'est enregistrée dans l'application.")
      }
      const lignes = connexions.map(
        (c) => `${c.nom} — base par défaut : ${c.base ?? 'celle du compte'}`
      )
      return reponse(lignes.join('\n'))
    },
    { annotations: { readOnlyHint: true } }
  )

  const lire = tool(
    'lire',
    [
      "Lit une base SQL Server en lecture seule, par une connexion de l'application.",
      'Une seule instruction SELECT par appel, éventuellement précédée de WITH (expression de table commune) ; un point-virgule final est admis.',
      'Syntaxe SQL Server 2014 : pas de STRING_AGG, TRIM, CONCAT_WS, OPENJSON ni autre fonction plus récente.',
      'Tout le reste est refusé : écriture, EXEC, procédures sp_ et xp_, SELECT … INTO, SET, DECLARE, OPENROWSET, plusieurs instructions, indications de verrou bloquantes (UPDLOCK, TABLOCK, HOLDLOCK…).',
      "Un nom de colonne qui est un mot réservé (Close, Open, Set…) s'écrit entre crochets : [Close].",
      `Au plus ${plafond} lignes sont rendues : au-delà, le résultat est signalé tronqué ; filtrez, agrégez ou utilisez TOP.`,
      `Une requête est arrêtée après ${Math.round(DELAI_REQUETE_MS / 1000)} secondes.`,
      'Une autre base du même serveur se lit par un nom en trois parties : base.schema.table.'
    ].join(' '),
    {
      connexion: z
        .string()
        .min(1)
        .describe('Nom de la connexion, tel que lister_connexions le donne.'),
      requete: z.string().min(1).describe('Une seule instruction SELECT, syntaxe SQL Server 2014.')
    },
    async ({ connexion, requete }) => {
      try {
        return reponse(mettreEnFormeResultat(await lireBase(connexion, requete, agentId)))
      } catch (erreur) {
        if (erreur instanceof ErreurConnexion) return reponseEnErreur(erreur.message)
        // Frontière avec l'agent, comme un intercepteur global : l'anomalie est consignée pour
        // l'utilisateur, et l'agent ne reçoit pas le texte du pilote, qui peut citer le serveur.
        console.error('Lecture de base : anomalie', erreur)
        return reponseEnErreur("La lecture a échoué sur une erreur inattendue de l'application.")
      }
    },
    { annotations: { readOnlyHint: true } }
  )

  return createSdkMcpServer({
    name: 'bases',
    version: '1.0.0',
    alwaysLoad: true,
    timeout: DELAI_OUTIL_MS,
    tools: [listerConnexionsOutil, lire]
  })
}

function reponse(texte: string): { content: { type: 'text'; text: string }[] } {
  return { content: [{ type: 'text', text: texte }] }
}

function reponseEnErreur(texte: string): {
  content: { type: 'text'; text: string }[]
  isError: true
} {
  return { content: [{ type: 'text', text: texte }], isError: true }
}
