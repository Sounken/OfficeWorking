import type { MotifAccord } from '@shared/contrat'
import { decouper, type CommandeSimple, type Dialecte, type Mot } from './decoupage'
import { rendreLisible } from '../serveurs/saisie'

// Règles des actions soumises à l'accord de l'utilisateur : joindre un serveur, supprimer, toucher
// à une base de données, modifier une interface hors mission. Le mode d'accord décide de la suite
// (`mode.ts`) ; joindre un serveur l'attend toujours. Fonctions pures : elles lisent l'appel d'outil, rien d'autre.
//
// C'EST UN FILET, PAS UNE FRONTIÈRE. Les règles lisent le texte d'une commande, pas ce qu'elle
// fera. Elles ne voient pas :
// - ce que fait un script lancé par la commande (`node nettoyer.mjs`, `./deploie.sh`,
//   `powershell -File x.ps1`, `npm run clean`, une cible de Makefile, un alias Git) ;
// - le code passé en ligne au-delà de quelques appels connus : un `node -e` ou un `python -c`
//   qui supprime par un détour, ou qui écrit dans un fichier d'interface, passe ;
// - une commande construite à l'exécution, sauf quand son nom vient d'une variable
//   (`$outil -rf x`, `& $exe`, `iex $texte`) : celle-là demande l'accord ;
// - un écrasement par copie ou déplacement (`cp`, `mv`, `Copy-Item -Force`), `dd`, ni un
//   fichier rempli puis vidé par un programme ;
// - une commande lancée dans un conteneur (`docker exec`, `kubectl exec`), ou sur une autre
//   machine autrement que par un client connu (`CLIENTS_DE_SERVEUR`) ou l'accès à distance de
//   PowerShell : une bibliothèque SSH appelée par un script passe ;
// - `git checkout <fichier>` quand le fichier n'a pas l'air d'un fichier (pas d'extension) :
//   impossible de le distinguer d'un changement de branche ;
// - une modification d'interface par un outil qui réécrit des fichiers (`prettier --write`,
//   un générateur de code, `git apply`) : seules l'écriture directe (outils Write, Edit…),
//   la redirection `>`, `tee`, `sed -i`, `perl -i`, `Set-Content`, `Add-Content` et `Out-File`
//   sont vues.
// La vraie protection reste Git, les sauvegardes et les droits des comptes.

export interface AppelOutil {
  outil: string
  entree: Record<string, unknown>
}

export interface ActionSensible {
  motif: Exclude<MotifAccord, 'regle_du_poste' | 'equipe' | 'site'>
  /** Ce que l'agent veut faire, en une phrase pour un lecteur pressé. */
  resume: string
  /** La commande ou le chemin exact. */
  detail: string
}

type Famille = ActionSensible['motif']

interface Constat {
  motif: Famille
  resume: string
}

/** Quand plusieurs motifs s'appliquent, le premier de cette liste l'emporte. */
const ORDRE_DES_MOTIFS: readonly Famille[] = [
  'serveur', // le seul qui attend l'utilisateur dans tous les modes : aucun autre ne le masque
  'suppression',
  'base_de_donnees',
  'api',
  'interface_hors_mission'
]

const OUTILS_D_ECRITURE = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])
/** Outils intégrés sans effet sensible : lecture, recherche, web, liste de tâches, sous-agent.
 *  Liste fermée : tout autre outil intégré demande l'accord. */
export const OUTILS_SANS_EFFET: ReadonlySet<string> = new Set([
  'Read',
  'Grep',
  'Glob',
  'LSP',
  'WebFetch',
  'WebSearch',
  'TodoWrite',
  'TaskCreate',
  'TaskGet',
  'TaskList',
  'TaskUpdate',
  'TaskStop',
  'Agent',
  'SubagentHandback',
  'ListAgents',
  'Skill',
  'ToolSearch',
  'ListMcpResourcesTool',
  'ReadMcpResourceTool',
  'ReadMcpResourceDirTool',
  'WaitForMcpServers'
])
/** Outils intégrés qui n'ont rien à faire dans l'application (surveillance en tâche de fond,
 *  tâches programmées, déclencheurs distants, scripts d'orchestration) : la séance les retire. */
export const OUTILS_HORS_APPLICATION: readonly string[] = [
  'Monitor',
  'CronCreate',
  'CronDelete',
  'RemoteTrigger',
  'Workflow'
]
/** Outil de lecture des bases de l'application : en lecture seule par construction. */
const PREFIXE_OUTIL_BASES = 'mcp__bases__'
/** Outil des serveurs de l'application : il demande lui-même l'accord, à chaque commande. */
const PREFIXE_OUTIL_SERVEURS = 'mcp__serveurs__'
/** Écrire dans un service avec une clé de l'utilisateur ; ses lectures partent sans question. */
const OUTIL_ENVOI_API = 'mcp__api__envoyer'
/** Une commande imbriquée plus profondément n'a rien de courant : elle demande l'accord. */
const PROFONDEUR_MAX = 6
const LONGUEUR_MAX_DETAIL = 2000

/** `null` : l'action part sans question. */
export function motifSensible(
  appel: AppelOutil,
  interfaceAutorisee: boolean
): ActionSensible | null {
  const { outil, entree } = appel

  if (outil === 'Bash' || outil === 'PowerShell') {
    const commande = entree.command
    if (typeof commande !== 'string') {
      return { ...DOUTE_COMMANDE_ILLISIBLE, detail: detailBrut(outil, entree) }
    }
    const dialecte: Dialecte = outil === 'Bash' ? 'bash' : 'powershell'
    const constats = analyserTexte(commande, { dialecte, interfaceAutorisee, profondeur: 0 })
    return retenir(constats, commande)
  }

  if (OUTILS_D_ECRITURE.has(outil)) {
    if (interfaceAutorisee) return null
    const chemin = outil === 'NotebookEdit' ? entree.notebook_path : entree.file_path
    if (typeof chemin !== 'string') {
      return {
        motif: 'interface_hors_mission',
        resume: 'Modifier un fichier dont le chemin est illisible',
        detail: detailBrut(outil, entree)
      }
    }
    return estFichierInterface(chemin) ? { ...constatInterface(chemin), detail: chemin } : null
  }

  if (outil === OUTIL_ENVOI_API) return envoiApi(entree)
  if (outil.startsWith('mcp__')) return retenir(constatsOutilMcp(outil), detailBrut(outil, entree))
  if (OUTILS_SANS_EFFET.has(outil)) return null
  // Un outil intégré inconnu peut agir sans passer par un shell (`Monitor` lance une
  // commande) : dans le doute, il est traité comme une suppression possible.
  return {
    motif: 'suppression',
    resume: `Utiliser l'outil ${outil}, que les règles ne connaissent pas`,
    detail: detailBrut(outil, entree)
  }
}

function retenir(constats: Constat[], detail: string): ActionSensible | null {
  for (const motif of ORDRE_DES_MOTIFS) {
    const constat = constats.find((c) => c.motif === motif)
    if (constat) return { motif, resume: constat.resume, detail }
  }
  return null
}

