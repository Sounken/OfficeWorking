import {
  EFFORT_PAR_DEFAUT,
  EFFORTS_AGENT,
  MODELES_AGENT,
  TEINTES_AGENT,
  type Agent,
  type EffortAgent,
  type ModeleAgent,
  type TeinteAgent
} from '@shared/contrat'
import { estNomDeSkill } from './validation'

// Une fiche d'agent suit le format des sous-agents de Claude Code : un en-tête entre deux lignes
// « --- », une clé par ligne, puis les consignes en Markdown. `name`, `description` et `model`
// sont les clés de Claude Code ; `prenom`, `role`, `effort`, `teinte`, `chef`, `connaissances`, `skills`
// (noms séparés par des virgules) et `lectureSeule` sont propres à l'application. L'en-tête est un sous-ensemble
// de YAML (une valeur par ligne), lu à la main pour éviter une dépendance ; une clé inconnue
// (`tools`, `color`…) est ignorée.

const DELIMITEUR = '---'
const LIGNE_CLE = /^([A-Za-z_][\w-]*)\s*:(.*)$/
const ECHAPPEMENTS: Record<string, string> = {
  '"': '"',
  '\\': '\\',
  '/': '/',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t'
}

function lireEntreGuillemetsDoubles(valeur: string, fichier: string, cle: string): string {
  if (!/^"(?:[^"\\]|\\.)*"$/.test(valeur)) {
    throw new Error(`La clé « ${cle} » du fichier « ${fichier} » a des guillemets mal fermés.`)
  }
  return valeur.slice(1, -1).replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, code: string) => {
    if (code.startsWith('u') && code.length === 5)
      return String.fromCharCode(parseInt(code.slice(1), 16))
    const caractere = ECHAPPEMENTS[code]
    if (caractere === undefined) {
      throw new Error(
        `La clé « ${cle} » du fichier « ${fichier} » contient l'échappement inconnu « \\${code} ».`
      )
    }
    return caractere
  })
}

function lireValeur(brute: string, fichier: string, cle: string): string {
  const valeur = brute.trim()
  if (valeur.startsWith('"')) return lireEntreGuillemetsDoubles(valeur, fichier, cle)
  if (valeur.startsWith("'")) {
    if (!/^'(?:[^']|'')*'$/.test(valeur)) {
      throw new Error(`La clé « ${cle} » du fichier « ${fichier} » a des guillemets mal fermés.`)
    }
    return valeur.slice(1, -1).replaceAll("''", "'")
  }
  // Comme en YAML, « # » précédé d'une espace ouvre un commentaire dans une valeur sans guillemets.
  const commentaire = valeur.search(/\s#/)
  return (commentaire === -1 ? valeur : valeur.slice(0, commentaire)).trim()
}

function lireEnTete(fichier: string, lignes: string[]): Map<string, string> {
  const cles = new Map<string, string>()
  lignes.forEach((ligne, index) => {
    if (ligne.trim() === '' || ligne.trimStart().startsWith('#')) return
    const correspondance = LIGNE_CLE.exec(ligne)
    if (!correspondance) {
      // + 2 : la première ligne du fichier est le délimiteur, et les lignes se comptent à partir de 1.
      throw new Error(
        `La ligne ${index + 2} du fichier « ${fichier} » n'est pas de la forme « clé: valeur ».`
      )
    }
    const [, cle, brute] = correspondance
    if (cles.has(cle)) {
      throw new Error(`La clé « ${cle} » apparaît deux fois dans le fichier « ${fichier} ».`)
    }
    cles.set(cle, lireValeur(brute, fichier, cle))
  })
  return cles
}

function parmi<T extends string>(
  valeurs: readonly T[],
  valeur: string,
  fichier: string,
  cle: string
): T {
  const trouvee = valeurs.find((possible) => possible === valeur)
  if (trouvee === undefined) {
    throw new Error(
      `La clé « ${cle} » du fichier « ${fichier} » vaut « ${valeur} » ; valeurs possibles : ${valeurs.join(', ')}.`
    )
  }
  return trouvee
}

/** Ce que l'équipe de départ dit d'un agent : une fiche écrite avant une clé le reprend. */
export type RepriseDeDepart = Pick<Agent, 'skills' | 'lectureSeule'>

