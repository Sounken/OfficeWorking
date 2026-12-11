import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger, intervention } from './commun.mjs'

// Lundi 2 mars 2026 : la salle 2 ouvre 11 heures (07:30 à 18:30), soit 660 minutes.
const LUNDI = '2026-03-02'

async function taux(programme, salle = 'Salle 2', date = LUNDI) {
  const { tauxOccupation } = await charger('occupation.mjs')
  return tauxOccupation(programme, salle, date)
}
const occupee = (debut, fin, champs = {}) => intervention({ date: LUNDI, salle: 'Salle 2', debut, fin, ...champs })

test('occupation : rapportée aux heures d’ouverture de la salle', async () => {
  assert.equal(await taux([occupee('07:30', '13:00')]), 50)
  const vendredi = [intervention({ date: '2026-03-06', salle: 'Salle 3', debut: '08:00', fin: '11:00' })]
  assert.equal(await taux(vendredi, 'Salle 3', '2026-03-06'), 60)
})

test('occupation : seulement le jour et la salle demandés, sans les annulations', async () => {
  const programme = [
    occupee('07:30', '13:00'),
    occupee('13:00', '18:30', { date: '2026-03-03' }),
    occupee('13:00', '18:30', { salle: 'Salle 1' }),
    occupee('13:00', '18:30', { annulee: true })
  ]
  assert.equal(await taux(programme), 50)
})

test('occupation : ce qui déborde des horaires ne compte pas', async () => {
  assert.equal(await taux([occupee('06:30', '08:36')]), 10)
  assert.equal(await taux([occupee('17:24', '20:00')]), 10)
})

test('occupation : une minute en conflit ne compte qu’une fois', async () => {
  assert.equal(await taux([occupee('08:00', '10:00'), occupee('09:00', '11:00')]), 27.3)
  assert.equal(await taux([occupee('08:00', '12:00'), occupee('09:00', '10:00')]), 36.4)
})

test('occupation : salle fermée', async () => {
  assert.equal(await taux([], 'Salle 2', '2026-03-08'), null)
  assert.equal(await taux([], 'Salle 3', '2026-03-07'), null)
})

test('occupation : journée vide', async () => {
  assert.equal(await taux([]), 0)
})
