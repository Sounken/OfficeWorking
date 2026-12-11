import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger } from './commun.mjs'

const enClair = async (minutes) => (await charger('format.mjs')).dureeEnClair(minutes)

test('durée : moins d’une heure en minutes', async () => {
  assert.equal(await enClair(45), '45 min')
  assert.equal(await enClair(5), '5 min')
  assert.equal(await enClair(0), '0 min')
})

test('durée : heures pleines sans minutes', async () => {
  assert.equal(await enClair(60), '1 h')
  assert.equal(await enClair(120), '2 h')
})

test('durée : minutes sur deux chiffres', async () => {
  assert.equal(await enClair(65), '1 h 05')
  assert.equal(await enClair(135), '2 h 15')
  assert.equal(await enClair(90), '1 h 30')
})

test('durée : négative ou fractionnaire refusée', async () => {
  const { dureeEnClair } = await charger('format.mjs')
  assert.throws(() => dureeEnClair(-5), RangeError)
  assert.throws(() => dureeEnClair(12.5), RangeError)
})
