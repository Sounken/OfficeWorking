// Le bilan du banc : par variante, la réussite, le coût, la durée, et le critère principal, le
// coût par tâche réussie. Sur les mêmes tâches seulement : une variante est comparée à la
// référence sur les tâches que les deux ont menées.
//   node scripts/banc-equipe/bilan.mjs [--reference reference]

import { lireResultats } from './resultats.mjs'
import { TACHES } from './taches.mjs'

const reference = process.argv.includes('--reference')
  ? process.argv[process.argv.indexOf('--reference') + 1]
  : 'reference'
const resultats = lireResultats().filter((resultat) => !resultat.erreur)
const variantes = [...new Set(resultats.map((resultat) => resultat.variante))].sort(
  (a, b) => (a === reference ? -1 : b === reference ? 1 : a.localeCompare(b))
)
const moyenne = (liste) => (liste.length ? liste.reduce((a, b) => a + b, 0) / liste.length : null)
const dollars = (valeur) => (valeur === null ? '—' : `${valeur.toFixed(2)} $`)
const minutes = (ms) => (ms === null ? '—' : `${(ms / 60000).toFixed(1)} min`)

function mesuresDe(variante, tacheId) {
  const passes = resultats.filter((r) => r.variante === variante && r.tache === tacheId)
  if (passes.length === 0) return null
  return {
    passes: passes.length,
    reussies: passes.filter((r) => r.reussie).length,
    couts: passes.map((r) => r.coutUsd),
    cout: moyenne(passes.map((r) => r.coutUsd)),
    duree: moyenne(passes.map((r) => r.dureeMs ?? 0)),
    missions: moyenne(passes.map((r) => r.missions.length)),
    sousAgents: moyenne(passes.map((r) => r.sousAgents)),
    plafonnees: passes.filter((r) => r.plafonnee).length
  }
}

for (const variante of variantes) {
  console.log(`\n## ${variante}\n`)
  console.log('| Tâche | Réussite | Coût moyen | Coût par passe | Durée | Missions | Sous-agents |')
  console.log('|---|---|---|---|---|---|---|')
  for (const tache of TACHES) {
    const m = mesuresDe(variante, tache.id)
    if (!m) continue
    console.log(
      `| ${tache.id} | ${m.reussies}/${m.passes}${m.plafonnees ? ` (${m.plafonnees} plafonnée)` : ''} | ${dollars(m.cout)} | ${m.couts.map((c) => c.toFixed(2)).join(' ; ')} | ${minutes(m.duree)} | ${m.missions.toFixed(1)} | ${m.sousAgents.toFixed(1)} |`
    )
  }
}

// Le bruit : l'écart entre deux passes complètes de la même variante. Un gain plus petit que cet
// écart ne prouve rien.
const bruits = []
for (const variante of variantes) {
  const parPasse = new Map()
  for (const r of resultats.filter((r) => r.variante === variante)) {
    const passe = parPasse.get(r.passe) ?? { cout: 0, taches: 0 }
    parPasse.set(r.passe, { cout: passe.cout + r.coutUsd, taches: passe.taches + 1 })
  }
  const completes = [...parPasse.values()].filter((passe) => passe.taches === TACHES.length).map((passe) => passe.cout)
  if (completes.length < 2) continue
  const milieu = moyenne(completes)
  bruits.push(`| ${variante} | ${completes.length} | ${completes.map((c) => c.toFixed(2)).join(' ; ')} | ${(((Math.max(...completes) - Math.min(...completes)) / milieu) * 100).toFixed(0)} % |`)
}
if (bruits.length > 0) {
  console.log('\n## Bruit : écart entre passes complètes de la même variante\n')
  console.log('| Variante | Passes | Coût par passe ($) | Écart (max − min, en part de la moyenne) |')
  console.log('|---|---|---|---|')
  for (const ligne of bruits) console.log(ligne)
}

// Le détail des jetons, pour les passes qui le portent : la part de l'entrée lue en cache dit
// si les séances gardent leur cache ; l'écriture, ce que coûte leur démarrage.
const milliers = (nombre) => `${Math.round(nombre / 1000)} k`
const detaillees = []
for (const variante of variantes) {
  for (const tache of TACHES) {
    const passes = resultats.filter((r) => r.variante === variante && r.tache === tache.id && r.detailJetons)
    if (passes.length === 0) continue
    const d = Object.fromEntries(
      ['entree', 'sortie', 'lectureCache', 'ecritureCache'].map((compteur) => [compteur, moyenne(passes.map((r) => r.detailJetons[compteur]))])
    )
    const entreeTotale = d.entree + d.lectureCache + d.ecritureCache
    detaillees.push(
      `| ${variante} | ${tache.id} | ${passes.length} | ${milliers(d.lectureCache)} | ${milliers(d.ecritureCache)} | ${milliers(d.entree)} | ${milliers(d.sortie)} | ${entreeTotale > 0 ? ((d.lectureCache / entreeTotale) * 100).toFixed(0) : '—'} % |`
    )
  }
}
if (detaillees.length > 0) {
  console.log('\n## Jetons par tâche (moyenne des passes qui portent le détail)\n')
  console.log('| Variante | Tâche | Passes | Lus en cache | Écrits en cache | Entrée hors cache | Sortie | Part de l\'entrée lue en cache |')
  console.log('|---|---|---|---|---|---|---|---|')
  for (const ligne of detaillees) console.log(ligne)
}

console.log(`\n## Comparaison à « ${reference} », sur les tâches communes (moyenne par passe)\n`)
console.log('| Variante | Tâches | Réussite | Coût | Coût par tâche réussie | Durée | Missions | Sous-agents |')
console.log('|---|---|---|---|---|---|---|---|')
for (const variante of variantes) {
  const communes = TACHES.filter((tache) => mesuresDe(variante, tache.id) && mesuresDe(reference, tache.id))
  for (const [nom, source] of variante === reference ? [[reference, reference]] : [[variante, variante], [`${reference} (mêmes tâches)`, reference]]) {
    const mesures = communes.map((tache) => mesuresDe(source, tache.id))
    const cout = mesures.reduce((total, m) => total + m.cout, 0)
    const tauxDeReussite = mesures.reduce((total, m) => total + m.reussies / m.passes, 0)
    console.log(
      `| ${nom} | ${communes.length} | ${tauxDeReussite.toFixed(1)}/${communes.length} | ${dollars(cout)} | ${tauxDeReussite > 0 ? dollars(cout / tauxDeReussite) : '—'} | ${minutes(mesures.reduce((t, m) => t + m.duree, 0))} | ${mesures.reduce((t, m) => t + m.missions, 0).toFixed(1)} | ${mesures.reduce((t, m) => t + m.sousAgents, 0).toFixed(1)} |`
    )
  }
}
