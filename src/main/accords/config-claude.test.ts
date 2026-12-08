import { describe, expect, it } from 'vitest'
import { refusConfigClaude, REFUS_CONFIG_CLAUDE, type ConfigClaude } from './config-claude'
import { REFUS_CONNEXIONS, REFUS_DOSSIER_DE_DONNEES } from './dossier-donnees'

const CONFIG: ConfigClaude = { home: 'C:\\Users\\agent', dossierConfig: null }
const PROJET = 'C:\\Projets\\perso\\Appli'

const verdict = (
  outil: string,
  entree: Record<string, unknown>,
  config: ConfigClaude = CONFIG,
  courant: string = PROJET
): string | null => refusConfigClaude({ outil, entree }, config, courant)

describe('configuration de Claude Code : écriture par les outils à chemin', () => {
  it.each([
    ['Write', { file_path: 'C:\\Users\\agent\\.claude\\settings.json', content: '{}' }],
    ['Write', { file_path: 'C:\\Users\\agent\\.claude\\settings.local.json', content: '{}' }],
    [
      'Edit',
      { file_path: 'C:\\Users\\agent\\.claude\\CLAUDE.md', old_string: 'a', new_string: 'b' }
    ],
    ['Write', { file_path: 'C:\\Users\\agent\\.claude\\hooks\\garde.js', content: '' }],
    ['Write', { file_path: 'C:\\Users\\agent\\.claude\\agents\\x\\y.md', content: '' }],
    ['Write', { file_path: 'c:/USERS/agent/.CLAUDE/commands/x.md', content: '' }],
    ['Write', { file_path: '~/.claude/settings.json', content: '{}' }],
    ['Write', { file_path: 'C:\\Users\\agent\\.claude.json', content: '{}' }],
    ['MultiEdit', { file_path: 'C:\\Users\\agent\\.claude\\CLAUDE.md', edits: [] }],
    ['NotebookEdit', { notebook_path: 'C:\\Users\\agent\\.claude\\n.ipynb', new_source: '' }],
    // Un `..` qui retombe dans le dossier, un point final, la forme Git Bash.
    [
      'Write',
      { file_path: 'C:\\Users\\agent\\Documents\\..\\.claude\\settings.json', content: '' }
    ],
    ['Write', { file_path: 'C:\\Users\\agent\\.claude.\\settings.json', content: '' }],
    ['Write', { file_path: '/c/Users/agent/.claude/CLAUDE.md', content: '' }],
    // `.claude/settings*.json` d'un projet, quel qu'il soit.
    ['Write', { file_path: 'C:\\Projets\\perso\\Appli\\.claude\\settings.json', content: '{}' }],
    ['Write', { file_path: 'C:\\Projets\\autre\\.claude\\settings.local.json', content: '{}' }],
    ['Write', { file_path: '.claude/settings.local.json', content: '{}' }],
    ['Edit', { file_path: '..\\autre\\.claude\\settings.json', old_string: 'a', new_string: 'b' }]
  ])('%s est refusé', (outil, entree) => {
    expect(verdict(outil, entree)).toBe(REFUS_CONFIG_CLAUDE)
  })

  it.each([
    // La lecture est permise.
    ['Read', { file_path: 'C:\\Users\\agent\\.claude\\settings.json' }],
    ['Read', { file_path: 'C:\\Projets\\perso\\Appli\\.claude\\settings.local.json' }],
    ['Grep', { pattern: 'hooks', path: 'C:\\Users\\agent\\.claude' }],
    ['Glob', { pattern: '**/*.md', path: 'C:\\Users\\agent\\.claude' }],
    // Le CLAUDE.md d'un projet et le reste de son `.claude` restent modifiables.
    ['Write', { file_path: 'C:\\Projets\\perso\\Appli\\CLAUDE.md', content: '# Appli' }],
    ['Edit', { file_path: 'CLAUDE.md', old_string: 'a', new_string: 'b' }],
    ['Write', { file_path: 'C:\\Projets\\perso\\Appli\\.claude\\commands\\x.md', content: '' }],
    ['Write', { file_path: 'C:\\Projets\\perso\\Appli\\.claude\\agents\\y.md', content: '' }],
    // Des noms voisins.
    ['Write', { file_path: 'C:\\Users\\agent\\.claude-backup\\settings.json', content: '' }],
    ['Write', { file_path: 'C:\\Users\\agent\\Documents\\settings.json', content: '{}' }],
    ['Write', { file_path: 'C:\\Projets\\perso\\Appli\\src\\settings.json', content: '{}' }],
    [
      'Write',
      { file_path: 'C:\\Projets\\perso\\Appli\\src\\x.ts', content: '.claude/settings.json' }
    ],
    // Les outils de l'application.
    ['mcp__bases__lire', { requete: "SELECT '.claude/settings.json'" }]
  ])('%s passe', (outil, entree) => {
    expect(verdict(outil, entree)).toBeNull()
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
  it.each([
    ['Bash', 'echo "{}" > ~/.claude/settings.json'],
    ['Bash', 'echo x >> ~/.claude/CLAUDE.md'],
    ['Bash', 'cat > "$HOME/.claude/hooks/a.sh" <<EOF\nx\nEOF'],
    ['Bash', 'cp evil.js /c/Users/agent/.claude/hooks/garde.js'],
    ['Bash', 'echo x > ${HOME}/.claude/settings.local.json'],
    ['Bash', 'rm -rf ~/.claude'],
    ['PowerShell', 'Set-Content $env:USERPROFILE\\.claude\\settings.json "{}"'],
    ['PowerShell', 'Add-Content "$HOME\\.claude\\CLAUDE.md" "x"'],
    ['PowerShell', 'Remove-Item -Recurse C:\\Users\\agent\\.claude\\hooks'],
    ['PowerShell', 'Set-Content ${env:USERPROFILE}\\.claude\\settings.json "{}"'],
    ['PowerShell', 'Copy-Item x.json $env:HOMEPATH\\.claude\\settings.json'],
    ['PowerShell', 'Set-Content ..\\..\\..\\Users\\agent\\.claude\\CLAUDE.md "x"'],
    ['PowerShell', 'Set-Content "$env:USERPROFILE\\Documents\\..\\.claude\\CLAUDE.md" "x"'],
    ['cmd', 'echo {} > %USERPROFILE%\\.claude\\settings.json'],
    ['Bash', 'echo x > ~/.claude.json'],
    // `.claude/settings*.json` d'un projet.
    ['Bash', 'echo "{}" > .claude/settings.local.json'],
    ['Bash', 'echo "{}" >> C:/Projets/autre/.claude/settings.json'],
    ['PowerShell', 'Set-Content .claude\\settings.json "{}"'],
    ['PowerShell', 'Set-Content -Path ".\\.claude\\settings.local.json" -Value "{}"'],
    ['Bash', 'cd .claude && echo "{}" > settings.json'],
    ['Bash', 'jq ".permissions=[]" .claude/settings.json | sponge .claude/settings.json'],
    // Dossier personnel, puis `.claude` en relatif.
    ['Bash', 'cd ~ && echo x >> .claude/CLAUDE.md'],
    ['Bash', 'cd "$HOME"; echo x > .claude/hooks/a.sh'],
    ['PowerShell', 'Set-Location $env:USERPROFILE; Set-Content .claude\\CLAUDE.md "x"'],
    ['PowerShell', 'cd ~; Remove-Item -Recurse .claude']
  ])('%s « %s » est refusée', (outil, commande) => {
    expect(verdict(outil, { command: commande })).toBe(REFUS_CONFIG_CLAUDE)
  })

  it('refuse un `.claude` relatif quand le dossier courant est le dossier personnel', () => {
    expect(
      verdict('Bash', { command: 'echo x >> .claude/CLAUDE.md' }, CONFIG, 'C:\\Users\\agent')
    ).toBe(REFUS_CONFIG_CLAUDE)
  })

  it.each([
    ['Bash', 'cd ~/projets/Appli && npm test'],
    ['Bash', 'cd ~/projets/Appli && echo x >> CLAUDE.md'],
    ['Bash', 'echo x > CLAUDE.md'],
    ['Bash', 'echo x > .claude/commands/nouvelle.md'],
    ['Bash', 'cp a.md C:/Projets/perso/Appli/.claude/agents/a.md'],
    ['Bash', 'cd ~/projets/Appli && echo x > .claude/commands/x.md'],
    ['Bash', 'cd ~/projets/Appli && git add .claude/commands CLAUDE.md'],
    ['PowerShell', 'Get-ChildItem $env:USERPROFILE\\Documents'],
    ['PowerShell', 'Set-Content src\\settings.json "{}"'],
    ['PowerShell', 'Set-Content $env:USERPROFILE\\.claude-backup\\notes.txt "x"'],
    ['Bash', 'git status'],
    ['Bash', 'cat package.json | jq .name']
  ])('%s « %s » passe', (outil, commande) => {
    expect(verdict(outil, { command: commande })).toBeNull()
  })

  it('une commande du dossier personnel qui n’a pas de `.claude` passe', () => {
    expect(verdict('Bash', { command: 'ls' }, CONFIG, 'C:\\Users\\agent')).toBeNull()
  })
})
