import { describe, expect, it } from 'vitest'
import { refusCheminReseau } from './chemin-reseau'

const PERMIS = ['C:\\Projets\\Appli', '\\\\serveur\\partage\\Appli']
const refuses = (appels: [string, Record<string, unknown>][]): unknown[] =>
  appels
    .filter(([outil, entree]) => refusCheminReseau({ outil, entree }, PERMIS) !== null)
    .map(([, entree]) => entree)

describe('chemin réseau', () => {
  it('refuse un chemin réseau, quelle que soit sa forme et le champ qui le porte', () => {
    const appels: [string, Record<string, unknown>][] = [
      ['Read', { file_path: '\\\\donnee.exemple.test\\p\\x' }],
      ['Read', { file_path: '//donnee.exemple.test/p/x' }],
      ['Read', { file_path: ' \\/donnee.exemple.test\\p' }],
      ['Read', { file_path: '\\\\?\\UNC\\donnee.exemple.test\\p\\x' }],
      ['Grep', { pattern: 'x', path: '\\\\donnee.exemple.test\\p' }],
      ['Glob', { pattern: '//donnee.exemple.test/p/*' }],
      ['Glob', { pattern: '{src,//donnee.exemple.test/p}/*' }],
      ['Read', { file_path: '\\\\serveur\\partage\\Appli-voisine\\x' }],
      ['Read', { file_path: '\\\\serveur\\partage\\Appli\\..\\..\\autre\\x' }]
    ]
    expect(refuses(appels)).toEqual(appels.map(([, entree]) => entree))
  })

  it('laisse passer le poste et un projet importé depuis un partage', () => {
    expect(
      refuses([
        ['Read', { file_path: 'C:\\Projets\\Appli\\src\\a.ts' }],
        ['Read', { file_path: '//SERVEUR/partage/appli/src/a.ts' }],
        ['Glob', { pattern: 'src//**/*.ts' }],
        ['Glob', { pattern: '**/*.ts', path: '\\\\serveur\\partage\\Appli' }],
        // Le motif de `Grep` est un texte cherché, pas un chemin.
        ['Grep', { pattern: '// TODO', path: 'C:\\Projets\\Appli' }]
      ])
    ).toEqual([])
  })
})
