import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ecrireHeure, lireHeure } from '../src/heures.mjs'

test('heure lue en minutes depuis minuit', () => {
  assert.equal(lireHeure('00:00'), 0)
  assert.equal(lireHeure('07:30'), 450)
  assert.equal(lireHeure('23:59'), 1439)
})

test('heure illisible refusée', () => {
  assert.throws(() => lireHeure('7:30'), RangeError)
  assert.throws(() => lireHeure('24:00'), RangeError)
})

test('minutes écrites en HH:MM', () => {
  assert.equal(ecrireHeure(450), '07:30')
  assert.equal(ecrireHeure(1005), '16:45')
})
