import { describe, expect, it } from 'vitest'
import { interdictionDuSite } from './interdits'

const listes = {
  ok: true as const,
  valeur: { basesProtegees: ['ProduitA', 'Logiciel B'], sitesInterdits: ['metier.exemple', 'srv1'] }
}
const interdit = (adresse: string): boolean => interdictionDuSite(adresse, listes) !== null

describe('sites interdits au navigateur des agents', () => {
  it('interdit un site de la liste, ses sous-domaines et son nom complet', () => {
    for (const adresse of [
      'https://metier.exemple/',
      'https://METIER.exemple./x',
      'http://essai.metier.exemple:8080/',
      'http://srv1/',
      'http://srv1.domaine.exemple/'
    ]) {
      expect(interdit(adresse), adresse).toBe(true)
    }
  })

  it('interdit une adresse qui porte le nom d’une base protégée', () => {
    for (const adresse of [
      'http://srv-produita/',
      'https://logiciel-b.exemple/',
      'http://intranet/ProduitA/accueil',
      'http://intranet/logiciel%20b/',
      'http://intranet/x%2FproduitA%2fapi',
      'http://intranet/x%252Fproduita',
      'http://intranet/x%5CProduitA;v=1/',
      'http://intranet/x%ff%2Fproduita/%zz'
    ]) {
      expect(interdit(adresse), adresse).toBe(true)
    }
  })

  it('laisse les autres sites, même s’ils citent un nom protégé dans une recherche ou un titre', () => {
    for (const adresse of [
      'https://autremetier.exemple/',
      'http://srv10/',
      'https://exemple.org/?q=produita',
      'https://exemple.org/article-sur-produita'
    ]) {
      expect(interdit(adresse), adresse).toBe(false)
    }
  })

  it('interdit tout quand la liste est illisible', () => {
    expect(
      interdictionDuSite('https://exemple.org/', { ok: false, erreur: 'clé inconnue' })
    ).toMatch(/illisible/)
  })
})
