import { readFileSync } from 'node:fs'
import { facturer } from './facture.mjs'
import { formaterFacture, formaterOccupation } from './format.mjs'
import { occupationParNuit, tauxOccupation } from './occupation.mjs'

const CAPACITE_DU_SERVICE = 24

const [fichier, du, au] = process.argv.slice(2)
if (!fichier) {
  console.error('Usage : node src/index.mjs <sejours.json> [du AAAA-MM-JJ au AAAA-MM-JJ]')
  process.exit(1)
}

const sejours = JSON.parse(readFileSync(fichier, 'utf8'))
for (const sejour of sejours) console.log(`${formaterFacture(facturer(sejour))}\n`)

if (du && au) {
  const occupation = occupationParNuit(sejours, du, au)
  console.log(formaterOccupation(occupation, tauxOccupation(occupation, CAPACITE_DU_SERVICE)))
}
