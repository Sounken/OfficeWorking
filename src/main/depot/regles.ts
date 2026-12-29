import { BRANCHE_MAX, type FichierACommiter, type StatutFichier } from '@shared/contrat'

// Règles des actions Git de l'utilisateur (`depot.ts`) : noms de branche, choix des fichiers,
// lecture des statuts et mise au propre de ce que Git répond. Fonctions pures.

/** Toujours traitées comme principales, même quand `origin/HEAD` en vise une autre. */
const PRINCIPALES_D_USAGE = ['main', 'master']

/** Windows ne distingue pas `Main` de `main` : la comparaison non plus. */
export function estBranchePrincipale(branche: string, principale: string): boolean {
  const nom = branche.toLowerCase()
  return nom === principale.toLowerCase() || PRINCIPALES_D_USAGE.includes(nom)
}

/** Pourquoi ce nom de branche est refusé, en une phrase ; `null` s'il convient. Plus strict que Git :
 *  lettres, chiffres, `.`, `_`, `-` et `/` seulement, jamais de `-` en tête (Git y lirait une
 *  option). */
export function refusNomDeBranche(nom: string, principale: string): string | null {
  if (nom === '') return 'Le nom de la branche est obligatoire.'
  if (nom.length > BRANCHE_MAX) return `Le nom de la branche dépasse ${BRANCHE_MAX} caractères.`
  if (!/^[\p{L}\p{N}._/-]+$/u.test(nom)) {
    return 'Le nom de la branche ne peut contenir que des lettres, des chiffres et les signes « . », « _ », « - » et « / », sans espace.'
  }
  if (nom.startsWith('-')) return 'Le nom de la branche ne peut pas commencer par « - ».'
  const malForme = nom
    .split('/')
    .some((s) => s === '' || s.startsWith('.') || s.endsWith('.') || /\.lock$/i.test(s))
  if (malForme || nom.includes('..') || nom.toUpperCase() === 'HEAD') {
    return `Git n'accepte pas « ${nom} » comme nom de branche.`
  }
  if (estBranchePrincipale(nom, principale)) {
    return `« ${nom} » est le nom d'une branche principale : choisissez-en un autre.`
  }
  return null
}

const STATUTS: Record<string, StatutFichier> = { A: 'ajoute', D: 'supprime', R: 'renomme' }

/** Les fichiers non commités : la sortie de `git diff --name-status -z -M HEAD`, puis les nouveaux
 *  fichiers que Git ne suit pas. */
export function lireFichiers(
  nomsEtStatuts: string,
  nonSuivis: readonly string[]
): FichierACommiter[] {
  const morceaux = nomsEtStatuts.split('\0')
  const fichiers: FichierACommiter[] = []
  for (let i = 0; i + 1 < morceaux.length;) {
    const lettre = morceaux[i++][0]
    const premier = morceaux[i++]
    // Un renommage (ou une copie) est suivi de ses deux chemins, l'ancien d'abord.
    const second = lettre === 'R' || lettre === 'C' ? morceaux[i++] : undefined
    fichiers.push({
      chemin: second ?? premier,
      ancienChemin: lettre === 'R' ? premier : null,
      statut: STATUTS[lettre] ?? 'modifie',
      nonSuivi: false
    })
  }
  const connus = new Set(fichiers.map((fichier) => fichier.chemin))
  for (const chemin of nonSuivis) {
    if (connus.has(chemin)) continue
    fichiers.push({ chemin, ancienChemin: null, statut: 'ajoute', nonSuivi: true })
  }
  return fichiers
}

const PATHSPEC = ':(top,literal)'

/** Les chemins tels que Git les reçoit, après `--` : pris à la lettre, sans joker. L'option globale
 *  `--literal-pathspecs` ferait de même, mais les hooks en hériteraient, et leurs `*.ts` ne
 *  trouveraient plus rien. */
export function enPathspecs(chemins: readonly string[]): string[] {
  return ['--', ...chemins.map((chemin) => `${PATHSPEC}${chemin}`)]
}

/** Windows limite la ligne de commande à 32 767 caractères ; il faut y loger aussi le message. */
const CHEMINS_LONGUEUR_MAX = 20_000

export type ChoixDeFichiers =
  { accepte: true; chemins: string[]; nonSuivis: string[] } | { accepte: false; message: string }

/** Les chemins à passer à Git pour les fichiers choisis dans l'écran : chacun doit être l'un des
 *  fichiers non commités de la copie. Un renommage emporte son ancien chemin. */
export function choisirFichiers(
  choisis: readonly string[],
  fichiers: readonly FichierACommiter[]
): ChoixDeFichiers {
  if (choisis.length === 0) {
    return { accepte: false, message: 'Choisissez au moins un fichier à commiter.' }
  }
  const connus = new Map(fichiers.map((fichier) => [fichier.chemin, fichier]))
  const chemins = new Set<string>()
  const nonSuivis: string[] = []
  for (const chemin of new Set(choisis)) {
    const fichier = connus.get(chemin)
    if (!fichier) {
      return { accepte: false, message: `« ${chemin} » n'a plus de modification à commiter.` }
    }
    if (fichier.ancienChemin !== null) chemins.add(fichier.ancienChemin)
    chemins.add(chemin)
    if (fichier.nonSuivi) nonSuivis.push(chemin)
  }
  if (enPathspecs([...chemins]).join(' ').length > CHEMINS_LONGUEUR_MAX) {
    return {
      accepte: false,
      message: 'Trop de fichiers pour un seul commit : choisissez-en moins à la fois.'
    }
  }
  return { accepte: true, chemins: [...chemins], nonSuivis }
}

const DETAIL_MAX = 4_000
const SEQUENCES_DE_TERMINAL =
  // eslint-disable-next-line no-control-regex
  /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)?)/g

/** Ce que Git ou un hook a répondu, lisible dans l'écran : sans couleurs de terminal, sans
 *  l'identifiant qu'une adresse distante peut porter (`https://jeton@hote/…`), la fin gardée. */
export function nettoyerSortie(brute: string): string | null {
  const nette = brute
    .replace(SEQUENCES_DE_TERMINAL, '')
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^/\s'"]*@/gi, '$1')
    .split(/\r?\n/)
    // Une ligne de progression se réécrit par des retours chariot : seule sa fin compte.
    .map((ligne) => ligne.slice(ligne.lastIndexOf('\r') + 1).trimEnd())
    .join('\n')
    .trim()
  if (nette === '') return null
  return nette.length > DETAIL_MAX ? `…${nette.slice(-DETAIL_MAX)}` : nette
}
