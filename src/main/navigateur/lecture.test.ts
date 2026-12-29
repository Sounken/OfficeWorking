import { describe, expect, it } from 'vitest'
import { lireCible, presenterPage, scriptChoisir, scriptViser } from './lecture'

const PAGE = {
  titre: 'Planning',
  texte: 'Semaine 53',
  coupe: false,
  largeur: 1280,
  hauteur: 800,
  defile: 0,
  total: 800,
  elements: [
    { genre: 'bouton', nom: 'Nouveau', etat: '' },
    { genre: 'liste', nom: 'Service', etat: 'choix : Bloc' }
  ]
}

describe('page lue par un agent', () => {
  it('numérote les éléments et garde tout ce qui vient de la page entre les marques', () => {
    const texte = presenterPage(PAGE, 'http://localhost:5173/', ['Échec du chargement'], 'M-1')
    const [avant, dedans, apres] = texte.split('\nM-1')
    expect(avant).not.toContain('Planning')
    expect(dedans).toContain('[1] bouton « Nouveau »\n[2] liste « Service » (choix : Bloc)')
    expect(dedans).toContain('Échec du chargement')
    expect(apres).toBe('')
  })

  it("ne croit pas une page qui rend autre chose que ce qu'on lui demande", () => {
    expect(presenterPage({ titre: 3 }, 'http://a.fr/', [], 'M')).toContain("n'a pas pu être lu")
    expect(lireCible({ x: 'non' })).toBeNull()
  })

  it("n'écrit dans ses scripts qu'un entier et un texte échappé", () => {
    expect(scriptViser(2.7)).toContain('[1]')
    expect(scriptChoisir(1, '"); alert(1); ("')).toContain(String.raw`"\"); alert(1); (\""`)
  })
})
