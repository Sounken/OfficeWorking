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
}

export type LectureGardeFous = { ok: true; valeur: GardeFousLocaux } | { ok: false; erreur: string }

export const NOM_FICHIER_GARDE_FOUS = 'garde-fous.json'
export const SANS_GARDE_FOU_LOCAL: LectureGardeFous = { ok: true, valeur: { basesProtegees: [] } }

const CLES_PERMISES = new Set(['basesProtegees', 'commentaire'])
/** Un nom trop court se retrouverait dans n'importe quelle commande. */
const LONGUEUR_MIN_NOM = 3
const LONGUEUR_MAX_NOM = 100

/** Lit le contenu JSON de la liste locale. Une clé inconnue est une erreur : une faute de frappe
 *  ne doit pas désactiver la protection sans que personne le voie. */
export function validerGardeFousLocaux(brut: unknown): LectureGardeFous {
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) {
    return { ok: false, erreur: 'le fichier doit contenir un objet JSON' }
  }
  const inconnue = Object.keys(brut).find((cle) => !CLES_PERMISES.has(cle))
  if (inconnue !== undefined) return { ok: false, erreur: `clé inconnue « ${inconnue} »` }
  const { basesProtegees = [] } = brut as Record<string, unknown>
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
  return { ok: true, valeur: { basesProtegees: noms } }
}

// ---------- Accès au disque et à Git ----------

export const TROP_GROS = 'trop_gros'

export interface FichierNonSuivi {
  /** Chemin relatif au dépôt, tel que Git le donne. */
  fichier: string
  /** `null` : fichier sensible par son nom (non lu), binaire ou trop gros. */
  contenu: string | null
}

export interface AccesGardeFous {
  /** Diff unifié de ce qui partira au commit : toutes les modifications suivies. */
  diffDuCommit(dossier: string): Promise<string>
  /** Fichiers que Git ne suit pas et n'ignore pas. */
  fichiersNonSuivis(dossier: string): Promise<FichierNonSuivi[]>
  /** Diff unifié des commits locaux absents de tout dépôt distant. */
  diffDuPush(dossier: string): Promise<string>
  /** Contenu d'un fichier ; `null` s'il n'existe pas ou n'est pas un fichier. */
  lireFichier(chemin: string): Promise<string | null | typeof TROP_GROS>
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
    return /\bgit\b/.test(commande) ? await refusSecrets(commande, dossierCourant, acces) : null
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

/** `git`, suivi de ses options globales (`-C dossier`, `-c clé=valeur`, `--no-pager`…). */
const GIT = String.raw`\bgit(?:\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+)|--[\w-]+(?:=\S+)?))*\s+`
const RE_COMMIT = new RegExp(GIT + String.raw`commit\b`, 'g')
const RE_PUSH = new RegExp(GIT + String.raw`push\b`, 'g')
const RE_AJOUT = new RegExp(GIT + String.raw`add\b`)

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
  // Mot de passe dans une chaîne de connexion.
  {
    nom: 'mot de passe (chaîne de connexion)',
    re: /\b(?:Password|Pwd)\s*=\s*([^;"'\s]{4,})/i,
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
      fichier = ligne.slice(4).replace(/^b\//, '')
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

function positions(re: RegExp, texte: string): number[] {
  return [...texte.matchAll(re)].map((m) => m.index ?? 0)
}

/** Dossier où s'exécute l'appel Git qui commence à `position` : son `-C x`, sinon le dernier
 *  `cd x` qui le précède, sinon le dossier courant. */
export function dossierCible(commande: string, dossierCourant: string, position: number): string {
  const appel = new RegExp(`^${GIT}`).exec(commande.slice(position))?.[0] ?? ''
  const argC = /\s-C\s+("[^"]*"|'[^']*'|\S+)/.exec(appel)
  if (argC) return win32.resolve(dossierCourant, cheminDepuisArgument(argC[1]))
  return dossiersDesCd(commande.slice(0, position), dossierCourant).at(-1) ?? dossierCourant
}

async function refusSecrets(
  commande: string,
  dossierCourant: string,
  acces: AccesGardeFous
): Promise<string | null> {
  const commits = positions(RE_COMMIT, commande)
  const pushs = positions(RE_PUSH, commande)
  if (commits.length === 0 && pushs.length === 0) return null
  // `git add … && git commit` n'a pas encore indexé ses fichiers quand le contrôle passe : on
  // prend toutes les modifications suivies, et les nouveaux fichiers si la commande en ajoute.
  const ajout = RE_AJOUT.test(commande)
  const trouves: SecretTrouve[] = []
  try {
    // Chaque appel est contrôlé dans son propre dossier : un premier appel leurre ne doit pas
    // détourner le contrôle des suivants.
    for (const p of commits) {
      const dossier = dossierCible(commande, dossierCourant, p)
      trouves.push(...chercherSecretsDansDiff(await acces.diffDuCommit(dossier)))
      if (ajout) trouves.push(...secretsDesNonSuivis(await acces.fichiersNonSuivis(dossier)))
    }
    for (const p of pushs) {
      const dossier = dossierCible(commande, dossierCourant, p)
      trouves.push(...chercherSecretsDansDiff(await acces.diffDuPush(dossier)))
    }
  } catch (erreur) {
    return `Le contrôle des secrets avant ce commit ou ce push n'a pas pu s'exécuter (${premiereLigne(erreur)}). Un contrôle non exécuté n'est pas un succès : commande refusée. Lancer git depuis le dossier du dépôt (ou avec -C et un chemin écrit en toutes lettres) ; si cela ne suffit pas, l'utilisateur le fait lui-même.`
  }
  if (trouves.length === 0) return null
  const liste = [...new Set(trouves.map((t) => `${t.nom} dans ${t.fichier}`))].slice(0, 8)
  return `Secret probable : ${liste.join(' ; ')}. Commit ou push refusé. Sortir le secret du code (fichier local ignoré par Git) ; si c'est un faux positif, remplacer la valeur par un exemple.`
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
function motifDuNom(nom: string): string {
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

interface FichierExecute {
  chemin: string
  nomme: string
  contenu: string | typeof TROP_GROS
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
  for (const m of commande.matchAll(RE_FICHIER_EXECUTE)) {
    const nomme = cheminDepuisArgument(m[1])
    for (const dossier of dossiers) {
      const chemin = win32.resolve(dossier, nomme)
      if (fichiers.has(chemin.toLowerCase())) continue
      const contenu = await acces.lireFichier(chemin)
      if (contenu !== null) fichiers.set(chemin.toLowerCase(), { chemin, nomme, contenu })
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

  for (const { chemin, nomme, contenu } of await fichiersExecutes(
    commande,
    dossierCourant,
    acces
  )) {
    const baseDuNom = baseDuChemin(nomme, bases)
    if (contenu === TROP_GROS) {
      if (cibleCommande || baseDuNom) {
        return `Le fichier ${nomme} est trop gros pour être contrôlé avant exécution : une écriture vers une base protégée n'est pas exclue. Commande refusée.`
      }
      continue
    }
    const estSql = /\.sql$/i.test(chemin)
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
