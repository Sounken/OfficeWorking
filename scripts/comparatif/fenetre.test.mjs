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

test('mesure la montée entre le départ de la séance et celui de la suivante', () => {
  const { parts } = partsDeFenetre([
    seance('avant', 0, 3, [[0, fenetre(0.1)]]),
    seance('a', 4, 10, [[4, fenetre(0.2)]]),
    seance('b', 11, 20, [[11, fenetre(0.24)]])
  ])
  assert.ok(Math.abs(parts.get('regle-metier/a').mesure - 4) < 1e-9)
  assert.equal(parts.get('regle-metier/b').raison, 'pas de relevé après la séance')
})

test('la dernière séance se mesure par son relevé de toute fin', () => {
  const { parts } = partsDeFenetre([
    seance('a', 0, 10, [
      [0, fenetre(0.2)],
      [10, fenetre(0.25)]
    ])
  ])
  assert.ok(Math.abs(parts.get('regle-metier/a').mesure - 5) < 1e-9)
})

test('une séance sans relevé n’est pas mesurée, la précédente non plus', () => {
  const { parts } = partsDeFenetre([
    seance('avant', -5, -1, [[-5, fenetre(0.1)]]),
    seance('a', 0, 10, [[0, fenetre(0.2)]]),
    seance('b', 11, 20, []),
    seance('c', 21, 30, [[21, fenetre(0.3)]])
  ])
  assert.equal(parts.get('regle-metier/a').raison, 'pas de relevé après la séance')
  assert.equal(parts.get('regle-metier/b').raison, 'pas de relevé au départ de la séance')
})

test('une remise à zéro de la fenêtre empêche la mesure', () => {
  const { parts } = partsDeFenetre([
    seance('avant', -5, -1, [[-5, fenetre(0.1)]]),
    seance('a', 0, 10, [[0, fenetre(0.9)]]),
    seance('b', 11, 20, [[11, fenetre(0.05, REMISE + 18_000)]])
  ])
  assert.equal(parts.get('regle-metier/a').raison, 'fenêtre remise à zéro ou non identifiable')
})

test('un écart d’un point est sous la précision des relevés', () => {
  const { parts } = partsDeFenetre([
    seance('avant', -5, -1, [[-5, fenetre(0.1)]]),
    seance('a', 0, 10, [[0, fenetre(0.2)]]),
    seance('b', 11, 20, [[11, fenetre(0.21)]])
  ])
  assert.equal(
    parts.get('regle-metier/a').raison,
    'moins de 3 points : sous la précision des relevés'
  )
})

test('une séance suivante trop tardive ne mesure pas la précédente', () => {
  const { parts } = partsDeFenetre([
    seance('avant', -5, -1, [[-5, fenetre(0.1)]]),
    seance('a', 0, 10, [[0, fenetre(0.2)]]),
    seance('b', 40, 50, [[40, fenetre(0.3)]])
  ])
  assert.equal(parts.get('regle-metier/a').raison, 'pas de relevé après la séance')
})

test('le rapport points / dollars se prend sur tout le banc, première séance écartée', () => {
  // Le relevé ne bouge qu'entre c et d : seul l'ensemble b, c donne le bon rapport.
  const { parts, pointsParDollar } = partsDeFenetre([
    seance('a', 0, 5, [[0, fenetre(0.1)]], 9),
    seance('b', 6, 10, [[6, fenetre(0.2)]], 1),
    seance('c', 11, 15, [[11, fenetre(0.2)]], 3),
    seance('d', 16, 20, [[16, fenetre(0.21)]], 2)
  ])
  assert.ok(Math.abs(pointsParDollar - 0.25) < 1e-9)
  assert.ok(Math.abs(parts.get('regle-metier/b').estimation - 0.25) < 1e-9)
  assert.ok(Math.abs(parts.get('regle-metier/d').estimation - 0.5) < 1e-9)
  // La montée de dix points pendant la première séance compte l'usage d'avant le banc :
  // elle n'est pas retenue comme mesure, la séance est estimée comme les autres.
  assert.equal(parts.get('regle-metier/a').mesure, null)
  assert.ok(Math.abs(parts.get('regle-metier/a').estimation - 2.25) < 1e-9)
})

test('sans relevé, aucune estimation', () => {
  const { parts, pointsParDollar } = partsDeFenetre([seance('a', 0, 10, [])])
  assert.equal(pointsParDollar, null)
  assert.equal(parts.get('regle-metier/a').estimation, null)
})
