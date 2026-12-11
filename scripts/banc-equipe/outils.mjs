// Aides communes du banc : commandes, copies de travail, Electron.

import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RACINE } from './taches.mjs'

/** Tout ce que le banc écrit hors du dépôt : copies de travail, données d'essai, journaux. */
export const DOSSIER_DU_BANC = process.env.BANC_EQUIPE_DOSSIER ?? join(tmpdir(), 'banc-equipe')
/** Les applications construites, une par variante. Dans le dépôt pour que Node y trouve
 *  `node_modules` ; `out-*` est ignoré par Git. */
export const DOSSIER_DES_APPLICATIONS = join(RACINE, 'out-banc')

/** Lance une commande ; rend `{ code, sortie }` sans jamais lever. `shell` pour npm et npx. */
export function lancer(commande, arguments_, options = {}) {
  const { delaiMs = 10 * 60 * 1000, ...reste } = options
  return new Promise((resoudre) => {
    execFile(
      commande,
      arguments_,
      { maxBuffer: 64 * 1024 * 1024, windowsHide: true, timeout: delaiMs, ...reste },
      (erreur, sortie, erreurs) => {
        resoudre({
          code: erreur ? (typeof erreur.code === 'number' ? erreur.code : 1) : 0,
          horsDelai: erreur?.killed === true,
          sortie: `${sortie ?? ''}${erreurs ?? ''}`
        })
      }
    )
  })
}

export function git(dossier, ...arguments_) {
  return lancer('git', arguments_, { cwd: dossier })
}

/** npm et npx sont des scripts `.cmd` sous Windows : ils passent par l'interpréteur. */
export function npx(dossier, arguments_, delaiMs) {
  return lancer('npx', arguments_, { cwd: dossier, shell: true, delaiMs })
}

/** Copie `node_modules` du dépôt : une vraie copie, pour qu'un `npm install` d'un agent ne
 *  touche jamais aux dépendances du dépôt. robocopy sort de 0 à 7 quand tout va bien. */
export async function copierDependances(destination) {
  const { code, sortie } = await lancer(
    'robocopy',
    [join(RACINE, 'node_modules'), join(destination, 'node_modules'), '/E', '/MT:32', '/XD', '.cache', '.vite', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:1', '/W:1'],
    { delaiMs: 15 * 60 * 1000 }
  )
  if (code >= 8) throw new Error(`Copie de node_modules impossible (robocopy ${code}) : ${sortie.slice(-400)}`)
}

/** Clone le dépôt dans `destination`, remis à `commit` sur une branche `main`, sans dépôt
 *  distant : rien de ce qu'un agent y fait ne peut partir ni toucher au vrai dépôt. */
export async function clonerLeDepot(destination, commit) {
  const etapes = [
    // Fins de ligne laissées telles qu'elles sont dans le dépôt (LF) : converties en CRLF, elles
    // faisaient signaler chaque ligne par le lint, plus de 50 000 avertissements que les agents
    // lisaient et commentaient à chaque vérification.
    [RACINE, ['clone', '--quiet', '--no-hardlinks', '-c', 'core.autocrlf=false', RACINE, destination]],
    [destination, ['checkout', '--quiet', '-B', 'main', commit]],
    [destination, ['remote', 'remove', 'origin']],
    [destination, ['config', 'user.name', 'Banc']],
    [destination, ['config', 'user.email', 'banc@exemple.invalid']]
  ]
  for (const [dossier, arguments_] of etapes) {
    const { code, sortie } = await git(dossier, ...arguments_)
    if (code !== 0) throw new Error(`git ${arguments_.join(' ')} : ${sortie.slice(-400)}`)
  }
  await oublierLaSuite(destination)
}

/** Retire de la copie tout ce qui mène au-delà du commit de départ (branche du dépôt source,
 *  étiquettes, journal des références) : sinon l'agent lirait la solution par `git log --all`. */
async function oublierLaSuite(destination) {
  const references = (await git(destination, 'for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/tags')).sortie
    .split('\n')
    .map((ligne) => ligne.trim())
    .filter((reference) => reference && reference !== 'refs/heads/main')
  for (const reference of references) await git(destination, 'update-ref', '-d', reference)
  for (const arguments_ of [['reflog', 'expire', '--expire=now', '--all'], ['gc', '--prune=now', '--quiet']]) {
    const { code, sortie } = await git(destination, ...arguments_)
    if (code !== 0) throw new Error(`git ${arguments_.join(' ')} : ${sortie.slice(-400)}`)
  }
}

export function dossierNeuf(...segments) {
  const dossier = join(DOSSIER_DU_BANC, ...segments)
  rmSync(dossier, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  mkdirSync(dossier, { recursive: true })
  return dossier
}

/**
 * Lance l'application `application` (un dossier avec `package.json` et `out/`) avec un scénario,
 * sur un dossier de données d'essai. Rend les lignes écrites par le scénario dans la console.
 * `electron` : l'exécutable à utiliser (celui du dépôt, ou celui de la copie jugée).
 */
export function jouerScenario({ electron, application, donnees, scenario, delaiS, surLigne }) {
  const environnement = {
    ...process.env,
    OFFICEWORKING_DONNEES: donnees,
    OFFICEWORKING_SCENARIO: scenario,
    OFFICEWORKING_DELAI_MAX: String(delaiS)
  }
  // Hérité d'un terminal de Claude Code ou d'Electron, il ferait d'Electron un simple Node.
  delete environnement.ELECTRON_RUN_AS_NODE
  // Les séances seraient facturées à l'API au lieu de l'abonnement.
  delete environnement.ANTHROPIC_API_KEY
  return new Promise((resoudre) => {
    const enfant = spawn(electron, [application], { env: environnement, windowsHide: true })
    const lignes = []
    let reste = ''
    const lire = (morceau) => {
      reste += morceau
      const parties = reste.split(/\r?\n/)
      reste = parties.pop() ?? ''
      for (const ligne of parties) {
        lignes.push(ligne)
        surLigne?.(ligne)
      }
    }
    enfant.stdout.on('data', (d) => lire(d.toString('utf8')))
    enfant.stderr.on('data', (d) => lire(d.toString('utf8')))
    const garde = setTimeout(() => enfant.kill(), (delaiS + 60) * 1000)
    // `exit`, pas `close` : un shell laissé ouvert par un agent (une commande qui attend une
    // saisie) garde la sortie de l'application ouverte bien après sa fermeture.
    enfant.on('exit', (code) => {
      clearTimeout(garde)
      if (reste) lignes.push(reste)
      resoudre({ code, lignes })
    })
  })
}

/** Arrête ce qu'une tâche a laissé tourner : tout processus dont la ligne de commande cite le
 *  dossier de la tâche (`banc-equipe/<nom>`). Rend le nombre de processus arrêtés. */
export async function arreterLesRestes(nom) {
  const motif = `banc-equipe[\\/]+${nom}([\\/" ]|$)`
  const commande = [
    `$restes = @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match '${motif}' })`,
    '$restes | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }',
    '$restes.Count'
  ].join('; ')
  const { sortie } = await lancer(
    'powershell',
    ['-NoProfile', '-NonInteractive', '-Command', commande],
    { delaiMs: 60 * 1000 }
  )
  return Number(sortie.trim().split(/\r?\n/).at(-1)) || 0
}

export function electronDe(dossier) {
  const executable = join(dossier, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (!existsSync(executable)) throw new Error(`Electron introuvable dans ${dossier}`)
  return executable
}
