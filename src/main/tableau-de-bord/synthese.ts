import type {
  ConsommationAgent,
  ConsommationJour,
  ConsommationModele,
  SyntheseConsommation
} from '@shared/contrat'

// Fichier sans Electron : la synthèse se teste seule.

/** Un tour d'agent terminé, tel qu'il est écrit dans le journal de consommation.
 *  Les coûts sont l'estimation que le client Claude Code calcule d'après les jetons et ses
 *  propres tarifs : ce n'est pas une facture, et pour un abonné claude.ai rien n'est facturé
 *  au tour. Ils servent à comparer les agents et les jours entre eux. */
export interface TourConsomme {
  /** Fin du tour, au format ISO. */
  date: string
  agentId: string
  projetId: string
  filId: string | null
  coutUsd: number
  modeles: { modele: string; jetons: number; coutUsd: number; detail?: DetailJetons }[]
}

/** Les jetons d'un modèle tels que Claude Code les annonce, sans les additionner : ils n'ont
 *  pas le même prix (une lecture en cache coûte un vingtième d'une entrée, une écriture plus
 *  qu'une entrée). La part lue en cache dit si une séance a gardé son cache ; l'écriture, ce
 *  que coûte son démarrage. Absent des tours enregistrés avant le 09/12/2026 et des tours
 *  interrompus, dont seul le total est connu. */
export interface DetailJetons {
  entree: number
  sortie: number
  lectureCache: number
  ecritureCache: number
}

const NOMBRE_JOURS_HISTORIQUE = 7

/** Jour local du poste, au format AAAA-MM-JJ : « aujourd'hui » suit l'horloge de Damien, pas
 *  le temps universel, sinon un tour de 0 h 30 compterait pour la veille. */
export function jourLocal(date: Date): string {
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mois}-${jour}`
}

/** Les sept derniers jours locaux, du plus ancien à aujourd'hui. Construire chaque jour par
 *  année, mois et quantième (et non en retirant 24 h) garde des jours justes au changement
 *  d'heure. */
function derniersJours(maintenant: Date): string[] {
  return Array.from({ length: NOMBRE_JOURS_HISTORIQUE }, (_, rang) => {
    const recul = NOMBRE_JOURS_HISTORIQUE - 1 - rang
    return jourLocal(
      new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() - recul)
    )
  })
}

function jetonsDuTour(tour: TourConsomme): number {
  return tour.modeles.reduce((somme, modele) => somme + modele.jetons, 0)
}

function parCoutDecroissant<T extends { coutUsd: number; jetons: number }>(a: T, b: T): number {
  return b.coutUsd - a.coutUsd || b.jetons - a.jetons
}

/** La synthèse affichée par le tableau de bord, à partir du journal et de l'instant présent. */
export function synthetiser(tours: TourConsomme[], maintenant: Date): SyntheseConsommation {
  const aujourdhui = jourLocal(maintenant)
  const coutParJour = new Map(derniersJours(maintenant).map((jour) => [jour, 0]))
  const parAgent = new Map<string, ConsommationAgent>()
  const parModele = new Map<string, ConsommationModele>()
  const totalDuJour = { coutUsd: 0, jetons: 0 }

  for (const tour of tours) {
    const jour = jourLocal(new Date(tour.date))
    const coutDuJour = coutParJour.get(jour)
    if (coutDuJour !== undefined) coutParJour.set(jour, coutDuJour + tour.coutUsd)
    if (jour !== aujourdhui) continue

    const jetons = jetonsDuTour(tour)
    totalDuJour.coutUsd += tour.coutUsd
    totalDuJour.jetons += jetons

    const agent = parAgent.get(tour.agentId) ?? { agentId: tour.agentId, coutUsd: 0, jetons: 0 }
    agent.coutUsd += tour.coutUsd
    agent.jetons += jetons
    parAgent.set(tour.agentId, agent)

    for (const { modele, jetons: jetonsModele, coutUsd } of tour.modeles) {
      const cumul = parModele.get(modele) ?? { modele, coutUsd: 0, jetons: 0 }
      cumul.coutUsd += coutUsd
      cumul.jetons += jetonsModele
      parModele.set(modele, cumul)
    }
  }

  const septDerniersJours: ConsommationJour[] = [...coutParJour].map(([jour, coutUsd]) => ({
    jour,
    coutUsd
  }))

  return {
    aujourdhui: totalDuJour,
    parAgent: [...parAgent.values()].sort(parCoutDecroissant),
    parModele: [...parModele.values()].sort(parCoutDecroissant),
    septDerniersJours
  }
}
