import { win32 } from 'path'
import type { AppelOutil } from './regles'

// Le dossier de données de l'application (fiches de l'équipe, connexions aux bases, fils,
// réglages) est interdit aux agents, en lecture comme en écriture : une fiche réécrite ou une
// adresse de serveur changée modifierait ce que l'application fait ensuite. Refus net, sans
// demande d'accord. Fonctions pures : le moteur passe les dossiers en paramètre.
// Limite : un filet, pas une frontière ; un chemin construit à l'exécution, un joker dans une
// commande (`office*`), un nom court (`APPDAT~1`), un lien symbolique ou un script lancé par
// la commande lui échappent.

export interface DossierDeDonnees {
  /** Le dossier de l'application (`app.getPath('userData')`, ou son remplacement). */
  chemin: string
  /** Dossier des données d'application de Windows (`%APPDATA%`). */
  appData: string
  /** Dossier personnel de l'utilisateur. */
  home: string
}

export const REFUS_DOSSIER_DE_DONNEES =
  "Le dossier de données d'OfficeWorking est interdit aux agents : continue sans le lire ni le modifier."

/** Texte qu'un outil d'écriture met dans un fichier : du contenu, pas un chemin. */
const CLES_DE_CONTENU = new Set(['content', 'old_string', 'new_string', 'new_source', 'edits'])
/** Écritures de `%APPDATA%` et du dossier personnel, après `normaliser`. */
const ALIAS_APPDATA = ['%appdata%', '$env:appdata', '$appdata']
const ALIAS_HOME = ['~', '$home', '$env:home', '$env:userprofile', '$userprofile', '%userprofile%']
/** Caractère qui prolonge un nom de dossier : `OfficeWorking-ancien` est un autre dossier. */
const CARACTERE_DE_NOM = '[\\p{L}\\p{N}_-]'
/** Outils qui parcourent un dossier entier : leur point de départ compte autant que leur cible. */
const OUTILS_DE_RECHERCHE = new Set(['Grep', 'Glob'])
const JOKER = /[*?[{]/
/** Le groupe d'accolades le plus intérieur d'un motif. */
const ACCOLADES = /\{([^{}]*)\}/
const VARIANTES_MAX = 64
/** Un dossier suivi de `..` : les deux s'annulent (`a/b/../c` vaut `a/c`). */
const ALLER_RETOUR = /\/(?!\.\.?(?:\/|\s|$))[^/\s]+\/\.\.(?=\/|\s|$)/

/** `null` : l'appel ne touche pas au dossier de données. Les outils de l'application
 *  (`mcp__…`) lisent ce dossier pour l'agent, par construction. */
export function refusDossierDeDonnees(
  appel: AppelOutil,
  dossier: DossierDeDonnees,
  dossierCourant: string
): string | null {
  if (appel.outil.startsWith('mcp__')) return null
  const refuse =
    textesDeLEntree(appel.entree).some((texte) => citeLeDossier(texte, dossier)) ||
    chercheDepuisUnParent(appel, dossier, dossierCourant)
  return refuse ? REFUS_DOSSIER_DE_DONNEES : null
}

/** Une recherche lancée depuis un dossier qui contient le dossier de données le parcourrait :
 *  `Grep` à la racine du disque, `Glob` sur un motif qui part de `C:/Users`. Sans point de
 *  départ, la recherche part du dossier courant. */
function chercheDepuisUnParent(
  appel: AppelOutil,
  dossier: DossierDeDonnees,
  dossierCourant: string
): boolean {
  if (!OUTILS_DE_RECHERCHE.has(appel.outil)) return false
  const { path: depart, pattern } = appel.entree
  const racine = win32.resolve(
    dossierCourant,
    enCheminWindows(typeof depart === 'string' ? depart : '.', dossier)
  )
  const departs = [racine]
  // Le motif d'un `Glob` peut porter lui-même un chemin, absolu ou remontant.
  if (appel.outil === 'Glob' && typeof pattern === 'string') {
    const motifs = variantes(pattern)
    // Un motif qu'on ne sait pas situer est traité comme s'il partait d'un dossier parent.
    if (motifs === null || motifs.some(remonteApresUnJoker)) return true
    for (const motif of motifs) {
      departs.push(win32.resolve(racine, enCheminWindows(partieFixe(motif), dossier)))
    }
  }
  const chemin = normaliserChemin(dossier.chemin)
  return departs.some((candidat) => {
    const parent = normaliserChemin(candidat)
    return chemin === parent || chemin.startsWith(`${parent}/`)
  })
}

/** Les motifs que désigne un motif à accolades : `{a,b}/x` vaut `a/x` et `b/x`. `null` au-delà
 *  de `VARIANTES_MAX` : un tel motif n'a rien de courant. */
function variantes(motif: string): string[] | null {
  let motifs = [motif]
  for (;;) {
    const rang = motifs.findIndex((candidat) => ACCOLADES.test(candidat))
    if (rang === -1) return motifs
    const courant = motifs[rang]
    const groupe = ACCOLADES.exec(courant)
    if (!groupe) return motifs
    const choix = groupe[1].split(',')
    // Le plafond se vérifie avant de construire les variantes, pas après.
    if (motifs.length - 1 + choix.length > VARIANTES_MAX) return null
    const avant = courant.slice(0, groupe.index)
    const apres = courant.slice(groupe.index + groupe[0].length)
    motifs = [
      ...motifs.slice(0, rang),
      ...choix.map((variante) => avant + variante + apres),
      ...motifs.slice(rang + 1)
    ]
  }
}

/** Les dossiers d'un motif avant son premier joker : `C:/Users/*.json` donne `C:/Users/`. */
function partieFixe(motif: string): string {
  const fixe = motif.split(JOKER)[0]
  return fixe.slice(0, Math.max(fixe.lastIndexOf('/'), fixe.lastIndexOf('\\')) + 1)
}

/** Après un joker, un `..` mène on ne sait où : le motif ne se situe plus. */
function remonteApresUnJoker(motif: string): boolean {
  const joker = motif.search(JOKER)
  return joker !== -1 && /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(motif.slice(joker))
}

/** `~/x` et `/c/x` (Git Bash) écrits comme Windows les résout. */
function enCheminWindows(chemin: string, dossier: DossierDeDonnees): string {
  if (/^~(?=[\\/]|$)/.test(chemin)) return dossier.home + chemin.slice(1)
  return chemin.replace(/^\/(?:mnt\/)?([a-zA-Z])(?=\/|$)/, '$1:')
}

function textesDeLEntree(valeur: unknown): string[] {
  if (typeof valeur === 'string') return [valeur]
  if (Array.isArray(valeur)) return valeur.flatMap(textesDeLEntree)
  if (typeof valeur !== 'object' || valeur === null) return []
  return Object.entries(valeur)
    .filter(([cle]) => !CLES_DE_CONTENU.has(cle))
    .flatMap(([, v]) => textesDeLEntree(v))
}

/** Vrai si le texte (un chemin ou une commande) désigne le dossier : chemin absolu, quels que
 *  soient la casse et le sens des barres, ou écriture par `%APPDATA%`, `$env:APPDATA`, `~`,
 *  `$HOME`, `/c/…` (Git Bash). */
export function citeLeDossier(texte: string, dossier: DossierDeDonnees): boolean {
  const lu = normaliser(texte)
  const chemin = normaliserChemin(dossier.chemin)
  const appData = normaliserChemin(dossier.appData)
  const home = normaliserChemin(dossier.home)

  const formes = [chemin]
  const lecteur = /^([a-z]):\/(.*)$/.exec(chemin)
  if (lecteur) formes.push(`/${lecteur[1]}/${lecteur[2]}`, `/mnt/${lecteur[1]}/${lecteur[2]}`)
  const depuisAppData = sousChemin(chemin, appData)
  if (depuisAppData) formes.push(...ALIAS_APPDATA.map((alias) => `${alias}/${depuisAppData}`))
  const depuisHome = sousChemin(chemin, home)
  if (depuisHome) {
    formes.push(...ALIAS_HOME.map((alias) => `${alias}/${depuisHome}`))
    // `..\..\Users\x\AppData\Roaming\OfficeWorking` : la fin du chemin suffit quand elle a
    // plusieurs dossiers, assez rare pour ne désigner que lui.
    if (depuisHome.includes('/')) formes.push(depuisHome)
  }
  if (formes.some((forme) => contientLaForme(lu, forme))) return true

  // `Join-Path $env:APPDATA 'OfficeWorking'`, `[IO.Path]::Combine($env:APPDATA, …)`.
  if (!depuisAppData || depuisAppData.includes('/')) return false
  return ALIAS_APPDATA.some((alias) =>
    new RegExp(
      `${echapper(alias)}[\\s,+/]+${echapper(depuisAppData)}(?!${CARACTERE_DE_NOM})`,
      'u'
    ).test(lu)
  )
}

/** Minuscules, barres droites, sans guillemets, caractères d'échappement ni allers-retours :
 *  `${env:APPDATA}` devient `$env:appdata`, `C:\\a\\b\\..\\c` devient `c:/a/c`. */
function normaliser(texte: string): string {
  let lu = texte
    .toLowerCase()
    .replace(/[`'"^‘’‚‛“”„]/g, '')
    .replace(/\$\{([^}]*)\}/g, '$$$1')
    .replace(/\\/g, '/')
    .replace(/\/{2,}/g, '/')
    .replace(/\/\.(?=\/)/g, '')
  while (ALLER_RETOUR.test(lu)) lu = lu.replace(ALLER_RETOUR, '')
  return lu
}

function normaliserChemin(chemin: string): string {
  return normaliser(chemin).replace(/\/+$/, '')
}

/** `dossier` vu depuis `parent` (`appdata/roaming/officeworking`), ou `null` s'il n'y est pas. */
function sousChemin(dossier: string, parent: string): string | null {
  if (parent === '' || !dossier.startsWith(`${parent}/`)) return null
  return dossier.slice(parent.length + 1)
}

/** La forme, sans qu'un nom de dossier la prolonge avant ou après. */
function contientLaForme(texte: string, forme: string): boolean {
  const avant = new RegExp(`^${CARACTERE_DE_NOM}`, 'u').test(forme)
    ? `(?<!${CARACTERE_DE_NOM})`
    : ''
  return new RegExp(`${avant}${echapper(forme)}(?!${CARACTERE_DE_NOM})`, 'u').test(texte)
}

function echapper(texte: string): string {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
