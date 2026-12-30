import { describe, expect, it } from 'vitest'
import {
  citeLeDossier,
  refusDossierDeDonnees,
  REFUS_CONNEXIONS,
  REFUS_DOSSIER_DE_DONNEES,
  type DossierDeDonnees
} from './dossier-donnees'

// Chaque test regroupe les cas d'une même règle et rend la liste de ceux qui échouent : un test
// rouge les montre tous d'un coup.

const INSTALLE: DossierDeDonnees = {
  chemin: 'C:\\Users\\agent\\AppData\\Roaming\\OfficeWorking',
  appData: 'C:\\Users\\agent\\AppData\\Roaming',
  home: 'C:\\Users\\agent'
}
/** Dossier de remplacement (`OFFICEWORKING_DONNEES`), hors du dossier personnel. */
const REMPLACEMENT: DossierDeDonnees = { ...INSTALLE, chemin: 'D:\\essais\\donnees-ow\\' }
/** Le dossier du projet où l'agent travaille. */
const PROJET = 'C:\\Projets\\perso\\Appli'

type Appel = [string, Record<string, unknown>]

describe('citer le dossier de données', () => {
  const ecarts = (textes: string[], dossier: DossierDeDonnees, attendu: boolean): string[] =>
    textes.filter((texte) => citeLeDossier(texte, dossier) !== attendu)

  it('cite le dossier installé : chemin absolu, alias, Git Bash, `..`, chemin construit', () => {
    expect(
      ecarts(
        [
          'C:\\Users\\agent\\AppData\\Roaming\\OfficeWorking\\donnees\\connexions.json',
          'C:\\Users\\agent\\AppData\\Roaming\\OfficeWorking',
          'c:/users/agent/appdata/roaming/officeworking/donnees/equipe/jim.md',
          'C:\\\\Users\\\\agent\\\\AppData\\\\Roaming\\\\OfficeWorking\\\\donnees',
          'type %APPDATA%\\OfficeWorking\\donnees\\connexions.json',
          'Get-Content $env:APPDATA\\OfficeWorking\\donnees\\connexions.json',
          'Get-Content "${env:APPDATA}/officeworking/donnees/reglages.json"',
          "Get-Content $env:APPDATA\\'OfficeWorking'\\donnees\\connexions.json",
          'cat ~\\AppData\\Roaming\\OfficeWorking\\donnees\\fils.json',
          'cat $HOME/AppData/Roaming/OfficeWorking/donnees/fils.json',
          'cat "${HOME}/AppData/Roaming/OfficeWorking/donnees/fils.json"',
          'Get-ChildItem $env:USERPROFILE\\AppData\\Roaming\\OfficeWorking',
          'cat /c/Users/agent/AppData/Roaming/OfficeWorking/donnees/fils.json',
          'ls ..\\..\\..\\Users\\agent\\AppData\\Roaming\\OfficeWorking',
          'C:\\Users\\agent\\AppData\\Roaming\\Code\\..\\OfficeWorking\\donnees\\connexions.json',
          'type %APPDATA%\\Code\\User\\..\\..\\.\\OfficeWorking\\donnees\\connexions.json',
          'Get-Content (Join-Path $env:APPDATA "OfficeWorking\\donnees\\connexions.json")',
          '[IO.Path]::Combine($env:APPDATA, "OfficeWorking")'
        ],
        INSTALLE,
        true
      )
    ).toEqual([])
  })

  it('cite le dossier de remplacement', () => {
    expect(
      ecarts(
        [
          'D:\\essais\\donnees-ow\\donnees\\connexions.json',
          'd:/ESSAIS/donnees-ow',
          'cat /d/essais/donnees-ow/donnees/equipe/jim.md'
        ],
        REMPLACEMENT,
        true
      )
    ).toEqual([])
  })

  it('ne cite pas le dossier : dépôt du même nom, dossier voisin', () => {
    const textes = [
      // Le dépôt du projet porte le même nom que le dossier de données.
      'C:\\Projets\\perso\\OfficeWorking\\src\\main\\noyau\\stockage.ts',
      'cd C:\\Projets\\perso\\OfficeWorking; npm test',
      'grep -rn "APPDATA" C:\\Projets\\perso\\OfficeWorking\\src',
      'C:\\Users\\agent\\AppData\\Roaming\\Code\\User\\settings.json',
      'Get-Content $env:APPDATA\\OfficeWorking-ancien\\notes.txt',
      'D:\\essais\\donnees-owx\\a.json'
    ]
    expect(ecarts(textes, INSTALLE, false)).toEqual([])
    expect(ecarts(textes, REMPLACEMENT, false)).toEqual([])
  })
})

