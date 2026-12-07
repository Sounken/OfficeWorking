// Régénère la page depuis resultats.json, sans lancer de séance.

import { CHEMINS } from './banc.mjs'
import { ecrirePage } from './page.mjs'
import { lireSeances } from './resultats.mjs'

ecrirePage(lireSeances())
console.log(`Page : ${CHEMINS.page}`)
