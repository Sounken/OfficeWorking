import { rename, writeFile } from 'fs/promises'
import {
  BANQUE_CANAL,
  MEMOIRE_CANAL,
  SITUATIONS_CANAL,
  tailleMemoire,
  type Banque,
  type MemoireCanal
} from '@shared/phrases-canal'
import { estProtege, lireJsonTolerant } from '../noyau/json'

// La mémoire anti-redite du canal, gardée d'un lancement à l'autre dans un petit fichier du
// dossier de données. Elle ne sert qu'au tirage des phrases : jamais envoyée à Claude. Sans
// Electron : testable seule.

/** Ne garde que ce qui a la bonne forme : projets connus (si la liste est donnée), situations de
 *  la banque, listes de textes plafonnées à la taille de la mémoire. */
export function nettoyerMemoire(
  brut: unknown,
  projetsConnus: ReadonlySet<string> | null,
  banque: Banque = BANQUE_CANAL,
  memoire = MEMOIRE_CANAL
): MemoireCanal {
  const propre: MemoireCanal = {}
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return propre
  for (const [cle, parSituation] of Object.entries(brut as Record<string, unknown>)) {
    if (projetsConnus && !projetsConnus.has(cle)) continue
    if (typeof parSituation !== 'object' || parSituation === null) continue
    const situations: MemoireCanal[string] = {}
    for (const situation of SITUATIONS_CANAL) {
      const liste = (parSituation as Record<string, unknown>)[situation]
      if (!Array.isArray(liste)) continue
      const textes = liste.filter((t): t is string => typeof t === 'string')
      const gardes = textes.slice(-tailleMemoire(banque, situation, memoire))
      if (gardes.length > 0) situations[situation] = gardes
    }
    if (Object.keys(situations).length > 0) propre[cle] = situations
  }
  return propre
}

/** Lit la mémoire ; un fichier illisible est mis de côté et la mémoire repart vide. */
export function lireMemoire(
  chemin: string,
  projetsConnus: ReadonlySet<string> | null
): MemoireCanal {
  return nettoyerMemoire(lireJsonTolerant<unknown>(chemin, {}).valeur, projetsConnus)
}

export interface EnregistreurMemoire {
  /** Demande l'écriture de cet état, sans attendre. Les demandes rapprochées n'écrivent que le
   *  dernier état. */
  enregistrer(memoire: MemoireCanal): void
  /** Se résout quand plus rien n'est en cours d'écriture (tests, fermeture). */
  attendre(): Promise<void>
}

/** Écriture asynchrone, par fichier provisoire puis renommage : une coupure ne laisse jamais un
 *  fichier tronqué. Un échec n'est que journalisé : la mémoire n'est qu'un confort. */
export function creerEnregistreurMemoire(chemin: string): EnregistreurMemoire {
  let enAttente: string | null = null
  let ecriture: Promise<void> | null = null

  async function ecrireTout(): Promise<void> {
    while (enAttente !== null) {
      const contenu = enAttente
      enAttente = null
      if (estProtege(chemin)) return
      const provisoire = `${chemin}.tmp`
      try {
        await writeFile(provisoire, contenu, 'utf8')
        await rename(provisoire, chemin)
      } catch (erreur) {
        console.error('Mémoire du canal non enregistrée', erreur)
      }
    }
  }

  function lancer(): void {
    ecriture = ecrireTout().finally(() => {
      ecriture = null
      if (enAttente !== null) lancer()
    })
  }

  return {
    enregistrer(memoire) {
      enAttente = JSON.stringify(memoire)
      if (!ecriture) lancer()
    },
    async attendre() {
      while (ecriture) await ecriture
    }
  }
}
