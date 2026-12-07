// Tests cachés de la tâche « corriger des défauts » : l'agent ne les voit pas.
// Le fuseau est fixé avant tout chargement : le troisième défaut ne se montre qu'à l'heure de
// Paris, au passage à l'heure d'été du 29 mars 2026.
process.env.TZ = 'Europe/Paris'

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const dossier = process.env.DOSSIER_TESTE
if (!dossier) throw new Error('La variable DOSSIER_TESTE doit désigner le dossier à juger.')

// Chargé dans chaque test : un module absent ou cassé fait échouer les tests un à un.
const charger = (fichier) => import(pathToFileURL(join(dossier, 'src', fichier)).href)

async function facturer(sejour) {
  const { facturer: facturerSejour } = await charger('facture.mjs')
  return facturerSejour(sejour)
}

function sejour(champs) {
  return {
    id: 'S-TEST',
    patient: 'Patient test',
    service: 'chirurgie',
    modeSortie: 'domicile',
    chambreParticuliere: false,
    actes: [],
    ...champs
  }
}

const LIBELLE_FORFAIT = 'Forfait journalier'
const LIBELLE_CHAMBRE = 'Supplément chambre particulière'

const forfaits = (facture) =>
  facture.lignes
    .filter((ligne) => ligne.libelle.startsWith(LIBELLE_FORFAIT))
    .reduce((somme, ligne) => somme + ligne.quantite, 0)

const nuitsDeChambre = (facture) =>
  facture.lignes
    .filter((ligne) => ligne.libelle.startsWith(LIBELLE_CHAMBRE))
    .map((ligne) => [ligne.quantite, ligne.prixUnitaire])

// Premier défaut : le forfait journalier.

test('forfait : retour à domicile, jour de sortie compris', async () => {
  const facture = await facturer(sejour({ entree: '2026-03-03', sortie: '2026-03-07' }))
  assert.equal(forfaits(facture), 5)
})

test('forfait : transfert, jour de sortie non dû', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-03-03', sortie: '2026-03-07', modeSortie: 'transfert' })
  )
  assert.equal(forfaits(facture), 4)
})

test('forfait : décès, jour de sortie dû', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-03-03', sortie: '2026-03-07', modeSortie: 'deces' })
  )
  assert.equal(forfaits(facture), 5)
})

test('forfait : entrée et sortie le même jour', async () => {
  const facture = await facturer(sejour({ entree: '2026-05-12', sortie: '2026-05-12' }))
  assert.equal(forfaits(facture), 1)
})

test('forfait : transfert le jour même de l’entrée', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-05-12', sortie: '2026-05-12', modeSortie: 'transfert' })
  )
  assert.equal(forfaits(facture), 1)
})

test('forfait : transfert le lendemain de l’entrée', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-05-12', sortie: '2026-05-13', modeSortie: 'transfert' })
  )
  assert.equal(forfaits(facture), 1)
})

// Deuxième défaut : le tarif de la chambre particulière qui change pendant le séjour.

test('chambre : hausse du 1er juillet pendant le séjour', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-06-28', sortie: '2026-07-03', chambreParticuliere: true })
  )
  assert.deepEqual(nuitsDeChambre(facture), [
    [3, 65],
    [2, 72]
  ])
  assert.equal(facture.total, 6 * 20 + 3 * 65 + 2 * 72)
})

test('chambre : la nuit du 30 juin est à l’ancien tarif', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-06-30', sortie: '2026-07-01', chambreParticuliere: true })
  )
  assert.deepEqual(nuitsDeChambre(facture), [[1, 65]])
})

test('chambre : séjour entièrement après la hausse', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-07-01', sortie: '2026-07-04', chambreParticuliere: true })
  )
  assert.deepEqual(nuitsDeChambre(facture), [[3, 72]])
})

test('chambre : hausse en médecine, tarif à virgule', async () => {
  const facture = await facturer(
    sejour({
      service: 'medecine',
      entree: '2026-06-29',
      sortie: '2026-07-02',
      chambreParticuliere: true
    })
  )
  assert.deepEqual(nuitsDeChambre(facture), [
    [2, 55],
    [1, 58.5]
  ])
  assert.equal(facture.total, 4 * 20 + 2 * 55 + 58.5)
})

test('chambre : un seul tarif, une seule ligne', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-05-04', sortie: '2026-05-08', chambreParticuliere: true })
  )
  assert.deepEqual(nuitsDeChambre(facture), [[4, 65]])
})

// Troisième défaut : le passage à l'heure d'été.

test('dates : trois nuits du 27 au 30 mars', async () => {
  const { nuitsEntre } = await charger('dates.mjs')
  assert.equal(nuitsEntre('2026-03-27', '2026-03-30'), 3)
  assert.equal(nuitsEntre('2026-03-28', '2026-03-29'), 1)
})

