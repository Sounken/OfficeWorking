import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formaterEuros } from '../src/format.mjs'
import { tarifChambreParticuliere } from '../src/tarifs.mjs'

test('montant en euros, à la française', () => {
  assert.equal(formaterEuros(1234.5), '1\u00a0234,50\u00a0€')
  assert.equal(formaterEuros(0.1 + 0.2), '0,30\u00a0€')
  assert.equal(formaterEuros(-20), '-20,00\u00a0€')
})

test('tarif de chambre particulière à une date', () => {
  assert.equal(tarifChambreParticuliere('chirurgie', '2026-06-30'), 65)
  assert.equal(tarifChambreParticuliere('chirurgie', '2026-07-01'), 72)
})

test('service inconnu refusé', () => {
  assert.throws(() => tarifChambreParticuliere('radiologie', '2026-03-01'), RangeError)
})