function detailBrut(outil: string, entree: Record<string, unknown>): string {
  const texte = `${outil} ${JSON.stringify(entree)}`
  return texte.length > LONGUEUR_MAX_DETAIL ? `${texte.slice(0, LONGUEUR_MAX_DETAIL)}…` : texte
}

// ---------- Fichiers d'interface ----------

const EXTENSIONS_INTERFACE = new Set([
  'tsx',
  'jsx',
  'css',
  'scss',
  'sass',
  'less',
  'html',
  'htm',
  'razor',
  'cshtml',
  'xaml',
  'vue',
  'svelte'
])

function estFichierInterface(chemin: string): boolean {
  // Windows ignore les points et espaces en fin de nom : `App.tsx.` écrit dans `App.tsx`.
  const nom = (chemin.split(/[\\/]/).at(-1) ?? '').replace(/[. ]+$/, '')
  const point = nom.lastIndexOf('.')
  return point !== -1 && EXTENSIONS_INTERFACE.has(nom.slice(point + 1).toLowerCase())
}

/** Les deux derniers éléments du chemin : `src/App.tsx`, assez pour reconnaître le fichier. */
function cheminCourt(chemin: string): string {
  return chemin.split(/[\\/]/).filter(Boolean).slice(-2).join('/')
}

function constatInterface(chemin: string): Constat {
  return {
    motif: 'interface_hors_mission',
    resume: `Modifier l'interface : ${cheminCourt(chemin)}`
  }
}

// ---------- Outils MCP ----------

const MOTS_DE_SUPPRESSION = new Set([
  'delete',
  'remove',
  'drop',
  'destroy',
  'purge',
  'erase',
  'trash',
  'unlink',
  'rm',
  'rmdir',
  'del',
  'wipe',
  'truncate'
])
const MOTS_DE_BASE = new Set([
  'db',
  'database',
  'databases',
  'postgres',
  'mongo',
  'mongodb',
  'redis'
])
const RE_SERVEUR_DE_BASE = /sql|postgres|mongo|maria|database|redis|oracle/i

/** `deleteFile`, `delete_file` et `delete-file` donnent tous `delete`, `file`. */
function motsDeLIdentifiant(identifiant: string): string[] {
  return identifiant
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/** Un outil MCP n'a pas de commande à lire : seul son nom dit ce qu'il fait. */
function constatsOutilMcp(outil: string): Constat[] {
  if (outil.startsWith(PREFIXE_OUTIL_BASES) || outil.startsWith(PREFIXE_OUTIL_SERVEURS)) return []
  const [, serveur = '', nom = ''] = /^mcp__(.+?)__(.+)$/.exec(outil) ?? []
  const motsDuNom = motsDeLIdentifiant(nom)
  const constats: Constat[] = []
  if (motsDuNom.some((m) => MOTS_DE_SUPPRESSION.has(m))) {
    constats.push({ motif: 'suppression', resume: `Supprimer quelque chose avec l'outil ${nom}` })
  }
  const parleAUneBase =
    RE_SERVEUR_DE_BASE.test(serveur) ||
    [...motsDeLIdentifiant(serveur), ...motsDuNom].some((m) => MOTS_DE_BASE.has(m)) ||
    motsDuNom.some((m) => m.includes('sql'))
  if (parleAUneBase) {
    constats.push({
      motif: 'base_de_donnees',
      resume: `Utiliser une base de données avec l'outil ${nom}`
    })
  }
  return constats
}

/** Montré en entier : l'utilisateur accorde ce qu'il lit. */
function envoiApi({ cle, methode, chemin, corps }: Record<string, unknown>): ActionSensible {
  const verbe = methode === 'DELETE' ? 'Supprimer dans' : 'Envoyer à'
  return {
    motif: 'api',
    resume: `${verbe} « ${rendreLisible(String(cle))} »`,
    detail: rendreLisible(
      `${String(methode)} ${String(chemin)}${corps === undefined ? '' : `\n${JSON.stringify(corps, null, 2)}`}`
    )
  }
}

// ---------- Commandes : parcours ----------

interface Contexte {
  dialecte: Dialecte
  interfaceAutorisee: boolean
  /** Nombre de commandes imbriquées traversées (`bash -c`, `powershell -Command`…). */
  profondeur: number
}

const DOUTE_COMMANDE_ILLISIBLE: Constat = {
  motif: 'suppression',
  resume: 'Commande illisible : elle pourrait supprimer quelque chose'
}
const DOUTE_NOM_VARIABLE: Constat = {
  motif: 'suppression',
  resume:
    "Lancer une commande dont le nom n'est connu qu'à l'exécution : elle pourrait supprimer quelque chose"
}
const DOUTE_APPEL_ILLISIBLE: Constat = {
  motif: 'suppression',
  resume:
    "Lancer par « & » une commande dont le nom n'est pas un mot simple : elle pourrait supprimer quelque chose"
}
/** Nom de commande ou chemin d'exécutable lisible tel quel : lettres, chiffres, séparateurs
 *  de chemin, espaces et parenthèses (`C:\Program Files (x86)\…`). */
const RE_NOM_SIMPLE = /^[\p{L}\p{N}_.\-\\/: ~()+]+$/u
const DOUTE_IMBRICATION: Constat = {
  motif: 'suppression',
  resume: 'Commande trop imbriquée pour être lue : elle pourrait supprimer quelque chose'
}

function analyserTexte(texte: string, contexte: Contexte): Constat[] {
  if (contexte.profondeur > PROFONDEUR_MAX) return [DOUTE_IMBRICATION]
  const { commandes, complet } = decouper(texte, contexte.dialecte)
  const constats = commandes.flatMap((commande) => analyserCommandeSimple(commande, contexte))
  // Texte mal fermé : le découpage peut s'être trompé de frontière. Repli grossier sur les
  // noms sensibles présents n'importe où dans le texte.
  if (!complet && constats.length === 0) {
    const famille = familleDUnNomPresent(texte)
    if (famille === 'serveur') constats.push(constatServeur('une commande illisible'))
    if (famille === 'suppression') constats.push(DOUTE_COMMANDE_ILLISIBLE)
    if (famille === 'base_de_donnees') {
      constats.push({
        motif: 'base_de_donnees',
        resume: 'Commande illisible : elle pourrait toucher à une base de données'
      })
    }
  }
  return constats
}

function analyserImbrique(texte: string, dialecte: Dialecte, contexte: Contexte): Constat[] {
  return analyserTexte(texte, { ...contexte, dialecte, profondeur: contexte.profondeur + 1 })
}

function analyserCommandeSimple(commande: CommandeSimple, contexte: Contexte): Constat[] {
  const { mots, appelIndirect } = sansPrefixes(commande.mots, contexte.dialecte)
  return [
    ...constatsDesRedirections(commande, mots, contexte),
    ...analyserMotsSansPrefixes(mots, appelIndirect, contexte)
  ]
}

/** Mots d'une commande lancée par une autre (`sudo rm`, `xargs rm`, `find -exec rm`). */
function analyserMots(mots: Mot[], contexte: Contexte): Constat[] {
  const { mots: restants, appelIndirect } = sansPrefixes(mots, contexte.dialecte)
  return analyserMotsSansPrefixes(restants, appelIndirect, contexte)
}

/** Mots-clés qui précèdent une commande sans en être une : `if rm x`, `do rm $f`. */
const MOTS_CLES_DEVANT = new Set([
  'if',
  'then',
  'else',
  'elif',
  'elseif',
  'do',
  'while',
  'until',
  '!',
  'time',
  'try',
  'finally'
])
/** Mots-clés après lesquels le reste n'est pas une commande : `for f in *.log`. */
const MOTS_CLES_SANS_COMMANDE = new Set([
  'for',
  'select',
  'case',
  'function',
  'filter',
  'param',
  'switch',
  'in'
])

/** Retire ce qui précède le nom de la commande : affectations, mots-clés, opérateur d'appel
 *  PowerShell. `appelIndirect` : un `&` ou un `.` PowerShell lance ce qui suit. */
function sansPrefixes(mots: Mot[], dialecte: Dialecte): { mots: Mot[]; appelIndirect: boolean } {
  let appelIndirect = false
  let i = 0
  while (i < mots.length) {
    const { valeur, cite } = mots[i]
    const bas = valeur.toLowerCase()
    if (cite) break
    if (MOTS_CLES_SANS_COMMANDE.has(bas)) return { mots: [], appelIndirect: false }
    if (MOTS_CLES_DEVANT.has(bas)) {
      i++
      continue
    }
    if (dialecte === 'bash' && /^[A-Za-z_]\w*\+?=/.test(valeur)) {
      i++
      continue
    }
    if (dialecte === 'powershell') {
      if (valeur === '&' || valeur === '.') {
        appelIndirect = true
        i++
        continue
      }
      // `[void]`, `$x =` : transtypage et affectation devant la commande.
      if (/^\[[^\]]*\]$/.test(valeur)) {
        i++
        continue
      }
      if (/^\$[\w:]+$/.test(valeur) && /^[-+*/%?]?=$/.test(mots[i + 1]?.valeur ?? '')) {
        i += 2
        continue
      }
    }
    break
  }
  const restants = mots.slice(i)
  if (dialecte === 'cmd' && restants[0]?.valeur.startsWith('@')) {
    restants[0] = { ...restants[0], valeur: restants[0].valeur.slice(1) }
  }
  return { mots: restants, appelIndirect }
}

