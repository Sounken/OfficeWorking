import { hostname } from 'os'
import { lstatSync, readlinkSync, realpathSync } from 'fs'
import { win32 } from 'path'
import type { AppelOutil } from './regles'

// Le dossier de données de l'application (fiches de l'équipe, connexions aux bases, fils,
// réglages) est protégé contre les agents. Ils peuvent le lire (`Read`, `Glob`, `Grep`), pièces
// jointes comprises, sauf le fichier des connexions aux bases. Ils ne peuvent rien y écrire ni
// supprimer : une fiche réécrite ou un réglage changé leur donnerait des droits. Une commande
// (Bash, PowerShell) qui le cite est refusée, car elle peut écrire. Refus net, sans demande
// d'accord. Fonctions pures : le moteur passe les dossiers en paramètre.
// Pour les outils à chemin (`Read`, `Grep`, `Glob`, `Write`, `Edit`, `NotebookEdit`), le chemin est
// aussi comparé sous sa forme réelle (`cheminReel`) : nom court 8.3, préfixe `\\?\`, partage
// `\\localhost\C$`, point final, lien symbolique et jonction y sont ramenés au vrai dossier.
// Limite : un filet, pas une frontière ; un chemin construit à l'exécution, un joker dans une
// commande (`office*`), un nom court ou un lien dans une commande Bash ou PowerShell, un motif
// de `Glob` écrit avec un nom court ou un lien, ou un script lancé par la commande lui échappent.

export interface DossierDeDonnees {
  /** Le dossier de l'application (`app.getPath('userData')`, ou son remplacement). */
  chemin: string
  /** Dossier des données d'application de Windows (`%APPDATA%`). */
  appData: string
  /** Dossier personnel de l'utilisateur. */
  home: string
}

export const REFUS_DOSSIER_DE_DONNEES =
  "Le dossier de données d'OfficeWorking est interdit aux agents en écriture : tu peux le lire, pas le modifier."
export const REFUS_CONNEXIONS =
  "Le fichier des connexions aux bases d'OfficeWorking est interdit aux agents : passe par l'outil de lecture des bases."

