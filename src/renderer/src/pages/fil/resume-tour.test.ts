import { describe, expect, it } from 'vitest'
import type { Action } from '@shared/contrat'
import { changementsDuTour, fichiersModifies, phraseDuTour, totalDuTour } from './resume-tour'

let n = 0
function action(outil: string, resume: string, extra: Partial<Action> = {}): Action {
  n += 1
  return { id: String(n), outil, resume, etat: 'faite', ...extra }
}

const commande = (entree: string): Action =>
  action('Bash', `Exécute : ${entree}`, {
    commande: { description: null, entree, sortie: '', tronquee: false }
  })

describe('phraseDuTour', () => {
  it('résume un tour courant en une phrase', () => {
    expect(
      phraseDuTour([
        action('Read', 'Lit src/pages/fil/EnTeteFil.tsx'),
        action('Grep', 'Cherche « remote »'),
        action('Edit', 'Modifie src/pages/fil/EnTeteFil.tsx'),
        action('Edit', 'Modifie src/main/projets/depot.ts'),
        commande('npm test')
      ])
    ).toBe(
      'A lu EnTeteFil.tsx, cherché une fois, modifié EnTeteFil.tsx et depot.ts et lancé npm test'
    )
  })

  it('compte au lieu de nommer quand il y en a beaucoup', () => {
    expect(
      phraseDuTour([
        action('Read', 'Lit a.ts'),
        action('Read', 'Lit b.ts'),
        action('Read', 'Lit c.ts'),
        action('Read', 'Lit a.ts'),
        commande('npm test'),
        commande('npm run lint')
      ])
    ).toBe('A lu 3 fichiers et lancé 2 commandes')
  })

  it('tait une commande trop longue et dit les autres actions à part', () => {
    expect(
      phraseDuTour([
        commande('git log --oneline --since=2026-01-01 -- src/main src/renderer'),
        action('mcp__bases__lire', 'Utilise bases : lire'),
        action('TodoWrite', 'Met à jour sa liste de tâches')
      ])
    ).toBe('A lancé une commande · une autre action')
  })

  it('dit les missions confiées et le web', () => {
    expect(
      phraseDuTour([
        action('mcp__equipe__confier_mission', 'Utilise equipe : confier mission'),
        action('mcp__equipe__confier_mission', 'Utilise equipe : confier mission'),
        action('WebSearch', 'Cherche sur le web : node-pty')
      ])
    ).toBe('A consulté le web et confié 2 missions')
  })

  it('rend null pour un tour sans action, et compte les actions sans verbe', () => {
    expect(phraseDuTour([])).toBeNull()
    expect(phraseDuTour([action('mcp__bases__lire', 'Utilise bases : lire')])).toBe('Une action')
  })
})

describe('fichiersModifies', () => {
  it('garde les fichiers modifiés ou écrits, une fois chacun, pas les refus', () => {
    expect(
      fichiersModifies([
        action('Edit', 'Modifie src/a.ts'),
        action('Write', 'Écrit src/b.ts'),
        action('Edit', 'Modifie src/a.ts'),
        action('Edit', 'Modifie src/c.ts', { etat: 'refusee' }),
        action('Read', 'Lit src/d.ts')
      ])
    ).toEqual(['src/a.ts', 'src/b.ts'])
  })
})

describe('changementsDuTour', () => {
  const lignes = (ajouts: number, suppressions: number): Partial<Action> => ({
    lignes: { ajouts, suppressions }
  })

  it('additionne les modifications d’un même fichier', () => {
    const fichiers = changementsDuTour([
      action('Edit', 'Modifie a.ts', lignes(3, 1)),
      action('Edit', 'Modifie b.ts', lignes(5, 0)),
      action('Edit', 'Modifie a.ts', lignes(2, 2)),
      action('Edit', 'Modifie a.ts', { ...lignes(9, 9), etat: 'refusee' })
    ])
    expect(fichiers).toEqual([
      { chemin: 'a.ts', lignes: { ajouts: 5, suppressions: 3 } },
      { chemin: 'b.ts', lignes: { ajouts: 5, suppressions: 0 } }
    ])
    expect(totalDuTour(fichiers)).toEqual({ ajouts: 10, suppressions: 3 })
  })

  it('ne donne pas un compte partiel, ni pour un fil écrit avant', () => {
    const fichiers = changementsDuTour([
      action('Edit', 'Modifie a.ts', lignes(3, 1)),
      action('Edit', 'Modifie a.ts')
    ])
    expect(fichiers).toEqual([{ chemin: 'a.ts', lignes: null }])
    expect(totalDuTour(fichiers)).toBeNull()
  })
})
