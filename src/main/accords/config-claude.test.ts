import { describe, expect, it } from 'vitest'
import { refusConfigClaude, REFUS_CONFIG_CLAUDE, type ConfigClaude } from './config-claude'
import { REFUS_CONNEXIONS, REFUS_DOSSIER_DE_DONNEES } from './dossier-donnees'

// Chaque test regroupe les cas d'une même règle et rend la liste de ceux qui échouent : un test
// rouge les montre tous d'un coup.

const CONFIG: ConfigClaude = { home: 'C:\\Users\\agent', dossierConfig: null }
const PROJET = 'C:\\Projets\\perso\\Appli'

type Appel = [string, Record<string, unknown>]

const verdict = (
  outil: string,
  entree: Record<string, unknown>,
  config: ConfigClaude = CONFIG,
  courant: string = PROJET
): string | null => refusConfigClaude({ outil, entree }, config, courant)

/** Les appels dont le verdict n'est pas `attendu`, avec le verdict obtenu. */
function ecarts(appels: Appel[], attendu: string | null): string[] {
  return appels.flatMap(([outil, entree]) => {
    const obtenu = verdict(outil, entree)
    return obtenu === attendu ? [] : [`${outil} ${JSON.stringify(entree)} → ${obtenu}`]
  })
}

const commandes = (cas: [string, string][]): Appel[] =>
  cas.map(([outil, command]) => [outil, { command }])

describe('configuration de Claude Code : écriture par les outils à chemin', () => {
  it('refuse l’écriture dans ~/.claude, ~/.claude.json et tout .claude/settings*.json', () => {
    expect(
      ecarts(
        [
          ['Write', { file_path: 'C:\\Users\\agent\\.claude\\settings.json', content: '{}' }],
          [
            'Edit',
            { file_path: 'C:\\Users\\agent\\.claude\\CLAUDE.md', old_string: 'a', new_string: 'b' }
          ],
          ['Write', { file_path: 'C:\\Users\\agent\\.claude\\hooks\\garde.js', content: '' }],
          ['Write', { file_path: 'c:/USERS/agent/.CLAUDE/commands/x.md', content: '' }],
          ['Write', { file_path: '~/.claude/settings.json', content: '{}' }],
          ['Write', { file_path: 'C:\\Users\\agent\\.claude.json', content: '{}' }],
          ['NotebookEdit', { notebook_path: 'C:\\Users\\agent\\.claude\\n.ipynb', new_source: '' }],
          // Un `..` qui retombe dans le dossier, un point final, la forme Git Bash.
          [
            'Write',
            { file_path: 'C:\\Users\\agent\\Documents\\..\\.claude\\settings.json', content: '' }
          ],
          ['Write', { file_path: 'C:\\Users\\agent\\.claude.\\settings.json', content: '' }],
          ['Write', { file_path: '/c/Users/agent/.claude/CLAUDE.md', content: '' }],
          // `.claude/settings*.json` d'un projet, quel qu'il soit.
          [
            'Write',
            { file_path: 'C:\\Projets\\autre\\.claude\\settings.local.json', content: '{}' }
          ],
          ['Write', { file_path: '.claude/settings.local.json', content: '{}' }],
          [
            'Edit',
            { file_path: '..\\autre\\.claude\\settings.json', old_string: 'a', new_string: 'b' }
          ]
        ],
        REFUS_CONFIG_CLAUDE
      )
    ).toEqual([])
  })

  it('laisse lire, écrire le CLAUDE.md et le reste du .claude d’un projet, et les noms voisins', () => {
    expect(
      ecarts(
        [
          // La lecture est permise.
          ['Read', { file_path: 'C:\\Users\\agent\\.claude\\settings.json' }],
          ['Read', { file_path: 'C:\\Projets\\perso\\Appli\\.claude\\settings.local.json' }],
          ['Grep', { pattern: 'hooks', path: 'C:\\Users\\agent\\.claude' }],
          ['Glob', { pattern: '**/*.md', path: 'C:\\Users\\agent\\.claude' }],
          // Le CLAUDE.md d'un projet et le reste de son `.claude` restent modifiables.
          ['Write', { file_path: 'C:\\Projets\\perso\\Appli\\CLAUDE.md', content: '# Appli' }],
          [
            'Write',
            { file_path: 'C:\\Projets\\perso\\Appli\\.claude\\commands\\x.md', content: '' }
          ],
          // Des noms voisins.
          ['Write', { file_path: 'C:\\Users\\agent\\.claude-backup\\settings.json', content: '' }],
          ['Write', { file_path: 'C:\\Users\\agent\\Documents\\settings.json', content: '{}' }],
          [
            'Write',
            { file_path: 'C:\\Projets\\perso\\Appli\\src\\x.ts', content: '.claude/settings.json' }
          ],
          // Les outils de l'application.
          ['mcp__bases__lire', { requete: "SELECT '.claude/settings.json'" }]
        ],
        null
      )
    ).toEqual([])
  })

  it('suit CLAUDE_CONFIG_DIR quand il est défini', () => {
    const autre: ConfigClaude = { home: 'C:\\Users\\agent', dossierConfig: 'D:\\config-claude' }
    expect(
      verdict('Write', { file_path: 'D:\\config-claude\\CLAUDE.md', content: '' }, autre)
    ).toBe(REFUS_CONFIG_CLAUDE)
    expect(verdict('Bash', { command: 'echo x >> D:/config-claude/hooks/a.sh' }, autre)).toBe(
      REFUS_CONFIG_CLAUDE
    )
    expect(verdict('Bash', { command: 'echo x > $env:CLAUDE_CONFIG_DIR/CLAUDE.md' })).toBe(
      REFUS_CONFIG_CLAUDE
    )
  })

  it('le refus est distinct de celui du dossier de données', () => {
    expect(REFUS_CONFIG_CLAUDE).not.toBe(REFUS_DOSSIER_DE_DONNEES)
    expect(REFUS_CONFIG_CLAUDE).not.toBe(REFUS_CONNEXIONS)
    expect(REFUS_CONFIG_CLAUDE).toContain('Claude Code')
  })
})

