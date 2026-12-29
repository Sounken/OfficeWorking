import { realpath, stat } from 'fs/promises'
import { homedir } from 'os'
import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance
} from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import {
  AGENT_TRANSVERSE_ID,
  AUTOMATISATION_INTERVALLE_MAX,
  AUTOMATISATION_INTERVALLE_MIN,
  COMMANDES_LANCEMENT_MAX,
  OUTILS_ESPACE,
  TEINTES_AGENT,
  type ContenuProposition,
  type Espace
} from '@shared/contrat'
import { listerConnexions } from '../connexions/coffre'
import { listerEquipe } from '../equipe/equipe'
import type { ContexteEquipe } from '../equipe/outils-equipe'
import { serviceEspaces } from '../espaces/espaces'
import { rangerFil } from '../fils/registre'
import { serviceLancement, validerCommandes } from '../lancement/lancement'
import { cleDeDossier, listerProjets } from '../projets/registre'
import { listerServeurs } from '../serveurs/coffre'
import {
  proposerAutomatisation,
  proposerConnexion,
  proposerLancement,
  proposerProjet,
  proposerServeur,
  verifierCheminLocal
} from './propositions'

// Remplir l'application depuis un fil. Un espace s'enregistre aussitôt : il ne donne aucun droit.
// Le reste se propose, et l'utilisateur l'enregistre : un mot de passe, une commande qui tournera
// hors des accords, une demande qui partira sans lui, un dossier ouvert aux sessions.
// Rien ici ne touche au mode d'accord, aux jetons, aux garde-fous ni aux droits d'un agent.

export interface ActionsRemplissage {
  /** Joint la proposition au message en cours. Lève une erreur en une phrase si elle n'y tient pas. */
  proposer(contenu: ContenuProposition): void
}

type ReponseOutil = { content: { type: 'text'; text: string }[]; isError?: true }

/** Frontière avec l'agent : un refus lève une erreur en une phrase, qu'il reçoit comme une erreur
 *  d'outil. */
async function repondre(action: () => Promise<string> | string): Promise<ReponseOutil> {
  try {
    return { content: [{ type: 'text', text: await action() }] }
  } catch (erreur) {
    if (!(erreur instanceof Error)) throw erreur
    return { content: [{ type: 'text', text: erreur.message }], isError: true }
  }
}

const APRES_PROPOSITION =
  "Affiché dans ce fil, à la fin de ton message. Rien n'est encore enregistré : l'utilisateur le vérifie, le complète et l'enregistre. Dis-le-lui en une phrase, sans répéter le contenu."

const HEURE = z.string().describe('Heure du poste, « 08:00 ».')
const HORAIRE = z.discriminatedUnion('type', [
  z.object({ type: z.literal('jours_ouvres'), heure: HEURE }),
  z.object({ type: z.literal('quotidien'), heure: HEURE }),
  z.object({
    type: z.literal('jours'),
    heure: HEURE,
    jours: z.array(z.number().int().min(0).max(6)).min(1).describe('0 = dimanche, 1 = lundi…')
  }),
  z.object({
    type: z.literal('intervalle'),
    heures: z.number().int().min(AUTOMATISATION_INTERVALLE_MIN).max(AUTOMATISATION_INTERVALLE_MAX)
  })
])

const liste = (noms: readonly string[]): string => (noms.length > 0 ? noms.join(', ') : 'aucun')

