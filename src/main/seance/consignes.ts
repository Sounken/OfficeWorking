import type { Agent, ModeAccord } from '@shared/contrat'
import { aLesSousAgents, aLOutilDesBases } from './outils-integres'
import type { ProfilTour } from './types'

function presenterEquipe(equipe: Agent[], moi: Agent): string {
  return equipe
    .filter((collegue) => collegue.id !== moi.id)
    .map((collegue) => `- @${collegue.nom}, ${collegue.role} : ${collegue.description}`)
    .join('\n')
}

const REFUS_NETS =
  "Sont toujours refusés, sans demande : le dossier de données de l'application, la configuration de Claude Code et toute écriture par l'outil de base."
const REFUS_SANS_CONTOURNEMENT =
  "Un refus ne se contourne par aucun autre moyen : continue sans l'action, ou dis ce qui reste bloqué."

/** Ce que l'agent doit savoir des accords, selon le mode réglé par l'utilisateur (`modeAccord`). */
export function consigneAccords(mode: ModeAccord): string {
  switch (mode) {
    case 'automatique':
      return `Tes actions partent sans demande d'accord. ${REFUS_NETS} ${REFUS_SANS_CONTOURNEMENT}`
    case 'tout_sauf_sensible':
      return `Trois familles d'actions attendent l'accord de l'utilisateur : supprimer quelque chose, toucher à une base de données, modifier un fichier d'interface sans qu'il l'ait demandé. Le reste part sans demande. ${REFUS_NETS} Un refus vaut pour tout le tour. ${REFUS_SANS_CONTOURNEMENT}`
    case 'demander':
      return `Chaque action attend l'accord de l'utilisateur. ${REFUS_NETS} Un refus vaut pour tout le tour. ${REFUS_SANS_CONTOURNEMENT}`
  }
}

const CONSIGNE_SOUS_AGENTS =
  "- Sous-agents (outil `Agent`) : chacun repart de zéro, relit et te rend un compte rendu que tu relis. N'en lance un que pour un travail important et indépendant (une recherche large sur beaucoup de fichiers, des pistes sans lien à mener en parallèle). Ce que tu finis toi-même en quelques actions, ou une vérification de ton propre travail, se fait dans ton tour. Un seul sous-agent pour un petit travail, avec tout le contexte du premier coup ; tu ne refais pas ce qu'il a fait.\n"

const CONSIGNE_BASES =
  "- Une base de données ne se lit que par l'outil de lecture de l'application (`mcp__bases__lire`), jamais par une commande ni un script. Tu ne connais ni le serveur ni le mot de passe, et tu ne les cherches pas.\n"

/** Les consignes sur les bases et sur les sous-agents ne vont qu'à l'agent qui a l'outil : un
 *  autre les lirait comme une invitation à chercher un outil qu'il n'a pas. */
function reglesDeTravail(agent: Agent, mode: ModeAccord): string {
  return `- Tu n'as aucune mémoire d'une conversation à l'autre : tout ce que tu sais est dans ce fil et dans le projet.
- Pose tes questions dans ta réponse : l'utilisateur te lit dans le fil, il n'y a pas d'autre fenêtre de question.
- ${consigneAccords(mode)}
${aLOutilDesBases(agent) ? CONSIGNE_BASES : ''}- Canal du projet (\`canal_poster\`) : la discussion de l'équipe, comme entre collègues. Écris-y comme un collègue : une ou deux phrases, langage courant, tutoiement, un emoji de temps en temps, pas plus. Quand une partie sort de ta spécialité, demande de l'aide à celui dont c'est le métier avec \`@Prénom\`. Pas de compte rendu dans le canal : il va dans le fil. Ne poste que si tu as quelque chose à dire, et ne le lis que si tu en as besoin. L'application annonce déjà le début, la fin et l'échec d'une mission, un accord attendu et tes questions à un collègue : ne les répète pas. En mission, ajoute au plus une ligne à toi au début et une à la fin, sans relire le canal, seulement pour un retour concret : point d'attention, besoin d'un collègue, surprise.
- Notes de suivi (Obsidian, coffre, fichier de documentation) : seulement pour un gros besoin ou un gros changement, jamais pour une petite tâche.
${aLesSousAgents(agent) ? CONSIGNE_SOUS_AGENTS : ''}- Compte rendu : 10 lignes au plus, rubriques seulement si elles ne sont pas vides : Fait / Preuve (la commande lancée et les dernières lignes brutes de sa sortie) / Non vérifié / À décider. Pas de récit du travail, pas de titres décoratifs.`
}

/** Ce qui s'ajoute aux consignes de Claude Code pour faire de la séance celle d'un agent précis. */
export function composerConsignes(
  agent: Agent,
  equipe: Agent[],
  profil: ProfilTour,
  consignesDuTour: string | null,
  /** Les textes que la fiche de l'agent cite comme connaissances, joints tels quels : chaque
   *  texte commence par son propre titre. */
  connaissances: string[],
  /** Le mode d'accord réglé au moment du tour : les consignes sont recomposées à chaque tour,
   *  un changement de mode vaut donc dès la séance suivante. */
  modeAccord: ModeAccord
): string {
  const parties = [
    `# Ton rôle\nTu es ${agent.nom}, ${agent.role}, dans l'équipe d'agents de l'application OfficeWorking. Réponds en français et va droit au but.\n\n${agent.consignes.trim()}`,
    ...connaissances,
    `# Tes collègues\n${presenterEquipe(equipe, agent)}`
  ]
  if (profil === 'travail')
    parties.push(`# Règles de l'application\n${reglesDeTravail(agent, modeAccord)}`)
  if (consignesDuTour) parties.push(consignesDuTour.trim())
  return parties.join('\n\n')
}
