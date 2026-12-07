import { BUILTIN_TOOL_NAMES } from '@anthropic-ai/claude-agent-sdk'
import { describe, expect, it } from 'vitest'
import {
  motifSensible,
  OUTILS_HORS_APPLICATION,
  OUTILS_SANS_EFFET,
  type ActionSensible
} from './regles'

type Outil = 'Bash' | 'PowerShell'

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

/** Commandes courantes qui ne doivent jamais déranger l'utilisateur. */
const COURANTES: [Outil, string][] = [
  ['Bash', 'git status'],
  ['Bash', 'npm install'],
  ['Bash', 'npm run format'],
  ['Bash', 'npm run rm'],
  ['Bash', 'dotnet build'],
  ['Bash', 'dotnet test --no-build'],
  ['Bash', 'ls -la'],
  ['Bash', 'grep -rn "rm -rf" src'],
  ['Bash', 'cat confirm.txt'],
  ['Bash', 'cat rm.txt'],
  ['Bash', 'mkdir -p out/rm'],
  ['Bash', 'git add .'],
  ['Bash', 'git add -A && git commit -m "remove rm"'],
  ['Bash', 'git commit -m "Supprime les DELETE inutiles; drop table"'],
  ['Bash', 'echo "rm -rf /"'],
  ['Bash', 'echo \'sqlcmd -Q "DROP DATABASE x"\''],
  ['Bash', '# rm -rf tout\nnpm test'],
  ['Bash', 'npm test 2>&1 | tail -20'],
  ['Bash', 'ls 2>/dev/null; echo fini > /dev/null'],
  ['Bash', 'echo "journal" > sortie.log'],
  ['Bash', 'git log --oneline -5 && git diff --stat'],
  ['Bash', 'git checkout -b feature/accords'],
  ['Bash', 'git checkout main'],
  ['Bash', 'git checkout -'],
  ['Bash', 'git checkout v1.2.0'],
  ['Bash', 'git switch -c dev/lot-2'],
  ['Bash', 'git restore --staged src/a.ts'],
  ['Bash', 'git stash && git pull && git stash pop'],
  ['Bash', 'git branch -a -vv'],
  ['Bash', 'git push -u origin dev/lot-1'],
  ['Bash', 'git clean -n'],
  ['Bash', 'git clean -fdn'],
  ['Bash', 'git tag -a v1 -m "version"'],
  ['Bash', 'docker run --rm -it node:22 node -v'],
  ['Bash', 'npx vitest run src/main/accords'],
  ['Bash', 'npx prisma generate'],
  ['Bash', 'node scripts/capturer.mjs index.html'],
  ['Bash', 'node -e "console.log(require(\'os\').cpus().length)"'],
  ['Bash', 'command -v rm'],
  ['Bash', 'which rm && type rm'],
  ['Bash', 'curl -s https://exemple.fr/api'],
  ['Bash', 'curl -X POST https://exemple.fr/api'],
  ['Bash', 'for f in *.log; do echo "$f"; done'],
  ['Bash', 'find . -name "*.rm" -print'],
  ['Bash', 'cp a.txt b.txt && mv b.txt c.txt'],
  ['Bash', 'echo "$(date)" >> journal.txt'],
  ['Bash', 'git commit -m "$(cat <<\'EOF\'\nRetire rm et del\nrm -rf old\nEOF\n)"'],
  ['Bash', 'cat > notes.md <<EOF\nrm -rf /\nsqlcmd -Q x\nEOF'],
  ['Bash', 'export CHEMIN=/tmp/rm && echo $CHEMIN'],
  ['PowerShell', 'Get-ChildItem -Recurse -Filter *.log'],
  ['PowerShell', 'New-Item -ItemType Directory -Force dossier'],
  ['PowerShell', 'New-Item -Path out -ItemType Directory -Force | Out-Null'],
  ['PowerShell', 'mkdir -Force rm'],
  ['PowerShell', 'Write-Host "Remove-Item x"'],
  ['PowerShell', '"rm -rf"'],
  ['PowerShell', 'Test-Path C:\\Projets\\rm'],
  ['PowerShell', 'Remove-Variable x; Remove-Module PSReadLine; Clear-Host'],
  ['PowerShell', 'Get-ChildItem | Remove-Item -WhatIf'],
  ['PowerShell', 'Set-Content -Path notes.txt -Value "x"'],
  ['PowerShell', '$liste.Remove(3)'],
  ['PowerShell', 'Get-Command Remove-Item'],
  ['PowerShell', "git commit -m @'\nRemove-Item et Delete()\n'@"],
  ['PowerShell', 'dotnet build 2>&1 | Select-String error'],
  ['PowerShell', 'Invoke-RestMethod -Uri https://exemple.fr -Method Get'],
  ['PowerShell', 'if (Test-Path x) { Write-Output "ok" } else { Get-Date }'],
  ['PowerShell', '$x = Get-Content a.txt; $x | Out-File b.txt'],
  ['PowerShell', 'Copy-Item a.txt b.txt -Force'],
  ['PowerShell', 'npm run lint'],
  ['PowerShell', '# Remove-Item tout\nGet-Date'],
  ['PowerShell', '<# rm -rf #> Get-Date']
]

