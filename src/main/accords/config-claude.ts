import { win32 } from 'path'
import type { AppelOutil } from './regles'
import { cheminReel } from './dossier-donnees'
import {
  ALIAS_HOME,
  contientLaForme,
  echapper,
  nomHorsCheminAbsolu,
  normaliser,
  normaliserChemin,
  sousChemin
} from './textes-chemins'

// La configuration de Claude Code est chargée à chaque séance (`settingSources: user, project,
// local`) : réglages, hooks et règles d'accord y sont définis. Un agent qui l'écrirait fixerait ses
// propres droits pour toutes les séances suivantes. Refus net, sans demande d'accord, de toute
// écriture dans :
//   - le dossier de configuration de l'utilisateur (`~/.claude/`, ou `CLAUDE_CONFIG_DIR`) tout
//     entier : settings*.json, hooks, CLAUDE.md global, agents, commands… ;
//   - le fichier `~/.claude.json` (serveurs MCP et état de l'utilisateur) ;
//   - dans n'importe quel dossier, `.claude/settings.json` et `.claude/settings.local.json`.
// Le `CLAUDE.md` d'un projet et le reste de son dossier `.claude` (agents, commands) restent
// modifiables. La lecture est permise (`Read`, `Glob`, `Grep`). Fonctions pures.
// Outils à chemin (`Write`, `Edit`, `MultiEdit`, `NotebookEdit`) : le chemin est comparé tel
// qu'écrit et sous sa forme réelle (`cheminReel`). Commandes (Bash, PowerShell…) : refusées si
// elles citent un de ces chemins, si elles citent `settings.json` ou `settings.local.json` avec un
// dossier `.claude`, ou si elles vont au dossier personnel (`cd ~`) puis citent un `.claude`
// relatif. Une commande ne dit pas si elle lit ou écrit : même une lecture par `cat` est refusée,
// l'agent passe par `Read`.
// Limite : un filet, pas une frontière ; un chemin construit à l'exécution (`'.cla'+'ude'`), un
// joker (`.cl*`), un lien ou un nom court dans une commande, un dossier courant changé par une
// commande précédente, ou un script lancé par la commande lui échappent. Le reste du dossier
// `.claude` d'un projet (hooks, scripts que ses réglages appellent) n'est pas gardé, ni les
// réglages « managed » du poste.

export interface ConfigClaude {
  /** Dossier personnel de l'utilisateur. */
  home: string
  /** `CLAUDE_CONFIG_DIR` s'il est défini : Claude Code lit alors ce dossier au lieu de `~/.claude`. */
  dossierConfig: string | null
}

export const REFUS_CONFIG_CLAUDE =
  "La configuration de Claude Code est interdite aux agents en écriture : ~/.claude, ~/.claude.json, .claude/settings.json et .claude/settings.local.json fixent les droits de toutes les séances. Tu peux les lire avec Read ; pour les changer, l'utilisateur doit le faire lui-même."

/** Les champs de l'entrée d'un outil qui portent un chemin. */
const CLES_DE_CHEMIN = ['file_path', 'notebook_path', 'path']
const OUTILS_DE_LECTURE = new Set(['Read', 'Glob', 'Grep'])
/** Écritures du dossier personnel propres à Windows, en plus de `ALIAS_HOME`. */
const ALIAS_HOME_WINDOWS = ['$env:homepath', '$homepath', '%homepath%']
const REGLAGES = /(?<![\p{L}\p{N}_-])settings(?:\.local)?\.json(?![\p{L}\p{N}_-])/u
const FICHIER_REGLAGES = /(?:^|\/)\.claude\/settings(?:\.local)?\.json$/
/** `cd ~`, `Set-Location $env:USERPROFILE`, `pushd %USERPROFILE%` : un déplacement vers le dossier
 *  personnel lui-même, pas vers un de ses sous-dossiers. */
const ALLER_AU_HOME = new RegExp(
  `(?:^|[\\s;&|(])(?:cd|chdir|pushd|sl|set-location|push-location)\\s+(?:[-/][a-z]+\\s+)*` +
    `(?:${[...ALIAS_HOME, ...ALIAS_HOME_WINDOWS].map(echapper).join('|')})` +
    `/?(?=[\\s;&|)]|$)`,
  'u'
)

/** `null` : l'appel est permis. Les outils de l'application (`mcp__…`) et les outils de lecture
 *  ne sont pas concernés. */
