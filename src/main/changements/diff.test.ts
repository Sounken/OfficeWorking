import { describe, expect, it } from 'vitest'
import { LIGNES_MAX_PAR_FICHIER, analyserDiff, fichierNonSuivi, lireNumstat } from './diff'

const MODIFIE = [
  'diff --git a/src/carte.css b/src/carte.css',
  'index 1111111..2222222 100644',
  '--- a/src/carte.css',
  '+++ b/src/carte.css',
  '@@ -3,4 +3,5 @@ .carte {',
  '   display: flex;',
  '-  gap: 8px;',
  '+  gap: 16px;',
  '+  padding: 24px;',
  '   color: red;',
  '@@ -20,2 +21,2 @@ .prix {',
  '-  font-size: 20px;',
  '+  font-size: 40px;',
  '   font-weight: 600;'
].join('\n')

describe('analyserDiff', () => {
  it('numérote les lignes et compte les ajouts et suppressions', () => {
    const [fichier] = analyserDiff(MODIFIE)
    expect(fichier.chemin).toBe('src/carte.css')
    expect(fichier.statut).toBe('modifie')
    expect(fichier.ajouts).toBe(3)
    expect(fichier.suppressions).toBe(2)
    expect(fichier.morceaux[0].lignes.slice(0, 4)).toEqual([
      { type: 'contexte', ancien: 3, nouveau: 3, texte: '  display: flex;' },
      { type: 'suppression', ancien: 4, nouveau: null, texte: '  gap: 8px;' },
      { type: 'ajout', ancien: null, nouveau: 4, texte: '  gap: 16px;' },
      { type: 'ajout', ancien: null, nouveau: 5, texte: '  padding: 24px;' }
    ])
  })

  it('compte les lignes inchangées sautées avant chaque morceau', () => {
    const [fichier] = analyserDiff(MODIFIE)
    // Premier morceau : lignes 1 et 2 sautées. Second : de 7 (après la ligne 6) à 20.
    expect(fichier.morceaux.map((morceau) => morceau.sautees)).toEqual([2, 14])
  })

  it('reconnaît un nouveau fichier, une suppression et un renommage', () => {
    const sortie = [
      'diff --git a/nouveau.ts b/nouveau.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/nouveau.ts',
      '@@ -0,0 +1 @@',
      '+export {}',
      'diff --git a/vieux.ts b/vieux.ts',
      'deleted file mode 100644',
      '--- a/vieux.ts',
      '+++ /dev/null',
      '@@ -1 +0,0 @@',
      '-export {}',
      'diff --git a/a.ts b/b.ts',
      'similarity index 100%',
      'rename from a.ts',
      'rename to b.ts'
    ].join('\n')
    const [nouveau, supprime, renomme] = analyserDiff(sortie)
    expect(nouveau).toMatchObject({ chemin: 'nouveau.ts', statut: 'ajoute', ajouts: 1 })
    expect(supprime).toMatchObject({ chemin: 'vieux.ts', statut: 'supprime', suppressions: 1 })
    expect(renomme).toMatchObject({ chemin: 'b.ts', ancienChemin: 'a.ts', statut: 'renomme' })
  })

  it('garde un fichier binaire, sans ligne', () => {
    const sortie = [
      'diff --git a/logo.png b/logo.png',
      'index 1111111..2222222 100644',
      'Binary files a/logo.png and b/logo.png differ'
    ].join('\n')
    expect(analyserDiff(sortie)[0]).toMatchObject({ chemin: 'logo.png', binaire: true })
  })

  it('ignore la ligne « pas de fin de ligne » et accepte les fins de ligne Windows', () => {
    const sortie = [
      'diff --git a/x.txt b/x.txt',
      '--- a/x.txt',
      '+++ b/x.txt',
      '@@ -1 +1 @@',
      '-a',
      '\\ No newline at end of file',
      '+b'
    ].join('\r\n')
    const [fichier] = analyserDiff(sortie)
    expect(fichier.morceaux[0].lignes).toHaveLength(2)
    expect(fichier.ajouts + fichier.suppressions).toBe(2)
  })

  it('coupe un diff trop long, mais compte toutes ses lignes', () => {
    const lignes = Array.from({ length: LIGNES_MAX_PAR_FICHIER + 10 }, (_, i) => `+${i}`)
    const sortie = [
      'diff --git a/gros.txt b/gros.txt',
      '--- a/gros.txt',
      '+++ b/gros.txt',
      `@@ -0,0 +1,${lignes.length} @@`,
      ...lignes
    ].join('\n')
    const [fichier] = analyserDiff(sortie)
    expect(fichier.tronque).toBe(true)
    expect(fichier.ajouts).toBe(LIGNES_MAX_PAR_FICHIER + 10)
    expect(fichier.morceaux[0].lignes).toHaveLength(LIGNES_MAX_PAR_FICHIER)
  })
})

describe('fichierNonSuivi', () => {
  it('présente le contenu comme un ajout complet', () => {
    const fichier = fichierNonSuivi('notes.md', 'un\r\ndeux\r\n', false)
    expect(fichier).toMatchObject({ statut: 'ajoute', nonSuivi: true, ajouts: 2 })
    expect(fichier.morceaux[0].lignes.map((ligne) => ligne.nouveau)).toEqual([1, 2])
  })

  it('ne lit rien d’un binaire', () => {
    expect(fichierNonSuivi('image.png', null, true)).toMatchObject({ binaire: true, ajouts: 0 })
  })

  it('compte zéro ligne pour un fichier vide', () => {
    expect(fichierNonSuivi('vide.txt', '', false)).toMatchObject({ ajouts: 0, morceaux: [] })
  })
})

describe('lireNumstat', () => {
  it('additionne les fichiers, renommés et binaires compris', () => {
    const sortie = '3\t2\tsrc/carte.css\x004\t0\t\0src/ancien.ts\0src/nouveau.ts\0-\t-\timage.png\0'
    expect(lireNumstat(sortie)).toEqual({ ajouts: 7, suppressions: 2, fichiers: 3 })
  })

  it('rend zéro pour une sortie vide', () => {
    expect(lireNumstat('')).toEqual({ ajouts: 0, suppressions: 0, fichiers: 0 })
  })
})
