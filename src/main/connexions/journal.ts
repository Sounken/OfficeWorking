import type { LectureBase } from '@shared/contrat'
import { ajouterLigne, cheminDonnees, ecrireLignes, lireLignes } from '../noyau/stockage'
import { purgerJournal } from './purge-journal'

const JOURNAL = 'journal-lectures.jsonl'

export function cheminJournal(): string {
  return cheminDonnees(JOURNAL)
}

/** Ajoute une lecture au journal et en retire ce que la règle de purge n'admet plus. Sans rien à
 *  retirer, la ligne est simplement ajoutée ; sinon le fichier est réécrit par renommage. */
export function enregistrerLecture(lecture: LectureBase, maintenant = new Date()): void {
  const chemin = cheminJournal()
  const existantes = lireLignes<LectureBase>(chemin)
  const gardees = purgerJournal([...existantes, lecture], maintenant)
  if (gardees.length === existantes.length + 1) ajouterLigne(chemin, lecture)
  else ecrireLignes(chemin, gardees)
}

/** Purge au démarrage : un journal que plus personne n'alimente doit aussi se vider. */
export function purgerJournalLectures(maintenant = new Date()): void {
  const chemin = cheminJournal()
  const existantes = lireLignes<LectureBase>(chemin)
  const gardees = purgerJournal(existantes, maintenant)
  if (gardees.length !== existantes.length) ecrireLignes(chemin, gardees)
}
