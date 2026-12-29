import { win32 } from 'path'
import type { AppelOutil } from './regles'
import { echapper } from './textes-chemins'

// Protections reprises des hooks du poste de Damien (garde-fous de sa configuration Claude Code),
// pour qu'un poste qui ne les a pas les ait quand même dans l'application. Commandes Bash et
// PowerShell seulement :
//   - secret probable dans ce que `git commit` ou `git push` envoie : refus ;
//   - écriture vers une base protégée : refus, seule la lecture y part. Les noms de ces bases
//     sont propres au lieu de travail : ils viennent d'une liste locale (`garde-fous.json` du
//     dossier de données, hors du dépôt), vide par défaut.
// Ne sont pas repris : push forcé et `reset --hard` (déjà demandés par `regles.ts`), commit sur la
// branche principale et ligne de co-auteur (habitudes de travail, pas des protections).
//
// Refus net, sans demande d'accord : en mode automatique, une demande partirait sans question.
// Un contrôle qui n'a pas pu s'exécuter n'est pas un succès : la commande est refusée.
// C'est un filet, pas une frontière : il lit le texte d'une commande et les fichiers qu'elle
// nomme, pas ce que Git ou un script fera. La logique est pure ; ce qui lit le disque et lance
// Git est passé en paramètre (`AccesGardeFous`, `garde-fous-acces.ts`).

// ---------- Liste locale ----------

export interface GardeFousLocaux {
  /** Noms des bases (ou des logiciels qui les portent) où seule la lecture part. */
  basesProtegees: string[]
  /** Hôtes où le navigateur d'un agent ne va pas, sous-domaines compris (`navigateur/interdits.ts`). */
  sitesInterdits: string[]
}

export type LectureGardeFous = { ok: true; valeur: GardeFousLocaux } | { ok: false; erreur: string }

export const NOM_FICHIER_GARDE_FOUS = 'garde-fous.json'
export const SANS_GARDE_FOU_LOCAL: LectureGardeFous = {
  ok: true,
  valeur: { basesProtegees: [], sitesInterdits: [] }
}

const CLES_PERMISES = new Set(['basesProtegees', 'sitesInterdits', 'commentaire'])
/** Un nom trop court se retrouverait dans n'importe quelle commande. */
const LONGUEUR_MIN_NOM = 3
const LONGUEUR_MAX_NOM = 100
/** Un hôte seul : ni `https://`, ni port, ni chemin. */
const HOTE = /^[\w-]+(?:\.[\w-]+)*$/

/** Lit le contenu JSON de la liste locale. Une clé inconnue est une erreur : une faute de frappe
 *  ne doit pas désactiver la protection sans que personne le voie. */
export function validerGardeFousLocaux(brut: unknown): LectureGardeFous {
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) {
    return { ok: false, erreur: 'le fichier doit contenir un objet JSON' }
  }
  const inconnue = Object.keys(brut).find((cle) => !CLES_PERMISES.has(cle))
  if (inconnue !== undefined) return { ok: false, erreur: `clé inconnue « ${inconnue} »` }
  const { basesProtegees = [], sitesInterdits = [] } = brut as Record<string, unknown>
  if (!Array.isArray(basesProtegees)) {
    return { ok: false, erreur: '« basesProtegees » doit être une liste de noms' }
  }
  const noms: string[] = []
  for (const nom of basesProtegees) {
    const propre = typeof nom === 'string' ? nom.trim() : ''
    if (propre.length < LONGUEUR_MIN_NOM || propre.length > LONGUEUR_MAX_NOM) {
      return {
        ok: false,
        erreur: `chaque nom de « basesProtegees » doit faire de ${LONGUEUR_MIN_NOM} à ${LONGUEUR_MAX_NOM} caractères (${JSON.stringify(nom)})`
      }
    }
    noms.push(propre)
  }
  if (!Array.isArray(sitesInterdits)) {
    return { ok: false, erreur: '« sitesInterdits » doit être une liste de sites' }
  }
  const sites: string[] = []
  for (const site of sitesInterdits) {
    const propre = typeof site === 'string' ? site.trim().toLowerCase() : ''
    if (!HOTE.test(propre)) {
      return {
        ok: false,
        erreur: `chaque site de « sitesInterdits » est un nom d'hôte seul, sans « https:// », port ni chemin (${JSON.stringify(site)})`
      }
    }
    sites.push(propre)
  }
  return { ok: true, valeur: { basesProtegees: noms, sitesInterdits: sites } }
}