function nomDeCommande(valeur: string): string {
  return nomAffiche(valeur).toLowerCase()
}

/** Le nom tel qu'écrit, sans dossier ni extension d'exécutable : `Invoke-Sqlcmd`, `rimraf`. */
function nomAffiche(valeur: string): string {
  return (valeur.split(/[\\/]/).at(-1) ?? '').replace(/\.(?:exe|cmd|bat|com|ps1)$/i, '')
}

function analyserMotsSansPrefixes(
  mots: Mot[],
  appelIndirect: boolean,
  contexte: Contexte
): Constat[] {
  const constats = constatsDesMembres(mots)
  const [premier, ...args] = mots
  if (!premier) return constats
  const debut = premier.valeur.charAt(0)

  if (debut === '$') {
    // En bash, `$outil args` lance une commande inconnue ; en PowerShell, `$x.Methode()`
    // est une expression, sauf derrière `&`.
    if (contexte.dialecte === 'bash' || appelIndirect) constats.push(DOUTE_NOM_VARIABLE)
    return constats
  }
  if (debut === '(' || debut === '{' || debut === '@') {
    // Le contenu des parenthèses et des blocs a déjà été lu comme des commandes à part.
    if (appelIndirect) constats.push(DOUTE_NOM_VARIABLE)
    return constats
  }
  // `& "Rem$x"`, `& «Remove-Item»` : un nom qui ne se lit pas tel quel peut en cacher un autre.
  if (appelIndirect && !RE_NOM_SIMPLE.test(premier.valeur)) {
    return [...constats, DOUTE_APPEL_ILLISIBLE]
  }
  // Une chaîne seule en PowerShell est affichée, pas lancée (il faudrait `&` devant).
  if (contexte.dialecte === 'powershell' && premier.cite && !appelIndirect) return constats

  const nom = nomDeCommande(premier.valeur)
  const ligneDeEnv = nom === 'env' ? constatsDeEnvDecoupe(args, contexte) : null
  if (ligneDeEnv) return [...constats, ...ligneDeEnv]
  const apresEnveloppe = sansEnveloppe(nom, args)
  if (apresEnveloppe) return [...constats, ...analyserMots(apresEnveloppe, contexte)]
  const imbriques = constatsDUneCommandeImbriquee(nom, args, contexte)
  if (imbriques) return [...constats, ...imbriques]

  const valeurs = args.map((m) => m.valeur)
  const affiche = nomAffiche(premier.valeur)
  return [
    ...constats,
    ...constatsDeServeur(nom, affiche, valeurs),
    ...constatsDeSuppression(nom, affiche, args, contexte),
    ...constatsDeBase(nom, affiche, valeurs),
    ...constatsDInterface(nom, valeurs, contexte),
    ...constatsDuCodeEnLigne(nom, affiche, valeurs)
  ]
}

// ---------- Enveloppes et commandes imbriquées ----------

const OPTIONS_ENV_A_VALEUR = ['-u', '-C', '-a', '-P', '--unset', '--chdir', '--argv0']
/** Options de `env` sans valeur à part : courtes groupées, valeur collée, ou longues connues. */
const OPTION_ENV_CONNUE =
  /^(?:-[i0v]*|-[i0v]*[uCaP].+|--(?:ignore-environment|null|debug|list-signal-handling|(?:block|default|ignore)-signal(?:=.*)?|(?:unset|chdir|argv0)=.*))$/

/** Commandes qui en lancent une autre, avec leurs options qui prennent une valeur. */
const ENVELOPPES = new Map<string, readonly string[]>([
  ['sudo', ['-u', '-g', '-h', '-p', '-C', '-D', '-r', '-t', '-U', '--user', '--group']],
  ['doas', ['-u', '-C']],
  ['env', OPTIONS_ENV_A_VALEUR],
  ['nohup', []],
  ['time', ['-f', '-o']],
  ['nice', ['-n']],
  ['ionice', ['-c', '-n']],
  ['command', []],
  ['builtin', []],
  ['exec', ['-a']],
  ['stdbuf', []],
  ['timeout', ['-s', '-k', '--signal', '--kill-after']],
  ['xargs', ['-I', '-n', '-P', '-L', '-d', '-s', '-a', '-E', '--max-args', '--max-procs']],
  ['npx', ['-p', '--package']],
  ['pnpx', ['-p', '--package']],
  ['bunx', ['-p', '--package']],
  ['call', []],
  ['wsl', ['-d', '--distribution', '-u', '--user', '--cd']]
])
/** Gestionnaires de paquets dont une sous-commande lance un exécutable : `pnpm dlx rimraf`. */
const LANCEURS_DE_PAQUETS = new Map<string, readonly string[]>([
  ['npm', ['exec', 'x']],
  ['pnpm', ['dlx', 'exec']],
  ['yarn', ['dlx', 'exec']]
])

