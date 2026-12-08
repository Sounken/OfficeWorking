import { EFFORTS_AGENT, MODELES_AGENT, TEINTES_AGENT, type Agent } from '@shared/contrat'

/** Identifiant du chef d'équipe de l'équipe de départ (`equipe/claude.md`). */
export const ID_CHEF = 'claude'
const FORMAT_IDENTIFIANT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Le nom d'une connaissance devient un nom de fichier : même forme qu'un identifiant. */
export function estNomDeConnaissance(nom: string): boolean {
  return FORMAT_IDENTIFIANT.test(nom)
}

/** Nom d'une skill : `nom` ou `plugin:nom`. */
const FORMAT_SKILL = /^[A-Za-z0-9][\w.-]*(?::[A-Za-z0-9][\w.-]*)?$/

export function estNomDeSkill(nom: string): boolean {
  return FORMAT_SKILL.test(nom)
}

/** « Léa », « lea » et « LEA » sont le même prénom : un `@Lea` tapé vite ne doit pas hésiter. */
function memePrenom(a: string, b: string): boolean {
  return a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0
}

/** Retire les espaces autour des textes saisis, avant validation et enregistrement. Les
 *  avertissements reçus avec la fiche sont ceux de sa lecture précédente : ils ne la suivent pas. */
export function normaliserAgent(saisie: Agent): Agent {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- retiré de la saisie
  const { avertissements, ...agent } = saisie
  return {
    ...agent,
    id: agent.id.trim(),
    nom: agent.nom.trim(),
    role: agent.role.trim(),
    description: agent.description.trim(),
    consignes: agent.consignes.trim()
  }
}

/** Ce qui empêche d'enregistrer l'agent dans cette équipe, en une phrase ; `null` s'il est valable. */
export function erreurAgent(agent: Agent, equipe: Agent[]): string | null {
  if (!FORMAT_IDENTIFIANT.test(agent.id)) {
    return `L'identifiant « ${agent.id} » ne doit contenir que des minuscules, des chiffres et des tirets.`
  }
  if (agent.nom === '') return 'Le prénom est obligatoire.'
  if (/\s/.test(agent.nom)) {
    return `Le prénom « ${agent.nom} » ne doit pas contenir d'espace : il sert à l'interpeller avec @Prénom.`
  }
  const autres = equipe.filter((membre) => membre.id !== agent.id)
  if (autres.some((membre) => memePrenom(membre.nom, agent.nom))) {
    return `Le prénom « ${agent.nom} » est déjà pris dans l'équipe.`
  }
  if (agent.role === '') return 'Le rôle est obligatoire.'
  if (agent.description === '') {
    return "La description est obligatoire : elle dit au chef d'équipe quand faire appel à cet agent."
  }
  if (!MODELES_AGENT.includes(agent.modele)) {
    return `Le modèle « ${agent.modele} » n'est pas proposé ; choisir ${MODELES_AGENT.join(' ou ')}.`
  }
  if (!EFFORTS_AGENT.includes(agent.effort)) {
    return `L'effort « ${agent.effort} » n'existe pas ; choisir ${EFFORTS_AGENT.join(', ')}.`
  }
  if (!TEINTES_AGENT.includes(agent.teinte)) return `La teinte « ${agent.teinte} » n'existe pas.`
  const skillRefusee = agent.skills.find((nom) => !estNomDeSkill(nom))
  if (skillRefusee !== undefined) {
    return `La skill « ${skillRefusee} » n'a pas la forme « nom » ou « plugin:nom ».`
  }
  const nomRefuse = agent.connaissances.find((nom) => !estNomDeConnaissance(nom))
  if (nomRefuse !== undefined) {
    return `La connaissance « ${nomRefuse} » ne doit contenir que des minuscules, des chiffres et des tirets.`
  }

  const actuel = equipe.find((membre) => membre.id === agent.id)
  if (actuel?.estChef && !agent.estChef) {
    return `${actuel.nom} est le chef d'équipe : il ne peut pas être destitué.`
  }
  const autreChef = autres.find((membre) => membre.estChef)
  if (agent.estChef && autreChef) {
    return `${autreChef.nom} est déjà le chef d'équipe : il ne peut y en avoir qu'un.`
  }
  // Le chef garde `confier_mission` et `creer_agent` : en lecture seule, il ferait écrire par
  // délégation. Le test porte aussi sur l'identifiant `claude`, celui du chef de l'équipe de départ.
  if (agent.lectureSeule && (agent.estChef || agent.id === ID_CHEF)) {
    return `${agent.nom} est le chef d'équipe : il ne peut pas être en lecture seule, car il confie des missions et crée des agents, donc il ferait écrire par délégation.`
  }
  return null
}

/** Ce qui empêche de supprimer l'agent, en une phrase ; `null` si la suppression est possible. */
export function erreurSuppression(agentId: string, equipe: Agent[]): string | null {
  const agent = equipe.find((membre) => membre.id === agentId)
  if (!agent) return "Cet agent n'existe pas dans l'équipe."
  if (agent.estChef) return `${agent.nom} est le chef d'équipe : il ne peut pas être supprimé.`
  return null
}