/** Lit une fiche d'agent ; l'identifiant de l'agent est le nom du fichier, sans `.md`. */
export function lireFiche(
  fichier: string,
  contenu: string,
  /** Les clés `skills` et `lectureSeule` d'une fiche écrite avant elles ; une fiche qui a la clé,
   *  même vide ou fausse, garde la sienne. */
  depart: RepriseDeDepart = { skills: [], lectureSeule: false }
): Agent {
  // Un éditeur Windows peut ajouter une marque d'ordre des octets (U+FEFF) en tête du fichier.
  const sansMarque = contenu.charCodeAt(0) === 0xfeff ? contenu.slice(1) : contenu
  const lignes = sansMarque.replace(/\r\n?/g, '\n').split('\n')
  if (lignes[0]?.trim() !== DELIMITEUR) {
    throw new Error(`Le fichier « ${fichier} » ne commence pas par une ligne « --- ».`)
  }
  const fin = lignes.findIndex((ligne, index) => index > 0 && ligne.trim() === DELIMITEUR)
  if (fin === -1) {
    throw new Error(`L'en-tête du fichier « ${fichier} » n'est pas refermé par une ligne « --- ».`)
  }
  const cles = lireEnTete(fichier, lignes.slice(1, fin))
  const obligatoire = (cle: string): string => {
    const valeur = cles.get(cle)
    if (valeur === undefined || valeur === '') {
      throw new Error(`Le fichier « ${fichier} » n'a pas de valeur pour la clé « ${cle} ».`)
    }
    return valeur
  }

  const id = fichier.replace(/\.md$/i, '')
  const name = obligatoire('name')
  if (name !== id) {
    throw new Error(
      `La clé « name » du fichier « ${fichier} » vaut « ${name} » ; elle doit reprendre le nom du fichier, « ${id} ».`
    )
  }
  // Une fiche écrite avant le réglage de l'effort n'a pas la clé : elle prend l'effort par défaut.
  const effort = cles.get('effort') ?? EFFORT_PAR_DEFAUT
  const chef = cles.get('chef') ?? 'false'
  if (chef !== 'true' && chef !== 'false') {
    throw new Error(`La clé « chef » du fichier « ${fichier} » doit valoir true ou false.`)
  }

  const lectureSeule = cles.get('lectureSeule') ?? String(depart.lectureSeule)
  if (lectureSeule !== 'true' && lectureSeule !== 'false') {
    throw new Error(`La clé « lectureSeule » du fichier « ${fichier} » doit valoir true ou false.`)
  }

  const skills = cles.has('skills') ? listeDeNoms(cles.get('skills')) : depart.skills
  const avertissements = skills
    .filter((nom) => !estNomDeSkill(nom))
    .map(
      (nom) =>
        `La skill « ${nom} » du fichier « ${fichier} » n'a pas la forme « nom » ou « plugin:nom » : Claude Code l'ignorera.`
    )

  return {
    id,
    nom: obligatoire('prenom'),
    role: obligatoire('role'),
    description: obligatoire('description'),
    consignes: lignes
      .slice(fin + 1)
      .join('\n')
      .trim(),
    modele: parmi<ModeleAgent>(MODELES_AGENT, obligatoire('model'), fichier, 'model'),
    effort: parmi<EffortAgent>(EFFORTS_AGENT, effort, fichier, 'effort'),
    teinte: parmi<TeinteAgent>(TEINTES_AGENT, obligatoire('teinte'), fichier, 'teinte'),
    estChef: chef === 'true',
    connaissances: listeDeNoms(cles.get('connaissances')),
    skills,
    lectureSeule: lectureSeule === 'true',
    ...(avertissements.length > 0 ? { avertissements } : {})
  }
}

function listeDeNoms(valeur: string | undefined): string[] {
  return (valeur ?? '')
    .split(',')
    .map((nom) => nom.trim())
    .filter((nom) => nom !== '')
}

/** Vrai si la valeur ne peut pas s'écrire telle quelle sans changer de sens en YAML. */
function demandeDesGuillemets(valeur: string): boolean {
  return (
    valeur === '' ||
    valeur !== valeur.trim() ||
    /^[-?:,[\]{}#&*!|>'"%@`]/.test(valeur) ||
    /:\s|\s#|:$/.test(valeur) ||
    // eslint-disable-next-line no-control-regex -- les caractères de contrôle doivent être échappés
    /[\u0000-\u001f\u007f]/.test(valeur) ||
    /^(?:true|false|yes|no|on|off|null|~)$/i.test(valeur) ||
    /^[-+]?\.?\d/.test(valeur)
  )
}

function ecrireValeur(valeur: string): string {
  // Une chaîne JSON est une chaîne YAML entre guillemets doubles valide.
  return demandeDesGuillemets(valeur) ? JSON.stringify(valeur) : valeur
}

export function ecrireFiche(agent: Agent): string {
  const enTete = [
    `name: ${ecrireValeur(agent.id)}`,
    `description: ${ecrireValeur(agent.description)}`,
    `model: ${agent.modele}`,
    `effort: ${agent.effort}`,
    `prenom: ${ecrireValeur(agent.nom)}`,
    `role: ${ecrireValeur(agent.role)}`,
    `teinte: ${agent.teinte}`,
    ...(agent.estChef ? ['chef: true'] : []),
    ...(agent.connaissances.length > 0
      ? [`connaissances: ${ecrireValeur(agent.connaissances.join(', '))}`]
      : []),
    // Toujours écrite, même vide : c'est ce qui distingue « aucune skill » d'une fiche ancienne.
    `skills: ${ecrireValeur(agent.skills.join(', '))}`,
    // Aussi toujours écrite : une case décochée ne doit pas redevenir cochée par la reprise du départ.
    `lectureSeule: ${agent.lectureSeule}`
  ]
  return `${DELIMITEUR}\n${enTete.join('\n')}\n${DELIMITEUR}\n\n${agent.consignes.trim()}\n`
}
