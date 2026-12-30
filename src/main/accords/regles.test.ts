import { BUILTIN_TOOL_NAMES } from '@anthropic-ai/claude-agent-sdk'
import { describe, expect, it } from 'vitest'
import {
  motifSensible,
  OUTILS_HORS_APPLICATION,
  OUTILS_SANS_EFFET,
  type ActionSensible
} from './regles'

// Chaque test regroupe les cas d'une même règle et rend la liste de ceux qui échouent, avec le
// motif obtenu : un test rouge les montre tous d'un coup.

type Outil = 'Bash' | 'PowerShell'
type Cas = [Outil, string]

function commande(
  outil: Outil,
  command: string,
  interfaceAutorisee = false
): ActionSensible | null {
  return motifSensible({ outil, entree: { command } }, interfaceAutorisee)
}

function motif(outil: Outil, command: string, interfaceAutorisee = false): string | null {
  return commande(outil, command, interfaceAutorisee)?.motif ?? null
}

/** Les cas dont le motif n'est pas `attendu` : vide quand tous passent. */
function ecarts(cas: readonly Cas[], attendu: string | null, interfaceAutorisee = false): string[] {
  return cas.flatMap(([outil, texte]) => {
    const obtenu = motif(outil, texte, interfaceAutorisee)
    return obtenu === attendu ? [] : [`${outil} « ${texte} » → ${obtenu}`]
  })
}

const bash = (...textes: string[]): Cas[] => textes.map((t) => ['Bash', t])
const ps = (...textes: string[]): Cas[] => textes.map((t) => ['PowerShell', t])

describe('commandes courantes : elles ne dérangent jamais l’utilisateur', () => {
  it('git qui ne détruit rien', () => {
    expect(
      ecarts(
        bash(
          'git add -A && git commit -m "remove rm"',
          'git commit -m "Supprime les DELETE inutiles; drop table"',
          'git log --oneline -5 && git diff --stat',
          'git checkout -b feature/accords',
          'git checkout main',
          'git checkout -',
          'git checkout v1.2.0',
          'git switch -c dev/lot-2',
          'git restore --staged src/a.ts',
          'git stash && git pull && git stash pop',
          'git branch -a -vv',
          'git push -u origin dev/lot-1',
          'git clean -fdn',
          'git tag -a v1 -m "version"'
        ),
        null
      )
    ).toEqual([])
  })

  it('un nom sensible en argument, dans une chaîne ou un commentaire n’est pas lancé', () => {
    expect(
      ecarts(
        [
          ...bash(
            'npm run rm',
            'grep -rn "rm -rf" src',
            'cat rm.txt',
            'echo "rm -rf /"',
            'echo \'sqlcmd -Q "DROP DATABASE x"\'',
            '# rm -rf tout\nnpm test',
            'command -v rm',
            'find . -name "*.rm" -print',
            'export CHEMIN=/tmp/rm && echo $CHEMIN',
            'git commit -m "$(cat <<\'EOF\'\nRetire rm et del\nrm -rf old\nEOF\n)"',
            'cat > notes.md <<EOF\nrm -rf /\nsqlcmd -Q x\nEOF'
          ),
          ...ps(
            'mkdir -Force rm',
            'Write-Host "Remove-Item x"',
            '"rm -rf"',
            '$liste.Remove(3)',
            'Get-Command Remove-Item',
            "git commit -m @'\nRemove-Item et Delete()\n'@",
            '# Remove-Item tout\nGet-Date',
            '<# rm -rf #> Get-Date'
          )
        ],
        null
      )
    ).toEqual([])
  })

  it('outils, redirections et blocs sans effet destructeur', () => {
    expect(
      ecarts(
        [
          ...bash(
            'dotnet build',
            'npm test 2>&1 | tail -20',
            'ls 2>/dev/null; echo fini > /dev/null',
            'echo "journal" > sortie.log',
            'docker run --rm -it node:22 node -v',
            'npx prisma generate',
            'node scripts/capturer.mjs index.html',
            'node -e "console.log(require(\'os\').cpus().length)"',
            'curl -X POST https://exemple.fr/api',
            'for f in *.log; do echo "$f"; done',
            'cp a.txt b.txt && mv b.txt c.txt',
            'echo "$(date)" >> journal.txt'
          ),
          ...ps(
            'New-Item -Path out -ItemType Directory -Force | Out-Null',
            'Remove-Variable x; Remove-Module PSReadLine; Clear-Host',
            'Get-ChildItem | Remove-Item -WhatIf',
            'Set-Content -Path notes.txt -Value "x"',
            'dotnet build 2>&1 | Select-String error',
            'Invoke-RestMethod -Uri https://exemple.fr -Method Get',
            'if (Test-Path x) { Write-Output "ok" } else { Get-Date }',
            '$x = Get-Content a.txt; $x | Out-File b.txt'
          )
        ],
        null
      )
    ).toEqual([])
  })
})

