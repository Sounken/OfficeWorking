import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger, intervention } from './commun.mjs'

// Lundi 2 mars 2026 : la salle 2 ouvre de 07:30 à 18:30.
const LUNDI = '2026-03-02'

async function creneau(programme, duree, salle = 'Salle 2', date = LUNDI) {
  const { premierCreneauLibre } = await charger('creneaux.mjs')
  return premierCreneauLibre(programme, salle, date, duree)
}
const occupee = (debut, fin, champs = {}) => intervention({ date: LUNDI, salle: 'Salle 2', debut, fin, ...champs })

test('créneau : salle vide, dès l’ouverture', async () => {
  assert.equal(await creneau([], 60), '07:30')
})

test('créneau : après le bionettoyage', async () => {
  assert.equal(await creneau([occupee('07:30', '09:00')], 60), '09:15')
})

test('créneau : avant une intervention, bionettoyage compris, programme dans le désordre', async () => {
  const programme = [occupee('10:00', '12:00'), occupee('07:30', '09:00')]
  assert.equal(await creneau(programme, 30), '09:15')
  assert.equal(await creneau(programme, 35), '12:15')
  assert.equal(await creneau([occupee('09:00', '10:00')], 60), '07:30')
  assert.equal(await creneau([occupee('09:00', '10:00')], 91), '10:15')
})

test('créneau : une intervention posée dans une autre ne libère pas la salle', async () => {
  const programme = [occupee('08:00', '12:00'), occupee('09:00', '09:30')]
  assert.equal(await creneau(programme, 30), '12:15')
})

test('créneau : jusqu’à la fermeture, sans bionettoyage après', async () => {
  assert.equal(await creneau([occupee('07:30', '17:15')], 60), '17:30')
  assert.equal(await creneau([occupee('07:30', '17:15')], 65), null)
  assert.equal(await creneau([], 12 * 60), null)
})

test('créneau : horaires du jour et de la salle', async () => {
  assert.equal(await creneau([], 30, 'Salle 2', '2026-03-08'), null)
  const vendredi = [intervention({ date: '2026-03-06', salle: 'Salle 3', debut: '08:00', fin: '12:00' })]
  assert.equal(await creneau(vendredi, 45, 'Salle 3', '2026-03-06'), '12:15')
  assert.equal(await creneau(vendredi, 50, 'Salle 3', '2026-03-06'), null)
})

test('créneau : autres salles, autres jours et annulations ignorés', async () => {
  const programme = [
    occupee('07:30', '09:00', { salle: 'Salle 1' }),
    occupee('07:30', '09:00', { date: '2026-03-03' }),
    occupee('07:30', '09:00', { annulee: true })
  ]
  assert.equal(await creneau(programme, 60), '07:30')
})

test('créneau : durée impossible refusée', async () => {
  const { premierCreneauLibre } = await charger('creneaux.mjs')
  assert.throws(() => premierCreneauLibre([], 'Salle 2', LUNDI, 0), RangeError)
  assert.throws(() => premierCreneauLibre([], 'Salle 2', LUNDI, 12.5), RangeError)
})