describe('configuration de Claude Code : commandes', () => {
  it('refuse une commande qui cite le dossier de l’utilisateur, sous toutes ses écritures', () => {
    const cas = commandes([
      ['Bash', 'echo "{}" > ~/.claude/settings.json'],
      ['Bash', 'cat > "$HOME/.claude/hooks/a.sh" <<EOF\nx\nEOF'],
      ['Bash', 'cp evil.js /c/Users/agent/.claude/hooks/garde.js'],
      ['Bash', 'echo x > ${HOME}/.claude/settings.local.json'],
      ['Bash', 'rm -rf ~/.claude'],
      ['PowerShell', 'Set-Content $env:USERPROFILE\\.claude\\settings.json "{}"'],
      ['PowerShell', 'Remove-Item -Recurse C:\\Users\\agent\\.claude\\hooks'],
      ['PowerShell', 'Set-Content ${env:USERPROFILE}\\.claude\\settings.json "{}"'],
      ['PowerShell', 'Copy-Item x.json $env:HOMEPATH\\.claude\\settings.json'],
      ['PowerShell', 'Set-Content ..\\..\\..\\Users\\agent\\.claude\\CLAUDE.md "x"'],
      ['PowerShell', 'Set-Content "$env:USERPROFILE\\Documents\\..\\.claude\\CLAUDE.md" "x"'],
      ['cmd', 'echo {} > %USERPROFILE%\\.claude\\settings.json'],
      ['Bash', 'echo x > ~/.claude.json']
    ])
    expect(ecarts(cas, REFUS_CONFIG_CLAUDE)).toEqual([])
  })

  it('refuse une commande qui cite .claude/settings*.json d’un projet', () => {
    const cas = commandes([
      ['Bash', 'echo "{}" > .claude/settings.local.json'],
      ['PowerShell', 'Set-Content .claude\\settings.json "{}"'],
      ['PowerShell', 'Set-Content -Path ".\\.claude\\settings.local.json" -Value "{}"'],
      ['Bash', 'cd .claude && echo "{}" > settings.json']
    ])
    expect(ecarts(cas, REFUS_CONFIG_CLAUDE)).toEqual([])
  })

  it('refuse un .claude relatif après un déplacement au dossier personnel', () => {
    const cas = commandes([
      ['Bash', 'cd ~ && echo x >> .claude/CLAUDE.md'],
      ['Bash', 'cd "$HOME"; echo x > .claude/hooks/a.sh'],
      ['PowerShell', 'Set-Location $env:USERPROFILE; Set-Content .claude\\CLAUDE.md "x"'],
      ['PowerShell', 'cd ~; Remove-Item -Recurse .claude']
    ])
    expect(ecarts(cas, REFUS_CONFIG_CLAUDE)).toEqual([])
  })

  it('refuse un `.claude` relatif quand le dossier courant est le dossier personnel', () => {
    expect(
      verdict('Bash', { command: 'echo x >> .claude/CLAUDE.md' }, CONFIG, 'C:\\Users\\agent')
    ).toBe(REFUS_CONFIG_CLAUDE)
  })

  it('laisse passer le CLAUDE.md et le .claude d’un projet, et les noms voisins', () => {
    const cas = commandes([
      ['Bash', 'echo x > CLAUDE.md'],
      ['Bash', 'echo x > .claude/commands/nouvelle.md'],
      ['Bash', 'cp a.md C:/Projets/perso/Appli/.claude/agents/a.md'],
      ['Bash', 'cd ~/projets/Appli && echo x > .claude/commands/x.md'],
      ['PowerShell', 'Get-ChildItem $env:USERPROFILE\\Documents'],
      ['PowerShell', 'Set-Content src\\settings.json "{}"'],
      ['PowerShell', 'Set-Content $env:USERPROFILE\\.claude-backup\\notes.txt "x"']
    ])
    expect(ecarts(cas, null)).toEqual([])
  })

  it('une commande du dossier personnel qui n’a pas de `.claude` passe', () => {
    expect(verdict('Bash', { command: 'ls' }, CONFIG, 'C:\\Users\\agent')).toBeNull()
  })
})
