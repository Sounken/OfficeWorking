import { readFileSync } from 'node:fs'
import { exporterCsv } from './export.mjs'
import { formaterProgramme } from './format.mjs'
import { conflits, verifierIntervention } from './interventions.mjs'
import { tauxOccupation } from './occupation.mjs'
import { programmeDuJour } from './programme.mjs'
import { sallesConnues } from './salles.mjs'

const [fichier, date, option] = process.argv.slice(2)
if (!fichier || !date) {
  console.error('Usage : node src/index.mjs <programme.json> <AAAA-MM-JJ> [--csv]')
  process.exit(1)
}

const programme = JSON.parse(readFileSync(fichier, 'utf8'))
programme.forEach(verifierIntervention)
const duJour = programmeDuJour(programme, date)

if (option === '--csv') {
  process.stdout.write(exporterCsv(duJour))
} else {
  console.log(formaterProgramme(duJour, date))
  for (const { type, ids } of conflits(duJour)) console.log(`  Conflit de ${type} : ${ids.join(' et ')}`)
  for (const salle of sallesConnues()) {
    const taux = tauxOccupation(programme, salle, date)
    console.log(`  ${salle} : ${taux === null ? 'fermée' : `${taux} %`}`)
  }
}