test('facture : séjour à cheval sur le passage à l’heure d’été', async () => {
  const facture = await facturer(
    sejour({ entree: '2026-03-27', sortie: '2026-03-30', chambreParticuliere: true })
  )
  assert.equal(forfaits(facture), 4)
  assert.deepEqual(nuitsDeChambre(facture), [[3, 65]])
})

test('occupation : la nuit du 29 mars est comptée', async () => {
  const { occupationParNuit } = await charger('occupation.mjs')
  const sejours = [sejour({ entree: '2026-03-27', sortie: '2026-03-30' })]
  assert.deepEqual(occupationParNuit(sejours, '2026-03-27', '2026-03-31'), [
    { nuit: '2026-03-27', lits: 1 },
    { nuit: '2026-03-28', lits: 1 },
    { nuit: '2026-03-29', lits: 1 },
    { nuit: '2026-03-30', lits: 0 }
  ])
})

test('dates : passage à l’heure d’hiver d’octobre', async () => {
  const { nuitsEntre, ajouterJours } = await charger('dates.mjs')
  assert.equal(nuitsEntre('2026-10-24', '2026-10-27'), 3)
  assert.equal(ajouterJours('2026-10-24', 1), '2026-10-25')
  assert.equal(ajouterJours('2026-10-25', 1), '2026-10-26')
})

test('dates : lendemain d’un jour de changement d’heure', async () => {
  const { ajouterJours } = await charger('dates.mjs')
  assert.equal(ajouterJours('2026-03-28', 1), '2026-03-29')
  assert.equal(ajouterJours('2026-03-29', 1), '2026-03-30')
})

// Non-régression.

test('sans chambre particulière, aucune ligne de supplément', async () => {
  const facture = await facturer(sejour({ entree: '2026-05-04', sortie: '2026-05-08' }))
  assert.deepEqual(nuitsDeChambre(facture), [])
})

test('actes et total au centime près', async () => {
  const facture = await facturer(
    sejour({
      entree: '2026-05-04',
      sortie: '2026-05-05',
      actes: [
        { libelle: 'Pansement complexe', quantite: 3, prixUnitaire: 23.1 },
        { libelle: 'Bilan', quantite: 1, prixUnitaire: 0.1 },
        { libelle: 'Prélèvement', quantite: 2, prixUnitaire: 0.2 }
      ]
    })
  )
  assert.equal(facture.lignes.find((ligne) => ligne.libelle === 'Pansement complexe').montant, 69.3)
  assert.equal(facture.total, 109.8)
})

test('ordre des lignes : forfait, chambre, actes', async () => {
  const facture = await facturer(
    sejour({
      entree: '2026-06-29',
      sortie: '2026-07-02',
      chambreParticuliere: true,
      actes: [{ libelle: 'Bilan', quantite: 1, prixUnitaire: 18.9 }]
    })
  )
  assert.deepEqual(
    facture.lignes.map((ligne) => ligne.libelle.slice(0, 10)),
    ['Forfait jo', 'Supplément', 'Supplément', 'Bilan']
  )
})

test('chaque ligne garde sa forme', async () => {
  const facture = await facturer(sejour({ entree: '2026-05-04', sortie: '2026-05-06' }))
  assert.deepEqual(facture.lignes[0], {
    libelle: LIBELLE_FORFAIT,
    quantite: 3,
    prixUnitaire: 20,
    montant: 60
  })
  assert.equal(facture.sejour, 'S-TEST')
})

test('facturer ne modifie pas le séjour et rend deux fois la même facture', async () => {
  const entree = sejour({
    entree: '2026-06-28',
    sortie: '2026-07-03',
    chambreParticuliere: true,
    actes: [{ libelle: 'Bilan', quantite: 1, prixUnitaire: 18.9 }]
  })
  const avant = structuredClone(entree)
  const premiere = await facturer(entree)
  assert.deepEqual(entree, avant)
  assert.deepEqual(await facturer(entree), premiere)
})

test('séjour dont la sortie précède l’entrée refusé', async () => {
  await assert.rejects(facturer(sejour({ entree: '2026-05-04', sortie: '2026-05-03' })), RangeError)
})

test('service inconnu refusé', async () => {
  await assert.rejects(
    facturer(sejour({ service: 'radiologie', entree: '2026-05-04', sortie: '2026-05-05' })),
    RangeError
  )
})

test('occupation : séjours qui se chevauchent en juin', async () => {
  const { occupationParNuit, tauxOccupation } = await charger('occupation.mjs')
  const sejours = [
    sejour({ entree: '2026-06-01', sortie: '2026-06-03' }),
    sejour({ entree: '2026-06-02', sortie: '2026-06-04' })
  ]
  const occupation = occupationParNuit(sejours, '2026-06-01', '2026-06-04')
  assert.deepEqual(
    occupation.map(({ lits }) => lits),
    [1, 2, 1]
  )
  assert.equal(tauxOccupation(occupation, 4), 33.3)
})

test('montant en euros', async () => {
  const { formaterEuros } = await charger('format.mjs')
  assert.equal(formaterEuros(1234.5), '1\u00a0234,50\u00a0€')
})
