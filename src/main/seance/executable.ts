import { app } from 'electron'
import { join } from 'path'

/** Dans l'application installée, le code vit dans une archive d'où un exécutable ne se lance
 *  pas : celui de Claude Code en est sorti à l'empaquetage (`asarUnpack`), et on le désigne
 *  là. En développement, le SDK le trouve seul. */
export function executableClaudeCode(): string | undefined {
  if (!app.isPackaged) return undefined
  return join(
    process.resourcesPath,
    'app.asar.unpacked',
    'node_modules',
    '@anthropic-ai',
    `claude-agent-sdk-${process.platform}-${process.arch}`,
    process.platform === 'win32' ? 'claude.exe' : 'claude'
  )
}
