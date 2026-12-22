import { Search } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { correspond, filtrerCommandes, type Commande } from './commandes'

describe('correspond', () => {
  it('cherche des débuts de mots, sans accents ni casse', () => {
    expect(correspond('nou fil', 'Nouveau fil')).toBe(true)
    expect(correspond('equipe', 'Ouvrir Équipe')).toBe(true)
    expect(correspond('', 'Bureau')).toBe(true)
  })

  it('ne trouve pas un milieu de mot ni un mot absent', () => {
    expect(correspond('reau', 'Bureau')).toBe(false)
    expect(correspond('nouveau salon', 'Nouveau fil')).toBe(false)
  })
})

it('filtre aussi par les mots-clés', () => {
  const commande = (id: string, libelle: string, motsCles?: string): Commande => ({
    id,
    libelle,
    motsCles,
    icone: Search,
    lancer: () => undefined
  })
  const commandes = [commande('a', 'Réglages', 'thème sombre'), commande('b', 'Bureau')]
  expect(filtrerCommandes(commandes, 'theme').map((c) => c.id)).toEqual(['a'])
})
