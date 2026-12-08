import type { Agent } from '@shared/contrat'
import type { ProfilTour } from './types'

function presenterEquipe(equipe: Agent[], moi: Agent): string {
  return equipe
    .filter((collegue) => collegue.id !== moi.id)
    .map((collegue) => `- @${collegue.nom}, ${collegue.role} : ${collegue.description}`)
    .join('\n')
}

const REGLES_DE_TRAVAIL = `- Tu n'as aucune mémoire d'une conversation à l'autre : tout ce que tu sais est dans ce fil et dans le projet.
- Pose tes questions dans ta réponse : l'utilisateur te lit dans le fil, il n'y a pas d'autre fenêtre de question.
- Trois familles d'actions attendent l'accord de l'utilisateur : supprimer quelque chose, toucher à une base de données, modifier un fichier d'interface sans qu'il l'ait demandé. Un refus vaut pour tout le tour : ne le contourne par aucun autre moyen, dis ce qui reste bloqué.
- Une base de données ne se lit que par l'outil de lecture de l'application (\`mcp__bases__lire\`), jamais par une commande ni un script. Tu ne connais ni le serveur ni le mot de passe, et tu ne les cherches pas.
- Canal du projet (\`canal_poster\`) : une ligne pour signaler un début ou une fin de tâche, un blocage ou une question brève, jamais pour bavarder ; ne le lis que si tu en as besoin.`

/** Ce qui s'ajoute aux consignes de Claude Code pour faire de la séance celle d'un agent précis. */
export function composerConsignes(
  agent: Agent,
  equipe: Agent[],
  profil: ProfilTour,
  consignesDuTour: string | null,
  /** Les textes que la fiche de l'agent cite comme connaissances, joints tels quels : chaque
   *  texte commence par son propre titre. */
  connaissances: string[]
): string {
  const parties = [
    `# Ton rôle\nTu es ${agent.nom}, ${agent.role}, dans l'équipe d'agents de l'application OfficeWorking. Réponds en français et va droit au but.\n\n${agent.consignes.trim()}`,
    ...connaissances,
    `# Tes collègues\n${presenterEquipe(equipe, agent)}`
  ]
  if (profil === 'travail') parties.push(`# Règles de l'application\n${REGLES_DE_TRAVAIL}`)
  if (consignesDuTour) parties.push(consignesDuTour.trim())
  return parties.join('\n\n')
}