/** Le fichier des connexions, dans le dossier de données (`connexions/coffre.ts`). */
const FICHIER_CONNEXIONS = 'donnees/connexions.json'
const MOT_CONNEXIONS = /connexions\.json/
/** Texte qu'un outil d'écriture met dans un fichier : du contenu, pas un chemin. */
const CLES_DE_CONTENU = new Set(['content', 'old_string', 'new_string', 'new_source', 'edits'])
/** Écritures de `%APPDATA%` et du dossier personnel, après `normaliser`. */
const ALIAS_APPDATA = ['%appdata%', '$env:appdata', '$appdata']
const ALIAS_HOME = ['~', '$home', '$env:home', '$env:userprofile', '$userprofile', '%userprofile%']
/** Caractère qui prolonge un nom de dossier : `OfficeWorking-ancien` est un autre dossier. */
const CARACTERE_DE_NOM = '[\\p{L}\\p{N}_-]'
/** Outils qui parcourent un dossier entier : leur point de départ compte autant que leur cible. */
const OUTILS_DE_RECHERCHE = new Set(['Grep', 'Glob'])
/** Outils qui ne font que lire : ils ont le droit de parcourir le dossier de données. */
const OUTILS_DE_LECTURE = new Set(['Read', 'Glob', 'Grep'])
const JOKER = /[*?[{]/
/** Le groupe d'accolades le plus intérieur d'un motif. */
const ACCOLADES = /\{([^{}]*)\}/
const VARIANTES_MAX = 64
/** Un dossier suivi de `..` : les deux s'annulent (`a/b/../c` vaut `a/c`). */
const ALLER_RETOUR = /\/(?!\.\.?(?:\/|\s|$))[^/\s]+\/\.\.(?=\/|\s|$)/

/** `null` : l'appel est permis. Les outils de l'application (`mcp__…`) lisent ce dossier pour
 *  l'agent, par construction. L'appel est jugé tel qu'écrit, puis avec les chemins de ses outils
 *  ramenés à leur forme réelle ; un refus de l'une ou l'autre lecture suffit. */
export function refusDossierDeDonnees(
  appel: AppelOutil,
  dossier: DossierDeDonnees,
  dossierCourant: string
): string | null {
  if (appel.outil.startsWith('mcp__')) return null
  const ecrit = refusSelonLesTextes(appel, dossier, dossierCourant)
  if (ecrit !== null) return ecrit
  const reelle = appelAvecCheminsReels(appel, dossier, dossierCourant)
  if (reelle === null) return null
  const dossierReel = dossierAvecCheminsReels(dossier, dossierCourant)
  // Chaque appel contre chaque dossier : le chemin de l'agent et celui du dossier peuvent être
  // l'un en nom court ou par un lien, l'autre en nom long.
  for (const [a, d] of [
    [reelle, dossier],
    [appel, dossierReel],
    [reelle, dossierReel]
  ] as const) {
    const refus = refusSelonLesTextes(a, d, dossierCourant)
    if (refus !== null) return refus
  }
  return null
}

function refusSelonLesTextes(
  appel: AppelOutil,
  dossier: DossierDeDonnees,
  dossierCourant: string
): string | null {
  const textes = textesDeLEntree(appel.entree)
  if (!OUTILS_DE_LECTURE.has(appel.outil)) {
    const refuse =
      textes.some((texte) => citeLeDossier(texte, dossier)) ||
      chercheDepuisUnParent(appel, dossier, dossierCourant, normaliserChemin(dossier.chemin))
    return refuse ? REFUS_DOSSIER_DE_DONNEES : null
  }
  const fichier = `${normaliserChemin(dossier.chemin)}/${FICHIER_CONNEXIONS}`
  const vise = textes.some(
    (texte) => citeLeDossier(texte, dossier) && MOT_CONNEXIONS.test(normaliser(texte))
  )
  // `Grep` lit le contenu de tout ce qu'il parcourt ; `Glob` ne liste que des noms, il n'est
  // refusé que s'il cherche le fichier.
  const parcourt =
    (appel.outil === 'Grep' || textes.some((texte) => MOT_CONNEXIONS.test(normaliser(texte)))) &&
    chercheDepuisUnParent(appel, dossier, dossierCourant, fichier)
  return vise || parcourt ? REFUS_CONNEXIONS : null
}

/** Les champs de l'entrée d'un outil qui portent un chemin. */
const CLES_DE_CHEMIN = ['file_path', 'path', 'notebook_path']
const OUTILS_A_CHEMIN = new Set(['Read', 'Grep', 'Glob', 'Write', 'Edit', 'NotebookEdit'])
/** Liens suivis au plus : au-delà, on s'arrête (boucle de liens). */
const LIENS_MAX = 16

/** L'appel avec les chemins de ses champs ramenés à leur forme réelle ; `null` si l'outil n'a pas
 *  de chemin ou si rien n'a pu être calculé. Jamais d'exception : un échec laisse la seule
 *  comparaison du texte écrit. */
function appelAvecCheminsReels(
  appel: AppelOutil,
  dossier: DossierDeDonnees,
  dossierCourant: string
): AppelOutil | null {
  if (!OUTILS_A_CHEMIN.has(appel.outil)) return null
  try {
    const entree: Record<string, unknown> = { ...appel.entree }
    let change = false
    for (const cle of CLES_DE_CHEMIN) {
      const valeur = entree[cle]
      if (typeof valeur !== 'string') continue
      const reel = cheminReel(valeur, dossierCourant, dossier.home)
      if (reel !== null) {
        entree[cle] = reel
        change = true
      }
    }
    // Une recherche sans point de départ part du dossier courant, qui peut être un lien.
    if (OUTILS_DE_RECHERCHE.has(appel.outil) && typeof entree.path !== 'string') {
      const reel = cheminReel(dossierCourant, dossierCourant, dossier.home)
      if (reel !== null) {
        entree.path = reel
        change = true
      }
    }
    return change ? { ...appel, entree } : null
  } catch {
    return null
  }
}

function dossierAvecCheminsReels(dossier: DossierDeDonnees, base: string): DossierDeDonnees {
  return {
    chemin: cheminReel(dossier.chemin, base, dossier.home) ?? dossier.chemin,
    appData: cheminReel(dossier.appData, base, dossier.home) ?? dossier.appData,
    home: cheminReel(dossier.home, base, dossier.home) ?? dossier.home
  }
}

/** Retire `\\?\`, `\\.\` et `\\?\UNC\`, et ramène `\\localhost\C$\` (ou `127.0.0.1`, ou le nom de ce
 *  poste) à `C:\`. */
function sansPrefixe(chemin: string): string {
  let lu = chemin.replace(/\//g, '\\').replace(/^\\\\[?.]\\UNC\\/i, '\\\\')
  lu = lu.replace(/^\\\\[?.]\\/, '')
  const hotes = ['localhost', '127\\.0\\.0\\.1', ...nomsDuPoste().map(echapper)]
  return lu.replace(
    new RegExp(`^\\\\\\\\(?:${hotes.join('|')})\\\\([a-zA-Z])\\$(?=\\\\|$)`, 'i'),
    '$1:'
  )
}

function nomsDuPoste(): string[] {
  try {
    const nom = hostname()
    return nom === '' ? [] : [nom]
  } catch {
    return []
  }
}

/** Windows ignore les points et les espaces à la fin d'un nom de dossier ou de fichier :
 *  `OfficeWorking.\\donnees` est `OfficeWorking\\donnees`. */
function sansFinDeNom(chemin: string): string {
  const { root, dir, base } = win32.parse(chemin)
  const segments = [...dir.slice(root.length).split('\\'), base]
    .map((segment) => segment.replace(/[. ]+$/, ''))
    .filter((segment) => segment !== '')
  return root + segments.join('\\')
}

/** Le chemin tel que Windows le trouve : sans préfixe ni partage local, sans point final, noms
 *  courts et liens (symboliques, jonctions) résolus. Un chemin qui n'existe pas encore garde sa
 *  fin : on résout le plus proche dossier existant. `null` au moindre échec. */
export function cheminReel(chemin: string, dossierCourant: string, home: string): string | null {
  try {
    const ecrit = enCheminWindows(chemin, { chemin: '', appData: '', home })
    const propre = sansFinDeNom(win32.resolve(dossierCourant, sansPrefixe(ecrit)))
    return sansPrefixe(resoudre(propre, 0))
  } catch {
    return null
  }
}

function resoudre(chemin: string, liens: number): string {
  try {
    return realpathSync.native(chemin)
  } catch {
    // Le chemin n'existe pas (ou n'est pas lisible) : on résout le dossier au-dessus.
  }
  const parent = win32.dirname(chemin)
  if (parent === chemin) return chemin
  const parentReel = resoudre(parent, liens)
  const ici = win32.join(parentReel, win32.basename(chemin))
  // Un lien qui ne mène nulle part : une écriture créerait sa cible.
  try {
    if (liens < LIENS_MAX && lstatSync(ici).isSymbolicLink()) {
      const cible = sansFinDeNom(win32.resolve(parentReel, sansPrefixe(readlinkSync(ici))))
      return resoudre(cible, liens + 1)
    }
  } catch {
    // Pas de lien : le chemin n'existe simplement pas.
  }
  return ici
}

/** Une recherche lancée depuis un dossier qui contient `cible` la parcourrait : `Grep` à la
 *  racine du disque, `Glob` sur un motif qui part de `C:/Users`. Sans point de départ, la
 *  recherche part du dossier courant. */
function chercheDepuisUnParent(
  appel: AppelOutil,
  dossier: DossierDeDonnees,
  dossierCourant: string,
  cible: string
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
  return departs.some((candidat) => {
    const parent = normaliserChemin(candidat)
    return cible === parent || cible.startsWith(`${parent}/`)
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
