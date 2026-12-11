import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger, intervention } from './commun.mjs'

const module_ = () => charger('interventions.mjs')

test('conflits : deux interventions qui se suivent ne se chevauchent pas', async () => {
  const { conflits, seChevauchent } = await module_()
  const a = intervention({ id: 'A', debut: '08:00', fin: '10:00' })
  const b = intervention({ id: 'B', debut: '10:00', fin: '11:00' })
  assert.equal(seChevauchent(a, b), false)
  assert.equal(seChevauchent(b, a), false)
  assert.deepEqual(conflits([a, b]), [])
})

test('conflits : une intervention posée dans une autre, dans les deux sens', async () => {
  const { seChevauchent } = await module_()
  const longue = intervention({ debut: '08:00', fin: '12:00' })
  const courte = intervention({ debut: '09:00', fin: '10:00' })
  assert.equal(seChevauchent(longue, courte), true)
  assert.equal(seChevauchent(courte, longue), true)
})

test('conflits : chevauchement partiel, identique, autre jour', async () => {
  const { seChevauchent } = await module_()
  const a = intervention({ debut: '08:00', fin: '09:30' })
  assert.equal(seChevauchent(a, intervention({ debut: '09:00', fin: '10:00' })), true)
  assert.equal(seChevauchent(a, intervention({ debut: '08:00', fin: '09:30' })), true)
  assert.equal(seChevauchent(a, intervention({ date: '2026-03-03', debut: '08:00', fin: '09:30' })), false)
})

test('conflits : salle et chirurgien, annulations ignorées', async () => {
  const { conflits } = await module_()
  const programme = [
    intervention({ id: 'A', salle: 'Salle 1', chirurgien: 'Dr Roche', debut: '08:00', fin: '12:00' }),
    intervention({ id: 'B', salle: 'Salle 2', chirurgien: 'Dr Roche', debut: '09:00', fin: '10:00' }),
    intervention({ id: 'C', salle: 'Salle 2', chirurgien: 'Dr Martin', debut: '09:30', fin: '11:00' }),
    intervention({ id: 'D', salle: 'Salle 1', chirurgien: 'Dr Faure', debut: '09:00', fin: '09:30', annulee: true })
  ]
  assert.deepEqual(conflits(programme), [
    { type: 'chirurgien', ids: ['A', 'B'] },
    { type: 'salle', ids: ['B', 'C'] }
  ])
})