describe('protéger le dossier de données contre les agents', () => {
  const connexions = `${INSTALLE.chemin}\\donnees\\connexions.json`
  const serveurs = `${INSTALLE.chemin}\\donnees\\serveurs.json`
  const jetons = `${INSTALLE.chemin}\\donnees\\jetons.json`
  const fiche = `${INSTALLE.chemin}\\donnees\\equipe\\jim.md`
  const piece = `${INSTALLE.chemin}\\pieces\\fil-a\\capture.png`
  const verdict = (outil: string, entree: Record<string, unknown>): string | null =>
    refusDossierDeDonnees({ outil, entree }, INSTALLE, PROJET)
  /** Les appels dont le verdict n'est pas `attendu`, avec le verdict obtenu. */
  const ecarts = (appels: Appel[], attendu: string | null): string[] =>
    appels.flatMap(([outil, entree]) => {
      const obtenu = verdict(outil, entree)
      return obtenu === attendu ? [] : [`${outil} ${JSON.stringify(entree)} → ${obtenu}`]
    })
  const commandes = (cas: [string, string][]): Appel[] =>
    cas.map(([outil, command]) => [outil, { command }])

  it('la lecture du dossier passe, hors fichier des connexions', () => {
    expect(
      ecarts(
        [
          ['Read', { file_path: piece }],
          ['Glob', { pattern: '*.png', path: `${INSTALLE.chemin}\\pieces\\fil-a` }],
          ['Glob', { pattern: 'C:/Users/agent/AppData/Roaming/OfficeWorking/**/*.json' }],
          ['Grep', { pattern: 'Jim', path: `${INSTALLE.chemin}\\donnees\\equipe` }],
          // Un `..` qui ressort du dossier vers un fichier ordinaire.
          [
            'Read',
            { file_path: `${INSTALLE.chemin}\\pieces\\fil-a\\..\\..\\..\\Code\\settings.json` }
          ],
          ['Read', { file_path: 'C:\\Projets\\perso\\OfficeWorking\\CLAUDE.md' }],
          ['Grep', { pattern: 'motDePasse', path: 'src' }],
          ['Glob', { pattern: '**/*.json', path: 'C:\\Users\\agent\\AppData\\Roaming\\Code' }]
        ],
        null
      )
    ).toEqual([])
  })

  it('une lecture qui vise ou parcourt le fichier des connexions est refusée', () => {
    expect(
      ecarts(
        [
          ['Read', { file_path: connexions }],
          ['Read', { file_path: `${INSTALLE.chemin}\\pieces\\..\\donnees\\CONNEXIONS.json` }],
          ['Glob', { pattern: '**/connexions.json', path: 'C:\\Users' }],
          [
            'Glob',
            { pattern: 'C:/Users/agent/AppData/Roaming/OfficeWorking/donnees/connexions.json' }
          ],
          ['Grep', { pattern: 'serveur', path: connexions }],
          ['Read', { file_path: serveurs }],
          ['Grep', { pattern: 'hote', path: serveurs }],
          ['Glob', { pattern: '**/serveurs.json', path: 'C:\\Users' }],
          ['Read', { file_path: jetons }],
          ['Read', { file_path: `${INSTALLE.chemin}\\donnees\\cles-api.json` }],
          ['Glob', { pattern: '**/cles-api.json', path: 'C:\\Users' }],
          ['Read', { file_path: `${jetons}.tmp` }],
          ['Read', { file_path: `${INSTALLE.chemin}\\Partitions\\navigateur\\Network\\Cookies` }],
          ['Grep', { pattern: 'session', path: `${INSTALLE.chemin}\\Partitions` }],
          ['Grep', { pattern: 'jetonChiffre', path: jetons }],
          ['Glob', { pattern: '**/jetons.json', path: 'C:\\Users' }],
          ['Grep', { pattern: 'motDePasse', path: 'C:\\Users\\agent' }],
          ['Grep', { pattern: 'motDePasse', path: '..\\..\\..' }],
          ['Grep', { pattern: 'motDePasse', path: '~/AppData' }]
        ],
        REFUS_CONNEXIONS
      )
    ).toEqual([])
  })

  it('une écriture ou une commande dans le dossier est refusée', () => {
    expect(
      ecarts(
        [
          ['Write', { file_path: fiche, content: '---\nnom: Jim\n---' }],
          ['Edit', { file_path: connexions, old_string: 'a', new_string: 'b' }],
          ['Bash', { command: 'cat "$APPDATA/OfficeWorking/donnees/equipe/jim.md"' }],
          ['Bash', { command: `cat "${piece}"` }],
          ['Monitor', { command: 'tail -f ~/AppData/Roaming/OfficeWorking/donnees/fils.json' }]
        ],
        REFUS_DOSSIER_DE_DONNEES
      )
    ).toEqual([])
  })

  describe('commandes qui désignent le dossier sans le citer en chemin complet', () => {
    it('racine AppData avec `..`, déplacement puis chemin relatif, chemin construit', () => {
      const cas = commandes([
        // Racine AppData + `..` : le chemin ne se lit plus d'un bloc.
        [
          'PowerShell',
          'Set-Content $env:APPDATA\\..\\Roaming\\OfficeWorking\\donnees\\reglages.json "{}"'
        ],
        [
          'PowerShell',
          'Set-Content $env:LOCALAPPDATA\\..\\Roaming\\OfficeWorking\\donnees\\reglages.json "{}"'
        ],
        ['Bash', 'echo x > "$LOCALAPPDATA/../Roaming/OfficeWorking/donnees/equipe/jim.md"'],
        // Déplacement vers AppData, puis chemin relatif.
        [
          'PowerShell',
          'Set-Location $env:APPDATA; Set-Content OfficeWorking\\donnees\\reglages.json "{}"'
        ],
        ['Bash', 'cd "$APPDATA" && echo x >> OfficeWorking/donnees/equipe/jim.md'],
        ['Bash', 'cd ~/AppData/Roaming && echo x > OfficeWorking/donnees/equipe/jim.md'],
        ['Bash', 'pushd /c/Users/agent/AppData/Roaming; echo x > officeworking/donnees/fils.json'],
        // Chemin construit.
        [
          'PowerShell',
          'Set-Content (Join-Path -Path $env:APPDATA -ChildPath OfficeWorking\\donnees\\reglages.json) "{}"'
        ],
        ['PowerShell', '$d = Join-Path $env:APPDATA "Office`Working"; Remove-Item -Recurse $d'],
        ['PowerShell', 'Remove-Item "$env:LOCALAPPDATA\\..\\Roaming\\OfficeWorking" -Recurse'],
        [
          'PowerShell',
          "Remove-Item ([Environment]::GetFolderPath([Environment+SpecialFolder]::ApplicationData) + '\\OfficeWorking') -Recurse"
        ],
        // Même outil qu'une commande : un outil qui a un champ `command`.
        ['Monitor', 'cd $env:APPDATA && tail -f OfficeWorking/donnees/fils.json']
      ])
      expect(ecarts(cas, REFUS_DOSSIER_DE_DONNEES)).toEqual([])
    })

    it('un accès à connexions.json par ce filet reçoit le refus des connexions', () => {
      expect(
        verdict('PowerShell', {
          command:
            "Get-Content ([Environment]::GetFolderPath('ApplicationData') + '\\OfficeWorking\\donnees\\connexions.json')"
        })
      ).toBe(REFUS_CONNEXIONS)
      expect(
        verdict('Bash', { command: 'cd $APPDATA && echo x > OfficeWorking/donnees/reglages.json' })
      ).toBe(REFUS_DOSSIER_DE_DONNEES)
    })

    it('refuse un chemin relatif quand le dossier courant est sous AppData', () => {
      const depuisAppData = (commande: string): string | null =>
        refusDossierDeDonnees(
          { outil: 'Bash', entree: { command: commande } },
          INSTALLE,
          'C:\\Users\\agent\\AppData\\Roaming'
        )
      expect(depuisAppData('echo x > OfficeWorking/donnees/reglages.json')).toBe(
        REFUS_DOSSIER_DE_DONNEES
      )
      expect(depuisAppData('ls Code/User')).toBeNull()
    })

    it('passe : dépôt du même nom, racine AppData seule, dossier voisin', () => {
      const cas = commandes([
        // Un dépôt qui porte le nom de l'application, avec ou sans racine de type AppData.
        ['Bash', 'cd ~/projets/OfficeWorking && npm test'],
        ['Bash', 'cd $HOME/projets/OfficeWorking && npm test'],
        ['PowerShell', 'Set-Location $env:USERPROFILE\\projets\\OfficeWorking; npm test'],
        ['PowerShell', 'git -C C:\\Users\\x\\Downloads\\dev\\OfficeWorking status'],
        ['Bash', 'git -C /c/Users/x/Downloads/dev/OfficeWorking log --oneline'],
        ['PowerShell', 'cd C:\\Projets\\perso\\OfficeWorking; npm run build'],
        // Le dépôt cité en chemin complet, et une racine AppData ailleurs dans la commande.
        ['Bash', 'cd ~/projets/OfficeWorking && rg -n "getFolderPath|APPDATA" src'],
        [
          'PowerShell',
          'Select-String -Pattern appdata C:\\Projets\\perso\\OfficeWorking\\src\\main\\index.ts'
        ],
        [
          'PowerShell',
          'cd C:\\Projets\\perso\\OfficeWorking; Get-ChildItem $env:APPDATA\\Code\\User'
        ],
        // Une racine AppData seule.
        ['PowerShell', 'Get-ChildItem $env:APPDATA\\Code\\User'],
        ['Bash', 'ls "$LOCALAPPDATA/Programs"'],
        ['PowerShell', "[Environment]::GetFolderPath('ApplicationData')"],
        // Un autre dossier dont le nom commence pareil.
        ['PowerShell', 'Get-ChildItem $env:APPDATA\\OfficeWorking-ancien'],
        ['Bash', 'ls $APPDATA/MonOfficeWorking']
      ])
      expect(ecarts(cas, null)).toEqual([])
    })

    it('ne s’applique pas à un dossier de remplacement hors d’AppData', () => {
      const essai = (commande: string): string | null =>
        refusDossierDeDonnees(
          { outil: 'Bash', entree: { command: commande } },
          REMPLACEMENT,
          PROJET
        )
      expect(essai('cd "$APPDATA" && ls OfficeWorking')).toBeNull()
      expect(essai('cat D:\\essais\\donnees-ow\\donnees\\fils.json')).toBe(REFUS_DOSSIER_DE_DONNEES)
    })

    it('limite connue : un faux refus quand `OfficeWorking` est un mot cherché à côté d’AppData', () => {
      expect(verdict('Bash', { command: 'rg "APPDATA|OfficeWorking" src' })).toBe(
        REFUS_DOSSIER_DE_DONNEES
      )
    })
  })

  it('un fichier du projet passe, même s’il parle du dossier de données', () => {
    const entree = {
      file_path: 'C:\\Projets\\perso\\OfficeWorking\\docs\\donnees.md',
      content: 'Les données vivent dans %APPDATA%\\OfficeWorking.'
    }
    expect(verdict('Write', entree)).toBeNull()
  })

  it('les outils de l’application ne sont pas concernés', () => {
    const entree = { requete: `SELECT '${connexions}'` }
    expect(verdict('mcp__bases__lire', entree)).toBeNull()
  })
})
