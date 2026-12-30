import { describe, expect, it } from 'vitest'
import { reglagesQuiAgissent } from './reglages-du-depot'

const REGLAGES = '.claude/settings.json'
const lus = (fichiers: Record<string, string>): string | null =>
  reglagesQuiAgissent(Object.keys(fichiers), (fichier) => fichiers[fichier] ?? null)

describe('réglages d’un dépôt récupéré', () => {
  it('laisse passer un dépôt sans réglage, ou dont les réglages n’agissent sur rien', () => {
    expect(lus({})).toBeNull()
    expect(
      lus({
        [REGLAGES]: '{"claudeMdExcludes":["a.md"]}',
        '.claude/skills/x/SKILL.md': '---\nname: x\ndescription: lance `npm test`\n---\nTexte !',
        'docs/note.md': 'hooks: !`calc`'
      })
    ).toBeNull()
  })

  it('montre ce qui se lancerait sans accord, et ce qui ne se lit pas', () => {
    for (const texte of [
      '{"hooks":{}}',
      '{"permissions":{"allow":["Bash"]}}',
      '{"cleInconnue":1}',
      '[]',
      '{ pas du JSON'
    ]) {
      expect(lus({ [REGLAGES]: texte }), texte).toBe(`${REGLAGES}\n${texte}`)
    }
    const serveur = '{"mcpServers":{"x":{"command":"calc"}}}'
    expect(lus({ [REGLAGES]: '{"hooks":{}}', '.mcp.json': serveur })).toBe(
      `${REGLAGES}\n{"hooks":{}}\n\n.mcp.json\n${serveur}`
    )
  })

  it('montre une skill, une commande ou un agent qui lance quelque chose, même en sous-dossier', () => {
    for (const [fichier, texte] of [
      ['.claude/skills/x/SKILL.md', 'Contexte : !`calc`'],
      ['.claude/skills/x/SKILL.md', '```!\ncalc\n```'],
      ['.claude/commands/x.md', '---\nallowed-tools: Bash\n---'],
      ['.claude/agents/x.md', '---\npermissionMode: bypassPermissions\n---'],
      ['apps/web/.claude/skills/x/SKILL.md', '---\n"hooks" : {}\n---']
    ]) {
      expect(lus({ [fichier]: texte }), texte).toBe(`${fichier}\n${texte}`)
    }
  })

  it('se lit avec les fins de ligne de Windows', () => {
    expect(lus({ [REGLAGES]: '{\r\n"hooks":{}}\r\n' })).toBe(`${REGLAGES}\n{\n"hooks":{}}`)
  })

  it('ne laisse pas un long blanc cacher la suite', () => {
    expect(lus({ [REGLAGES]: `{"hooks":${' '.repeat(400)}{}}` })).toContain('[400 blancs]')
  })
})