// ---------- Accès au disque et à Git ----------

export const TROP_GROS = 'trop_gros'
/** Fichier dont l'encodage n'a pas été reconnu : son texte n'a pas pu être contrôlé. */
export const ILLISIBLE = 'illisible'

export interface FichierNonSuivi {
  /** Chemin relatif au dépôt, tel que Git le donne. */
  fichier: string
  /** `null` : fichier sensible par son nom (non lu), binaire, illisible ou trop gros. */
  contenu: string | null
}

/** Un plafond de lecture est atteint : le contrôle refuse plutôt que de lire sans fin. Son
 *  message est montré tel quel à l'agent. */
export class LimiteDepassee extends Error {}

export interface AccesGardeFous {
  /** Diff unifié de ce qui partira au commit : l'index et toutes les modifications suivies. */
  diffDuCommit(dossier: string): Promise<string>
  /** Fichiers que Git ne suit pas et n'ignore pas. Lève `LimiteDepassee` au-delà du plafond. */
  fichiersNonSuivis(dossier: string): Promise<FichierNonSuivi[]>
  /** Diff unifié des commits locaux (branches, étiquettes, HEAD) absents de tout dépôt distant. */
  diffDuPush(dossier: string): Promise<string>
  /** Contenu d'un fichier ; `null` s'il n'existe pas ou n'est pas un fichier. */
  lireFichier(chemin: string): Promise<string | null | typeof TROP_GROS | typeof ILLISIBLE>
}

// ---------- Encodage des fichiers lus ----------

/** Texte d'un fichier, d'après son BOM (UTF-8, UTF-16 LE ou BE : l'enregistrement « Unicode »
 *  de SSMS est en UTF-16 LE) ; sans BOM, UTF-8, sinon Windows-1252 lu en latin1 (les mots SQL
 *  restent à leur place), sinon UTF-16 reconnu à ses octets nuls. Un texte qui garde des octets
 *  nuls (binaire, UTF-32…) est `ILLISIBLE`. */
export function decoderTexte(octets: Buffer): string | typeof ILLISIBLE {
  const sansNul = (texte: string): string | typeof ILLISIBLE =>
    texte.includes('\0') ? ILLISIBLE : texte
  const utf16be = (b: Buffer): string =>
    Buffer.from(b.subarray(0, b.length - (b.length % 2)))
      .swap16()
      .toString('utf16le')
  if (octets[0] === 0xef && octets[1] === 0xbb && octets[2] === 0xbf) {
    return sansNul(octets.subarray(3).toString('utf8'))
  }
  if (octets[0] === 0xff && octets[1] === 0xfe)
    return sansNul(octets.subarray(2).toString('utf16le'))
  if (octets[0] === 0xfe && octets[1] === 0xff) return sansNul(utf16be(octets.subarray(2)))
  if (!octets.includes(0)) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(octets)
    } catch {
      // Repli réel : pas de l'UTF-8, lu en latin1 (Windows-1252 garde l'ASCII à sa place).
      return octets.toString('latin1')
    }
  }
  // UTF-16 sans BOM : les octets nuls tombent tous du même côté de chaque paire.
  let nulsPairs = 0
  let nulsImpairs = 0
  for (let i = 0; i < octets.length; i++) {
    if (octets[i] !== 0) continue
    if (i % 2 === 0) nulsPairs++
    else nulsImpairs++
  }
  const paires = Math.floor(octets.length / 2)
  if (nulsImpairs * 2 >= paires && nulsPairs * 10 < nulsImpairs) {
    return sansNul(octets.toString('utf16le'))
  }
  if (nulsPairs * 2 >= paires && nulsImpairs * 10 < nulsPairs) return sansNul(utf16be(octets))
  return ILLISIBLE
}

// ---------- Point d'entrée ----------

/** Motif du refus, ou `null` : l'appel est permis. Ne lève jamais d'exception : un contrôle en
 *  panne refuse. */
export async function refusGardeFous(
  appel: AppelOutil,
  gardeFous: LectureGardeFous,
  dossierCourant: string,
  acces: AccesGardeFous
): Promise<string | null> {
  if (appel.outil !== 'Bash' && appel.outil !== 'PowerShell') return null
  const commande = appel.entree.command
  if (typeof commande !== 'string') return null
  if (!gardeFous.ok) {
    return `La liste locale des garde-fous (${NOM_FICHIER_GARDE_FOUS}, dossier de données de l'application) est illisible : ${gardeFous.erreur}. Tant qu'elle ne l'est pas, aucune commande ne part. L'utilisateur doit corriger ce fichier.`
  }
  try {
    const base = await refusBaseProtegee(
      commande,
      gardeFous.valeur.basesProtegees,
      dossierCourant,
      acces
    )
    if (base) return base
    return RE_GIT.test(commande) ? await refusSecrets(commande, dossierCourant, acces) : null
  } catch (erreur) {
    return `Le contrôle des garde-fous a échoué (${premiereLigne(erreur)}). Un contrôle non exécuté n'est pas un succès : commande refusée.`
  }
}

