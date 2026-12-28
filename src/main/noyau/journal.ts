import { purgerJournal } from './purge-journal'
import { ajouterLigne, cheminDonnees, ecrireLignes, lireLignes } from './stockage'

/** Entrées montrées dans l'interface. */
const ENTREES_AFFICHEES = 200

export interface Journal<T> {
  /** Ajoute une entrée et retire ce que la règle de purge n'admet plus. */
  ajouter(entree: T, maintenant?: Date): void
  /** Purge au démarrage : un journal que plus personne n'alimente doit aussi se vider. */
  purger(maintenant?: Date): void
  /** Les dernières entrées, les plus récentes d'abord. */
  dernieres(): T[]
}

/** Un journal de ce que font les agents, une ligne JSON par entrée dans le dossier de données. */
export function creerJournal<T extends { date: string }>(fichier: string): Journal<T> {
  const chemin = (): string => cheminDonnees(fichier)
  return {
    // Sans rien à retirer, la ligne est simplement ajoutée ; sinon le fichier est réécrit par
    // renommage.
    ajouter(entree, maintenant = new Date()) {
      const existantes = lireLignes<T>(chemin())
      const gardees = purgerJournal([...existantes, entree], maintenant)
      if (gardees.length === existantes.length + 1) ajouterLigne(chemin(), entree)
      else ecrireLignes(chemin(), gardees)
    },
    purger(maintenant = new Date()) {
      const existantes = lireLignes<T>(chemin())
      const gardees = purgerJournal(existantes, maintenant)
      if (gardees.length !== existantes.length) ecrireLignes(chemin(), gardees)
    },
    dernieres: () => lireLignes<T>(chemin()).slice(-ENTREES_AFFICHEES).reverse()
  }
}
