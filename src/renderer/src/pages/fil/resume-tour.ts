import type { Action, LignesChangees } from '@shared/contrat'

// Un tour d'agent se lit d'abord en une phrase, comme dans Raycast Agents (« A lu carte.tsx et
// modifié carte.css ») ; le détail des actions reste à un clic.

const LECTURES = new Set(['Read'])
const RECHERCHES = new Set(['Grep', 'Glob'])
const MODIFICATIONS = new Set(['Edit', 'MultiEdit', 'NotebookEdit', 'Write'])
const COMMANDES = new Set(['Bash', 'PowerShell'])
const WEB = new Set(['WebSearch', 'WebFetch'])
const MISSION = 'mcp__equipe__confier_mission'
/** Outils qui ne disent rien du travail fait : ils n'entrent pas dans la phrase. */
const SANS_PHRASE = new Set(['TodoWrite'])

function nomDuFichier(chemin: string): string {
  return chemin.slice(chemin.lastIndexOf('/') + 1)
}

/** Le chemin cité par le résumé d'une lecture ou d'une modification (« Modifie src/x.ts »). */
function cheminDe(action: Action): string | null {
  const espace = action.resume.indexOf(' ')
  const chemin = espace < 0 ? '' : action.resume.slice(espace + 1).trim()
  return chemin || null
}

function uniques(valeurs: (string | null)[]): string[] {
  return [...new Set(valeurs.filter((valeur): valeur is string => valeur !== null))]
}

/** Les fichiers modifiés ou écrits pendant le tour, dans l'ordre, sans doublon (chemins relatifs
 *  au projet quand le moteur a pu les raccourcir). Refusées ou en erreur, les modifications ne
 *  comptent pas. */
export function fichiersModifies(actions: readonly Action[]): string[] {
  return uniques(
    actions
      .filter((action) => MODIFICATIONS.has(action.outil) && action.etat === 'faite')
      .map(cheminDe)
  )
}

export interface FichierDuTour {
  chemin: string
  /** Lignes changées pendant le tour ; `null` si une des modifications n'en donne pas le compte. */
  lignes: LignesChangees | null
}

function somme(a: LignesChangees, b: LignesChangees): LignesChangees {
  return { ajouts: a.ajouts + b.ajouts, suppressions: a.suppressions + b.suppressions }
}

/** Les fichiers du tour avec leurs lignes changées, modification après modification : une ligne
 *  retouchée deux fois compte deux fois, le diff final est dans le panneau. */
export function changementsDuTour(actions: readonly Action[]): FichierDuTour[] {
  return fichiersModifies(actions).map((chemin) => {
    const siennes = actions.filter(
      (action) =>
        MODIFICATIONS.has(action.outil) && action.etat === 'faite' && cheminDe(action) === chemin
    )
    const lignes = siennes.reduce<LignesChangees | null>(
      (total, { lignes: l }) => (total && l ? somme(total, l) : null),
      { ajouts: 0, suppressions: 0 }
    )
    return { chemin, lignes }
  })
}

/** Total des fichiers dont le compte est connu ; `null` si aucun ne l'est. */
export function totalDuTour(fichiersDuTour: readonly FichierDuTour[]): LignesChangees | null {
  const connus = fichiersDuTour.flatMap(({ lignes }) => (lignes ? [lignes] : []))
  return connus.length > 0 ? connus.reduce(somme) : null
}

/** « EnTeteFil.tsx », « EnTeteFil.tsx et depot.ts », ou « 3 fichiers ». */
function fichiers(chemins: string[]): string {
  if (chemins.length === 1) return nomDuFichier(chemins[0])
  if (chemins.length === 2) return `${nomDuFichier(chemins[0])} et ${nomDuFichier(chemins[1])}`
  return `${chemins.length} fichiers`
}

function fois(n: number, singulier: string, pluriel: string): string {
  return n === 1 ? singulier : `${n} ${pluriel}`
}

function enumerer(parties: string[]): string {
  if (parties.length <= 1) return parties.join('')
  return `${parties.slice(0, -1).join(', ')} et ${parties[parties.length - 1]}`
}

/** La phrase d'un tour fini : « A lu EnTeteFil.tsx, modifié 2 fichiers et lancé npm test ».
 *  `null` si le tour n'a rien fait qui se dise. */
export function phraseDuTour(actions: readonly Action[]): string | null {
  const parties: string[] = []
  const lus = uniques(actions.filter((a) => LECTURES.has(a.outil)).map(cheminDe))
  if (lus.length > 0) parties.push(`lu ${fichiers(lus)}`)

  const recherches = actions.filter((a) => RECHERCHES.has(a.outil)).length
  if (recherches > 0) parties.push(`cherché ${fois(recherches, 'une fois', 'fois')}`)

  const modifies = fichiersModifies(actions)
  if (modifies.length > 0) parties.push(`modifié ${fichiers(modifies)}`)

  const commandes = actions.filter((a) => COMMANDES.has(a.outil))
  if (commandes.length === 1) {
    const entree = commandes[0].commande?.entree.split(/\r?\n/)[0].trim()
    parties.push(entree && entree.length <= 40 ? `lancé ${entree}` : 'lancé une commande')
  } else if (commandes.length > 1) {
    parties.push(`lancé ${commandes.length} commandes`)
  }

  if (actions.some((a) => WEB.has(a.outil))) parties.push('consulté le web')

  const missions = actions.filter((a) => a.outil === MISSION).length
  if (missions > 0) parties.push(`confié ${fois(missions, 'une mission', 'missions')}`)

  const connus = (a: Action): boolean =>
    LECTURES.has(a.outil) ||
    RECHERCHES.has(a.outil) ||
    MODIFICATIONS.has(a.outil) ||
    COMMANDES.has(a.outil) ||
    WEB.has(a.outil) ||
    a.outil === MISSION ||
    SANS_PHRASE.has(a.outil)
  const autres = actions.filter((a) => !connus(a)).length
  const suite = autres > 0 ? fois(autres, 'une autre action', 'autres actions') : null
  if (parties.length === 0)
    return autres > 0 ? (autres === 1 ? 'Une action' : `${autres} actions`) : null
  const phrase = `A ${enumerer(parties)}`
  return suite ? `${phrase} · ${suite}` : phrase
}