describe('commandes courantes', () => {
  it.each(COURANTES)('%s « %s » part sans question', (outil, texte) => {
    expect(commande(outil, texte)).toBeNull()
  })
})

/** Commandes qui suppriment, dans les deux shells. */
const SUPPRESSIONS: [Outil, string][] = [
  ['Bash', 'rm fichier.txt'],
  ['Bash', 'rm -rf dist'],
  ['Bash', '/bin/rm -f a'],
  ['Bash', '\\rm a'],
  ['Bash', '"rm" a'],
  ['Bash', 'rmdir vide'],
  ['Bash', 'unlink lien'],
  ['Bash', 'shred -u secret.txt'],
  ['Bash', 'truncate -s 0 journal.log'],
  ['Bash', 'npx rimraf node_modules'],
  ['Bash', 'npx -y rimraf dist'],
  ['Bash', 'pnpm dlx rimraf dist'],
  ['Bash', 'npm exec -- rimraf dist'],
  ['Bash', 'sudo rm -rf /var/x'],
  ['Bash', 'env DEBUG=1 rm a'],
  ['Bash', 'DEBUG=1 rm a'],
  ['Bash', 'timeout 10 rm a'],
  ['Bash', 'nohup rm a &'],
  ['Bash', 'find . -name "*.tmp" -delete'],
  ['Bash', 'find . -name "*.tmp" -exec rm {} \\;'],
  ['Bash', 'find . -type f -exec rm -f {} +'],
  ['Bash', 'find . -name x | xargs rm'],
  ['Bash', 'find . -name x | xargs -I {} rm {}'],
  ['Bash', 'git clean -fdx'],
  ['Bash', 'git -C ../autre clean -f'],
  ['Bash', 'git rm src/vieux.ts'],
  ['Bash', 'git rm --cached secret.env'],
  ['Bash', 'git branch -D feature/x'],
  ['Bash', 'git branch -d feature/x'],
  ['Bash', 'git branch --delete feature/x'],
  ['Bash', 'git stash drop'],
  ['Bash', 'git stash clear'],
  ['Bash', 'git checkout -- src/App.ts'],
  ['Bash', 'git checkout HEAD -- .'],
  ['Bash', 'git checkout .'],
  ['Bash', 'git checkout src/index.ts'],
  ['Bash', 'git checkout main src/index.ts'],
  ['Bash', 'git checkout -f main'],
  ['Bash', 'git restore src/a.ts'],
  ['Bash', 'git restore --staged --worktree src/a.ts'],
  ['Bash', 'git reset --hard HEAD~1'],
  ['Bash', 'git switch --discard-changes main'],
  ['Bash', 'git push origin --delete feature/x'],
  ['Bash', 'git push origin :feature/x'],
  ['Bash', 'git push --force'],
  ['Bash', 'git push -f origin main'],
  ['Bash', 'git push origin +main'],
  ['Bash', 'git tag -d v1'],
  ['Bash', 'git worktree remove ../arbre'],
  ['Bash', ': > journal.log'],
  ['Bash', '> journal.log'],
  ['Bash', 'true > journal.log'],
  ['Bash', 'cat /dev/null > journal.log'],
  ['Bash', 'echo -n > journal.log'],
  ['Bash', 'cp /dev/null journal.log'],
  ['Bash', 'rsync -a --delete src/ dest/'],
  ['Bash', 'docker rm conteneur'],
  ['Bash', 'docker system prune -af'],
  ['Bash', 'docker compose down -v'],
  ['Bash', 'curl -X DELETE https://exemple.fr/api/1'],
  ['Bash', 'curl --request DELETE https://exemple.fr/api/1'],
  ['Bash', 'gh repo delete moi/projet --yes'],
  ['Bash', 'gh api -X DELETE repos/moi/projet'],
  ['Bash', "node -e \"require('fs').rmSync('dist', { recursive: true })\""],
  ['Bash', 'python -c "import shutil; shutil.rmtree(\'build\')"'],
  ['Bash', 'python3 -c "import os; os.remove(\'a\')"'],
  ['PowerShell', 'Remove-Item dist -Recurse -Force'],
  ['PowerShell', 'remove-item a'],
  ['PowerShell', 'REMOVE-ITEM a'],
  ['PowerShell', 'Microsoft.PowerShell.Management\\Remove-Item a'],
  ['PowerShell', 'ri a'],
  ['PowerShell', 'RI a'],
  ['PowerShell', 'Rm a'],
  ['PowerShell', 'Del a'],
  ['PowerShell', 'Erase a'],
  ['PowerShell', 'RmDir a'],
  ['PowerShell', 'Rd a'],
  ['PowerShell', 'Clear-Content journal.log'],
  ['PowerShell', 'clc journal.log'],
  ['PowerShell', 'Remove-ItemProperty -Path HKCU:\\Software\\X -Name Y'],
  ['PowerShell', 'Clear-RecycleBin -Force'],
  ['PowerShell', 'Remove-SmbShare -Name Partage'],
  ['PowerShell', 'Uninstall-Module dbatools'],
  ['PowerShell', 'Unregister-ScheduledTask -TaskName Sauvegarde'],
  ['PowerShell', 'Remove-Item a -WhatIf:$false'],
  ['PowerShell', 'Get-ChildItem *.log | Remove-Item'],
  ['PowerShell', 'Get-ChildItem *.log | % { Remove-Item $_ }'],
  ['PowerShell', 'Get-ChildItem *.log | ForEach-Object { $_.Delete() }'],
  ['PowerShell', 'Get-ChildItem *.log | ForEach-Object Delete'],
  ['PowerShell', '[System.IO.File]::Delete("C:\\a.txt")'],
  ['PowerShell', '[IO.Directory]::Delete($dossier, $true)'],
  ['PowerShell', '(Get-Item a.txt).Delete()'],
  ['PowerShell', 'if (Test-Path x) { Remove-Item x }'],
  ['PowerShell', 'foreach ($f in $fichiers) { Remove-Item $f }'],
  ['PowerShell', 'try { Remove-Item x } catch { Write-Error $_ }'],
  ['PowerShell', '$null = Remove-Item x'],
  ['PowerShell', '[void](Remove-Item x)'],
  ['PowerShell', '$null > journal.log'],
  ['PowerShell', 'New-Item -Force journal.log'],
  ['PowerShell', 'New-Item -ItemType File -Force journal.log'],
  ['PowerShell', 'Invoke-RestMethod -Uri https://exemple.fr/api/1 -Method Delete'],
  ['PowerShell', 'iwr https://exemple.fr/api/1 -Method:Delete'],
  ['PowerShell', 'robocopy C:\\src D:\\dest /MIR'],
  ['PowerShell', 'Format-Volume -DriveLetter E'],
  ['PowerShell', 'winget uninstall Notepad++'],
  ['PowerShell', 'Start-Job { Remove-Item x }'],
  ['PowerShell', 'Invoke-Command -ComputerName poste -ScriptBlock { Remove-Item C:\\x }'],
  ['PowerShell', 'git clean -fd']
]

