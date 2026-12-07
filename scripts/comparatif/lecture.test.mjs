import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lireResultats } from './lecture.mjs'

function seance(tache, reglage, reussis, dureeMs, coutUsd) {
  return { tache, reglage, tests: { reussis, total: 30 }, dureeMs, coutUsd }
}

const parts = (mesures) =>
  new Map(
    Object.entries(mesures).map(([cle, mesure]) => [
      cle,
      { mesure, raison: null, estimation: null }
    ])
  )

test('meilleur résultat avec ex æquo, plus rapide', () => {
  const { parTache } = lireResultats(
    [
      seance('regle-metier', 'opus-eleve', 30, 400_000, 4),
      seance('regle-metier', 'sonnet-eleve', 30, 300_000, 2),
      seance('regle-metier', 'sonnet-moyen', 22, 200_000, 1)
    ],
    new Map()
  )
  const constats = parTache['regle-metier']
  assert.deepEqual(
    constats.meilleurResultat.bilans.map((bilan) => bilan.reglage),
    ['opus-eleve', 'sonnet-eleve']
  )
  assert.deepEqual(
    constats.plusRapide.bilans.map((bilan) => bilan.reglage),
    ['sonnet-moyen']
  )
})

test('le coût se compare au tarif de l’API tant qu’une fenêtre manque', () => {
  const { parTache } = lireResultats(
    [
      seance('regle-metier', 'opus-eleve', 30, 400_000, 4),
      seance('regle-metier', 'sonnet-moyen', 20, 200_000, 1)
    ],
    parts({ 'regle-metier/opus-eleve': 2 })
  )
  const constats = parTache['regle-metier']
  assert.equal(constats.critereDeCout, 'cout')
  assert.equal(constats.moinsCouteux.bilans[0].reglage, 'sonnet-moyen')
  assert.equal(constats.meilleurRapport.valeur, 20)
})

test('avec toutes les fenêtres, le coût et le rapport se lisent sur la fenêtre', () => {
  const { parTache } = lireResultats(
    [
      seance('regle-metier', 'opus-eleve', 30, 400_000, 4),
      seance('regle-metier', 'sonnet-moyen', 20, 200_000, 1)
    ],
    parts({ 'regle-metier/opus-eleve': 2, 'regle-metier/sonnet-moyen': 1 })
  )
  const constats = parTache['regle-metier']
  assert.equal(constats.critereDeCout, 'fenetre')
  assert.equal(constats.meilleurRapport.valeur, 20)
  assert.equal(constats.meilleurRapport.bilans.length, 1)
})

test('l’ensemble ne compte que les réglages qui ont passé les deux tâches', () => {
  const { ensemble } = lireResultats(
    [
      seance('regle-metier', 'opus-eleve', 30, 400_000, 4),
      seance('corriger-defauts', 'opus-eleve', 25, 300_000, 3),
      seance('regle-metier', 'sonnet-moyen', 30, 200_000, 1)
    ],
    new Map()
  )
  assert.equal(ensemble.meilleurResultat.bilans.length, 1)
  assert.equal(ensemble.meilleurResultat.bilans[0].reussis, 55)
  assert.equal(ensemble.meilleurResultat.bilans[0].total, 60)
})

test('sans séance, pas de constat', () => {
  const { parTache, ensemble } = lireResultats([], new Map())
  assert.equal(parTache['regle-metier'], null)
  assert.equal(ensemble, null)
})
