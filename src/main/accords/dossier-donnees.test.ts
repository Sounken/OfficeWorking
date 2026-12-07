import { describe, expect, it } from 'vitest'
import { citeLeDossier, refusDossierDeDonnees, type DossierDeDonnees } from './dossier-donnees'

const INSTALLE: DossierDeDonnees = {
  chemin: 'C:\\Users\\agent\\AppData\\Roaming\\OfficeWorking',
  appData: 'C:\\Users\\agent\\AppData\\Roaming',
  home: 'C:\\Users\\agent'
}
/** Dossier de remplacement (`OFFICEWORKING_DONNEES`), hors du dossier personnel. */
const REMPLACEMENT: DossierDeDonnees = { ...INSTALLE, chemin: 'D:\\essais\\donnees-ow\\' }
/** Le dossier du projet où l'agent travaille. */
const PROJET = 'C:\\Projets\\perso\\Appli'

describe('citer le dossier de données', () => {
  it.each([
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
  ])('« %s » cite le dossier installé', (texte) => {
    expect(citeLeDossier(texte, INSTALLE)).toBe(true)
  })

  it.each([
    'D:\\essais\\donnees-ow\\donnees\\connexions.json',
    'd:/ESSAIS/donnees-ow',
    'cat /d/essais/donnees-ow/donnees/equipe/jim.md'
  ])('« %s » cite le dossier de remplacement', (texte) => {
    expect(citeLeDossier(texte, REMPLACEMENT)).toBe(true)
  })

  it.each([
    // Le dépôt du projet porte le même nom que le dossier de données.
    'C:\\Projets\\perso\\OfficeWorking\\src\\main\\noyau\\stockage.ts',
    'cd C:\\Projets\\perso\\OfficeWorking; npm test',
    'grep -rn "APPDATA" C:\\Projets\\perso\\OfficeWorking\\src',
    'C:\\Users\\agent\\AppData\\Roaming\\Code\\User\\settings.json',
    'Get-Content $env:APPDATA\\OfficeWorking-ancien\\notes.txt',
    'D:\\essais\\donnees-owx\\a.json'
  ])('« %s » ne cite pas le dossier', (texte) => {
    expect(citeLeDossier(texte, INSTALLE)).toBe(false)
    expect(citeLeDossier(texte, REMPLACEMENT)).toBe(false)
  })
})

describe('refuser le dossier de données aux agents', () => {
  const connexions = `${INSTALLE.chemin}\\donnees\\connexions.json`
  const fiche = `${INSTALLE.chemin}\\donnees\\equipe\\jim.md`

  it.each([
    ['Read', { file_path: connexions }],
    ['Write', { file_path: fiche, content: '---\nnom: Jim\n---' }],
    ['Edit', { file_path: connexions, old_string: 'a', new_string: 'b' }],
    ['MultiEdit', { file_path: fiche, edits: [{ old_string: 'a', new_string: 'b' }] }],
    ['NotebookEdit', { notebook_path: `${INSTALLE.chemin}\\x.ipynb`, new_source: '' }],
    ['Grep', { pattern: 'serveur', path: `${INSTALLE.chemin}\\donnees` }],
    ['Glob', { pattern: 'C:/Users/agent/AppData/Roaming/OfficeWorking/**/*.json' }],
    ['Bash', { command: 'cat "$APPDATA/OfficeWorking/donnees/connexions.json"' }],
    [
      'PowerShell',
      { command: 'Get-Content $env:APPDATA\\OfficeWorking\\donnees\\connexions.json' }
    ],
    ['Monitor', { command: 'tail -f ~/AppData/Roaming/OfficeWorking/donnees/fils.json' }]
  ])('%s est refusé', (outil, entree) => {
    expect(refusDossierDeDonnees({ outil, entree }, INSTALLE, PROJET)).toMatch(
      /interdit aux agents/
    )
  })

  it.each([
    ['Grep', { pattern: 'motDePasse', path: 'C:\\Users\\agent' }],
    ['Grep', { pattern: 'motDePasse', path: 'C:\\' }],
    ['Grep', { pattern: 'motDePasse', path: '..\\..\\..' }],
    ['Grep', { pattern: 'motDePasse', path: '~/AppData' }],
    ['Grep', { pattern: 'motDePasse', path: '/c/Users/agent/AppData/Roaming' }],
    ['Glob', { pattern: 'C:/Users/agent/AppData/**/*.json' }],
    ['Glob', { pattern: '**/connexions.json', path: 'C:\\Users' }],
    ['Glob', { pattern: '{src,C:/Users/agent}/**/*.json' }],
    ['Glob', { pattern: '{src,{docs,../../..}}/**/*.json' }],
    ['Glob', { pattern: 'src/*/../../../../**/*.json' }],
    ['Glob', { pattern: '{a,b}{a,b}{a,b}{a,b}{a,b}{a,b}{a,b}/*.json' }]
  ])('%s depuis un dossier qui contient le dossier de données est refusé', (outil, entree) => {
    expect(refusDossierDeDonnees({ outil, entree }, INSTALLE, PROJET)).toMatch(
      /interdit aux agents/
    )
  })

  it.each([
    ['Grep', { pattern: 'motDePasse' }],
    ['Grep', { pattern: 'motDePasse', path: 'src' }],
    ['Grep', { pattern: 'motDePasse', path: 'C:\\Projets\\perso\\OfficeWorking\\src' }],
    ['Glob', { pattern: 'src/**/*.ts' }],
    ['Glob', { pattern: '{src/main,src/renderer}/**/*.{ts,tsx}' }],
    ['Glob', { pattern: '../Autre/src/*.ts' }],
    ['Glob', { pattern: '**/*.json', path: 'C:\\Users\\agent\\AppData\\Roaming\\Code' }]
  ])('%s dans un dossier qui ne le contient pas passe', (outil, entree) => {
    expect(refusDossierDeDonnees({ outil, entree }, INSTALLE, PROJET)).toBeNull()
  })

  it('un fichier du projet passe, même s’il parle du dossier de données', () => {
    const entree = {
      file_path: 'C:\\Projets\\perso\\OfficeWorking\\docs\\donnees.md',
      content: 'Les données vivent dans %APPDATA%\\OfficeWorking.'
    }
    expect(refusDossierDeDonnees({ outil: 'Write', entree }, INSTALLE, PROJET)).toBeNull()
    expect(
      refusDossierDeDonnees(
        { outil: 'Read', entree: { file_path: 'C:\\Projets\\perso\\OfficeWorking\\CLAUDE.md' } },
        INSTALLE,
        PROJET
      )
    ).toBeNull()
  })

  it('les outils de l’application ne sont pas concernés', () => {
    const entree = { requete: `SELECT '${connexions}'` }
    expect(
      refusDossierDeDonnees({ outil: 'mcp__bases__lire', entree }, INSTALLE, PROJET)
    ).toBeNull()
  })
})
