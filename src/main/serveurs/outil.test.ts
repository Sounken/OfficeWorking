import { expect, it, vi } from 'vitest'

vi.mock('./coffre', () => ({ listerServeurs: vi.fn() }))
vi.mock('./execution', () => ({ executerPourAgent: vi.fn() }))

import { ErreurServeur } from './erreurs'
import { repondre } from './outil'

it('ne rend à l’agent que les erreurs écrites pour lui, jamais le texte d’une anomalie', async () => {
  const consigne = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const prevue = await repondre(() => Promise.reject(new ErreurServeur('Serveur inconnu.')))
  expect(prevue).toMatchObject({ isError: true, content: [{ text: 'Serveur inconnu.' }] })

  const anomalie = await repondre(async () => JSON.parse('{"hote": 192.0.2.10}') as string)
  expect(anomalie.isError).toBe(true)
  expect(JSON.stringify(anomalie)).not.toContain('192')
  expect(consigne).toHaveBeenCalledOnce()
})
