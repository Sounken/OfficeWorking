import type {
  CalendrierContributions,
  ContributionsJour,
  NiveauContribution
} from '@shared/contrat'
import { jourLocal, type TourConsomme } from './synthese'

// Règles du calendrier de contributions, sans Electron ni Git : elles se testent seules.
// Une contribution, c'est un commit d'un projet importé ou un tour d'agent ; l'intensité d'un
// jour en fait la somme.

export const NOMBRE_SEMAINES = 53

/** Un commit lu dans un dépôt : son empreinte (pour ne pas le compter deux fois quand deux
 *  projets partagent un dépôt) et sa date d'auteur. */
export interface CommitDate {
  empreinte: string
  date: Date
}

/** Le premier jour du calendrier : le lundi de la semaine en cours, reculé de 52 semaines.
 *  Construit par année, mois et quantième (et non en retirant des heures), il reste juste au
 *  changement d'heure. */
export function debutDuCalendrier(maintenant: Date): Date {
  const depuisLundi = (maintenant.getDay() + 6) % 7
  return new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate() - depuisLundi - (NOMBRE_SEMAINES - 1) * 7
  )
}

/** Les jours locaux du calendrier, du lundi de la première semaine à aujourd'hui inclus. */
export function joursDuCalendrier(maintenant: Date): string[] {
  const debut = debutDuCalendrier(maintenant)
  const aujourdhui = jourLocal(maintenant)
  const jours: string[] = []
  for (let rang = 0; ; rang++) {
    const jour = jourLocal(new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + rang))
    jours.push(jour)
    if (jour === aujourdhui) return jours
  }
}

/** Lit la sortie de `git log --format=%H %at` : une empreinte et une date d'auteur en secondes
 *  par ligne. Une ligne illisible est sautée. */
export function lireCommits(sortie: string): CommitDate[] {
  const commits: CommitDate[] = []
  for (const ligne of sortie.split(/\r?\n/)) {
    const [empreinte, secondes] = ligne.trim().split(' ')
    if (!empreinte || !/^[0-9a-f]{7,64}$/i.test(empreinte)) continue
    const horodatage = Number(secondes)
    if (!Number.isFinite(horodatage)) continue
    commits.push({ empreinte: empreinte.toLowerCase(), date: new Date(horodatage * 1000) })
  }
  return commits
}

/** Niveau de chaque valeur, par quartile des jours actifs : la part des jours actifs qui font
 *  autant ou moins, arrondie au quart supérieur. Un jour sans contribution reste à 0. Des seuils
 *  fixes laisseraient le calendrier pâle pour un usage léger et uniformément foncé pour un usage
 *  soutenu ; le quartile suit l'usage de chacun. Des jours égaux ont le même niveau. */
export function niveauxParQuartile(valeurs: readonly number[]): NiveauContribution[] {
  const actives = valeurs.filter((valeur) => valeur > 0).sort((a, b) => a - b)
  return valeurs.map((valeur) => {
    if (valeur <= 0) return 0
    const autantOuMoins = dernierRangInferieurOuEgal(actives, valeur) + 1
    const niveau = Math.ceil((4 * autantOuMoins) / actives.length)
    return Math.min(4, Math.max(1, niveau)) as NiveauContribution
  })
}

/** Rang de la dernière valeur ≤ `valeur` dans une liste triée (recherche dichotomique). */
function dernierRangInferieurOuEgal(triees: readonly number[], valeur: number): number {
  let bas = 0
  let haut = triees.length - 1
  let trouve = -1
  while (bas <= haut) {
    const milieu = (bas + haut) >> 1
    if (triees[milieu] <= valeur) {
      trouve = milieu
      bas = milieu + 1
    } else {
      haut = milieu - 1
    }
  }
  return trouve
}

/** Le calendrier, à partir des commits lus (doublons compris), des tours du journal et de
 *  l'instant présent. Tout se range au jour local du poste ; ce qui tombe hors de la période est
 *  ignoré. */
export function composerCalendrier(entree: {
  commits: readonly CommitDate[]
  tours: readonly TourConsomme[]
  maintenant: Date
  projetsIgnores?: readonly string[]
}): CalendrierContributions {
  const parJour = new Map<string, { commits: number; tours: number; coutUsd: number }>(
    joursDuCalendrier(entree.maintenant).map((jour) => [jour, { commits: 0, tours: 0, coutUsd: 0 }])
  )

  const vus = new Set<string>()
  for (const commit of entree.commits) {
    if (vus.has(commit.empreinte)) continue
    vus.add(commit.empreinte)
    const jour = parJour.get(jourLocal(commit.date))
    if (jour) jour.commits += 1
  }

  for (const tour of entree.tours) {
    const jour = parJour.get(jourLocal(new Date(tour.date)))
    if (!jour) continue
    jour.tours += 1
    jour.coutUsd += tour.coutUsd
  }

  const comptes = [...parJour]
  const niveaux = niveauxParQuartile(comptes.map(([, compte]) => compte.commits + compte.tours))
  const jours: ContributionsJour[] = comptes.map(([jour, compte], rang) => ({
    jour,
    ...compte,
    niveau: niveaux[rang]
  }))

  return {
    jours,
    totalCommits: jours.reduce((somme, jour) => somme + jour.commits, 0),
    totalTours: jours.reduce((somme, jour) => somme + jour.tours, 0),
    projetsIgnores: [...(entree.projetsIgnores ?? [])]
  }
}
