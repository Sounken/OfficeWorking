import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger, intervention } from './commun.mjs'

async function charge(programme, du, au) {
  const { chargeParChirurgien } = await charger('statistiques.mjs')
  return chargeParChirurgien(programme, du, au)
}

test('charge : minutes et nombre d’interventions, du plus chargé au moins chargé', async () => {
  const programme = [
    intervention({ chirurgien: 'Dr Martin', debut: '08:00', fin: '09:30' }),
    intervention({ chirurgien: 'Dr Roche', debut: '08:00', fin: '12:00' }),
    intervention({ chirurgien: 'Dr Martin', date: '2026-03-03', debut: '10:00', fin: '10:45' })
  ]
  assert.deepEqual(await charge(programme, '2026-03-02', '2026-03-03'), [
    { chirurgien: 'Dr Roche', interventions: 1, minutes: 240 },
    { chirurgien: 'Dr Martin', interventions: 2, minutes: 135 }
  ])
})

test('charge : bornes comprises, hors période et annulations écartées', async () => {
  const programme = [
    intervention({ chirurgien: 'Dr Martin', date: '2026-03-01', debut: '08:00', fin: '09:00' }),
    intervention({ chirurgien: 'Dr Martin', date: '2026-03-02', debut: '08:00', fin: '09:00' }),
    intervention({ chirurgien: 'Dr Martin', date: '2026-03-06', debut: '08:00', fin: '09:00' }),
    intervention({ chirurgien: 'Dr Martin', date: '2026-03-07', debut: '08:00', fin: '09:00' }),
    intervention({ chirurgien: 'Dr Martin', date: '2026-03-04', debut: '10:00', fin: '11:00', annulee: true }),
    intervention({ chirurgien: 'Dr Benali', date: '2026-03-04', debut: '10:00', fin: '11:00', annulee: true })
  ]
  assert.deepEqual(await charge(programme, '2026-03-02', '2026-03-06'), [
    { chirurgien: 'Dr Martin', interventions: 2, minutes: 120 }
  ])
})

test('charge : à égalité, ordre alphabétique à la française', async () => {
  const programme = ['Dr Faure', 'Dr Émery', 'dr Zola', 'Dr Dupont', 'Dr Eve'].map((chirurgien) =>
    intervention({ chirurgien, debut: '08:00', fin: '09:00' })
  )
  const ordre = (await charge(programme, '2026-03-02', '2026-03-02')).map(({ chirurgien }) => chirurgien)
  assert.deepEqual(ordre, ['Dr Dupont', 'Dr Émery', 'Dr Eve', 'Dr Faure', 'dr Zola'])
})

test('charge : période vide', async () => {
  assert.deepEqual(await charge([intervention({})], '2026-04-01', '2026-04-30'), [])
})
