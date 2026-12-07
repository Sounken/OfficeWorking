// Prouve que chaque tâche jugée par des tests cachés est saine : la solution de référence les
// passe tous, l'état de départ en échoue. À relancer après toute retouche d'une tâche.

import { TACHES, dossierDeTache } from './banc.mjs'
import { jugerDossier } from './dossier.mjs'

let saines = true
for (const tache of TACHES.filter(({ jugement }) => jugement === 'tests')) {
  const solution = await jugerDossier(tache.id, dossierDeTache(tache.id, 'solution'))
  const depart = await jugerDossier(tache.id, dossierDeTache(tache.id, 'depart'))
  const enClair = (jugement) =>
    'total' in jugement ? `${jugement.reussis}/${jugement.total}` : jugement.erreur
  const saine =
    'total' in solution &&
    'total' in depart &&
    solution.reussis === solution.total &&
    depart.reussis < depart.total
  saines &&= saine
  console.log(
    `${saine ? 'saine  ' : 'À REVOIR'} ${tache.id} : solution ${enClair(solution)}, départ ${enClair(depart)}`
  )
}
process.exitCode = saines ? 0 : 1
