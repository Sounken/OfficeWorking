import { describe, expect, it } from 'vitest'
import {
  citeLeDossier,
  refusDossierDeDonnees,
  REFUS_CONNEXIONS,
  REFUS_DOSSIER_DE_DONNEES,
  type DossierDeDonnees
} from './dossier-donnees'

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

describe('protéger le dossier de données contre les agents', () => {
  const connexions = `${INSTALLE.chemin}\\donnees\\connexions.json`
  const fiche = `${INSTALLE.chemin}\\donnees\\equipe\\jim.md`
  const piece = `${INSTALLE.chemin}\\pieces\\fil-a\\capture.png`
  const verdict = (outil: string, entree: Record<string, unknown>): string | null =>
    refusDossierDeDonnees({ outil, entree }, INSTALLE, PROJET)

  it.each([
    ['Read', { file_path: piece }],
    ['Read', { file_path: fiche }],
    ['Glob', { pattern: '*.png', path: `${INSTALLE.chemin}\\pieces\\fil-a` }],
    ['Glob', { pattern: 'C:/Users/agent/AppData/Roaming/OfficeWorking/**/*.json' }],
    ['Grep', { pattern: 'erreur', path: `${INSTALLE.chemin}\\pieces` }],
    ['Grep', { pattern: 'Jim', path: `${INSTALLE.chemin}\\donnees\\equipe` }],
    // Un `..` qui ressort du dossier vers un fichier ordinaire.
    ['Read', { file_path: `${INSTALLE.chemin}\\pieces\\fil-a\\..\\..\\..\\Code\\settings.json` }],
    ['Read', { file_path: 'C:\\Projets\\perso\\OfficeWorking\\CLAUDE.md' }],
    ['Grep', { pattern: 'motDePasse', path: 'src' }],
    ['Glob', { pattern: '**/*.json', path: 'C:\\Users\\agent\\AppData\\Roaming\\Code' }]
  ])('%s en lecture passe', (outil, entree) => {
    expect(verdict(outil, entree)).toBeNull()
  })

  it.each([
    ['Read', { file_path: connexions }],
    ['Read', { file_path: `${INSTALLE.chemin}\\pieces\\..\\donnees\\CONNEXIONS.json` }],
    ['Read', { file_path: 'c:/users/agent/appdata/roaming/officeworking/donnees/connexions.json' }],
    ['Glob', { pattern: '**/connexions.json', path: 'C:\\Users' }],
    ['Glob', { pattern: 'C:/Users/agent/AppData/Roaming/OfficeWorking/donnees/connexions.json' }],
    ['Grep', { pattern: 'serveur', path: connexions }],
    ['Grep', { pattern: 'serveur', path: `${INSTALLE.chemin}\\donnees` }],
    ['Grep', { pattern: 'serveur', path: INSTALLE.chemin }],
    ['Grep', { pattern: 'motDePasse', path: 'C:\\Users\\agent' }],
    ['Grep', { pattern: 'motDePasse', path: '..\\..\\..' }],
    ['Grep', { pattern: 'motDePasse', path: '~/AppData' }]
  ])('%s visant le fichier des connexions est refusé', (outil, entree) => {
    expect(verdict(outil, entree)).toBe(REFUS_CONNEXIONS)
  })

  it.each([
    ['Write', { file_path: fiche, content: '---\nnom: Jim\n---' }],
    ['Write', { file_path: piece, content: 'x' }],
    ['Edit', { file_path: connexions, old_string: 'a', new_string: 'b' }],
    ['MultiEdit', { file_path: fiche, edits: [{ old_string: 'a', new_string: 'b' }] }],
    ['NotebookEdit', { notebook_path: `${INSTALLE.chemin}\\x.ipynb`, new_source: '' }],
    ['Bash', { command: 'cat "$APPDATA/OfficeWorking/donnees/equipe/jim.md"' }],
    ['Bash', { command: `cat "${piece}"` }],
    ['PowerShell', { command: `Remove-Item ${piece}` }],
    ['Monitor', { command: 'tail -f ~/AppData/Roaming/OfficeWorking/donnees/fils.json' }]
  ])('%s dans le dossier est refusé', (outil, entree) => {
    expect(verdict(outil, entree)).toBe(REFUS_DOSSIER_DE_DONNEES)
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
