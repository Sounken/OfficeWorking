import assert from 'node:assert/strict'
import { test } from 'node:test'
import { datesDu, jourDeLaSemaine } from '../src/dates.mjs'
import { horairesDe } from '../src/salles.mjs'

test('jours de la semaine, du lundi (0) au dimanche (6)', () => {
  assert.equal(jourDeLaSemaine('2026-03-02'), 0)
  assert.equal(jourDeLaSemaine('2026-03-08'), 6)
  assert.deepEqual(datesDu('2026-02-27', '2026-03-02'), ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02'])
})

test('horaires d’une salle selon le jour', () => {
  assert.deepEqual(horairesDe('Salle 3', '2026-03-05'), { ouverture: '08:00', fermeture: '18:00' })
  assert.deepEqual(horairesDe('Salle 3', '2026-03-06'), { ouverture: '08:00', fermeture: '13:00' })
  assert.deepEqual(horairesDe('Salle 1', '2026-03-07'), { ouverture: '08:00', fermeture: '12:00' })
  assert.equal(horairesDe('Salle 2', '2026-03-08'), null)
})

test('salle inconnue refusée', () => {
  assert.throws(() => horairesDe('Salle 4', '2026-03-02'), RangeError)
})
