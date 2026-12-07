import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { basename, join } from 'path'
import type { Agent } from '@shared/contrat'
import { cheminDonnees } from '../noyau/stockage'
import { estNomDeConnaissance } from './validation'

// Une connaissance est un texte que certains agents reçoivent d'avance, joint à leurs consignes :
// ce qu'il faut savoir du lieu où l'équipe travaille. Celles de départ vivent dans le dépôt
// (`equipe/connaissances/`) et sont copiées dans les données de l'application à leur premier
// usage ; chacune y est ensuite modifiable, et peut alors porter des détails qui n'ont pas leur
// place dans un dépôt. Un agent ne lit pas ce dossier : le moteur lui en donne le texte.
const CONNAISSANCES_DE_DEPART = import.meta.glob<string>('../../../equipe/connaissances/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
})

function texteDeDepart(nom: string): string | undefined {
  return Object.entries(CONNAISSANCES_DE_DEPART).find(
    ([chemin]) => basename(chemin, '.md') === nom
  )?.[1]
}

function lireConnaissance(nom: string, agent: Agent): string {
  if (!estNomDeConnaissance(nom)) {
    throw new Error(
      `La fiche de ${agent.nom} cite la connaissance « ${nom} » : ce nom ne doit contenir que des minuscules, des chiffres et des tirets.`
    )
  }
  const dossier = cheminDonnees('connaissances')
  const fichier = join(dossier, `${nom}.md`)
  if (!existsSync(fichier)) {
    const depart = texteDeDepart(nom)
    if (depart === undefined) {
      throw new Error(
        `La fiche de ${agent.nom} cite la connaissance « ${nom} », mais le fichier « ${nom}.md » manque dans le dossier « connaissances » des données de l'application.`
      )
    }
    mkdirSync(dossier, { recursive: true })
    writeFileSync(fichier, depart, 'utf8')
  }
  return readFileSync(fichier, 'utf8').trim()
}

/** Les textes des connaissances de l'agent, dans l'ordre de sa fiche. */
export function connaissancesDe(agent: Agent): string[] {
  return agent.connaissances.map((nom) => lireConnaissance(nom, agent))
}