/** Les mots de la commande lancée par une enveloppe ; `null` si `nom` n'en est pas une. */
function sansEnveloppe(nom: string, args: Mot[]): Mot[] | null {
  let options = ENVELOPPES.get(nom)
  let reste = args
  const sousCommandes = LANCEURS_DE_PAQUETS.get(nom)
  if (sousCommandes) {
    if (!sousCommandes.includes(args[0]?.valeur ?? '')) return null
    reste = args.slice(1)
    options = []
  }
  if (!options) return null
  // `command -v rm` affiche le chemin de `rm` sans le lancer.
  if (nom === 'command' && reste.some((m) => m.valeur === '-v' || m.valeur === '-V')) return []

  let i = 0
  while (i < reste.length) {
    const valeur = reste[i].valeur
    if (valeur === '--') {
      i++
      break
    }
    if (nom === 'env' && /^\w+=/.test(valeur)) {
      i++
      continue
    }
    if (!valeur.startsWith('-') || valeur === '-') break
    i += options.includes(valeur) ? 2 : 1
  }
  if (nom === 'timeout') i++ // la durée
  return reste.slice(i)
}

/** `env -S "rm a"`, `env -iS"rm a"`, `env --split-string="rm a"` : la valeur est une ligne de
 *  commande que `env` découpe puis lance, et une option inconnue fait douter de ce qui est
 *  lancé. `null` quand `env` lance simplement la commande qui suit ses options. */
function constatsDeEnvDecoupe(args: Mot[], contexte: Contexte): Constat[] | null {
  for (let i = 0; i < args.length; i++) {
    const valeur = args[i].valeur
    if (/^\w+=/.test(valeur)) continue
    if (valeur === '--' || !valeur.startsWith('-')) return null
    const suite = args.slice(i + 1).map((m) => m.valeur)
    if (valeur === '--split-string') return constatsDUneLigneDeEnv(suite, contexte)
    if (valeur.startsWith('--split-string=')) {
      return constatsDUneLigneDeEnv([valeur.slice('--split-string='.length), ...suite], contexte)
    }
    const collee = /^-[i0v]*S(.*)$/.exec(valeur)
    if (collee) return constatsDUneLigneDeEnv([collee[1], ...suite], contexte)
    if (OPTIONS_ENV_A_VALEUR.includes(valeur)) i++
    else if (!OPTION_ENV_CONNUE.test(valeur)) return [DOUTE_COMMANDE_ILLISIBLE]
  }
  return null
}

/** `env -S` découpe sa ligne à sa façon : `\_`, `\t`, `\n`… y séparent les mots. Tout autre
 *  échappement et toute variable `${…}` donnent un texte qu'on ne sait pas lire. */
function constatsDUneLigneDeEnv(morceaux: string[], contexte: Contexte): Constat[] {
  const ligne = morceaux.join(' ').replace(/\\[_tnvfr]/g, ' ')
  if (ligne.includes('\\') || ligne.includes('${')) return [DOUTE_COMMANDE_ILLISIBLE]
  return analyserImbrique(ligne.trim(), 'bash', contexte)
}

const SHELLS_POSIX = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'git-bash'])
/** Options de powershell.exe et pwsh qui prennent une valeur (noms longs ou alias). */
const OPTIONS_POWERSHELL_A_VALEUR = [
  'executionpolicy',
  'ex',
  'ep',
  'windowstyle',
  'w',
  'workingdirectory',
  'wd',
  'outputformat',
  'o',
  'of',
  'inputformat',
  'if',
  'version',
  'v',
  'psconsolefile',
  'configurationname',
  'settingsfile',
  'custompipename'
]
/** Options longues d'un shell POSIX qui prennent une valeur. */
const OPTIONS_LONGUES_DE_SHELL_A_VALEUR = new Set(['--rcfile', '--init-file'])
const OPTION_C_DE_SHELL = /^-[a-zA-Z]*c[a-zA-Z]*$/

/** Commande qui exécute un texte comme une autre commande : on lit ce texte. `null` si `nom`
 *  n'en est pas une, ou s'il lance un script qu'on ne voit pas. */
