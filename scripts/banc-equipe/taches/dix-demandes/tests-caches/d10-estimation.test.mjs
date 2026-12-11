import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger } from './commun.mjs'

const ACTE = 'Hernie inguinale'

async function estimer(acte, chirurgien, historique) {
  const { estimerDuree } = await charger('estimation.mjs')
  return estimerDuree(acte, chirurgien, historique)
}

function passee(jour, dureeReelle, champs = {}) {
  return { date: `2026-02-${String(jour).padStart(2, '0')}`, debut: '08:00', chirurgien: 'Dr Martin', acte: ACTE, dureeReelle, ...champs }
}

test('estimation : médiane du chirurgien, arrondie aux 5 minutes supérieures', async () => {
  assert.equal(await estimer(ACTE, 'Dr Martin', [passee(1, 50), passee(2, 70), passee(3, 62)]), 65)
  assert.equal(await estimer(ACTE, 'Dr Martin', [passee(1, 60), passee(2, 70), passee(3, 40), passee(4, 50)]), 55)
  assert.equal(await estimer(ACTE, 'Dr Martin', [passee(1, 60), passee(2, 61), passee(3, 60)]), 60)
})

test('estimation : les dix plus récentes, par date puis par heure', async () => {
  // Le même jour, l'intervention de 08:00 est la plus ancienne : elle sort des dix, quel que soit
  // l'ordre reçu.
  const memeJour = [passee(10, 40, { debut: '15:00' }), passee(10, 200, { debut: '08:00' })]
  const suivantes = [50, 60, 70, 80, 90, 100, 110, 120, 130].map((duree, rang) => passee(11 + rang, duree))
  assert.equal(await estimer(ACTE, 'Dr Martin', [...memeJour, ...suivantes]), 85)
  assert.equal(await estimer(ACTE, 'Dr Martin', [...memeJour.toReversed(), ...suivantes]), 85)
})

test('estimation : les dix plus récentes, pas les plus anciennes ni les premières reçues', async () => {
  const anciennes = [1, 2, 3, 4, 5].map((jour) => passee(jour, 200))
  const recentes = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((jour) => passee(jour, 60))
  const historique = [...anciennes, ...recentes]
  assert.equal(await estimer(ACTE, 'Dr Martin', historique), 60)
  assert.equal(await estimer(ACTE, 'Dr Martin', historique.toReversed()), 60)
})

test('estimation : moins de trois du chirurgien, tous chirurgiens confondus', async () => {
  const historique = [
    passee(1, 90),
    passee(2, 90),
    passee(3, 40, { chirurgien: 'Dr Roche' }),
    passee(4, 45, { chirurgien: 'Dr Faure' }),
    passee(5, 50, { chirurgien: 'Dr Faure' }),
    ...[6, 7, 8].map((jour) => passee(jour, 10, { chirurgien: 'Dr Roche', acte: 'Appendicectomie' }))
  ]
  assert.equal(await estimer(ACTE, 'Dr Martin', historique), 50)
  assert.equal(await estimer(ACTE, 'Dr Roche', historique), 50)
})

test('estimation : les interventions qui n’ont pas eu lieu ne comptent pas', async () => {
  const historique = [
    passee(1, 50),
    passee(2, 50),
    passee(3, null),
    passee(4, 80, { chirurgien: 'Dr Roche' }),
    passee(5, 80, { chirurgien: 'Dr Roche' })
  ]
  assert.equal(await estimer(ACTE, 'Dr Martin', historique), 65)
  assert.equal(await estimer(ACTE, 'Dr Martin', [passee(1, 50), passee(2, null), passee(3, null)]), 60)
})

test('estimation : sans historique, la durée du catalogue', async () => {
  assert.equal(await estimer('Cholécystectomie', 'Dr Martin', []), 75)
  assert.equal(await estimer('Cholécystectomie', 'Dr Martin', [passee(1, 50), passee(2, 50), passee(3, 50)]), 75)
})

test('estimation : acte inconnu refusé', async () => {
  const { estimerDuree } = await charger('estimation.mjs')
  assert.throws(() => estimerDuree('Greffe de rein', 'Dr Martin', []), RangeError)
})
