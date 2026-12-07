// Rejoue les contrôles et la capture sur les pages déjà recueillies de la tâche `interface`,
// sans mener de séance : utile quand les contrôles ont changé. Usage : voir LISEZMOI.md.

import { CHEMINS } from './banc.mjs'
import { controler } from './controles.mjs'
import { pageRecueillie, recapturer } from './interface.mjs'
import { ecrirePage } from './page.mjs'
import { ecrireSeances, lireSeances } from './resultats.mjs'

const seances = lireSeances()
for (const seance of seances) {
  if (seance.tache !== 'interface' || seance.interface?.page === undefined) continue
  seance.tests = await controler(pageRecueillie(CHEMINS.interface, seance.reglage))
  const erreurCapture = await recapturer(CHEMINS.interface, seance.reglage)
  const jugement =
    'total' in seance.tests ? `${seance.tests.reussis}/${seance.tests.total}` : seance.tests.erreur
  console.log(`${seance.reglage} : ${jugement}${erreurCapture ? `, ${erreurCapture}` : ''}`)
}
ecrireSeances(seances)
ecrirePage(seances)
console.log(`Page : ${CHEMINS.page}`)