function premiereLigne(erreur: unknown): string {
  return String(erreur instanceof Error ? erreur.message : erreur).split('\n')[0]
}

// ---------- Chemins écrits dans une commande ----------

/** Retire les guillemets ; `/c/Projets/x` (Git Bash) devient `C:/Projets/x`. */
export function cheminDepuisArgument(brut: string): string {
  const sansGuillemets = brut.replace(/^["']|["']$/g, '')
  return sansGuillemets.replace(
    /^\/([a-zA-Z])\//,
    (_, lecteur: string) => `${lecteur.toUpperCase()}:/`
  )
}

const RE_CD =
  /(?:^|[;&|(]\s*)(?:cd|Set-Location|sl|pushd)\s+(?:-Path\s+)?("[^"]*"|'[^']*'|[^\s;&|)]+)/gi

/** Dossiers où les `cd` du texte mènent, dans l'ordre, chacun résolu depuis `dossierCourant`. */
export function dossiersDesCd(texte: string, dossierCourant: string): string[] {
  return [...texte.matchAll(RE_CD)].map((m) =>
    win32.resolve(dossierCourant, cheminDepuisArgument(m[1]))
  )
}

// ---------- Secrets dans un commit ou un push ----------

/** Le programme `git` : `git`, `git.exe`, `"git"`, `C:\…\git.exe`, `git-commit`. Pas `.git`,
 *  `--git-dir`, `github` ni le dossier `Git\` d'un chemin. */
const PROGRAMME_GIT = String.raw`(?<![\w.-])git(?:\.exe)?(?![\w.\\/])`
const RE_GIT = new RegExp(PROGRAMME_GIT, 'i')
/** Le programme, ses guillemets et ses options globales (`-C x`, `-c clé=valeur`, `-P`…). */
const RE_APPEL_GIT = new RegExp(
  String.raw`^${PROGRAMME_GIT}["']?(?:\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|[^\s;&|)]+)|--[\w-]+(?:=\S+)?|-[A-Za-z]))*`,
  'i'
)
// Dès que `git` et l'un de ces mots se trouvent dans la commande, le contrôle a lieu, quelle que
// soit la façon dont l'appel est écrit : mieux vaut un contrôle de trop qu'un commit manqué.
const RE_MOT_COMMIT = /\bcommit\b/i
const RE_MOT_PUSH = /\bpush\b/i
const RE_MOT_AJOUT = /\badd\b/i
/** Un alias peut cacher un commit ou un push : `git -c alias.ci=commit ci`, `git config alias.…`. */
const RE_ALIAS = /(?:-c\s*["']?|--config-env[=\s]+["']?|\bconfig\b[^;&|\n]*?\s["']?)alias\./i
/** Le dépôt désigné autrement que par `-C` ou `cd` : le contrôle ne saurait pas où regarder. */
const RE_DEPOT_DESIGNE =
  /--git-dir\b|--work-tree\b|\bGIT_(?:DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)\b/i
/** Chaque contrôle lance Git : une commande ne doit pas pouvoir en demander sans fin. */
export const MAX_CONTROLES_GIT = 6

interface MotifSecret {
  nom: string
  re: RegExp
  /** Motif générique : sa valeur est comparée aux valeurs d'exemple. */
  groupe?: number
}

const MOTIFS_SECRETS: readonly MotifSecret[] = [
  { nom: 'clé privée', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/ },
  { nom: 'clé AWS', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { nom: 'jeton GitHub', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,})\b/ },
  { nom: 'clé Anthropic', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { nom: 'clé OpenAI', re: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}/ },
  { nom: 'jeton Figma', re: /\bfigd_[A-Za-z0-9_-]{20,}/ },
  { nom: 'jeton Slack', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  // Valeur littérale entre guillemets affectée à une clé sensible.
  {
    nom: 'mot de passe',
    re: /\b(?:password|passwd|pwd|mot_?de_?passe|secret|api_?key|token)\w*["']?\s*[:=]\s*["']([^"'\s]{4,})["']/i,
    groupe: 1
  },
  // Mot de passe dans une chaîne de connexion. Un argument nommé qui reçoit une variable, suivi
  // d'une virgule ou d'une parenthèse puis d'un blanc ou de la fin de ligne, n'en est pas une.
  {
    nom: 'mot de passe (chaîne de connexion)',
    re: /\b(?:Password|Pwd)\s*=\s*(?![A-Za-z_][\w.]*[,)](?:\s|$))([^;"'\s]{4,})/i,
    groupe: 1
  }
]

/** Valeur d'exemple, référence à une variable ou numéro de version : pas un secret. */
const RE_FACTICE =
  /^\\?(?:<.*|\$\{.*\}|\$env:.*|\$\w+|%\w+%|\{\{.*\}\}|\{\w+\}|\*+|x+|\.{3}|[\^~]?\d+\.\d+\.\d+(?:-[\w.]+)?|changeme|change_me|votre\w*|your\w*|todo|null|undefined|string|password|motdepasse|exemple|example|test|secret|token)$/i

const RE_FICHIER_SENSIBLE =
  /(?:^|\/)(?:\.env(?:\.[\w.-]+)?|local\.env|\.sqlcreds[^/]*|credentials[^/]*\.json|secrets?\.json|settings\.local\.json|id_(?:rsa|ed25519|ecdsa)|[^/]+\.(?:pfx|p12|pem|key|jks|keystore))$/i
const RE_FICHIER_MODELE = /\.(?:example|exemple|sample|template|modele)$/i

/** Fichier qui, par son nom seul, ne doit pas partir dans un dépôt (`.env`, clé, certificat…). */
export function fichierSensible(chemin: string): boolean {
  const p = chemin.replace(/\\/g, '/')
  return RE_FICHIER_SENSIBLE.test(p) && !RE_FICHIER_MODELE.test(p)
}

export function chercherSecretsDansTexte(texte: string): string[] {
  const trouves: string[] = []
  for (const { nom, re, groupe } of MOTIFS_SECRETS) {
    // Les motifs génériques viennent en dernier : inutiles si un motif précis a parlé.
    if (groupe !== undefined && trouves.length > 0) break
    const m = re.exec(texte)
    if (!m) continue
    if (groupe !== undefined && RE_FACTICE.test(m[groupe] ?? '')) continue
    trouves.push(nom)
  }
  return trouves
}

interface SecretTrouve {
  fichier: string
  nom: string
}

/** Secrets des seules lignes ajoutées d'un diff unifié, avec leur fichier. */
export function chercherSecretsDansDiff(diff: string): SecretTrouve[] {
  const trouves: SecretTrouve[] = []
  let fichier = '?'
  for (const ligne of diff.split(/\r?\n/)) {
    if (ligne.startsWith('+++ ')) {
      // Git met entre guillemets un nom qui a un caractère spécial : `+++ "b/x\ty/.env"`.
      fichier = ligne
        .slice(4)
        .replace(/^"(.*)"$/, '$1')
        .replace(/^b\//, '')
      if (fichier !== '/dev/null' && fichierSensible(fichier)) {
        trouves.push({ fichier, nom: 'fichier sensible' })
      }
      continue
    }
    if (!ligne.startsWith('+')) continue
    for (const nom of chercherSecretsDansTexte(ligne.slice(1))) trouves.push({ fichier, nom })
  }
  return trouves
}

function secretsDesNonSuivis(fichiers: FichierNonSuivi[]): SecretTrouve[] {
  return fichiers.flatMap(({ fichier, contenu }) => {
    if (fichierSensible(fichier)) return [{ fichier, nom: 'fichier sensible' }]
    if (contenu === null) return []
    return chercherSecretsDansTexte(contenu).map((nom) => ({ fichier, nom }))
  })
}

/** Dossier où s'exécute l'appel Git qui commence à `position` : ses `-C x` (cumulés, comme Git
 *  le fait), sinon le dernier `cd x` qui le précède, sinon le dossier courant. */
export function dossierCible(commande: string, dossierCourant: string, position: number): string {
  const avant = dossiersDesCd(commande.slice(0, position), dossierCourant).at(-1) ?? dossierCourant
  const appel = RE_APPEL_GIT.exec(commande.slice(position))?.[0] ?? ''
  const argsC = [...appel.matchAll(/\s-C\s+("[^"]*"|'[^']*'|[^\s;&|)]+)/g)]
  if (argsC.length === 0) return avant
  return argsC.reduce((dossier, m) => win32.resolve(dossier, cheminDepuisArgument(m[1])), avant)
}

/** Dossiers des appels Git de la commande, sans doublon. */
function dossiersDesAppelsGit(commande: string, dossierCourant: string): string[] {
  const dossiers = new Map<string, string>()
  for (const m of commande.matchAll(new RegExp(PROGRAMME_GIT, 'gi'))) {
    const dossier = dossierCible(commande, dossierCourant, m.index ?? 0)
    dossiers.set(dossier.toLowerCase(), dossier)
  }
  return [...dossiers.values()]
}

/** Ce qui part d'un dépôt : un commit (avec ses nouveaux fichiers si `ajout`), un push. */
export interface EnvoiGit {
  commit: boolean
  ajout: boolean
  push: boolean
}

/** Les secrets probables de ce que Git enverrait, un par ligne (« jeton GitHub dans src/a.ts »).
 *  Lève une exception si le contrôle ne peut pas s'exécuter : l'appelant refuse alors l'envoi. Sert
 *  aux commandes des agents et aux boutons de l'utilisateur (`depot/depot.ts`). */
export async function secretsDeLEnvoi(
  dossiers: readonly string[],
  { commit, ajout, push }: EnvoiGit,
  acces: AccesGardeFous
): Promise<string[]> {
  const trouves: SecretTrouve[] = []
  for (const dossier of dossiers) {
    if (commit) {
      trouves.push(...chercherSecretsDansDiff(await acces.diffDuCommit(dossier)))
      if (ajout) trouves.push(...secretsDesNonSuivis(await acces.fichiersNonSuivis(dossier)))
    }
    if (push) trouves.push(...chercherSecretsDansDiff(await acces.diffDuPush(dossier)))
  }
  return [...new Set(trouves.map((t) => `${t.nom} dans ${t.fichier}`))]
}

async function refusSecrets(
  commande: string,
  dossierCourant: string,
  acces: AccesGardeFous
): Promise<string | null> {
  if (RE_ALIAS.test(commande)) {
    return "Alias Git refusé : un alias peut cacher un commit ou un push au contrôle des secrets de l'application. Écrire la commande Git en entier (git commit, git push)."
  }
  const commit = RE_MOT_COMMIT.test(commande)
  const push = RE_MOT_PUSH.test(commande)
  if (!commit && !push) return null
  if (RE_DEPOT_DESIGNE.test(commande)) {
    return 'Commit ou push refusé : le dépôt est désigné par --git-dir, --work-tree ou une variable GIT_…, que le contrôle des secrets ne suit pas. Lancer git depuis le dossier du dépôt, ou avec -C et un chemin écrit en toutes lettres.'
  }
  // Chaque appel est contrôlé dans son propre dossier : un premier appel leurre ne doit pas
  // détourner le contrôle des suivants.
  const dossiers = dossiersDesAppelsGit(commande, dossierCourant)
  const controles = dossiers.length * (Number(commit) + Number(push))
  if (controles > MAX_CONTROLES_GIT) {
    return `Commit ou push refusé : la commande demanderait ${controles} contrôles de secrets (plafond ${MAX_CONTROLES_GIT}, un par dépôt visé). Découper la commande, un dépôt à la fois.`
  }
  // `git add … && git commit` n'a pas encore indexé ses fichiers quand le contrôle passe : on
  // prend l'index et toutes les modifications suivies, et les nouveaux fichiers si la commande
  // en ajoute.
  const ajout = commit && RE_MOT_AJOUT.test(commande)
  let trouves: string[]
  try {
    trouves = await secretsDeLEnvoi(dossiers, { commit, ajout, push }, acces)
  } catch (erreur) {
    if (erreur instanceof LimiteDepassee) {
      return `${erreur.message} Le contrôle des secrets n'a pas pu tout lire : commit refusé. Ignorer ces fichiers (.gitignore) ou les ajouter par lots.`
    }
    return `Le contrôle des secrets avant ce commit ou ce push n'a pas pu s'exécuter (${premiereLigne(erreur)}). Un contrôle non exécuté n'est pas un succès : commande refusée. Lancer git depuis le dossier du dépôt (ou avec -C et un chemin écrit en toutes lettres) ; si cela ne suffit pas, l'utilisateur le fait lui-même.`
  }
  if (trouves.length === 0) return null
  return `Secret probable : ${trouves.slice(0, 8).join(' ; ')}. Commit ou push refusé. Sortir le secret du code (fichier local ignoré par Git) ; si c'est un faux positif, remplacer la valeur par un exemple.`
}

// ---------- Bases protégées ----------

interface BaseProtegee {
  nom: string
  re: RegExp
}

interface Cible {
  base: string
  preuve: string
}

/** `Produit B` reconnaît aussi `produit_b`, `produit-b` et `produitb`. */
export function motifDuNom(nom: string): string {
  return nom
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map(echapper)
    .join('[\\s_-]?')
}

const VALEUR = String.raw`("[^"]*"|'[^']*'|[^\s"';|&)]+)`

/** Où une commande, un script ou une requête dit à quelle base il se connecte. */
const DESIGNATEURS: readonly RegExp[] = [
  // Options longues de PowerShell et des scripts : -ServerInstance x, -Database y, -Base z.
  new RegExp(
    String.raw`(?:^|\s)-(?:Source|ServerInstance|SqlInstance|Server|Database|Base|Dsn|HostName)\s*[:=]?\s*` +
      VALEUR,
    'gi'
  ),
  // Options courtes de sqlcmd, osql, bcp et isql : -S serveur, -d base, -D source de données.
  new RegExp(String.raw`(?:^|\s)-[SdD]\s*` + VALEUR, 'g'),
  // Chaîne de connexion : serveur et base désignés par leur clé.
  /\b(?:Server|Data Source|Addr|Address|Network Address|Database|Initial Catalog|DSN|Host)\s*=\s*([^;"'\s]+)/gi,
  // Arguments nommés dans du code : server="…", database: '…'.
  /\b(?:server|host|hostname|database|dsn|db)\s*[:=]\s*["']([^"']+)["']/gi,
  // Configuration nommée : GetConnectionString("X"), ConnectionStrings:X, conf["X.Serveur"].
  /(?:GetConnectionString\s*\(\s*["']|ConnectionStrings(?::|__|\.)|\[["'])([\w.-]+)/g,
  // SQL : USE base, serveur lié.
  /\bUSE\s+\[?([\w$]+)\]?/gi,
  /\bOPEN(?:QUERY|ROWSET|DATASOURCE)\s*\(\s*\[?([\w$.-]+)/gi,
  // SQL : nom qualifié base.schéma.objet ou serveur.base.schéma.objet.
  /\[?([\w$]+)\]?\.\[?[\w$]*\]?\.\[?[\w$]+\]?/g
]

/** Dès qu'une base protégée est visée, tout mot ci-dessous vaut écriture. Volontairement grossier. */
const MOTS_ECRITURE = [
  'INSERT',
  'UPDATE',
  'DELETE',
  'MERGE',
  'TRUNCATE',
  'DROP',
  'ALTER',
  'CREATE',
  'GRANT',
  'REVOKE',
  'DENY',
  'BACKUP',
  'RESTORE',
  'INTO',
  'BULK',
  'DBCC',
  'KILL',
  'SHUTDOWN',
  'RECONFIGURE',
  'WRITETEXT',
  'UPDATETEXT'
]
/** EXEC lance une procédure ou du SQL dynamique ; `curseur.execute(…)` est l'appel ordinaire
 *  d'un pilote, et c'est la requête qu'il porte qui est contrôlée. */
const EXEC_SQL = String.raw`(?<![.\w])EXEC(?:UTE)?\b`
const RE_MOT_ECRITURE = new RegExp(
  String.raw`\b(?:${MOTS_ECRITURE.join('|')})\b|${EXEC_SQL}|\b[sx]p_\w+`,
  'i'
)

/** Dans un script (Python, PowerShell, JavaScript…), les mêmes mots sont du code ordinaire : on
 *  y cherche la forme d'une instruction SQL d'écriture. */
const INSTRUCTIONS_ECRITURE: readonly RegExp[] = [
  /\bINSERT\s+INTO\b/i,
  /\bBULK\s+INSERT\b/i,
  /\bUPDATE\s+[\w[\].#@$]+\s+SET\b/i,
  /\bDELETE\s+(?:TOP\s*\(\s*\d+\s*\)\s+)?FROM\b/i,
  /\bMERGE\s+(?:INTO\s+)?[\w[\].$]+\s+(?:AS\s+\w+\s+)?USING\b/i,
  /\bTRUNCATE\s+TABLE\b/i,
  /\b(?:CREATE|ALTER|DROP)\s+(?:OR\s+ALTER\s+)?(?:(?:UNIQUE|CLUSTERED|NONCLUSTERED)\s+)*(?:TABLE|VIEW|PROC|PROCEDURE|FUNCTION|TRIGGER|INDEX|SCHEMA|DATABASE|LOGIN|USER|ROLE|SEQUENCE|SYNONYM|TYPE)\b/i,
  new RegExp(EXEC_SQL + String.raw`\s+\[?(?:[sx]p_|dbo\]?\.)`, 'i'),
  /\bSELECT\b[^;]*?\bINTO\s+(?![#@])[\w[]/i,
  /\b(?:GRANT|REVOKE|DENY)\s+[\w\s,]+?\s+(?:ON|TO|FROM)\b/i,
  /\b(?:BACKUP|RESTORE)\s+(?:DATABASE|LOG)\b/i
]

const EXTENSIONS_EXECUTEES = 'sql|ps1|py|mjs|cjs|js|ts|csx|sh|bat|cmd'
const RE_FICHIER_EXECUTE = new RegExp(
  `("[^"]+\\.(?:${EXTENSIONS_EXECUTEES})"|'[^']+\\.(?:${EXTENSIONS_EXECUTEES})'|[^\\s"'|;&<>()=]+\\.(?:${EXTENSIONS_EXECUTEES}))(?=$|[\\s"'|;&<>)])`,
  'gi'
)

/** Retire d'un script SQL ses commentaires et ses chaînes : ni l'un ni l'autre ne s'exécute. */
export function sqlSansCommentairesNiChaines(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\r\n]*/g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
}

function basesDe(noms: readonly string[]): BaseProtegee[] {
  return noms.map((nom) => ({ nom, re: new RegExp(motifDuNom(nom), 'i') }))
}

function baseDe(valeur: string, bases: readonly BaseProtegee[]): string | null {
  return bases.find((b) => b.re.test(valeur))?.nom ?? null
}

/** Bases protégées désignées comme cible de connexion dans `texte`. */
function ciblesProtegees(texte: string, bases: readonly BaseProtegee[]): Cible[] {
  const cibles: Cible[] = []
  for (const re of DESIGNATEURS) {
    for (const m of texte.matchAll(re)) {
      const base = baseDe(m[1], bases)
      if (base) cibles.push({ base, preuve: m[0].trim().slice(0, 60) })
    }
  }
  return cibles
}

/** Dossier ou fichier qui porte le nom d'une base : `sql/<base>/vue.sql`, `<base>.sql`. */
function baseDuChemin(chemin: string, bases: readonly BaseProtegee[]): string | null {
  const segments = chemin.split(/[\\/]/)
  const nomFichier = (segments.pop() ?? '').replace(/\.\w+$/, '')
  return (
    bases.find((b) =>
      [...segments, nomFichier].some((s) => new RegExp(`^${b.re.source}$`, 'i').test(s))
    )?.nom ?? null
  )
}

export function ecritureSql(texte: string, strict: boolean): string | null {
  if (strict) return RE_MOT_ECRITURE.exec(texte)?.[0] ?? null
  for (const re of INSTRUCTIONS_ECRITURE) {
    const m = re.exec(texte)
    if (m) return m[0].replace(/\s+/g, ' ').slice(0, 40)
  }
  return null
}

/** Script d'entrée de sqlcmd ou osql (`-i a.sql,b.txt`) et d'Invoke-Sqlcmd (`-InputFile x`) :
 *  lu comme du SQL quelle que soit son extension. */
const RE_ENTREE_SQLCMD = new RegExp(String.raw`(?:^|\s)-i\s*` + VALEUR, 'g')
const RE_ENTREE_INVOKE = new RegExp(String.raw`(?:^|\s)-InputFile\s*[:=]?\s*` + VALEUR, 'gi')

interface FichierExecute {
  chemin: string
  nomme: string
  contenu: string | typeof TROP_GROS | typeof ILLISIBLE
  /** Lu comme un script SQL : extension `.sql` ou passé en entrée d'un outil SQL. */
  sql: boolean
}

/** Fichiers que la commande nomme, avec `true` s'ils sont passés comme script SQL. */
function fichiersNommes(commande: string): Map<string, boolean> {
  const nommes = new Map<string, boolean>()
  for (const m of commande.matchAll(RE_FICHIER_EXECUTE)) {
    const nomme = cheminDepuisArgument(m[1])
    nommes.set(nomme, (nommes.get(nomme) ?? false) || /\.sql$/i.test(nomme))
  }
  const entrees = [
    ...[...commande.matchAll(RE_ENTREE_SQLCMD)].flatMap((m) =>
      cheminDepuisArgument(m[1]).split(',')
    ),
    ...[...commande.matchAll(RE_ENTREE_INVOKE)].map((m) => cheminDepuisArgument(m[1]))
  ]
  for (const nomme of entrees) if (nomme.trim()) nommes.set(nomme.trim(), true)
  return nommes
}

/** Fichiers que la commande nomme et qui existent, cherchés depuis le dossier courant et depuis
 *  chaque dossier où la commande se déplace. */
async function fichiersExecutes(
  commande: string,
  dossierCourant: string,
  acces: AccesGardeFous
): Promise<FichierExecute[]> {
  const dossiers = [dossierCourant, ...dossiersDesCd(commande, dossierCourant)]
  const fichiers = new Map<string, FichierExecute>()
  for (const [nomme, sql] of fichiersNommes(commande)) {
    for (const dossier of dossiers) {
      const chemin = win32.resolve(dossier, nomme)
      const deja = fichiers.get(chemin.toLowerCase())
      if (deja) {
        deja.sql ||= sql
        continue
      }
      const contenu = await acces.lireFichier(chemin)
      if (contenu !== null) fichiers.set(chemin.toLowerCase(), { chemin, nomme, contenu, sql })
    }
  }
  return [...fichiers.values()]
}

function refusEcriture(cible: Cible, ecriture: string, ou: string): string {
  return (
    `Écriture refusée : « ${ecriture} » ${ou}, alors que la commande vise ${cible.base} (« ${cible.preuve} »), ` +
    "une base protégée par la liste locale de l'application : seule la lecture (SELECT) y part. " +
    "Ne pas contourner ce refus. Si l'écriture vise une autre base, séparer la lecture de la base protégée et l'écriture en deux commandes."
  )
}

async function refusBaseProtegee(
  commande: string,
  noms: readonly string[],
  dossierCourant: string,
  acces: AccesGardeFous
): Promise<string | null> {
  if (noms.length === 0) return null
  const bases = basesDe(noms)
  try {
    return await deciderBaseProtegee(commande, bases, dossierCourant, acces)
  } catch (erreur) {
    // Le contrôle n'a pas pu s'exécuter : ne passe que ce qui ne nomme aucune base protégée.
    const base = baseDe(commande, bases)
    if (!base) return null
    return `Le contrôle des écritures vers ${base} (base protégée) n'a pas pu s'exécuter (${premiereLigne(erreur)}). Un contrôle non exécuté n'est pas un succès : commande refusée.`
  }
}

async function deciderBaseProtegee(
  commande: string,
  bases: readonly BaseProtegee[],
  dossierCourant: string,
  acces: AccesGardeFous
): Promise<string | null> {
  const cibleCommande = ciblesProtegees(commande, bases)[0] ?? null
  if (cibleCommande) {
    const ecriture = ecritureSql(commande, true)
    if (ecriture) return refusEcriture(cibleCommande, ecriture, 'dans la commande')
  }

  for (const { nomme, contenu, sql: estSql } of await fichiersExecutes(
    commande,
    dossierCourant,
    acces
  )) {
    const baseDuNom = baseDuChemin(nomme, bases)
    if (contenu === TROP_GROS || contenu === ILLISIBLE) {
      if (cibleCommande || baseDuNom) {
        const pourquoi =
          contenu === TROP_GROS
            ? 'est trop gros pour être contrôlé avant exécution'
            : "n'a pas pu être lu comme du texte avant exécution (encodage non reconnu : l'enregistrer en UTF-8 ou en UTF-16 avec BOM)"
        return `Le fichier ${nomme} ${pourquoi} : une écriture vers une base protégée n'est pas exclue. Commande refusée.`
      }
      continue
    }
    const texte = estSql ? sqlSansCommentairesNiChaines(contenu) : contenu
    // Une cible lue dans un fichier ne vaut que pour ce fichier : un script qui cite une base
    // protégée en exemple n'interdit pas la requête qu'on lui passe pour une autre base.
    const cible =
      cibleCommande ??
      ciblesProtegees(texte, bases)[0] ??
      (baseDuNom ? { base: baseDuNom, preuve: nomme.slice(-60) } : null)
    if (!cible) continue
    const ecriture = ecritureSql(texte, estSql)
    if (ecriture) return refusEcriture(cible, ecriture, `dans ${nomme}`)
  }
  return null
}
