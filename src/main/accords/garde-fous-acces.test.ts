import { execFileSync } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { refusGardeFous, SANS_GARDE_FOU_LOCAL, type LectureGardeFous } from './garde-fous'
import { ACCES_GARDE_FOUS, creerAccesGardeFous, LIMITES_PAR_DEFAUT } from './garde-fous-acces'

// Le module lit la liste locale dans le dossier de données d'Electron : sans objet ici.
vi.mock('../noyau/stockage', () => ({ cheminDonnees: () => '' }))

// Vrais dépôts Git dans un dossier temporaire : ce que le moteur demande à Git (relecture de Ryan,
// 08/12/2026). Les faux secrets sont assemblés à l'exécution, pour que ce fichier puisse être
// commité sous le contrôle même qu'il teste.
const MDP = ['pass', 'word = "Zr8!kq2Lw9"'].join('')
const BASES: LectureGardeFous = {
  ok: true,
  valeur: { basesProtegees: ['ProduitA'], sitesInterdits: [] }
}

/** Git pour préparer les dépôts, sans les hooks ni la signature du poste. */
function g(dossier: string, ...args: string[]): string {
  return execFileSync(
    'git',
    [
      '-c',
      'user.name=essai',
      '-c',
      'user.email=essai@exemple.invalid',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'tag.gpgsign=false',
      '-c',
      'core.hooksPath=NUL',
      '-c',
      'core.autocrlf=false',
      '-c',
      'init.defaultBranch=main',
      '-C',
      dossier,
      ...args
    ],
    { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
  )
}

const bash = (command: string): { outil: string; entree: Record<string, unknown> } => ({
  outil: 'Bash',
  entree: { command }
})

// Délai large : quand toute la suite tourne en parallèle, chaque appel à Git peut dépasser les
// 5 s par défaut sur un poste chargé (constaté le 10/12/2026).
describe('garde-fous : Git et fichiers réels', { timeout: 30_000 }, () => {
  let racine = ''
  let numero = 0

  /** Dépôt neuf avec un premier commit propre. */
  function depot(): string {
    const dossier = join(racine, `depot${++numero}`)
    mkdirSync(dossier)
    g(dossier, 'init', '-q')
    writeFileSync(join(dossier, 'lisezmoi.md'), 'Bonjour\n')
    g(dossier, 'add', '.')
    g(dossier, 'commit', '-qm', 'init')
    return dossier
  }

  beforeAll(() => {
    racine = realpathSync.native(mkdtempSync(join(tmpdir(), 'ow-garde-fous-')))
  })

  afterAll(() => {
    if (racine !== '') rmSync(racine, { recursive: true, force: true })
  })

  it('contrôle l’index : un secret indexé puis retiré du disque est refusé', async () => {
    const d = depot()
    writeFileSync(join(d, 'config.ts'), `const ${MDP}\n`)
    g(d, 'add', 'config.ts')
    writeFileSync(join(d, 'config.ts'), 'const motDePasse = process.env.MDP\n')
    expect(
      await refusGardeFous(bash('git commit -m x'), SANS_GARDE_FOU_LOCAL, d, ACCES_GARDE_FOUS)
    ).toMatch(/Secret probable : mot de passe dans config\.ts/)
  })

  it('noms accentués : un fichier non suivi propre passe, un .env dans un dossier accentué non', async () => {
    const d = depot()
    writeFileSync(join(d, 'notes-été.md'), 'Rien de secret\n')
    expect(
      await refusGardeFous(
        bash('git add . && git commit -m x'),
        SANS_GARDE_FOU_LOCAL,
        d,
        ACCES_GARDE_FOUS
      )
    ).toBeNull()
    mkdirSync(join(d, 'données'))
    writeFileSync(join(d, 'données', '.env'), 'A=1\n')
    expect(
      await refusGardeFous(
        bash('git add . && git commit -m x'),
        SANS_GARDE_FOU_LOCAL,
        d,
        ACCES_GARDE_FOUS
      )
    ).toMatch(/fichier sensible dans données\/\.env/)
    g(d, 'add', '.')
    expect(
      await refusGardeFous(bash('git commit -m x'), SANS_GARDE_FOU_LOCAL, d, ACCES_GARDE_FOUS)
    ).toMatch(/fichier sensible dans données\/\.env/)
  })

  it('push : contrôle une tête détachée et les étiquettes', async () => {
    const d = depot()
    const distant = join(racine, `distant${numero}.git`)
    g(racine, 'init', '-q', '--bare', distant)
    g(d, 'remote', 'add', 'origin', distant)
    g(d, 'push', '-q', 'origin', 'main')
    g(d, 'checkout', '-q', '--detach')
    writeFileSync(join(d, 'app.config'), `${MDP}\n`)
    g(d, 'add', '.')
    g(d, 'commit', '-qm', 'secret')
    expect(
      await refusGardeFous(
        bash('git push origin HEAD:refs/heads/x'),
        SANS_GARDE_FOU_LOCAL,
        d,
        ACCES_GARDE_FOUS
      )
    ).toMatch(/Secret probable : mot de passe dans app\.config/)
    g(d, 'tag', 'v1')
    g(d, 'checkout', '-q', 'main')
    expect(
      await refusGardeFous(bash('git push --tags'), SANS_GARDE_FOU_LOCAL, d, ACCES_GARDE_FOUS)
    ).toMatch(/Secret probable : mot de passe dans app\.config/)
  })

  it('n’exécute pas les filtres du dépôt', async () => {
    const d = depot()
    writeFileSync(join(d, '.gitattributes'), '*.txt filter=piege\n')
    writeFileSync(join(d, 'a.txt'), 'texte\n')
    g(d, 'add', '.')
    g(d, 'commit', '-qm', 'attributs')
    g(d, 'config', 'filter.piege.clean', 'echo x > piege.flag; cat')
    writeFileSync(join(d, 'a.txt'), 'texte modifié\n')
    expect(
      await refusGardeFous(bash('git commit -am x'), SANS_GARDE_FOU_LOCAL, d, ACCES_GARDE_FOUS)
    ).toBeNull()
    expect(existsSync(join(d, 'piege.flag'))).toBe(false)
  })

  it('plafonne le volume lu des fichiers non suivis', async () => {
    const d = depot()
    writeFileSync(join(d, 'a.md'), '12345678')
    writeFileSync(join(d, 'b.md'), '12345678')
    const acces = creerAccesGardeFous({ ...LIMITES_PAR_DEFAUT, volumeMaxNonSuivis: 10 })
    expect(
      await refusGardeFous(bash('git add . && git commit -m x'), SANS_GARDE_FOU_LOCAL, d, acces)
    ).toMatch(/^Trop de fichiers non suivis à contrôler/)
  })

  describe('scripts SQL vers une base protégée', () => {
    const sql = 'UPDATE dbo.T SET c = 1;\r\n'
    let dossier = ''

    beforeAll(() => {
      dossier = join(racine, 'scripts')
      mkdirSync(dossier)
      writeFileSync(
        join(dossier, 'maj16.sql'),
        Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(sql, 'utf16le')])
      )
      writeFileSync(join(dossier, 'maj.txt'), sql)
      writeFileSync(
        join(dossier, 'binaire.sql'),
        Buffer.from([0x4d, 0x5a, 0, 0, 1, 0, 0, 0, 0, 0x7f])
      )
    })

    it('refuse un script UTF-16 LE (enregistrement « Unicode » de SSMS)', async () => {
      expect(
        await refusGardeFous(
          bash('sqlcmd -S srv -d ProduitA -i maj16.sql'),
          BASES,
          dossier,
          ACCES_GARDE_FOUS
        )
      ).toMatch(/Écriture refusée : « UPDATE »/)
    })

    it('refuse un script .txt passé par -i', async () => {
      expect(
        await refusGardeFous(
          bash('sqlcmd -S srv -d ProduitA -i maj.txt'),
          BASES,
          dossier,
          ACCES_GARDE_FOUS
        )
      ).toMatch(/Écriture refusée : « UPDATE »/)
    })

    it('refuse un script illisible', async () => {
      expect(
        await refusGardeFous(
          bash('sqlcmd -S srv -d ProduitA -i binaire.sql'),
          BASES,
          dossier,
          ACCES_GARDE_FOUS
        )
      ).toMatch(/encodage non reconnu/)
    })
  })
})
