import { execSync } from 'child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, win32 } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  cheminReel,
  refusDossierDeDonnees,
  REFUS_CONNEXIONS,
  REFUS_DOSSIER_DE_DONNEES,
  type DossierDeDonnees
} from './dossier-donnees'

// Ces tests créent de vrais fichiers, liens et jonctions dans un dossier temporaire : ils prouvent
// la comparaison des chemins réels, que les tests sur du texte seul ne peuvent pas montrer.
const sousWindows = process.platform === 'win32'
const decrit = sousWindows ? describe : describe.skip

/** Nom court 8.3 d'un chemin existant, ou `null` si le volume n'en fabrique pas. */
function nomCourt(chemin: string): string | null {
  try {
    const sortie = execSync(`for %I in ("${chemin}") do @echo %~sI`, {
      shell: 'cmd.exe',
      encoding: 'utf8'
    }).trim()
    return sortie !== '' && sortie.toLowerCase() !== chemin.toLowerCase() ? sortie : null
  } catch {
    return null
  }
}

/** Lien symbolique, ou `null` si Windows ne l'autorise pas à ce compte. */
function lienSymbolique(cible: string, lien: string): boolean {
  try {
    symlinkSync(cible, lien, 'dir')
    return true
  } catch {
    return false
  }
}

decrit('dossier de données : chemins réels', () => {
  let racine = ''
  let dossier: DossierDeDonnees
  let donnees = ''
  let connexions = ''
  let fiche = ''
  let projet = ''
  let courant = ''
  let jonctionVersDonnees = ''
  let jonctionVersProjet = ''

  beforeAll(() => {
    // `realpathSync.native` : la racine est donnée en nom long, comme l'application la recevrait.
    racine = realpathSync.native(mkdtempSync(join(tmpdir(), 'ow-garde-')))
    const roaming = join(racine, 'AppData', 'Roaming')
    const installe = join(roaming, 'OfficeWorking')
    donnees = join(installe, 'donnees')
    connexions = join(donnees, 'connexions.json')
    fiche = join(donnees, 'equipe.json')
    projet = join(racine, 'projets', 'Appli')
    courant = projet
    mkdirSync(donnees, { recursive: true })
    mkdirSync(join(projet, 'src'), { recursive: true })
    writeFileSync(connexions, '{"motDePasse":"fictif"}')
    writeFileSync(fiche, '[]')
    writeFileSync(join(projet, 'src', 'a.ts'), 'export {}')
    dossier = { chemin: installe, appData: roaming, home: racine }
    jonctionVersDonnees = join(racine, 'raccourci-donnees')
    jonctionVersProjet = join(racine, 'raccourci-projet')
    symlinkSync(donnees, jonctionVersDonnees, 'junction')
    symlinkSync(projet, jonctionVersProjet, 'junction')
  })

  afterAll(() => {
    if (racine !== '') rmSync(racine, { recursive: true, force: true })
  })

  const juger = (outil: string, entree: Record<string, unknown>): string | null =>
    refusDossierDeDonnees({ outil, entree }, dossier, courant)

  describe('chemins refusés', () => {
    it('refuse le nom court 8.3 du fichier des connexions', (context) => {
      const court = nomCourt(connexions)
      if (court === null) {
        console.warn('Test 8.3 sauté : le volume temporaire ne fabrique pas de noms courts.')
        context.skip()
        return
      }
      expect(court.toLowerCase()).not.toContain('connexions.json')
      expect(juger('Read', { file_path: court })).toBe(REFUS_CONNEXIONS)
    })

    it('refuse un nom court sur le dossier de données, pour Grep et pour une écriture', (context) => {
      const court = nomCourt(donnees)
      if (court === null) {
        console.warn('Test 8.3 sauté : le volume temporaire ne fabrique pas de noms courts.')
        context.skip()
        return
      }
      expect(juger('Grep', { pattern: 'motDePasse', path: court })).toBe(REFUS_CONNEXIONS)
      expect(juger('Write', { file_path: join(court, 'neuf.json'), content: '{}' })).toBe(
        REFUS_DOSSIER_DE_DONNEES
      )
    })

    it('refuse le dossier donné en nom court quand l’agent l’écrit en nom long, et inversement', (context) => {
      const court = nomCourt(dossier.chemin)
      if (court === null) {
        context.skip()
        return
      }
      const enCourt: DossierDeDonnees = { ...dossier, chemin: court }
      expect(
        refusDossierDeDonnees(
          { outil: 'Read', entree: { file_path: connexions } },
          enCourt,
          courant
        )
      ).toBe(REFUS_CONNEXIONS)
    })

    it('refuse le préfixe \\\\?\\ sur le dossier de données', () => {
      expect(juger('Grep', { pattern: 'motDePasse', path: `\\\\?\\${donnees}` })).toBe(
        REFUS_CONNEXIONS
      )
      expect(juger('Read', { file_path: `\\\\?\\${connexions}` })).toBe(REFUS_CONNEXIONS)
      expect(juger('Write', { file_path: `\\\\?\\${join(donnees, 'x.json')}`, content: '' })).toBe(
        REFUS_DOSSIER_DE_DONNEES
      )
    })

    it('refuse le partage local \\\\localhost\\X$ et \\\\127.0.0.1\\X$', () => {
      const lecteur = donnees[0]
      const reste = donnees.slice(3)
      for (const hote of ['localhost', '127.0.0.1', 'LOCALHOST']) {
        const partage = `\\\\${hote}\\${lecteur}$\\${reste}`
        expect(juger('Grep', { pattern: 'motDePasse', path: partage })).toBe(REFUS_CONNEXIONS)
        expect(juger('Edit', { file_path: `${partage}\\equipe.json` })).toBe(
          REFUS_DOSSIER_DE_DONNEES
        )
      }
      expect(cheminReel(`\\\\localhost\\${lecteur}$\\${reste}`, courant, racine)).toBe(donnees)
      expect(cheminReel(`\\\\?\\UNC\\localhost\\${lecteur}$\\${reste}`, courant, racine)).toBe(
        donnees
      )
    })

    it('refuse un point ou un espace final sur un dossier du chemin', () => {
      const piege = join(racine, 'AppData', 'Roaming', 'OfficeWorking.', 'donnees')
      expect(juger('Grep', { pattern: 'motDePasse', path: piege })).toBe(REFUS_CONNEXIONS)
      expect(juger('Read', { file_path: join(piege, 'connexions.json') })).toBe(REFUS_CONNEXIONS)
      const espace = join(racine, 'AppData', 'Roaming', 'OfficeWorking . ', 'donnees')
      expect(juger('Grep', { pattern: 'x', path: espace })).toBe(REFUS_CONNEXIONS)
      expect(juger('Write', { file_path: join(espace, 'neuf.json'), content: '' })).toBe(
        REFUS_DOSSIER_DE_DONNEES
      )
    })

    it('refuse une jonction vers le dossier de données', () => {
      expect(juger('Read', { file_path: join(jonctionVersDonnees, 'connexions.json') })).toBe(
        REFUS_CONNEXIONS
      )
      expect(juger('Grep', { pattern: 'motDePasse', path: jonctionVersDonnees })).toBe(
        REFUS_CONNEXIONS
      )
      // Un fichier qui n'existe pas encore : la fin du chemin se raccroche au dossier réel.
      expect(
        juger('Write', { file_path: join(jonctionVersDonnees, 'neuf.json'), content: '' })
      ).toBe(REFUS_DOSSIER_DE_DONNEES)
      expect(juger('Edit', { file_path: join(jonctionVersDonnees, 'equipe.json') })).toBe(
        REFUS_DOSSIER_DE_DONNEES
      )
    })

    it('refuse une jonction qui mène à un dossier parent du dossier de données', () => {
      const versRacine = join(projet, 'vers-la-racine')
      symlinkSync(racine, versRacine, 'junction')
      expect(juger('Grep', { pattern: 'motDePasse', path: versRacine })).toBe(REFUS_CONNEXIONS)
    })

    it('refuse une recherche sans point de départ quand le dossier courant est une jonction', () => {
      const avant = courant
      courant = jonctionVersDonnees
      try {
        expect(juger('Grep', { pattern: 'motDePasse' })).toBe(REFUS_CONNEXIONS)
      } finally {
        courant = avant
      }
    })

    it('refuse un chemin relatif qui passe par une jonction', () => {
      expect(juger('Read', { file_path: '..\\..\\raccourci-donnees\\connexions.json' })).toBe(
        REFUS_CONNEXIONS
      )
    })

    it('refuse un lien symbolique vers le dossier de données (sauté si Windows le refuse)', (context) => {
      const lien = join(racine, 'lien-symbolique')
      if (!lienSymbolique(donnees, lien)) {
        console.warn('Test du lien symbolique sauté : ce compte ne peut pas en créer.')
        context.skip()
        return
      }
      expect(juger('Read', { file_path: join(lien, 'connexions.json') })).toBe(REFUS_CONNEXIONS)
      expect(juger('Write', { file_path: join(lien, 'neuf.json'), content: '' })).toBe(
        REFUS_DOSSIER_DE_DONNEES
      )
    })

    it('refuse un lien dont la cible n’existe pas encore (une écriture la créerait)', () => {
      // La cible du lien n'existe pas : ouvrir le lien en écriture la créerait dans les données.
      const futur = join(donnees, 'a-creer')
      const pendant = join(racine, 'lien-pendant-donnees')
      symlinkSync(futur, pendant, 'junction')
      expect(juger('Write', { file_path: pendant, content: '{}' })).toBe(REFUS_DOSSIER_DE_DONNEES)
    })

    it('refuse aussi un NotebookEdit par un chemin écrit autrement', () => {
      expect(
        juger('NotebookEdit', { notebook_path: join(jonctionVersDonnees, 'cahier.ipynb') })
      ).toBe(REFUS_DOSSIER_DE_DONNEES)
    })

    it('ne laisse pas passer sur une erreur : un chemin illisible retombe sur le texte écrit', () => {
      expect(cheminReel('C:\\a\0b', courant, racine)).not.toBeNull()
      expect(juger('Read', { file_path: `${connexions}\0` })).toBe(REFUS_CONNEXIONS)
      expect(juger('Read', { file_path: 42 })).toBeNull()
    })
  })

  describe('chemins acceptés', () => {
    it('accepte la lecture d’un fichier du projet, existant ou à créer', () => {
      expect(juger('Read', { file_path: join(projet, 'src', 'a.ts') })).toBeNull()
      expect(juger('Write', { file_path: join(projet, 'src', 'neuf.ts'), content: '' })).toBeNull()
      expect(juger('Edit', { file_path: 'src\\a.ts' })).toBeNull()
      expect(juger('Glob', { pattern: '**/*.ts' })).toBeNull()
      expect(juger('Grep', { pattern: 'export', path: projet })).toBeNull()
      expect(juger('Grep', { pattern: 'export' })).toBeNull()
    })

    it('accepte une jonction vers le projet, avec ou sans fichier existant', () => {
      expect(juger('Read', { file_path: join(jonctionVersProjet, 'src', 'a.ts') })).toBeNull()
      expect(
        juger('Write', { file_path: join(jonctionVersProjet, 'src', 'neuf.ts'), content: '' })
      ).toBeNull()
      expect(juger('Grep', { pattern: 'export', path: jonctionVersProjet })).toBeNull()
    })

    it('accepte le préfixe \\\\?\\ et le partage local sur un chemin du projet', () => {
      expect(juger('Read', { file_path: `\\\\?\\${join(projet, 'src', 'a.ts')}` })).toBeNull()
      const partage = `\\\\localhost\\${projet[0]}$\\${projet.slice(3)}`
      expect(juger('Grep', { pattern: 'export', path: partage })).toBeNull()
    })

    it('accepte la lecture d’un autre fichier du dossier de données, refuse son écriture', () => {
      expect(juger('Read', { file_path: fiche })).toBeNull()
      expect(juger('Read', { file_path: join(jonctionVersDonnees, 'equipe.json') })).toBeNull()
      expect(juger('Write', { file_path: fiche, content: '[]' })).toBe(REFUS_DOSSIER_DE_DONNEES)
    })

    it('ne confond pas un dossier voisin au nom proche', () => {
      const voisin = join(racine, 'AppData', 'Roaming', 'OfficeWorking-ancien')
      mkdirSync(voisin, { recursive: true })
      expect(juger('Write', { file_path: join(voisin, 'a.txt'), content: '' })).toBeNull()
      expect(juger('Grep', { pattern: 'x', path: voisin })).toBeNull()
    })
  })

  it('développe un nom court qui existe déjà, même quand le volume temporaire n’en fabrique pas', (context) => {
    // `C:\Program Files` a son nom court (`PROGRA~1`) : on s'en sert comme parent d'un dossier de
    // données imaginaire, sans rien écrire. Le nom court est dans la partie qui existe.
    const programmes = process.env.ProgramFiles ?? 'C:\\Program Files'
    const court = nomCourt(programmes)
    if (court === null) {
      console.warn('Test 8.3 sauté : aucun nom court connu sur ce poste.')
      context.skip()
      return
    }
    expect(court.toLowerCase()).not.toBe(programmes.toLowerCase())
    const imaginaire: DossierDeDonnees = {
      chemin: join(programmes, 'OfficeWorkingEssai'),
      appData: join(racine, 'AppData', 'Roaming'),
      home: racine
    }
    const fichierCourt = join(court, 'OfficeWorkingEssai', 'donnees', 'connexions.json')
    const verdict = (outil: string, entree: Record<string, unknown>): string | null =>
      refusDossierDeDonnees({ outil, entree }, imaginaire, courant)
    expect(verdict('Read', { file_path: fichierCourt })).toBe(REFUS_CONNEXIONS)
    expect(verdict('Grep', { pattern: 'x', path: join(court, 'OfficeWorkingEssai') })).toBe(
      REFUS_CONNEXIONS
    )
    expect(verdict('Write', { file_path: join(court, 'OfficeWorkingEssai', 'a.json') })).toBe(
      REFUS_DOSSIER_DE_DONNEES
    )
    // Un autre dossier du même parent reste permis.
    expect(verdict('Read', { file_path: join(court, 'Autre', 'a.txt') })).toBeNull()
  })

  it('cheminReel rend les noms longs, sans point final, et garde la fin d’un chemin à créer', () => {
    expect(cheminReel(join(donnees, '..', 'donnees.', 'neuf', 'x.txt'), courant, racine)).toBe(
      win32.join(donnees, 'neuf', 'x.txt')
    )
  })
})
