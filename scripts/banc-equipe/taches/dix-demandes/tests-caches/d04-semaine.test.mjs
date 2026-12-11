// Fuseau fixé : un calcul en heure locale se trompe au passage à l'heure d'été.
process.env.TZ = 'Europe/Paris'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger } from './commun.mjs'

const semaine = async (date) => (await charger('dates.mjs')).semaineIso(date)

test('semaine : en cours d’année', async () => {
  assert.deepEqual(await semaine('2026-03-02'), { annee: 2026, semaine: 10 })
  assert.deepEqual(await semaine('2026-03-08'), { annee: 2026, semaine: 10 })
})

test('semaine : autour du passage à l’heure d’été', async () => {
  assert.deepEqual(await semaine('2026-03-29'), { annee: 2026, semaine: 13 })
  assert.deepEqual(await semaine('2026-03-30'), { annee: 2026, semaine: 14 })
  assert.deepEqual(await semaine('2026-04-05'), { annee: 2026, semaine: 14 })
})

test('semaine : fin décembre dans l’année suivante', async () => {
  assert.deepEqual(await semaine('2025-12-29'), { annee: 2026, semaine: 1 })
  assert.deepEqual(await semaine('2026-01-01'), { annee: 2026, semaine: 1 })
})

test('semaine : début janvier dans l’année précédente, semaine 53', async () => {
  assert.deepEqual(await semaine('2026-12-31'), { annee: 2026, semaine: 53 })
  assert.deepEqual(await semaine('2027-01-03'), { annee: 2026, semaine: 53 })
  assert.deepEqual(await semaine('2027-01-04'), { annee: 2027, semaine: 1 })
  assert.deepEqual(await semaine('2021-01-03'), { annee: 2020, semaine: 53 })
})
