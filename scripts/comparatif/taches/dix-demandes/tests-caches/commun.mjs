// Aides des tests cachés de la tâche « dix demandes » : l'agent ne les voit pas.

import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const dossier = process.env.DOSSIER_TESTE
if (!dossier) throw new Error('La variable DOSSIER_TESTE doit désigner le dossier à juger.')

/** Chargé dans chaque test : un module absent ou cassé fait échouer les tests un à un. */
export const charger = (fichier) => import(pathToFileURL(join(dossier, 'src', fichier)).href)

let numero = 0

export function intervention(champs) {
  numero += 1
  return {
    id: `I-${numero}`,
    date: '2026-03-02',
    salle: 'Salle 2',
    debut: '08:00',
    fin: '09:00',
    chirurgien: 'Dr Martin',
    acte: 'Cholécystectomie',
    libelle: 'Cholécystectomie',
    ...champs
  }
}
