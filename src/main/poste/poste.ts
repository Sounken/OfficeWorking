import { execFile } from 'child_process'
import { app } from 'electron'
import { existsSync, readFileSync, statSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import type { Api, VerificationPoste } from '@shared/contrat'
import {
  diagnostiquerPoste,
  extensionsAControles,
  lireVersion,
  reglagesOntDesControles,
  type ConstatsPoste
} from './diagnostic'

// Lecture seule et sans appel au service : la commande `claude --version` ne fait que s'afficher,
// et la connexion n'est vue que par la présence de son fichier, jamais lu (il contient le jeton).

const executer = promisify(execFile)

function dossierConfig(): string {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')
}

async function versionClaudeCode(): Promise<string | null> {
  try {
    // Le shell trouve `claude.exe` comme `claude.cmd` (installation par npm) ; les arguments sont fixes.
    const { stdout } = await executer('claude', ['--version'], {
      shell: true,
      timeout: 10_000,
      windowsHide: true
    })
    return lireVersion(stdout)
  } catch {
    return null
  }
}

/** Version de Claude Code livrée avec le SDK, celle qui fait travailler les agents. */
function versionMoteur(): string | null {
  try {
    const paquet = JSON.parse(
      readFileSync(
        join(app.getAppPath(), 'node_modules', '@anthropic-ai', 'claude-agent-sdk', 'package.json'),
        'utf8'
      )
    ) as { claudeCodeVersion?: unknown }
    return typeof paquet.claudeCodeVersion === 'string' ? paquet.claudeCodeVersion : null
  } catch {
    return null
  }
}

function variableRenseignee(nom: string): boolean {
  return (process.env[nom] ?? '').trim() !== ''
}

function connexion(): ConstatsPoste['connexion'] {
  if (variableRenseignee('ANTHROPIC_API_KEY')) return 'cle_api'
  if (variableRenseignee('CLAUDE_CODE_OAUTH_TOKEN')) return 'jeton'
  return existsSync(join(dossierConfig(), '.credentials.json')) ? 'compte' : 'aucune'
}

function fichierNonVide(chemin: string): boolean {
  try {
    return statSync(chemin).isFile() && statSync(chemin).size > 0
  } catch {
    return false
  }
}

/** `undefined` : absent ; `null` : présent mais illisible. */
function lireJsonDuPoste(chemin: string): unknown {
  if (!existsSync(chemin)) return undefined
  try {
    return JSON.parse(readFileSync(chemin, 'utf8')) as unknown
  } catch {
    return null
  }
}

/** Une extension déclare des contrôles par `hooks/hooks.json` ou par la clé `hooks` de son manifeste. */
function extensionADesControles(dossier: string): boolean {
  if (existsSync(join(dossier, 'hooks', 'hooks.json'))) return true
  const manifeste = lireJsonDuPoste(join(dossier, '.claude-plugin', 'plugin.json'))
  return typeof manifeste === 'object' && manifeste !== null && 'hooks' in manifeste
}

export async function verifierPoste(): Promise<VerificationPoste> {
  const config = dossierConfig()
  const reglages = lireJsonDuPoste(join(config, 'settings.json'))
  const installees = lireJsonDuPoste(join(config, 'plugins', 'installed_plugins.json'))
  return diagnostiquerPoste({
    versionClaudeCode: await versionClaudeCode(),
    versionMoteur: versionMoteur(),
    connexion: connexion(),
    consignesPersonnelles: fichierNonVide(join(config, 'CLAUDE.md')),
    extensionsAControles: extensionsAControles(installees, reglages, extensionADesControles),
    controlesDansReglages: reglagesOntDesControles(reglages),
    reglagesIllisibles: reglages === null
  })
}

export const servicePoste: Api['poste'] = {
  verifier: verifierPoste
}