export function refusConfigClaude(
  appel: AppelOutil,
  config: ConfigClaude,
  dossierCourant: string
): string | null {
  if (appel.outil.startsWith('mcp__') || OUTILS_DE_LECTURE.has(appel.outil)) return null
  if (cheminEcritProtege(appel, config, dossierCourant)) return REFUS_CONFIG_CLAUDE
  const commande = appel.entree.command
  if (typeof commande === 'string' && commandeVisantLaConfig(commande, config, dossierCourant)) {
    return REFUS_CONFIG_CLAUDE
  }
  return null
}

/** Les dossiers de configuration de l'utilisateur, écrits et réels. */
function dossiersProteges(config: ConfigClaude, base: string): string[] {
  const ecrits = [win32.join(config.home, '.claude')]
  if (config.dossierConfig !== null && config.dossierConfig !== '') {
    ecrits.push(win32.resolve(base, config.dossierConfig))
  }
  return [...ecrits, ...ecrits.map((d) => cheminReel(d, base, config.home) ?? d)].map(
    normaliserChemin
  )
}

function fichiersProteges(config: ConfigClaude, base: string): string[] {
  const ecrit = win32.join(config.home, '.claude.json')
  return [ecrit, cheminReel(ecrit, base, config.home) ?? ecrit].map(normaliserChemin)
}

function cheminEcritProtege(
  appel: AppelOutil,
  config: ConfigClaude,
  dossierCourant: string
): boolean {
  const dossiers = dossiersProteges(config, dossierCourant)
  const fichiers = fichiersProteges(config, dossierCourant)
  for (const cle of CLES_DE_CHEMIN) {
    const valeur = appel.entree[cle]
    if (typeof valeur !== 'string' || valeur === '') continue
    const formes = [
      cheminReel(valeur, dossierCourant, config.home),
      resoudre(valeur, dossierCourant)
    ]
    for (const forme of formes) {
      if (forme === null) continue
      const chemin = normaliserChemin(forme)
      if (
        FICHIER_REGLAGES.test(chemin) ||
        fichiers.includes(chemin) ||
        dossiers.some((d) => chemin === d || chemin.startsWith(`${d}/`))
      ) {
        return true
      }
    }
  }
  return false
}

/** Le chemin résolu sur le texte seul, sans toucher au disque. */
function resoudre(chemin: string, dossierCourant: string): string | null {
  try {
    return win32.resolve(dossierCourant, chemin)
  } catch {
    return null
  }
}

/** Les formes sous lesquelles une commande peut écrire un chemin absolu : Windows, Git Bash
 *  (`/c/…`, `/mnt/c/…`), et la fin sans lecteur (`..\..\Users\x\.claude`). */
function formesDe(chemin: string): string[] {
  const formes = [chemin]
  const lecteur = /^([a-z]):\/(.*)$/.exec(chemin)
  if (lecteur) formes.push(`/${lecteur[1]}/${lecteur[2]}`, `/mnt/${lecteur[1]}/${lecteur[2]}`)
  if (lecteur) formes.push(lecteur[2])
  return formes
}

function commandeVisantLaConfig(
  commande: string,
  config: ConfigClaude,
  dossierCourant: string
): boolean {
  const lu = normaliser(commande)
  const home = normaliserChemin(config.home)
  const formes: string[] = []
  for (const dossier of dossiersProteges(config, dossierCourant)) {
    formes.push(...formesDe(dossier))
    const depuisHome = sousChemin(dossier, home)
    if (depuisHome !== null) {
      for (const alias of [...ALIAS_HOME, ...ALIAS_HOME_WINDOWS]) {
        formes.push(`${alias}/${depuisHome}`)
      }
    }
  }
  // `~/.claude.json` : la forme `~/.claude` le couvre (le point n'est pas un caractère de nom), les
  // formes absolues du fichier se déduisent du dossier personnel.
  formes.push(...fichiersProteges(config, dossierCourant).flatMap(formesDe))
  if (formes.some((forme) => contientLaForme(lu, forme))) return true
  if (lu.includes('claude_config_dir')) return true

  const dossierClaude = nomHorsCheminAbsolu(lu, '.claude', [])
  const courantEstLeHome = normaliserChemin(dossierCourant) === home
  // `cd .claude; echo x > settings.json`, `echo x > .claude/settings.local.json`.
  if (REGLAGES.test(lu) && /(?<![\p{L}\p{N}_.-])\.claude(?![\p{L}\p{N}_-])/u.test(lu)) return true
  // `cd ~ && echo x >> .claude/CLAUDE.md` : `.claude` relatif, depuis le dossier personnel.
  return dossierClaude && (courantEstLeHome || ALLER_AU_HOME.test(lu))
}
