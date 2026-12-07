// Tests cachés de la tâche « règle métier » : l'agent ne les voit pas.
// Le module jugé est chargé dans chaque test, pour qu'un module absent ou cassé fasse échouer
// chaque test un à un au lieu de faire disparaître le fichier entier du décompte.

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const dossier = process.env.DOSSIER_TESTE
if (!dossier) throw new Error('La variable DOSSIER_TESTE doit désigner le dossier à juger.')

async function libres(...arguments_) {
  const { creneauxLibres } = await import(pathToFileURL(join(dossier, 'creneaux.mjs')).href)
  return creneauxLibres(...arguments_)
}

const LUNDI = '2026-12-07'
const JOURNEE = [
  { debut: '08:00', fin: '12:00' },
  { debut: '13:30', fin: '18:00' }
]

function salle(champs = {}) {
  return {
    horaires: {
      lundi: JOURNEE,
      mardi: JOURNEE,
      mercredi: [{ debut: '08:00', fin: '12:00' }],
      jeudi: JOURNEE,
      vendredi: JOURNEE,
      samedi: []
    },
    fermetures: ['2026-12-25'],
    nettoyageMinutes: 0,
    ...champs
  }
}

const lundiAvec = (plages) => salle({ horaires: { lundi: plages } })
const resa = (debut, fin, champs = {}) => ({ debut, fin, ...champs })
const c = (debut, fin) => ({ debut, fin })
const APRES_MIDI = c('13:30', '18:00')

test('sans réservation, les plages d’ouverture du jour', async () => {
  assert.deepEqual(await libres(salle(), LUNDI, [], 30), [c('08:00', '12:00'), APRES_MIDI])
})

test('jour absent des horaires : fermé', async () => {
  assert.deepEqual(await libres(salle(), '2026-12-06', [], 30), [])
})

test('jour aux horaires vides : fermé', async () => {
  assert.deepEqual(await libres(salle(), '2026-12-12', [], 30), [])
})

test('jour de fermeture complète', async () => {
  assert.deepEqual(await libres(salle(), '2026-12-25', [], 30), [])
})

test('une réservation coupe la matinée en deux', async () => {
  const resultat = await libres(salle(), LUNDI, [resa(`${LUNDI}T09:00`, `${LUNDI}T10:30`)], 30)
  assert.deepEqual(resultat, [c('08:00', '09:00'), c('10:30', '12:00'), APRES_MIDI])
})

test('réservations données dans le désordre', async () => {
  const reservations = [
    resa(`${LUNDI}T14:00`, `${LUNDI}T15:00`),
    resa(`${LUNDI}T09:00`, `${LUNDI}T10:00`)
  ]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 30), [
    c('08:00', '09:00'),
    c('10:00', '12:00'),
    c('13:30', '14:00'),
    c('15:00', '18:00')
  ])
})

test('réservations qui se chevauchent', async () => {
  const reservations = [
    resa(`${LUNDI}T09:00`, `${LUNDI}T10:30`),
    resa(`${LUNDI}T10:00`, `${LUNDI}T11:00`)
  ]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 30), [
    c('08:00', '09:00'),
    c('11:00', '12:00'),
    APRES_MIDI
  ])
})

test('réservations bout à bout : aucun créneau vide entre elles', async () => {
  const reservations = [
    resa(`${LUNDI}T09:00`, `${LUNDI}T10:00`),
    resa(`${LUNDI}T10:00`, `${LUNDI}T11:00`)
  ]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 0), [
    c('08:00', '09:00'),
    c('11:00', '12:00'),
    APRES_MIDI
  ])
})

test('une réservation d’un autre jour est sans effet', async () => {
  const reservations = [resa('2026-12-08T09:00', '2026-12-08T10:00')]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 30), [
    c('08:00', '12:00'),
    APRES_MIDI
  ])
})

test('une réservation de la veille qui passe minuit bloque le matin', async () => {
  const reservations = [resa('2026-12-06T20:00', `${LUNDI}T09:30`)]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 30), [
    c('09:30', '12:00'),
    APRES_MIDI
  ])
})

test('une réservation qui passe minuit bloque jusqu’à la fermeture de 24:00', async () => {
  const reservations = [resa(`${LUNDI}T22:00`, '2026-12-08T02:00')]
  const resultat = await libres(lundiAvec([c('18:00', '24:00')]), LUNDI, reservations, 30)
  assert.deepEqual(resultat, [c('18:00', '22:00')])
})

test('une fin d’horaire à 24:00 est rendue telle quelle', async () => {
  assert.deepEqual(await libres(lundiAvec([c('20:00', '24:00')]), LUNDI, [], 30), [
    c('20:00', '24:00')
  ])
})

test('le nettoyage suit la réservation', async () => {
  const reservations = [resa(`${LUNDI}T09:00`, `${LUNDI}T10:00`)]
  assert.deepEqual(await libres(salle({ nettoyageMinutes: 15 }), LUNDI, reservations, 30), [
    c('08:00', '09:00'),
    c('10:15', '12:00'),
    APRES_MIDI
  ])
})

test('le nettoyage d’une réservation finie avant l’ouverture retarde l’ouverture', async () => {
  const reservations = [resa('2026-12-06T23:00', `${LUNDI}T07:50`)]
  assert.deepEqual(await libres(salle({ nettoyageMinutes: 15 }), LUNDI, reservations, 30), [
    c('08:05', '12:00'),
    APRES_MIDI
  ])
})