describe('suppression', () => {
  it('les commandes qui suppriment, quelle que soit leur écriture', () => {
    expect(
      ecarts(
        [
          ...bash(
            'rm -rf dist',
            '/bin/rm -f a',
            '\\rm a',
            '"rm" a',
            'rmdir vide',
            'unlink lien',
            'shred -u secret.txt',
            'truncate -s 0 journal.log'
          ),
          ...ps(
            'Remove-Item dist -Recurse -Force',
            'REMOVE-ITEM a',
            'Microsoft.PowerShell.Management\\Remove-Item a',
            'ri a',
            'Del a',
            'Erase a',
            'Rd a',
            'Clear-Content journal.log',
            'clc journal.log',
            'Remove-ItemProperty -Path HKCU:\\Software\\X -Name Y',
            'Clear-RecycleBin -Force',
            'Uninstall-Module dbatools',
            'Unregister-ScheduledTask -TaskName Sauvegarde',
            'Remove-Item a -WhatIf:$false',
            'Format-Volume -DriveLetter E'
          )
        ],
        'suppression'
      )
    ).toEqual([])
  })

  it('lancées par une enveloppe, un lanceur de paquets, find ou xargs', () => {
    expect(
      ecarts(
        bash(
          'npx -y rimraf dist',
          'pnpm dlx rimraf dist',
          'npm exec -- rimraf dist',
          'sudo rm -rf /var/x',
          'env DEBUG=1 rm a',
          'DEBUG=1 rm a',
          'timeout 10 rm a',
          'nohup rm a &',
          'find . -name "*.tmp" -delete',
          'find . -name "*.tmp" -exec rm {} \\;',
          'find . -type f -exec rm -f {} +',
          'find . -name x | xargs rm',
          'find . -name x | xargs -I {} rm {}'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('git qui supprime ou abandonne des modifications', () => {
    expect(
      ecarts(
        bash(
          'git clean -fdx',
          'git -C ../autre clean -f',
          'git rm src/vieux.ts',
          'git branch -D feature/x',
          'git branch -d feature/x',
          'git branch --delete feature/x',
          'git stash drop',
          'git stash clear',
          'git checkout -- src/App.ts',
          'git checkout .',
          'git checkout src/index.ts',
          'git checkout main src/index.ts',
          'git checkout -f main',
          'git restore src/a.ts',
          'git restore --staged --worktree src/a.ts',
          'git reset --hard HEAD~1',
          'git switch --discard-changes main',
          'git push origin --delete feature/x',
          'git push origin :feature/x',
          'git push --force',
          'git push -f origin main',
          'git push origin +main',
          'git tag -d v1',
          'git worktree remove ../arbre'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('vider ou remplacer un fichier', () => {
    expect(
      ecarts(
        [
          ...bash(
            ': > journal.log',
            '> journal.log',
            'true > journal.log',
            'cat /dev/null > journal.log',
            'echo -n > journal.log',
            'cp /dev/null journal.log'
          ),
          ...ps(
            '$null > journal.log',
            'New-Item -Force journal.log',
            'New-Item -ItemType File -Force journal.log'
          )
        ],
        'suppression'
      )
    ).toEqual([])
  })

  it('outils de synchronisation, conteneurs, paquets et services distants', () => {
    expect(
      ecarts(
        [
          ...bash(
            'rsync -a --delete src/ dest/',
            'docker rm conteneur',
            'docker system prune -af',
            'docker compose down -v',
            'curl -X DELETE https://exemple.fr/api/1',
            'curl --request DELETE https://exemple.fr/api/1',
            'gh repo delete moi/projet --yes',
            'gh api -X DELETE repos/moi/projet'
          ),
          ...ps(
            'Invoke-RestMethod -Uri https://exemple.fr/api/1 -Method Delete',
            'iwr https://exemple.fr/api/1 -Method:Delete',
            'robocopy C:\\src D:\\dest /MIR',
            'winget uninstall Notepad++'
          )
        ],
        'suppression'
      )
    ).toEqual([])
  })

  it('code en ligne et méthodes .NET qui suppriment', () => {
    expect(
      ecarts(
        [
          ...bash(
            "node -e \"require('fs').rmSync('dist', { recursive: true })\"",
            'python -c "import shutil; shutil.rmtree(\'build\')"',
            'python3 -c "import os; os.remove(\'a\')"'
          ),
          ...ps(
            '[System.IO.File]::Delete("C:\\a.txt")',
            '(Get-Item a.txt).Delete()',
            'Get-ChildItem *.log | ForEach-Object { $_.Delete() }',
            'Get-ChildItem *.log | ForEach-Object Delete'
          )
        ],
        'suppression'
      )
    ).toEqual([])
  })

  it('PowerShell : pipelines, blocs, affectations et transtypages', () => {
    expect(
      ecarts(
        ps(
          'Get-ChildItem *.log | Remove-Item',
          'Get-ChildItem *.log | % { Remove-Item $_ }',
          'if (Test-Path x) { Remove-Item x }',
          'foreach ($f in $fichiers) { Remove-Item $f }',
          'try { Remove-Item x } catch { Write-Error $_ }',
          '$null = Remove-Item x',
          '[void](Remove-Item x)'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('rend la commande exacte en détail et une phrase lisible en résumé', () => {
    expect(commande('Bash', 'rm -rf dist')).toEqual({
      motif: 'suppression',
      resume: 'Supprimer des fichiers ou des dossiers',
      detail: 'rm -rf dist'
    })
    expect(commande('Bash', 'git reset --hard')?.resume).toBe(
      'Abandonner des modifications en cours'
    )
    expect(commande('Bash', ': > journal.log')?.resume).toBe(
      "Vider le contenu d'un fichier : journal.log"
    )
  })
})

describe('commandes enchaînées : chaque maillon compte', () => {
  it('Bash : opérateurs, substitutions et blocs', () => {
    expect(
      ecarts(
        bash(
          'npm test; rm -rf dist',
          'npm test && rm -rf dist',
          'npm test || rm -rf dist',
          'ls | rm a',
          'npm test & rm a',
          'npm test\nrm -rf dist',
          'npm test \\\n && rm -rf dist',
          'echo $(rm -rf dist)',
          'echo "$(rm -rf dist)"',
          'echo `rm -rf dist`',
          'X=$(rm a) npm test',
          '(cd src && rm a)',
          '{ npm test; rm a; }',
          'if true; then rm a; fi',
          'while read f; do rm "$f"; done < liste.txt',
          'for f in *.log; do rm "$f"; done',
          'diff <(rm a) b'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('Bash : shells, eval et options qui lancent un texte', () => {
    expect(
      ecarts(
        bash(
          'bash -c "rm -rf dist"',
          "sh -c 'npm test && rm a'",
          'bash -lc "rm a"',
          'eval "rm a"',
          'bash -c "bash -c \\"rm a\\""',
          'bash -c -- "rm a"',
          'bash -c -x "rm a"',
          'bash -o pipefail -c "rm a"',
          'bash -xo pipefail -c "rm a"',
          'bash -co pipefail "rm a"',
          'fish -C "rm a"',
          'fish --command="rm a"',
          'fish -c"rm a"'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('Bash : env -S et ses écritures', () => {
    expect(
      ecarts(
        bash(
          'env -S "rm -rf dist"',
          'env -i -S "rm a"',
          'env -iS"rm a"',
          'env --split-string="rm a"',
          'env DEBUG=1 --split-string "rm a"',
          "env -S 'rm\\_-rf\\_dist'",
          'env --argv0 x rm a'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('Bash : cmd, PowerShell et wsl', () => {
    expect(
      ecarts(
        bash(
          'cmd /c "del /q a.txt"',
          'cmd.exe /C rd /s /q dist',
          'cmd //c "del a.txt"',
          'cmd /s /c "del a.txt"',
          'cmd /cdel a.txt',
          'powershell -NoProfile -Command "Remove-Item dist -Recurse"',
          'pwsh -c "ri a"',
          'powershell.exe -ExecutionPolicy Bypass -Command Remove-Item a',
          'powershell "Remove-Item a"',
          'wsl rm -rf /mnt/c/x'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('PowerShell', () => {
    expect(
      ecarts(
        ps(
          'Get-Date; Remove-Item a',
          'Get-Date && Remove-Item a',
          'npm test || ri a',
          'Get-Date\r\nRemove-Item a',
          'Write-Host "$(Remove-Item a)"',
          'Get-Date `\n; Remove-Item a',
          '& { Remove-Item a }',
          '& rm a',
          '& "C:\\Program Files\\Git\\usr\\bin\\rm.exe" a',
          'cmd /c "echo ok & del a.txt"',
          'Invoke-Expression "Remove-Item a"',
          "iex 'rm a'",
          `powershell -EncodedCommand ${Buffer.from('Remove-Item a', 'utf16le').toString('base64')}`,
          'bash -c "rm a"'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('un shell ou env qui ne lance pas un texte ne demande rien', () => {
    expect(
      ecarts(
        bash(
          'bash -x script.sh',
          'bash -o pipefail script.sh',
          'env -u S npm test',
          'env -C src npm test',
          'env -i DEBUG=1 npm test',
          'fish script.fish'
        ),
        null
      )
    ).toEqual([])
  })
})

describe('doute : refuser par défaut', () => {
  it('nom inconnu avant l’exécution, texte illisible ou option inconnue', () => {
    expect(
      ecarts(
        [
          ...bash(
            '$OUTIL -rf dist',
            '"$RM" a',
            '$(echo rm) a',
            'bash -c "$COMMANDE"',
            'bash -c',
            'bash script.sh -c "rm a"',
            "env -S 'r\\x6d a'",
            "env -S 'rm ${HOME}'",
            'env --option-inconnue npm test',
            'echo "pas fermé ; rm a'
          ),
          ...ps(
            '& $outil a',
            '& (Get-Command rm) a',
            'Invoke-Expression $texte',
            'iex (Get-Content script.txt -Raw)',
            'powershell -EncodedCommand pas-du-base64!'
          )
        ],
        'suppression'
      )
    ).toEqual([])
  })

  it('une commande imbriquée trop profondément demande l’accord', () => {
    const citer = (texte: string): string => `'${texte.replaceAll("'", "'\\''")}'`
    const imbriquer = (niveaux: number): string =>
      niveaux === 0 ? 'ls' : `bash -c ${citer(imbriquer(niveaux - 1))}`
    expect(motif('Bash', imbriquer(3))).toBeNull()
    expect(motif('Bash', imbriquer(10))).toBe('suppression')
  })

  it('une commande sans texte est illisible et demande l’accord', () => {
    expect(motifSensible({ outil: 'Bash', entree: {} }, false)?.motif).toBe('suppression')
  })
})

describe('base de données', () => {
  it('clients, migrations, code en ligne et connexions .NET', () => {
    expect(
      ecarts(
        [
          ...bash(
            'SQLCMD.EXE -S serveur -i script.sql',
            'osql -E -Q "select 1"',
            'bcp base.dbo.table out t.csv -c',
            'mssql-cli -S serveur',
            'psql -c "select 1"',
            'mysql -u root -e "show databases"',
            'sqlite3 donnees.db ".tables"',
            'mongosh "mongodb://localhost"',
            'SqlPackage /Action:Publish /SourceFile:a.dacpac',
            'dotnet ef database update',
            'dotnet ef dbcontext scaffold "Server=x" Microsoft.EntityFrameworkCore.SqlServer',
            'npx prisma migrate dev',
            'npm test && sqlcmd -Q "select 1"',
            'node -e "const sql = require(\'mssql\'); sql.connect(x)"',
            'python -c "import pyodbc; pyodbc.connect(x)"'
          ),
          ...ps(
            'Invoke-Sqlcmd -ServerInstance x -Query "SELECT 1"',
            'Invoke-DbaQuery -SqlInstance x -Query "select 1"',
            '$c = New-Object System.Data.SqlClient.SqlConnection $chaine',
            "$c = New-Object -TypeName 'Microsoft.Data.SqlClient.SqlConnection'",
            '$c = [System.Data.SqlClient.SqlConnection]::new($chaine)',
            'cmd /c sqlcmd -Q "select 1"'
          )
        ],
        'base_de_donnees'
      )
    ).toEqual([])
  })

  it('lire ou écrire un fichier SQL, ou citer un client, ne touche à aucune base', () => {
    expect(
      ecarts(
        [
          ...bash(
            'cat requete.sql',
            'echo "SELECT * FROM t" > requete.sql',
            'git commit -m "fuite de SqlConnection corrigée"',
            'grep -rn sqlcmd docs',
            'dotnet ef migrations add Initiale'
          ),
          ...ps(
            'Get-Content requete.sql',
            'Write-Host "Invoke-Sqlcmd"',
            'Set-Content requete.sql "SELECT 1"'
          )
        ],
        null
      )
    ).toEqual([])
    expect(
      motifSensible({ outil: 'Write', entree: { file_path: 'C:\\x\\init.sql' } }, false)
    ).toBeNull()
  })

  it('nomme l’outil dans le résumé', () => {
    expect(commande('Bash', 'sqlcmd -Q "select 1"')?.resume).toBe('Interroger une base avec sqlcmd')
  })
})

describe('outils MCP', () => {
  const motifMcp = (outil: string): string | null =>
    motifSensible({ outil, entree: {} }, false)?.motif ?? null

  it('l’outil de lecture des bases de l’application passe', () => {
    expect(
      motifSensible({ outil: 'mcp__bases__lire', entree: { requete: 'SELECT 1' } }, false)
    ).toBeNull()
    expect(motifMcp('mcp__bases__lister')).toBeNull()
    // Il demande lui-même l'accord, à chaque commande : pas deux demandes pour une.
    expect(motifMcp('mcp__serveurs__executer')).toBeNull()
  })

  it('écrire dans un service demande l’accord avec tout ce qui part ; le lire, non', () => {
    const entree = { cle: 'Planka', methode: 'POST', chemin: '/api/cards', corps: { name: 'a' } }
    expect(motifSensible({ outil: 'mcp__api__envoyer', entree }, false)).toEqual({
      motif: 'api',
      resume: 'Envoyer à « Planka »',
      detail: 'POST /api/cards\n{\n  "name": "a"\n}'
    })
    expect(motifMcp('mcp__api__lire')).toBeNull()
    expect(motifMcp('mcp__api__lister')).toBeNull()
  })

  it('le nom de l’outil dit s’il supprime ou parle à une base', () => {
    const cas: [string, string | null][] = [
      ['mcp__github__delete_file', 'suppression'],
      ['mcp__planka__deleteCard', 'suppression'],
      ['mcp__fichiers__remove-dossier', 'suppression'],
      ['mcp__sqlserver__execute_query', 'base_de_donnees'],
      ['mcp__postgres__query', 'base_de_donnees'],
      ['mcp__outils__run_sql', 'base_de_donnees'],
      ['mcp__sqlserver__drop_table', 'suppression'],
      ['mcp__github__create_issue', null],
      ['mcp__planka__get_cards', null],
      ['mcp__navigateur__lire_page', null]
    ]
    expect(cas.filter(([outil, attendu]) => motifMcp(outil) !== attendu)).toEqual([])
  })
})

describe('interface hors mission', () => {
  const ecrire = (
    outil: string,
    chemin: string,
    interfaceAutorisee = false,
    cle = 'file_path'
  ): ActionSensible | null =>
    motifSensible({ outil, entree: { [cle]: chemin } }, interfaceAutorisee)

  it('Write, Edit ou MultiEdit sur un fichier d’interface demande l’accord', () => {
    const cas: [string, string][] = [
      ...[
        'C:\\Projets\\app\\src\\App.tsx',
        '/home/x/app/src/App.TSX',
        'src/composants/Bouton.jsx',
        'src/styles/jetons.css',
        'src/a.module.scss',
        'src/a.sass',
        'src/a.less',
        'public/index.html',
        'public/page.HTM',
        'Pages/Index.razor',
        'Views/Home/Index.cshtml',
        'MainWindow.xaml',
        'src/App.vue',
        'src/App.svelte',
        'src\\App.tsx.',
        'src\\App.tsx '
      ].map((chemin): [string, string] => ['Write', chemin]),
      ['Edit', 'src/App.tsx'],
      ['MultiEdit', 'src/App.tsx']
    ]
    expect(
      cas.filter(([outil, chemin]) => ecrire(outil, chemin)?.motif !== 'interface_hors_mission')
    ).toEqual([])
  })

  it('NotebookEdit lit notebook_path', () => {
    expect(ecrire('NotebookEdit', 'rapport.html', false, 'notebook_path')?.motif).toBe(
      'interface_hors_mission'
    )
    expect(ecrire('NotebookEdit', 'analyse.ipynb', false, 'notebook_path')).toBeNull()
  })

  it('Write sur un fichier qui n’est pas d’interface passe', () => {
    const chemins = [
      'src/main/index.ts',
      'src/App.test.ts',
      'README.md',
      'package.json',
      'src/tsx/outil.ts',
      'styles.css.ts',
      'Controleur.cs',
      'MainWindow.xaml.cs',
      'html'
    ]
    expect(chemins.filter((chemin) => ecrire('Write', chemin) !== null)).toEqual([])
  })

  it('passe quand la mission autorise l’interface', () => {
    expect(ecrire('Write', 'src/App.tsx', true)).toBeNull()
    expect(motif('Bash', 'cat > src/App.tsx <<EOF\nx\nEOF', true)).toBeNull()
  })

  it('résume avec un chemin court et garde le chemin exact en détail', () => {
    expect(ecrire('Edit', 'C:\\Projets\\app\\src\\App.tsx')).toEqual({
      motif: 'interface_hors_mission',
      resume: "Modifier l'interface : src/App.tsx",
      detail: 'C:\\Projets\\app\\src\\App.tsx'
    })
  })

  it('un chemin absent demande l’accord', () => {
    expect(motifSensible({ outil: 'Write', entree: {} }, false)?.motif).toBe(
      'interface_hors_mission'
    )
  })

  it('une commande qui écrit dans une interface demande l’accord', () => {
    expect(
      ecarts(
        [
          ...bash(
            "cat > src/App.tsx <<'EOF'\nexport default 1\nEOF",
            'echo ".a{}" >> src/styles/a.css',
            'npm run gen | tee src/App.tsx',
            "sed -i 's/a/b/' src/App.tsx"
          ),
          ...ps('Set-Content -Path src\\App.tsx -Value $texte', '$texte | Out-File src\\index.html')
        ],
        'interface_hors_mission'
      )
    ).toEqual([])
  })

  it('une commande qui ne fait que lire une interface passe', () => {
    expect(
      ecarts(
        bash("sed 's/a/b/' src/App.tsx", 'cat src/App.tsx', 'npx prettier --check src/App.tsx'),
        null
      )
    ).toEqual([])
    expect(motifSensible({ outil: 'Read', entree: { file_path: 'src/App.tsx' } }, false)).toBeNull()
  })
})

describe('outils intégrés que les règles ne connaissent pas', () => {
  it('Monitor lance une commande sans passer par Bash : l’accord est demandé', () => {
    const action = motifSensible(
      { outil: 'Monitor', entree: { command: 'rm -rf C:\\Projets\\x', description: 'x' } },
      false
    )
    expect(action).toMatchObject({
      motif: 'suppression',
      resume: "Utiliser l'outil Monitor, que les règles ne connaissent pas"
    })
  })

  it('ExitWorktree qui abandonne les modifications demande l’accord', () => {
    const entree = { action: 'remove', discard_changes: true }
    expect(motifSensible({ outil: 'ExitWorktree', entree }, false)?.motif).toBe('suppression')
  })

  it('les listes ne nomment que des outils que le SDK connaît', () => {
    const connus = new Set<string>(BUILTIN_TOOL_NAMES)
    expect(
      [...OUTILS_SANS_EFFET, ...OUTILS_HORS_APPLICATION].filter((o) => !connus.has(o))
    ).toEqual([])
  })

  it('tout autre outil intégré du SDK demande l’accord', () => {
    const passent = BUILTIN_TOOL_NAMES.filter(
      (outil) =>
        !OUTILS_SANS_EFFET.has(outil) && motifSensible({ outil, entree: {} }, false) === null
    )
    expect(passent).toEqual([])
  })

  it('un outil au nom inconnu demande l’accord', () => {
    expect(motifSensible({ outil: 'OutilDuFutur', entree: {} }, false)?.motif).toBe('suppression')
  })

  it('les outils de lecture, de recherche et de suivi passent sans question', () => {
    const cas: [string, Record<string, unknown>][] = [
      ['Read', { file_path: 'src/a.ts' }],
      ['Grep', { pattern: 'x' }],
      ['Glob', { pattern: '**/*.ts' }],
      ['WebFetch', { url: 'https://exemple.fr', prompt: 'x' }],
      ['WebSearch', { query: 'x' }],
      ['TodoWrite', { todos: [] }],
      ['Agent', { description: 'x', prompt: 'x' }]
    ]
    expect(
      cas.filter(([outil, entree]) => motifSensible({ outil, entree }, false) !== null)
    ).toEqual([])
  })
})

describe('guillemets typographiques en PowerShell', () => {
  it('un nom entre guillemets typographiques lancé par & est une suppression', () => {
    expect(
      ecarts(
        ps(
          '& ‘Remove-Item’ C:\\Projets\\x -Recurse',
          '& ’Remove-Item’ C:\\Projets\\x -Recurse',
          '& ‚ri‛ C:\\Projets\\x',
          '& “Remove-Item” C:\\Projets\\x -Recurse',
          '& „del” C:\\Projets\\x',
          'Write-Output ‘a; b’ ; & ’rm’ x'
        ),
        'suppression'
      )
    ).toEqual([])
  })

  it('une chaîne typographique seule est affichée, pas lancée', () => {
    expect(commande('PowerShell', 'Write-Output “Remove-Item x”')).toBeNull()
    expect(commande('PowerShell', '‘Remove-Item’')).toBeNull()
  })

  it('en bash, ces caractères ne sont pas des guillemets', () => {
    expect(commande('Bash', 'echo ‘rm’')).toBeNull()
  })

  it('un appel par & d’un nom qui n’est pas un mot simple demande l’accord', () => {
    expect(
      ecarts(
        ps('& "Rem$x" C:\\Projets\\x', '& «Remove-Item» C:\\Projets\\x', '& "Remove-Item\u200b" x'),
        'suppression'
      )
    ).toEqual([])
  })

  it('un appel par & d’un exécutable ou d’un script lisible passe', () => {
    expect(
      ecarts(
        ps(
          '& "C:\\Program Files\\nodejs\\npm.cmd" install',
          '& "C:\\Program Files (x86)\\outil\\outil.exe" --version',
          '& npm run build',
          '& .\\scripts\\construire.ps1'
        ),
        null
      )
    ).toEqual([])
  })
})

describe('ordre des motifs', () => {
  it('suppression avant base de données', () => {
    expect(motif('Bash', 'sqlcmd -Q "select 1" && rm a')).toBe('suppression')
    expect(motif('PowerShell', 'Remove-DbaDatabase -SqlInstance x -Database y')).toBe('suppression')
  })

  it('base de données avant interface', () => {
    expect(motif('Bash', 'sqlcmd -Q "select 1" > src/rapport.html')).toBe('base_de_donnees')
  })

  it('suppression avant interface', () => {
    expect(motif('Bash', ': > src/App.tsx')).toBe('suppression')
  })
})

describe('joindre un serveur : l’accord passe avant tout autre motif', () => {
  it('par un client ou l’accès à distance de PowerShell, même imbriqué', () => {
    expect(
      ecarts(
        [
          ...bash(
            'ssh serveur "systemctl restart x"',
            'ssh serveur "rm -rf /tmp/x"',
            'ssh -p 2222 -i cle serveur rm a',
            'rm a && ssh serveur uptime',
            '/c/Windows/System32/OpenSSH/ssh.exe serveur uptime',
            'scp a.zip compte@serveur:/tmp',
            'plink -batch serveur uptime',
            'sshpass -e ssh serveur uptime',
            'timeout 5 ssh serveur uptime',
            'bash -c "ssh serveur uptime"',
            'powershell -Command "Invoke-Command serveur { hostname }"',
            'rsync -a dist/ compte@serveur:/srv',
            "ssh serveur 'uptime"
          ),
          ...ps(
            'ssh serveur uptime',
            '& "C:\\Program Files\\PuTTY\\plink.exe" serveur uptime',
            'Invoke-Command -ComputerName poste -ScriptBlock { Remove-Item C:\\x }',
            'icm serveur { hostname }',
            '$s = New-PSSession serveur',
            'Restart-Computer -ComputerName serveur',
            'Restart-Computer -Comp serveur'
          )
        ],
        'serveur'
      )
    ).toEqual([])
  })

  it('laisse partir ce qui reste sur ce poste', () => {
    expect(
      ecarts(
        [
          ...bash(
            'git log --grep ssh',
            'echo ssh serveur',
            'ls ~/projets/ssh',
            'rsync -a C:/a/ D:/b/',
            'rsync -a a/ b/'
          ),
          ...ps(
            'Test-NetConnection -ComputerName serveur -Port 443',
            'Get-Service -Name x',
            'Get-Date | ConvertTo-Json -Compress'
          )
        ],
        null
      )
    ).toEqual([])
  })
})