function constatsDUneCommandeImbriquee(
  nom: string,
  args: Mot[],
  contexte: Contexte
): Constat[] | null {
  const valeurs = args.map((m) => m.valeur)

  if (nom === 'fish') {
    // fish exécute un texte derrière `-c`, `-C`, `--command` ou `--init-command`, collé ou non
    // à l'option : dès qu'il reçoit une option, on demande plutôt que de suivre sa syntaxe.
    return valeurs.some((valeur) => valeur.startsWith('-')) ? [DOUTE_COMMANDE_ILLISIBLE] : null
  }

  if (SHELLS_POSIX.has(nom)) {
    // Le shell lit ses options jusqu'au premier mot qui n'en est pas une : avec `-c` (ou `-lc`,
    // `-xc`), ce mot est le texte à exécuter, même derrière d'autres options ou `--`
    // (`bash -c -x 'rm a'`, `bash -c -- 'rm a'`) ; sans `-c`, c'est un script qu'on ne voit pas.
    let avecTexte = false
    let i = 0
    for (; i < valeurs.length; i++) {
      const valeur = valeurs[i]
      if (valeur === '--') {
        i++
        break
      }
      if (!/^[-+]./.test(valeur)) break
      if (OPTIONS_LONGUES_DE_SHELL_A_VALEUR.has(valeur)) i++
      if (!/^[-+][a-zA-Z]+$/.test(valeur)) continue
      if (OPTION_C_DE_SHELL.test(valeur)) avecTexte = true
      // Chaque `o` ou `O` d'un groupe prend le mot suivant pour valeur : `-xo pipefail`.
      i += valeur.match(/[oO]/g)?.length ?? 0
    }
    if (avecTexte) {
      const texte = valeurs[i]
      return texte === undefined
        ? [DOUTE_COMMANDE_ILLISIBLE]
        : analyserImbrique(texte, 'bash', contexte)
    }
    // Un `-c` que cette lecture n'a pas rattaché à un texte : dans le doute, on demande.
    return valeurs.some((valeur) => OPTION_C_DE_SHELL.test(valeur))
      ? [DOUTE_COMMANDE_ILLISIBLE]
      : null
  }

  if (nom === 'powershell' || nom === 'pwsh') return constatsPowerShellImbrique(valeurs, contexte)

  if (nom === 'cmd') {
    // `/c`, `//c` (écrit depuis Git Bash), et le texte collé à l'option : `/cdel a.txt`.
    const option = /^\/{1,2}[ckr]/i
    const i = valeurs.findIndex((v) => option.test(v))
    if (i === -1) return null
    const colle = valeurs[i].replace(option, '')
    return analyserImbrique([colle, ...valeurs.slice(i + 1)].join(' ').trim(), 'cmd', contexte)
  }

  if (nom === 'invoke-expression' || nom === 'iex') {
    const morceaux = args.filter((m) => !/^-c(?:o(?:m(?:m(?:a(?:n(?:d)?)?)?)?)?)?$/i.test(m.valeur))
    const inconnu = morceaux.some(
      (m) => (!m.cite && /^[$(@]/.test(m.valeur)) || m.valeur.includes('$(…)')
    )
    if (inconnu) return [DOUTE_NOM_VARIABLE]
    return analyserImbrique(morceaux.map((m) => m.valeur).join(' '), 'powershell', contexte)
  }

  if (nom === 'eval') return analyserImbrique(valeurs.join(' '), 'bash', contexte)

  return null
}

function constatsPowerShellImbrique(valeurs: string[], contexte: Contexte): Constat[] | null {
  for (let i = 0; i < valeurs.length; i++) {
    const valeur = valeurs[i]
    // Sans option, powershell.exe prend le reste de la ligne comme commande.
    if (!/^[-/]/.test(valeur)) {
      return analyserImbrique(valeurs.slice(i).join(' '), 'powershell', contexte)
    }
    const cle = valeur.replace(/^(?:--?|\/)/, '').toLowerCase()
    if (cle === 'c' || (cle.length >= 3 && 'command'.startsWith(cle))) {
      return analyserImbrique(valeurs.slice(i + 1).join(' '), 'powershell', contexte)
    }
    if (cle === 'e' || cle === 'ec' || (cle.length >= 2 && 'encodedcommand'.startsWith(cle))) {
      const texte = decoderCommandeEncodee(valeurs[i + 1])
      return texte === null
        ? [DOUTE_COMMANDE_ILLISIBLE]
        : analyserImbrique(texte, 'powershell', contexte)
    }
    if (cle === 'f' || (cle.length >= 2 && 'file'.startsWith(cle))) return null
    const prendUneValeur = OPTIONS_POWERSHELL_A_VALEUR.some(
      (option) => option === cle || (cle.length >= 3 && option.startsWith(cle))
    )
    if (prendUneValeur) i++
  }
  return null
}

/** `-EncodedCommand` : du base64 de texte UTF-16. `null` s'il ne se lit pas. */
function decoderCommandeEncodee(base64: string | undefined): string | null {
  if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null
  const texte = Buffer.from(base64, 'base64').toString('utf16le')
  return texte.trim() === '' ? null : texte
}

// ---------- Serveurs ----------

/** Clients qui ouvrent une session, lancent une commande ou copient sur une autre machine. */
const CLIENTS_DE_SERVEUR = new Set([
  'ssh',
  'scp',
  'sftp',
  'sshpass',
  'autossh',
  'mosh',
  'plink',
  'pscp',
  'psftp',
  'psexec',
  'psexec64',
  'winrs'
])
/** Accès à distance de PowerShell, avec ses alias. `Invoke-Command` peut viser ce poste, mais la
 *  machine s'y écrit de trop de façons pour trancher : il demande toujours. */
const CMDLETS_DE_SERVEUR = new Set([
  'invoke-command',
  'icm',
  'enter-pssession',
  'etsn',
  'new-pssession',
  'nsn',
  'connect-pssession',
  'cnsn',
  'new-cimsession',
  'ncms'
])
/** Un essai de connexion ne lance rien sur la machine visée. */
const ESSAIS_DE_CONNEXION = new Set(['test-connection', 'test-netconnection', 'tnc'])
/** `Restart-Computer -ComputerName x`, `Get-CimInstance -CimSession x`, noms abrégés compris
 *  (mais pas `-Compress`). */
const PARAMETRE_DE_MACHINE = /^-(?:cn|comp|compu\w*|cims\w*)(?::|$)/i
/** `machine:chemin`, `compte@machine:chemin`, `rsync://` ; une seule lettre est un lecteur. */
const CIBLE_RSYNC = /^[^-/\\:][^/\\:]+:/

function constatServeur(moyen: string): Constat {
  return { motif: 'serveur', resume: `Joindre une autre machine avec ${moyen}` }
}

function constatsDeServeur(nom: string, affiche: string, valeurs: string[]): Constat[] {
  const joint =
    CLIENTS_DE_SERVEUR.has(nom) ||
    CMDLETS_DE_SERVEUR.has(nom) ||
    (nom === 'rsync' && valeurs.some((v) => CIBLE_RSYNC.test(v))) ||
    (/^[a-z]+-[a-z]\w*$/.test(nom) &&
      !ESSAIS_DE_CONNEXION.has(nom) &&
      valeurs.some((v) => PARAMETRE_DE_MACHINE.test(v)))
  return joint ? [constatServeur(affiche)] : []
}

// ---------- Suppression ----------

const SUPPRIMER_FICHIERS = 'Supprimer des fichiers ou des dossiers'
const VIDER_UN_FICHIER = "Vider le contenu d'un fichier"
const ABANDONNER_MODIFICATIONS = 'Abandonner des modifications en cours'

/** Commandes qui suppriment toujours, avec le résumé à montrer. Les alias PowerShell de
 *  `Remove-Item` (`rm`, `del`, `rmdir`, `rd`, `erase`, `ri`) portent les mêmes noms que les
 *  commandes Unix et cmd : une seule entrée suffit. */
const SUPPRESSIONS = new Map<string, string>([
  ['rm', SUPPRIMER_FICHIERS],
  ['rmdir', SUPPRIMER_FICHIERS],
  ['rd', SUPPRIMER_FICHIERS],
  ['del', SUPPRIMER_FICHIERS],
  ['erase', SUPPRIMER_FICHIERS],
  ['ri', SUPPRIMER_FICHIERS],
  ['unlink', SUPPRIMER_FICHIERS],
  ['remove-item', SUPPRIMER_FICHIERS],
  ['rimraf', SUPPRIMER_FICHIERS],
  ['del-cli', SUPPRIMER_FICHIERS],
  ['trash', SUPPRIMER_FICHIERS],
  ['trash-put', SUPPRIMER_FICHIERS],
  ['srm', 'Effacer définitivement des fichiers'],
  ['shred', 'Effacer définitivement des fichiers'],
  ['sdelete', 'Effacer définitivement des fichiers'],
  ['truncate', 'Vider ou raccourcir un fichier'],
  ['clear-content', VIDER_UN_FICHIER],
  ['clc', VIDER_UN_FICHIER],
  ['cli', 'Effacer un contenu avec Clear-Item'],
  ['clp', 'Effacer une propriété avec Clear-ItemProperty'],
  ['rp', 'Supprimer une propriété ou une valeur du registre'],
  ['format', 'Formater un disque'],
  ['format-volume', 'Formater un disque'],
  ['wipefs', 'Formater un disque'],
  ['diskpart', 'Modifier les disques avec diskpart']
])

/** Verbes PowerShell qui suppriment ou effacent. Refuser par défaut : toute commande
 *  `Remove-…`, `Clear-…`, `Uninstall-…` ou `Unregister-…` demande l'accord, sauf celles de
 *  `SESSION_SEULEMENT`, qui ne touchent que la session PowerShell en cours. */
const RE_VERBE_DE_SUPPRESSION = /^(remove|clear|uninstall|unregister)-[a-z]\w*$/
const SESSION_SEULEMENT = new Set([
  'remove-variable',
  'remove-module',
  'remove-psdrive',
  'remove-job',
  'remove-event',
  'remove-psbreakpoint',
  'remove-typedata',
  'remove-pssession',
  'remove-pssnapin',
  'remove-alias',
  'remove-psreadlinekeyhandler',
  'clear-host',
  'clear-history',
  'clear-variable',
  'clear-dnsclientcache',
  'unregister-event'
])

function resumeDuVerbe(verbe: string, affiche: string): string {
  if (verbe === 'clear') return `Effacer un contenu avec ${affiche}`
  if (verbe === 'uninstall') return `Désinstaller un logiciel avec ${affiche}`
  return `Supprimer quelque chose avec ${affiche}`
}

/** `/dev/null`, `nul`, `$null` : lus, ils ne donnent rien ; écrits, ils ne gardent rien. */
const SOURCES_VIDES = new Set(['/dev/null', 'nul', '$null'])

function suppression(resume: string): Constat[] {
  return [{ motif: 'suppression', resume }]
}

function constatsDeSuppression(
  nom: string,
  affiche: string,
  args: Mot[],
  contexte: Contexte
): Constat[] {
  const valeurs = args.map((m) => m.valeur)
  // `-WhatIf` : PowerShell décrit ce qu'il ferait, sans le faire.
  const simulation =
    contexte.dialecte === 'powershell' && valeurs.some((v) => /^-whatif(?::\$true)?$/i.test(v))

  const resume = SUPPRESSIONS.get(nom)
  if (resume) return simulation ? [] : suppression(resume)
  if (nom.startsWith('mkfs')) return suppression('Formater un disque')
  const verbe = RE_VERBE_DE_SUPPRESSION.exec(nom)
  if (verbe && !SESSION_SEULEMENT.has(nom)) {
    return simulation ? [] : suppression(resumeDuVerbe(verbe[1], affiche))
  }

  switch (nom) {
    case 'git':
      return constatsGit(valeurs)
    case 'find':
      return constatsFind(args, contexte)
    case 'docker':
    case 'podman':
    case 'nerdctl':
    case 'docker-compose':
      return supprimeAvecDocker(nom, valeurs)
        ? suppression('Supprimer des conteneurs, des images ou des volumes Docker')
        : []
    case 'robocopy':
      return valeurs.some((v) => /^\/(?:mir|purge)$/i.test(v))
        ? suppression('Synchroniser un dossier en supprimant les fichiers en trop (robocopy)')
        : []
    case 'rsync':
      return valeurs.some((v) => v.startsWith('--delete') || v === '--remove-source-files')
        ? suppression('Synchroniser un dossier en supprimant des fichiers (rsync)')
        : []
    case 'cp':
    case 'copy':
    case 'copy-item':
    case 'cpi':
      return valeurs.some((v) => SOURCES_VIDES.has(v.toLowerCase()))
        ? suppression(VIDER_UN_FICHIER)
        : []
    case 'new-item':
    case 'ni':
      return remplaceUnFichierExistant(valeurs)
        ? suppression('Remplacer un fichier existant par un fichier vide')
        : []
    case 'winget':
    case 'choco':
    case 'scoop':
      return valeurs.some((v) => /^(?:uninstall|remove)$/i.test(v))
        ? suppression('Désinstaller un logiciel')
        : []
    case 'msiexec':
      return valeurs.some((v) => /^[/-](?:x|uninstall)$/i.test(v))
        ? suppression('Désinstaller un logiciel')
        : []
    case 'curl':
    case 'wget':
    case 'http':
    case 'https':
    case 'gh':
    case 'invoke-restmethod':
    case 'irm':
    case 'invoke-webrequest':
    case 'iwr':
      return envoieUneSuppression(nom, valeurs)
        ? suppression('Supprimer quelque chose sur un service distant')
        : []
    default:
      return []
  }
}

/** Option courte groupée (`-fd`, `-Dr`) qui contient l'une des lettres, ou option longue. */
function aLOption(valeurs: string[], lettres: string, longues: readonly string[] = []): boolean {
  return valeurs.some(
    (v) =>
      longues.some((l) => v === l || v.startsWith(`${l}=`)) ||
      (/^-[a-zA-Z]+$/.test(v) && [...v.slice(1)].some((l) => lettres.includes(l)))
  )
}

const OPTIONS_GIT_A_VALEUR = new Set([
  '-C',
  '-c',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--config-env',
  '--super-prefix'
])

function constatsGit(valeurs: string[]): Constat[] {
  let i = 0
  while (i < valeurs.length && valeurs[i].startsWith('-')) {
    i += OPTIONS_GIT_A_VALEUR.has(valeurs[i]) ? 2 : 1
  }
  const sousCommande = valeurs[i]
  const reste = valeurs.slice(i + 1)
  const positionnels = reste.filter((v) => !v.startsWith('-'))

  switch (sousCommande) {
    case 'rm':
      return suppression('Supprimer des fichiers suivis par Git')
    case 'clean':
      // `-n` : git décrit ce qu'il supprimerait, sans le faire.
      return aLOption(reste, 'n', ['--dry-run'])
        ? []
        : suppression('Supprimer les fichiers que Git ne suit pas')
    case 'branch':
      return aLOption(reste, 'dD', ['--delete']) ? suppression('Supprimer une branche Git') : []
    case 'tag':
      return aLOption(reste, 'd', ['--delete']) ? suppression('Supprimer une étiquette Git') : []
    case 'stash':
      return positionnels[0] === 'drop' || positionnels[0] === 'clear'
        ? suppression('Supprimer des modifications mises de côté (git stash)')
        : []
    case 'checkout':
      return checkoutAbandonneDesModifications(reste) ? suppression(ABANDONNER_MODIFICATIONS) : []
    case 'restore':
      return restoreTouchLeDossierDeTravail(reste) ? suppression(ABANDONNER_MODIFICATIONS) : []
    case 'reset':
      return reste.includes('--hard') ? suppression(ABANDONNER_MODIFICATIONS) : []
    case 'switch':
      return aLOption(reste, 'f', ['--force', '--discard-changes'])
        ? suppression(ABANDONNER_MODIFICATIONS)
        : []
    case 'push':
      return constatsPush(reste, positionnels)
    case 'worktree':
      return positionnels[0] === 'remove' || positionnels[0] === 'prune'
        ? suppression('Supprimer un dossier de travail Git')
        : []
    default:
      return []
  }
}

function constatsPush(reste: string[], positionnels: string[]): Constat[] {
  const supprimeUneBranche =
    aLOption(reste, 'd', ['--delete', '--prune', '--mirror']) ||
    positionnels.some((v) => v.startsWith(':'))
  if (supprimeUneBranche) return suppression('Supprimer une branche sur le dépôt distant')
  const force =
    aLOption(reste, 'f', ['--force', '--force-with-lease', '--force-if-includes']) ||
    positionnels.some((v) => v.startsWith('+'))
  return force ? suppression("Écraser l'historique du dépôt distant (push forcé)") : []
}

/** `git checkout` change de branche ou écrase des fichiers par leur version enregistrée.
 *  Écrase : `-- chemin`, `.`, `-f`, deux arguments ou plus (`git checkout main src/a.ts`), ou
 *  un seul qui a l'air d'un fichier. Un nom de branche sans extension passe. */
function checkoutAbandonneDesModifications(reste: string[]): boolean {
  const optionsAValeur = new Set(['-b', '-B', '--orphan'])
  const ecrasantes = new Set(['-f', '--force', '--ours', '--theirs', '-p', '--patch'])
  const positionnels: string[] = []
  for (let i = 0; i < reste.length; i++) {
    const valeur = reste[i]
    if (valeur === '--') return i < reste.length - 1
    if (optionsAValeur.has(valeur)) {
      i++
      continue
    }
    if (ecrasantes.has(valeur) || valeur.startsWith('--pathspec-from-file')) return true
    if (!valeur.startsWith('-')) positionnels.push(valeur)
  }
  if (positionnels.length >= 2) return true
  const [seul] = positionnels
  return seul !== undefined && ressembleAUnChemin(seul)
}

function ressembleAUnChemin(valeur: string): boolean {
  return (
    valeur === '.' ||
    valeur.startsWith('./') ||
    valeur.startsWith('.\\') ||
    valeur.includes('\\') ||
    valeur.includes('*') ||
    /\.[A-Za-z][A-Za-z0-9]{0,5}$/.test(valeur)
  )
}

/** `git restore --staged` seul retire de l'index sans toucher aux fichiers. */
function restoreTouchLeDossierDeTravail(reste: string[]): boolean {
  const index = aLOption(reste, 'S', ['--staged'])
  const dossier = aLOption(reste, 'W', ['--worktree'])
  return !index || dossier
}

function constatsFind(args: Mot[], contexte: Contexte): Constat[] {
  const constats: Constat[] = []
  for (let i = 0; i < args.length; i++) {
    const valeur = args[i].valeur
    if (valeur === '-delete') constats.push(...suppression(SUPPRIMER_FICHIERS))
    if (!['-exec', '-execdir', '-ok', '-okdir'].includes(valeur)) continue
    const fin = args.findIndex((m, j) => j > i && (m.valeur === ';' || m.valeur === '+'))
    constats.push(...analyserMots(args.slice(i + 1, fin === -1 ? undefined : fin), contexte))
    if (fin !== -1) i = fin
  }
  return constats
}

function supprimeAvecDocker(nom: string, valeurs: string[]): boolean {
  const positionnels = valeurs.filter((v) => !v.startsWith('-'))
  const compose =
    nom === 'docker-compose'
      ? positionnels
      : positionnels[0] === 'compose'
        ? positionnels.slice(1)
        : null
  if (compose) {
    const supprimeLesVolumes = valeurs.some(
      (v) => v === '-v' || v === '--volumes' || v.startsWith('--rmi')
    )
    return compose.includes('rm') || (compose.includes('down') && supprimeLesVolumes)
  }
  // `docker rm`, `docker container rm`, `docker system prune`…
  return positionnels.slice(0, 2).some((v) => v === 'rm' || v === 'rmi' || v === 'prune')
}

/** `New-Item -Force` sur un fichier existant le remplace par un fichier vide. Sur un dossier,
 *  c'est l'équivalent courant de `mkdir -p` : il passe. */
function remplaceUnFichierExistant(valeurs: string[]): boolean {
  const force = valeurs.some((v) => /^-f(?:o(?:r(?:c(?:e)?)?)?)?(?::\$true)?$/i.test(v))
  if (!force) return false
  const i = valeurs.findIndex((v) => /^-(?:itemtype|type|it)$/i.test(v))
  const type = i === -1 ? '' : (valeurs[i + 1] ?? '')
  return !/^d/i.test(type)
}

/** Requête HTTP `DELETE` (`curl -X DELETE`, `Invoke-RestMethod -Method Delete`) ou commande
 *  `gh … delete`. */
function envoieUneSuppression(nom: string, valeurs: string[]): boolean {
  const positionnels = valeurs.filter((v) => !v.startsWith('-'))
  if (nom === 'gh' && positionnels.slice(0, 3).includes('delete')) return true
  if ((nom === 'http' || nom === 'https') && positionnels[0]?.toUpperCase() === 'DELETE') {
    return true
  }
  return valeurs.some(
    (v, i) =>
      /^(?:-X|--request=|--method=|-method:)DELETE$/i.test(v) ||
      (/^(?:-X|--request|--method|-me(?:t(?:h(?:o(?:d)?)?)?)?)$/i.test(v) &&
        valeurs[i + 1]?.toUpperCase() === 'DELETE')
  )
}

// ---------- Base de données ----------

const CLIENTS_DE_BASE = new Set([
  'sqlcmd',
  'osql',
  'isql',
  'bcp',
  'mssql-cli',
  'mssql',
  'sqlpackage',
  'sqllocaldb',
  'psql',
  'pg_dump',
  'pg_dumpall',
  'pg_restore',
  'createdb',
  'dropdb',
  'mysql',
  'mysqldump',
  'mysqladmin',
  'mysqlsh',
  'mariadb',
  'mariadb-dump',
  'sqlite3',
  'sqlite',
  'mongosh',
  'mongo',
  'mongodump',
  'mongorestore',
  'mongoimport',
  'mongoexport',
  'redis-cli',
  'usql',
  'duckdb'
])
/** Cmdlets du module SqlServer (`Invoke-Sqlcmd`, `Backup-SqlDatabase`) et de dbatools
 *  (`Invoke-DbaQuery`, `Copy-DbaLogin`) : toutes parlent à une instance. */
const RE_CMDLET_DE_BASE = /^[a-z]+-(?:dba|sql)[a-z]\w*$/
/** Outils de migration, avec les sous-commandes qui se connectent à la base. */
const MIGRATIONS = new Map<string, readonly string[] | 'toutes'>([
  ['flyway', 'toutes'],
  ['liquibase', 'toutes'],
  ['prisma', ['migrate', 'db']],
  ['drizzle-kit', ['push', 'migrate', 'pull', 'introspect', 'drop', 'studio']]
])

function constatsDeBase(nom: string, affiche: string, valeurs: string[]): Constat[] {
  const base = (resume: string): Constat[] => [{ motif: 'base_de_donnees', resume }]
  if (CLIENTS_DE_BASE.has(nom) || RE_CMDLET_DE_BASE.test(nom)) {
    return base(`Interroger une base avec ${affiche}`)
  }
  const ef =
    nom === 'dotnet-ef' ? valeurs : nom === 'dotnet' && valeurs[0] === 'ef' ? valeurs : null
  if (ef?.some((v) => v === 'database' || v === 'dbcontext')) {
    return base('Modifier une base avec dotnet ef')
  }
  const sousCommandes = MIGRATIONS.get(nom)
  if (!sousCommandes) return []
  const premiere = valeurs.find((v) => !v.startsWith('-')) ?? ''
  return sousCommandes === 'toutes' || sousCommandes.includes(premiere)
    ? base(`Modifier une base avec ${affiche}`)
    : []
}

// ---------- Mots qui agissent hors de la position de commande ----------

const RE_METHODE_DE_SUPPRESSION = /(?:\.|::)Delete\w*\(/i
const RE_CONNEXION_A_UNE_BASE =
  /System\.Data\.SqlClient|Microsoft\.Data\.SqlClient|System\.Data\.(?:Odbc|OleDb)|\bNpgsql|MySql\.Data|Oracle\.ManagedDataAccess|\b(?:Sql|OleDb|Odbc|MySql)(?:Connection|Command|DataAdapter|BulkCopy)\b/i

/** Appels .NET écrits dans la commande : `[IO.File]::Delete(…)`, `$f.Delete()`,
 *  `New-Object System.Data.SqlClient.SqlConnection`. Un texte entre guillemets n'est lu que
 *  derrière `New-Object` ou `Add-Type`, qui en font du code ; ailleurs, c'est du texte. */
function constatsDesMembres(mots: Mot[]): Constat[] {
  const nom = nomDeCommande(mots[0]?.valeur ?? '')
  const chargeDuCode = nom === 'new-object' || nom === 'add-type'
  const lus = mots.filter((m) => chargeDuCode || !m.cite).map((m) => m.valeur)
  const constats: Constat[] = []
  const parcourt = nom === '%' || nom === 'foreach-object' || nom === 'foreach'
  if (
    lus.some((v) => RE_METHODE_DE_SUPPRESSION.test(v)) ||
    (parcourt && lus.some((v) => /^Delete\w*$/i.test(v)))
  ) {
    constats.push(...suppression(SUPPRIMER_FICHIERS))
  }
  if (lus.some((v) => RE_CONNEXION_A_UNE_BASE.test(v))) {
    constats.push({
      motif: 'base_de_donnees',
      resume: 'Ouvrir une connexion à une base de données'
    })
  }
  return constats
}

// ---------- Interface écrite par une commande ----------

const ECRIVAINS = new Set(['tee', 'tee-object', 'set-content', 'add-content', 'out-file'])

function constatsDInterface(nom: string, valeurs: string[], contexte: Contexte): Constat[] {
  if (contexte.interfaceAutorisee) return []
  const editeEnPlace =
    (nom === 'sed' || nom === 'perl') &&
    valeurs.some((v) => /^-[a-zA-Z]*i/.test(v) || v.startsWith('--in-place'))
  if (!ECRIVAINS.has(nom) && !editeEnPlace) return []
  const cible = valeurs.find((v) => !v.startsWith('-') && estFichierInterface(v))
  return cible === undefined ? [] : [constatInterface(cible)]
}

const FLUX_SANS_FICHIER = new Set([
  '',
  '/dev/null',
  '/dev/stdout',
  '/dev/stderr',
  '/dev/tty',
  'nul',
  'nul:',
  'con',
  '$null'
])

function constatsDesRedirections(
  commande: CommandeSimple,
  mots: Mot[],
  contexte: Contexte
): Constat[] {
  const constats: Constat[] = []
  for (const { operateur, cible } of commande.redirections) {
    if (operateur.includes('<') || cible.startsWith('&')) continue
    if (FLUX_SANS_FICHIER.has(cible.toLowerCase())) continue
    if (!operateur.endsWith('>>') && neProduitRien(mots)) {
      constats.push(...suppression(`${VIDER_UN_FICHIER} : ${cheminCourt(cible)}`))
    }
    if (!contexte.interfaceAutorisee && estFichierInterface(cible)) {
      constats.push(constatInterface(cible))
    }
  }
  return constats
}

/** Commande dont la sortie est vide : redirigée avec `>`, elle vide le fichier visé.
 *  `> f`, `: > f`, `true > f`, `$null > f`, `cat /dev/null > f`, `type nul > f`, `echo -n > f`. */
function neProduitRien(mots: Mot[]): boolean {
  const valeurs = mots.map((m) => m.valeur.toLowerCase())
  const [nom, ...reste] = valeurs
  if (nom === undefined || valeurs.every((v) => v === '')) return true
  if (reste.length === 0) return nom === ':' || nom === 'true' || nom === '$null'
  if (['cat', 'type', 'get-content', 'gc'].includes(nom)) {
    return reste.length === 1 && SOURCES_VIDES.has(reste[0])
  }
  if (nom === 'echo') return reste.includes('-n') && reste.every((v) => v === '-n' || v === '')
  if (nom === 'printf') return reste.every((v) => v === '')
  return false
}

// ---------- Code passé en ligne ----------

/** Interpréteurs et l'option qui leur passe du code à exécuter. */
const DRAPEAUX_DE_CODE = new Map<string, readonly string[]>([
  ['node', ['-e', '--eval', '-p', '--print']],
  ['bun', ['-e', '--eval', '-p', '--print']],
  ['deno', ['eval']],
  ['python', ['-c']],
  ['python3', ['-c']],
  ['py', ['-c']],
  ['ruby', ['-e']],
  ['perl', ['-e', '-E']],
  ['php', ['-r']]
])
const RE_CODE_QUI_SUPPRIME =
  /\b(?:unlink|unlinkSync|rmSync|rmdirSync|rmtree|removedirs|truncateSync|rimraf|deleteSync)\b|\b(?:fs|fsp|promises|os|shutil)\.(?:rm|rmdir|remove|unlink|truncate)\b|\bFileUtils\.rm|\bFile\.delete\b/
const RE_CODE_QUI_PARLE_A_UNE_BASE =
  /\b(?:mssql|tedious|pyodbc|pymssql|psycopg2?|sqlite3|mysql2?|mariadb|mongodb|mongoose|knex|sequelize|typeorm|sqlalchemy|SqlConnection|SqlClient|Npgsql)\b|['"]pg['"]/i

function constatsDuCodeEnLigne(nom: string, affiche: string, valeurs: string[]): Constat[] {
  const drapeaux = DRAPEAUX_DE_CODE.get(nom)
  if (!drapeaux) return []
  const code = valeurs
    .map((v, i) => {
      if (drapeaux.includes(v)) return valeurs[i + 1] ?? ''
      const egal = drapeaux.find((d) => d.startsWith('--') && v.startsWith(`${d}=`))
      return egal ? v.slice(egal.length + 1) : ''
    })
    .join('\n')
  const constats: Constat[] = []
  if (RE_CODE_QUI_SUPPRIME.test(code)) {
    constats.push(...suppression(`Supprimer des fichiers depuis un script en ligne (${affiche})`))
  }
  if (RE_CODE_QUI_PARLE_A_UNE_BASE.test(code)) {
    constats.push({
      motif: 'base_de_donnees',
      resume: `Accéder à une base depuis un script en ligne (${affiche})`
    })
  }
  return constats
}

// ---------- Repli pour un texte mal fermé ----------

function familleDUnNomPresent(texte: string): Famille | null {
  const noms = texte.split(/[\s;|&()'"`{}<>=,]+/).map(nomDeCommande)
  if (noms.some((n) => CLIENTS_DE_SERVEUR.has(n) || CMDLETS_DE_SERVEUR.has(n))) return 'serveur'
  const supprime = noms.some(
    (n) => SUPPRESSIONS.has(n) || (RE_VERBE_DE_SUPPRESSION.test(n) && !SESSION_SEULEMENT.has(n))
  )
  if (supprime) return 'suppression'
  if (noms.some((n) => CLIENTS_DE_BASE.has(n) || RE_CMDLET_DE_BASE.test(n))) {
    return 'base_de_donnees'
  }
  return null
}
