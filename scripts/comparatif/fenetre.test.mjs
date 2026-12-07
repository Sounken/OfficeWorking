import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lireCinqHeures, partsDeFenetre } from './fenetre.mjs'

const REMISE = 1_800_000_000

const fenetre = (part, remise = REMISE) => ({
  status: 'allowed',
  unifiedWindows: { five_hour: { utilization: part, resetsAt: remise } }
})

/** Une séance de `debut` à `fin` (minutes après 10:00), ses relevés à des minutes données. */
function seance(reglage, debut, fin, releves, coutUsd = 1) {
  const heure = (minute) => new Date(Date.UTC(2026, 11, 7, 10, minute)).toISOString()
  return {
    tache: 'regle-metier',
    reglage,
    debut: heure(debut),
    fin: heure(fin),
    coutUsd,
    releves: releves.map(([minute, info]) => ({ heure: heure(minute), info }))
  }
}

test('lit la fenêtre de 5 heures sous unifiedWindows', () => {
  assert.deepEqual(lireCinqHeures(fenetre(0.25)), { part: 0.25, remiseAZero: REMISE })
})

test('lit la fenêtre de 5 heures au premier niveau', () => {
  const info = { status: 'allowed', rateLimitType: 'five_hour', utilization: 0.4, resetsAt: REMISE }
  assert.deepEqual(lireCinqHeures(info), { part: 0.4, remiseAZero: REMISE })
})

test('ignore une autre fenêtre ou une part absente', () => {
  assert.equal(lireCinqHeures({ rateLimitType: 'seven_day', utilization: 0.4 }), null)
  assert.equal(lireCinqHeures({ rateLimitType: 'five_hour', status: 'allowed' }), null)
  assert.equal(lireCinqHeures(null), null)
})

test('mesure l’écart entre la fin de la séance précédente et la fin de la séance', () => {
  const { parts } = partsDeFenetre([
    seance('a', 0, 10, [[10, fenetre(0.2)]]),
    seance('b', 11, 20, [
      [12, fenetre(0.21)],
      [20, fenetre(0.24)]
    ])
  ])
  assert.equal(parts.get('regle-metier/a').mesure, null)
  assert.equal(parts.get('regle-metier/a').raison, 'pas de relevé juste avant la séance')
  assert.ok(Math.abs(parts.get('regle-metier/b').mesure - 4) < 1e-9)
})

test('une séance sans relevé n’est pas mesurée, la suivante non plus', () => {
  const { parts } = partsDeFenetre([
    seance('a', 0, 10, [[10, fenetre(0.2)]]),
    seance('b', 11, 20, []),
    seance('c', 21, 30, [[30, fenetre(0.3)]])
  ])
  assert.equal(parts.get('regle-metier/b').raison, 'pas de relevé en fin de séance')
  assert.equal(parts.get('regle-metier/c').mesure, null)
})

test('un relevé qui ne date pas de la fin de la séance ne la mesure pas', () => {
  const { parts } = partsDeFenetre([
    seance('a', 0, 10, [[10, fenetre(0.2)]]),
    seance('b', 11, 30, [[12, fenetre(0.25)]])
  ])
  assert.equal(parts.get('regle-metier/b').raison, 'pas de relevé en fin de séance')
})

test('une remise à zéro de la fenêtre empêche la mesure', () => {
  const { parts } = partsDeFenetre([
    seance('a', 0, 10, [[10, fenetre(0.9)]]),
    seance('b', 11, 20, [[20, fenetre(0.05, REMISE + 18_000)]])
  ])
  assert.equal(parts.get('regle-metier/b').mesure, null)
})

test('des relevés inchangés sont trop grossiers', () => {
  const { parts } = partsDeFenetre([
    seance('a', 0, 10, [[10, fenetre(0.2)]]),
    seance('b', 11, 20, [[20, fenetre(0.2)]])
  ])
  assert.equal(parts.get('regle-metier/b').raison, 'relevés inchangés, trop grossiers')
})

test('un relevé précédent trop ancien empêche la mesure', () => {
  const { parts } = partsDeFenetre([
    seance('a', 0, 10, [[10, fenetre(0.2)]]),
    seance('b', 40, 50, [[50, fenetre(0.3)]])
  ])
  assert.equal(parts.get('regle-metier/b').raison, 'dernier relevé trop ancien avant la séance')
})

test('estime les séances non mesurées au rapport points / dollars du banc', () => {
  const { parts, pointsParDollar } = partsDeFenetre([
    seance('a', 0, 10, [[10, fenetre(0.2)]], 3),
    seance('b', 11, 20, [[20, fenetre(0.26)]], 2)
  ])
  assert.ok(Math.abs(pointsParDollar - 3) < 1e-9)
  assert.ok(Math.abs(parts.get('regle-metier/a').estimation - 9) < 1e-9)
  assert.equal(parts.get('regle-metier/b').estimation, null)
})

test('sans aucune mesure, aucune estimation', () => {
  const { parts, pointsParDollar } = partsDeFenetre([seance('a', 0, 10, [])])
  assert.equal(pointsParDollar, null)
  assert.equal(parts.get('regle-metier/a').estimation, null)
})
