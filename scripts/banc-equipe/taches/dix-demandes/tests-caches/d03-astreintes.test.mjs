import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger } from './commun.mjs'

// Du jeudi 5 mars au mardi 10 mars 2026 ; le 7 est un samedi, le 8 un dimanche.
const EQUIPE = ['Dr A', 'Dr B', 'Dr C']

async function planifier(...arguments_) {
  const { planifierAstreintes } = await charger('astreintes.mjs')
  return planifierAstreintes(...arguments_)
}
const titulaires = (tour) => tour.map(({ date, anesthesiste }) => `${date.slice(8)}:${anesthesiste}`)

test('astreintes : rotation et week-end d’un seul tenant', async () => {
  const tour = await planifier(EQUIPE, '2026-03-05', '2026-03-10')
  assert.deepEqual(tour[0], { date: '2026-03-05', anesthesiste: 'Dr A' })
  assert.deepEqual(titulaires(tour), ['05:Dr A', '06:Dr B', '07:Dr C', '08:Dr C', '09:Dr A', '10:Dr B'])
})

test('astreintes : un absent passe son tour, la rotation reprend après le remplaçant', async () => {
  const tour = await planifier(EQUIPE, '2026-03-05', '2026-03-10', { 'Dr B': ['2026-03-06'] })
  assert.deepEqual(titulaires(tour), ['05:Dr A', '06:Dr C', '07:Dr A', '08:Dr A', '09:Dr B', '10:Dr C'])
})

test('astreintes : le week-end va à quelqu’un de présent les deux jours', async () => {
  const tour = await planifier(EQUIPE, '2026-03-05', '2026-03-10', {
    'Dr C': ['2026-03-07'],
    'Dr A': ['2026-03-08']
  })
  assert.deepEqual(titulaires(tour), ['05:Dr A', '06:Dr B', '07:Dr B', '08:Dr B', '09:Dr C', '10:Dr A'])
})

test('astreintes : période qui commence un dimanche et finit un samedi', async () => {
  const tour = await planifier(EQUIPE, '2026-03-08', '2026-03-14', { 'Dr A': ['2026-03-15'] })
  assert.deepEqual(titulaires(tour), [
    '08:Dr A', '09:Dr B', '10:Dr C', '11:Dr A', '12:Dr B', '13:Dr C', '14:Dr A'
  ])
})

test('astreintes : personne de disponible, la rotation ne bouge pas', async () => {
  const tous = ['2026-03-06']
  const tour = await planifier(['Dr A', 'Dr B'], '2026-03-05', '2026-03-09', { 'Dr A': tous, 'Dr B': tous })
  assert.deepEqual(titulaires(tour), ['05:Dr A', '06:null', '07:Dr B', '08:Dr B', '09:Dr A'])
})