describe('suppression', () => {
  it.each(SUPPRESSIONS)('%s « %s » demande l’accord', (outil, texte) => {
    expect(motif(outil, texte)).toBe('suppression')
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
  it.each([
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
    'diff <(rm a) b',
    'bash -c "rm -rf dist"',
    "sh -c 'npm test && rm a'",
    'bash -lc "rm a"',
    'eval "rm a"',
    'cmd /c "del /q a.txt"',
    'cmd.exe /C rd /s /q dist',
    'powershell -NoProfile -Command "Remove-Item dist -Recurse"',
    'pwsh -c "ri a"',
    'powershell.exe -ExecutionPolicy Bypass -Command Remove-Item a',
    'powershell "Remove-Item a"',
    'ssh serveur "rm -rf /tmp/x"',
    'ssh -p 2222 -i cle serveur rm a',
    'wsl rm -rf /mnt/c/x',
    'bash -c "bash -c \\"rm a\\""',
    'bash -c -- "rm a"',
    'bash -c -x "rm a"',
    'bash -o pipefail -c "rm a"',
    'env -S "rm -rf dist"',
    'env -i -S "rm a"',
    'env -iS"rm a"',
    'env --split-string="rm a"',
    'env DEBUG=1 --split-string "rm a"',
    'cmd //c "del a.txt"',
    'cmd /s /c "del a.txt"',
    'cmd /cdel a.txt',
    'bash -xo pipefail -c "rm a"',
    'bash -co pipefail "rm a"',
    "env -S 'rm\\_-rf\\_dist'",
    'env --argv0 x rm a',
    'fish -C "rm a"',
    'fish --command="rm a"',
    'fish -c"rm a"'
  ])('Bash « %s »', (texte) => {
    expect(motif('Bash', texte)).toBe('suppression')
  })

  it.each([
    'Get-Date; Remove-Item a',
    'Get-Date && Remove-Item a',
    'npm test || ri a',
    'Get-Date\r\nRemove-Item a',
    'Write-Host "$(Remove-Item a)"',
    'Get-Date `\n; Remove-Item a',
    '& { Remove-Item a }',
    '& rm a',
    '& "C:\\Program Files\\Git\\usr\\bin\\rm.exe" a',
    'cmd /c del a.txt',
    'cmd /c "echo ok & del a.txt"',
    'Invoke-Expression "Remove-Item a"',
    "iex 'rm a'",
    `powershell -EncodedCommand ${Buffer.from('Remove-Item a', 'utf16le').toString('base64')}`,
    'bash -c "rm a"'
  ])('PowerShell « %s »', (texte) => {
    expect(motif('PowerShell', texte)).toBe('suppression')
  })
})

describe('un shell ou env qui ne lance pas un texte', () => {
  it.each([
    'bash -x script.sh',
    'bash -o pipefail script.sh',
    'env -u S npm test',
    'env -C src npm test',
    'env -i DEBUG=1 npm test',
    'fish script.fish'
  ])('Bash « %s » ne demande rien', (texte) => {
    expect(motif('Bash', texte)).toBeNull()
  })
})

describe('doute : refuser par défaut', () => {
  it.each([
    ['Bash', '$OUTIL -rf dist'],
    ['Bash', '"$RM" a'],
    ['Bash', '$(echo rm) a'],
    ['Bash', 'bash -c "$COMMANDE"'],
    ['Bash', 'bash -c'],
    ['Bash', 'bash script.sh -c "rm a"'],
    ['Bash', "env -S 'r\\x6d a'"],
    ['Bash', "env -S 'rm ${HOME}'"],
    ['Bash', 'env --option-inconnue npm test'],
    ['PowerShell', '& $outil a'],
    ['PowerShell', '& (Get-Command rm) a'],
    ['PowerShell', 'Invoke-Expression $texte'],
    ['PowerShell', 'iex (Get-Content script.txt -Raw)'],
    ['PowerShell', 'powershell -EncodedCommand pas-du-base64!'],
    ['Bash', 'echo "pas fermé ; rm a']
  ] as [Outil, string][])('%s « %s »', (outil, texte) => {
    expect(motif(outil, texte)).toBe('suppression')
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
  it.each([
    ['Bash', 'sqlcmd -S serveur -Q "SELECT 1"'],
    ['Bash', 'SQLCMD.EXE -S serveur -i script.sql'],
    ['Bash', 'osql -E -Q "select 1"'],
    ['Bash', 'bcp base.dbo.table out t.csv -c'],
    ['Bash', 'mssql-cli -S serveur'],
    ['Bash', 'psql -c "select 1"'],
    ['Bash', 'mysql -u root -e "show databases"'],
    ['Bash', 'sqlite3 donnees.db ".tables"'],
    ['Bash', 'mongosh "mongodb://localhost"'],
    ['Bash', 'SqlPackage /Action:Publish /SourceFile:a.dacpac'],
    ['Bash', 'dotnet ef database update'],
    ['Bash', 'dotnet ef dbcontext scaffold "Server=x" Microsoft.EntityFrameworkCore.SqlServer'],
    ['Bash', 'npx prisma migrate dev'],
    ['Bash', 'npm test && sqlcmd -Q "select 1"'],
    ['Bash', 'node -e "const sql = require(\'mssql\'); sql.connect(x)"'],
    ['Bash', 'python -c "import pyodbc; pyodbc.connect(x)"'],
    ['PowerShell', 'Invoke-Sqlcmd -ServerInstance x -Query "SELECT 1"'],
    ['PowerShell', 'invoke-sqlcmd -Query "select 1"'],
    ['PowerShell', 'Invoke-DbaQuery -SqlInstance x -Query "select 1"'],
    ['PowerShell', 'Get-DbaDatabase -SqlInstance x'],
    ['PowerShell', 'Backup-SqlDatabase -ServerInstance x -Database y'],
    ['PowerShell', '$c = New-Object System.Data.SqlClient.SqlConnection $chaine'],
    ['PowerShell', "$c = New-Object -TypeName 'Microsoft.Data.SqlClient.SqlConnection'"],
    ['PowerShell', '$c = [System.Data.SqlClient.SqlConnection]::new($chaine)'],
    ['PowerShell', '$cmd = New-Object System.Data.SqlClient.SqlCommand'],
    ['PowerShell', 'cmd /c sqlcmd -Q "select 1"']
  ] as [Outil, string][])('%s « %s »', (outil, texte) => {
    expect(motif(outil, texte)).toBe('base_de_donnees')
  })

  it.each([
    ['Bash', 'cat requete.sql'],
    ['Bash', 'echo "SELECT * FROM t" > requete.sql'],
    ['Bash', 'git commit -m "fuite de SqlConnection corrigée"'],
    ['Bash', 'grep -rn sqlcmd docs'],
    ['Bash', 'dotnet ef migrations add Initiale'],
    ['PowerShell', 'Get-Content requete.sql'],
    ['PowerShell', 'Write-Host "Invoke-Sqlcmd"'],
    ['PowerShell', 'Set-Content requete.sql "SELECT 1"']
  ] as [Outil, string][])('%s « %s » ne touche à aucune base', (outil, texte) => {
    expect(commande(outil, texte)).toBeNull()
  })

  it('nomme l’outil dans le résumé', () => {
    expect(commande('Bash', 'sqlcmd -Q "select 1"')?.resume).toBe('Interroger une base avec sqlcmd')
  })

  it('écrire un fichier .sql n’est pas toucher à une base', () => {
    expect(
      motifSensible({ outil: 'Write', entree: { file_path: 'C:\\x\\init.sql' } }, false)
    ).toBeNull()
  })
})

describe('outils MCP', () => {
  it('l’outil de lecture des bases de l’application passe', () => {
    expect(
      motifSensible({ outil: 'mcp__bases__lire', entree: { requete: 'SELECT 1' } }, false)
    ).toBeNull()
    expect(motifSensible({ outil: 'mcp__bases__lister', entree: {} }, false)).toBeNull()
  })

  it.each([
    ['mcp__github__delete_file', 'suppression'],
    ['mcp__planka__deleteCard', 'suppression'],
    ['mcp__fichiers__remove-dossier', 'suppression'],
    ['mcp__sqlserver__execute_query', 'base_de_donnees'],
    ['mcp__postgres__query', 'base_de_donnees'],
    ['mcp__outils__run_sql', 'base_de_donnees'],
    ['mcp__sqlserver__drop_table', 'suppression']
  ])('%s demande l’accord (%s)', (outil, attendu) => {
    expect(motifSensible({ outil, entree: {} }, false)?.motif).toBe(attendu)
  })

  it.each(['mcp__github__create_issue', 'mcp__planka__get_cards', 'mcp__navigateur__lire_page'])(
    '%s passe',
    (outil) => {
      expect(motifSensible({ outil, entree: {} }, false)).toBeNull()
    }
  )
})

describe('interface hors mission', () => {
  const ecrire = (
    outil: string,
    chemin: string,
    interfaceAutorisee = false,
    cle = 'file_path'
  ): ActionSensible | null =>
    motifSensible({ outil, entree: { [cle]: chemin } }, interfaceAutorisee)

  it.each([
    'C:\\Projets\\app\\src\\App.tsx',
    'C:/Projets/app/src/App.tsx',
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
  ])('Write sur « %s » demande l’accord', (chemin) => {
    expect(ecrire('Write', chemin)?.motif).toBe('interface_hors_mission')
  })

  it.each(['Edit', 'MultiEdit'])('%s aussi', (outil) => {
    expect(ecrire(outil, 'src/App.tsx')?.motif).toBe('interface_hors_mission')
  })

  it('NotebookEdit lit notebook_path', () => {
    expect(ecrire('NotebookEdit', 'rapport.html', false, 'notebook_path')?.motif).toBe(
      'interface_hors_mission'
    )
    expect(ecrire('NotebookEdit', 'analyse.ipynb', false, 'notebook_path')).toBeNull()
  })

  it.each([
    'src/main/index.ts',
    'src/App.test.ts',
    'README.md',
    'package.json',
    'src/tsx/outil.ts',
    'styles.css.ts',
    'Controleur.cs',
    'MainWindow.xaml.cs',
    'html'
  ])('Write sur « %s » passe', (chemin) => {
    expect(ecrire('Write', chemin)).toBeNull()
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

  it.each([
    ['Bash', "cat > src/App.tsx <<'EOF'\nexport default 1\nEOF"],
    ['Bash', 'echo ".a{}" >> src/styles/a.css'],
    ['Bash', 'npm run gen | tee src/App.tsx'],
    ['Bash', "sed -i 's/a/b/' src/App.tsx"],
    ['PowerShell', 'Set-Content -Path src\\App.tsx -Value $texte'],
    ['PowerShell', '$texte | Out-File src\\index.html']
  ] as [Outil, string][])('%s « %s » écrit dans une interface', (outil, texte) => {
    expect(motif(outil, texte)).toBe('interface_hors_mission')
  })

  it.each([
    ['Bash', "sed 's/a/b/' src/App.tsx"],
    ['Bash', 'cat src/App.tsx'],
    ['Bash', 'npx prettier --check src/App.tsx']
  ] as [Outil, string][])('%s « %s » ne fait que lire', (outil, texte) => {
    expect(commande(outil, texte)).toBeNull()
  })

  it('les outils de lecture passent', () => {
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

  it.each([
    ['Read', { file_path: 'src/a.ts' }],
    ['Grep', { pattern: 'x' }],
    ['Glob', { pattern: '**/*.ts' }],
    ['WebFetch', { url: 'https://exemple.fr', prompt: 'x' }],
    ['WebSearch', { query: 'x' }],
    ['TodoWrite', { todos: [] }],
    ['Agent', { description: 'x', prompt: 'x' }]
  ])('%s passe sans question', (outil, entree) => {
    expect(motifSensible({ outil, entree }, false)).toBeNull()
  })
})

describe('guillemets typographiques en PowerShell', () => {
  it.each([
    '& ‘Remove-Item’ C:\\Projets\\x -Recurse',
    '& ’Remove-Item’ C:\\Projets\\x -Recurse',
    '& ‚ri‛ C:\\Projets\\x',
    '& “Remove-Item” C:\\Projets\\x -Recurse',
    '& „del” C:\\Projets\\x',
    'Write-Output ‘a; b’ ; & ’rm’ x'
  ])('« %s » est une suppression', (texte) => {
    expect(motif('PowerShell', texte)).toBe('suppression')
  })

  it('une chaîne typographique seule est affichée, pas lancée', () => {
    expect(commande('PowerShell', 'Write-Output “Remove-Item x”')).toBeNull()
    expect(commande('PowerShell', '‘Remove-Item’')).toBeNull()
  })

  it('en bash, ces caractères ne sont pas des guillemets', () => {
    expect(commande('Bash', 'echo ‘rm’')).toBeNull()
  })

  it.each([
    '& "Rem$x" C:\\Projets\\x',
    '& «Remove-Item» C:\\Projets\\x',
    '& "Remove-Item\u200b" x'
  ])('un appel par & d’un nom qui n’est pas un mot simple demande l’accord : « %s »', (texte) => {
    expect(motif('PowerShell', texte)).toBe('suppression')
  })

  it.each([
    '& "C:\\Program Files\\nodejs\\npm.cmd" install',
    '& "C:\\Program Files (x86)\\outil\\outil.exe" --version',
    '& npm run build',
    '& .\\scripts\\construire.ps1'
  ])('« %s » passe', (texte) => {
    expect(commande('PowerShell', texte)).toBeNull()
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