export function serveurRemplissage(
  { projet, filId, missionId }: ContexteEquipe,
  actions: ActionsRemplissage
): McpSdkServerConfigWithInstance {
  const espacesDuProjet = async (): Promise<Espace[]> =>
    (await serviceEspaces.lister()).filter(({ projetId }) => projetId === projet.id)

  async function espaceNomme(nom: string): Promise<Espace | undefined> {
    const cherche = nom.trim()
    return (await espacesDuProjet()).find(
      (espace) => espace.nom.localeCompare(cherche, 'fr', { sensitivity: 'base' }) === 0
    )
  }

  const proposer = (contenu: ContenuProposition): string => {
    // Le fil d'une mission disparaît de la colonne une fois finie : la carte s'y perdrait.
    if (missionId !== null) {
      throw new Error(
        "Une mission ne propose rien à l'utilisateur : écris ces informations dans ton compte rendu, celui qui te l'a confiée les proposera."
      )
    }
    actions.proposer(contenu)
    return APRES_PROPOSITION
  }

  const lireApplication = tool(
    'lire_application',
    "Ce qui est déjà enregistré dans l'application : le projet de ce fil, ses espaces, ses commandes de Run, et les noms des autres projets, des connexions aux bases et des serveurs. À lire avant de proposer.",
    {},
    async () =>
      repondre(async () => {
        const { commandes, choisies } = await serviceLancement.etat(projet.id)
        const run = commandes.map(({ nom, dossier, commande }) =>
          dossier ? `« ${nom} » : ${commande} (dans ${dossier})` : `« ${nom} » : ${commande}`
        )
        const espaces = (await espacesDuProjet()).map(
          ({ nom, teinte, outil }) => `« ${nom} » (${teinte}, outil : ${outil ?? 'aucun'})`
        )
        const autres = listerProjets().filter(({ id }) => id !== projet.id)
        return [
          `Projet de ce fil : ${projet.nom}, ${projet.chemin}`,
          `Espaces : ${liste(espaces)}`,
          `Commandes de Run, ${choisies ? "gardées par l'utilisateur" : 'trouvées par la lecture du projet'} : ${liste(run)}`,
          `Autres projets importés : ${liste(autres.map(({ nom }) => nom))}`,
          `Connexions aux bases : ${liste(listerConnexions().map(({ nom }) => nom))}`,
          `Serveurs : ${liste(listerServeurs().map(({ nom }) => nom))}`
        ].join('\n')
      }),
    { annotations: { readOnlyHint: true } }
  )

  const enregistrerEspace = tool(
    'enregistrer_espace',
    "Crée un espace dans le projet de ce fil (un groupe de fils avec sa couleur), ou modifie celui qui porte ce nom. Enregistré aussitôt. À la demande de l'utilisateur.",
    {
      nom: z.string().min(1),
      nouveau_nom: z.string().min(1).optional().describe('Pour renommer un espace existant.'),
      couleur: z.enum(TEINTES_AGENT).optional(),
      outil: z
        .enum([...OUTILS_ESPACE, 'aucun'])
        .optional()
        .describe("Ce que le panneau de droite ouvre avec les fils de l'espace.")
    },
    async ({ nom, nouveau_nom, couleur, outil }) =>
      repondre(async () => {
        const existant = await espaceNomme(nom)
        if (!existant && nouveau_nom) throw new Error(`Aucun espace « ${nom} » dans ce projet.`)
        const outilRetenu = outil === undefined ? (existant?.outil ?? null) : outil
        const espace = await serviceEspaces.enregistrer({
          ...(existant ? { id: existant.id } : {}),
          projetId: projet.id,
          nom: nouveau_nom ?? existant?.nom ?? nom,
          teinte: couleur ?? existant?.teinte ?? 'vert',
          outil: outilRetenu === 'aucun' ? null : outilRetenu
        })
        return `L'espace « ${espace.nom} » est ${existant ? 'modifié' : 'créé'}.`
      })
  )

  const rangerCeFil = tool(
    'ranger_ce_fil',
    "Range ce fil dans un espace du projet, ou l'en sort. À la demande de l'utilisateur.",
    { espace: z.string().describe("Nom de l'espace ; vide pour sortir le fil de son espace.") },
    async ({ espace: nom }) =>
      repondre(async () => {
        if (filId === null) throw new Error('Ce tour ne se passe dans aucun fil.')
        if (nom.trim() === '') {
          rangerFil(filId, undefined)
          return "Ce fil n'est plus dans un espace."
        }
        const espace = await espaceNomme(nom)
        if (!espace) throw new Error(`Aucun espace « ${nom} » dans ce projet.`)
        rangerFil(filId, espace.id)
        return `Ce fil est rangé dans « ${espace.nom} ».`
      })
  )

  const outilProjet = tool(
    'proposer_projet',
    "Propose d'importer un dossier de ce poste comme projet de l'application.",
    { chemin: z.string().min(1).describe('Chemin complet du dossier du projet.') },
    async ({ chemin }) =>
      repondre(async () => {
        verifierCheminLocal(chemin)
        const reel = await realpath(chemin).catch(() => null)
        if (reel === null || !(await stat(reel)).isDirectory()) {
          throw new Error(`Le dossier « ${chemin} » n'existe pas.`)
        }
        const contenu = proposerProjet(reel, await realpath(homedir()))
        const dossier = contenu.chemin
        const importe = listerProjets().find(
          (p) => cleDeDossier(p.chemin) === cleDeDossier(dossier)
        )
        if (importe) throw new Error(`Ce dossier est déjà le projet « ${importe.nom} ».`)
        return proposer(contenu)
      })
  )

  const outilLancement = tool(
    'proposer_lancement',
    "Propose les commandes du bouton Run, qui lance le projet de ce fil en local : son API, son interface. La liste remplace celle en place ; l'utilisateur lit chaque commande avant de la garder. Vérifie d'abord dans le projet qu'elles existent.",
    {
      commandes: z
        .array(
          z.object({
            nom: z.string().min(1).describe('Ce que lit l’utilisateur : « API ».'),
            dossier: z.string().describe('Relatif au projet, avec des « / » ; vide : sa racine.'),
            commande: z.string().min(1).describe('Une ligne, pour `cmd` de Windows.')
          })
        )
        .min(1)
        .max(COMMANDES_LANCEMENT_MAX)
    },
    async ({ commandes }) =>
      repondre(() => proposer(proposerLancement(projet.id, validerCommandes(projet, commandes))))
  )

  const outilConnexion = tool(
    'proposer_connexion',
    "Prépare le formulaire d'une nouvelle connexion à une base SQL Server, que l'utilisateur complète avec le mot de passe. Ne demande jamais ce mot de passe. Ne mets que ce que l'utilisateur ou la documentation du projet dit, sans deviner.",
    {
      nom: z.string().min(1).describe('Le nom que les agents verront : « Planning du bloc ».'),
      serveur: z.string().min(1).describe('hote, hote\\instance ou hote,port'),
      base: z.string().optional(),
      utilisateur: z.string().optional().describe('Compte SQL, si tu le connais.')
    },
    async (recu) =>
      repondre(() =>
        proposer(
          proposerConnexion(
            recu,
            listerConnexions().map(({ nom }) => nom)
          )
        )
      )
  )

  const outilServeur = tool(
    'proposer_serveur',
    "Prépare le formulaire d'un nouveau serveur joint par SSH, que l'utilisateur complète avec les mots de passe. Ne demande jamais un mot de passe. Ne mets que ce que l'utilisateur ou la documentation du projet dit : ne cherche rien sur le réseau.",
    {
      nom: z.string().min(1),
      hote: z.string().min(1).describe('Nom du serveur ou adresse IP.'),
      port: z.number().int().optional().describe('22 si rien ne dit autre chose.'),
      utilisateurs: z.array(z.string()).max(10).optional().describe('Comptes, si tu les connais.')
    },
    async (recu) =>
      repondre(() =>
        proposer(
          proposerServeur(
            recu,
            listerServeurs().map(({ nom }) => nom)
          )
        )
      )
  )

  const outilAutomatisation = tool(
    'proposer_automatisation',
    "Prépare une automatisation sur le projet de ce fil : une demande qui partira toute seule à un agent, à l'heure dite. L'utilisateur relit le formulaire, coche les droits qu'il veut donner et l'enregistre.",
    {
      nom: z.string().min(1).describe('« Point du matin »'),
      agent: z.string().min(1).describe("Prénom de l'agent qui la mènera."),
      consigne: z
        .string()
        .min(1)
        .describe("La demande complète : l'agent n'a aucune mémoire et ne voit pas ce fil."),
      horaire: HORAIRE
    },
    async (recu) =>
      repondre(() => {
        const equipe = listerEquipe().filter(({ id }) => id !== AGENT_TRANSVERSE_ID)
        return proposer(proposerAutomatisation(recu, projet.id, equipe))
      })
  )

  return createSdkMcpServer({
    name: 'remplissage',
    version: '1.0.0',
    tools: [
      lireApplication,
      enregistrerEspace,
      rangerCeFil,
      outilProjet,
      outilLancement,
      outilConnexion,
      outilServeur,
      outilAutomatisation
    ]
  })
}
