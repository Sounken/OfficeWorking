import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger, intervention } from './commun.mjs'

const trier = async (programme) => (await charger('programme.mjs')).trierProgramme(programme)
const ids = (programme) => programme.map(({ id }) => id)

test('tri : la salle 10 après la salle 2', async () => {
  const programme = [
    intervention({ id: 'A', salle: 'Salle 10', debut: '08:00', fin: '08:30' }),
    intervention({ id: 'B', salle: 'Salle 2', debut: '09:00', fin: '10:00' }),
    intervention({ id: 'C', salle: 'Salle 1', debut: '10:00', fin: '11:00' })
  ]
  assert.deepEqual(ids(await trier(programme)), ['C', 'B', 'A'])
})

test('tri : par jour, puis par salle, puis par heure', async () => {
  const programme = [
    intervention({ id: 'A', date: '2026-03-03', salle: 'Salle 1', debut: '08:00', fin: '09:00' }),
    intervention({ id: 'B', date: '2026-03-02', salle: 'Salle 3', debut: '08:00', fin: '09:00' }),
    intervention({ id: 'C', date: '2026-03-02', salle: 'Salle 3', debut: '07:45', fin: '07:55' }),
    intervention({ id: 'D', date: '2026-03-02', salle: 'Salle 10', debut: '07:00', fin: '07:30' }),
    intervention({ id: 'E', date: '2026-02-27', salle: 'Salle 10', debut: '15:00', fin: '15:30' })
  ]
  assert.deepEqual(ids(await trier(programme)), ['E', 'C', 'B', 'D', 'A'])
})

test('tri : la liste reçue ne bouge pas', async () => {
  const programme = [
    intervention({ id: 'A', salle: 'Salle 3' }),
    intervention({ id: 'B', salle: 'Salle 1' })
  ]
  const copie = structuredClone(programme)
  const trie = await trier(programme)
  assert.deepEqual(programme, copie)
  assert.deepEqual(ids(trie), ['B', 'A'])
})