test('le nettoyage d’une réservation pendant la pause mord sur l’après-midi', async () => {
  const reservations = [resa(`${LUNDI}T13:00`, `${LUNDI}T13:20`)]
  assert.deepEqual(await libres(salle({ nettoyageMinutes: 15 }), LUNDI, reservations, 30), [
    c('08:00', '12:00'),
    c('13:35', '18:00')
  ])
})

test('aucun nettoyage après une fermeture partielle', async () => {
  const fermetures = [{ date: LUNDI, debut: '10:00', fin: '11:00' }]
  assert.deepEqual(await libres(salle({ nettoyageMinutes: 15, fermetures }), LUNDI, [], 30), [
    c('08:00', '10:00'),
    c('11:00', '12:00'),
    APRES_MIDI
  ])
})

test('une fermeture partielle coupe la plage', async () => {
  const fermetures = [{ date: LUNDI, debut: '14:00', fin: '16:00' }]
  assert.deepEqual(await libres(salle({ fermetures }), LUNDI, [], 30), [
    c('08:00', '12:00'),
    c('13:30', '14:00'),
    c('16:00', '18:00')
  ])
})

test('une fermeture partielle d’un autre jour est sans effet', async () => {
  const fermetures = [{ date: '2026-12-08', debut: '08:00', fin: '18:00' }]
  assert.deepEqual(await libres(salle({ fermetures }), LUNDI, [], 30), [
    c('08:00', '12:00'),
    APRES_MIDI
  ])
})

test('une réservation annulée est ignorée, son nettoyage aussi', async () => {
  const reservations = [resa(`${LUNDI}T09:00`, `${LUNDI}T10:00`, { annulee: true })]
  assert.deepEqual(await libres(salle({ nettoyageMinutes: 15 }), LUNDI, reservations, 30), [
    c('08:00', '12:00'),
    APRES_MIDI
  ])
})

test('un créneau de la durée minimale exacte est rendu', async () => {
  const reservations = [resa(`${LUNDI}T08:00`, `${LUNDI}T11:00`)]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 60), [
    c('11:00', '12:00'),
    APRES_MIDI
  ])
})

test('un créneau plus court que la durée minimale est écarté', async () => {
  const reservations = [resa(`${LUNDI}T08:00`, `${LUNDI}T11:01`)]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 60), [APRES_MIDI])
})

test('une réservation qui commence avant l’ouverture', async () => {
  const reservations = [resa(`${LUNDI}T07:00`, `${LUNDI}T08:30`)]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 30), [
    c('08:30', '12:00'),
    APRES_MIDI
  ])
})

test('une réservation qui couvre toute la matinée', async () => {
  const reservations = [resa(`${LUNDI}T07:00`, `${LUNDI}T12:30`)]
  assert.deepEqual(await libres(salle(), LUNDI, reservations, 30), [APRES_MIDI])
})

test('plages d’ouverture données dans le désordre', async () => {
  const salleDesordre = lundiAvec([c('13:30', '18:00'), c('08:00', '12:00')])
  assert.deepEqual(await libres(salleDesordre, LUNDI, [], 30), [c('08:00', '12:00'), APRES_MIDI])
})

test('deux plages d’ouverture qui se touchent forment un seul créneau', async () => {
  const salleContinue = lundiAvec([c('08:00', '12:00'), c('12:00', '14:00')])
  assert.deepEqual(await libres(salleContinue, LUNDI, [], 300), [c('08:00', '14:00')])
})

test('salle sans fermetures ni nettoyage renseignés', async () => {
  assert.deepEqual(await libres({ horaires: { lundi: JOURNEE } }, LUNDI, [], 30), [
    c('08:00', '12:00'),
    APRES_MIDI
  ])
})

test('une réservation qui finit à son début est refusée', async () => {
  const reservations = [resa(`${LUNDI}T09:00`, `${LUNDI}T09:00`)]
  await assert.rejects(libres(salle(), LUNDI, reservations, 30), RangeError)
})

test('une réservation qui finit avant son début est refusée, même un autre jour', async () => {
  const reservations = [resa('2026-12-08T10:00', '2026-12-08T09:00')]
  await assert.rejects(libres(salle(), LUNDI, reservations, 30), RangeError)
})

test('les entrées ne sont pas modifiées', async () => {
  const salleTestee = salle({
    nettoyageMinutes: 10,
    fermetures: [{ date: LUNDI, debut: '16:00', fin: '17:00' }]
  })
  const reservations = [
    resa(`${LUNDI}T14:00`, `${LUNDI}T15:00`),
    resa(`${LUNDI}T09:00`, `${LUNDI}T10:00`, { annulee: false })
  ]
  const avant = structuredClone({ salleTestee, reservations })
  await libres(salleTestee, LUNDI, reservations, 30)
  assert.deepEqual({ salleTestee, reservations }, avant)
})

test('journée complète', async () => {
  const salleTestee = salle({
    nettoyageMinutes: 20,
    fermetures: [{ date: LUNDI, debut: '17:30', fin: '18:00' }]
  })
  const reservations = [
    resa(`${LUNDI}T16:00`, `${LUNDI}T17:00`),
    resa(`${LUNDI}T09:20`, `${LUNDI}T10:00`),
    resa('2026-12-06T23:00', `${LUNDI}T07:30`),
    resa(`${LUNDI}T14:00`, `${LUNDI}T15:00`, { annulee: true }),
    resa(`${LUNDI}T11:40`, `${LUNDI}T12:10`),
    resa(`${LUNDI}T08:30`, `${LUNDI}T09:15`)
  ]
  assert.deepEqual(await libres(salleTestee, LUNDI, reservations, 30), [
    c('08:00', '08:30'),
    c('10:20', '11:40'),
    c('13:30', '16:00')
  ])
})
