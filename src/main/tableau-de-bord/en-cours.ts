import type { TourConsomme } from './synthese'

// Fichier sans Electron : la règle se teste seule.

/** Qui fait le tour : ce que le journal retient de chaque tour, hors consommation. */
export type IdentiteTour = Pick<TourConsomme, 'agentId' | 'projetId' | 'filId'>

interface UsageMessage {
  modele: string
  jetons: number
}

interface TourOuvert {
  identite: IdentiteTour
  /** Par identifiant de message : Claude Code répète un même message, et son usage, pour chacun
   *  de ses blocs de contenu ; la dernière valeur remplace la précédente. */
  messages: Map<string, UsageMessage>
}

/** Les tours en cours, pour que leur consommation se voie avant leur fin.
 *
 *  Pendant un tour, seuls les jetons sont connus : Claude Code n'annonce le coût qu'à la fin.
 *  Le tour en cours compte donc ses jetons et un coût nul ; à la fin, le tour du journal le
 *  remplace, jamais il ne s'y ajoute. Un tour qui s'arrête sans annoncer son total (interruption)
 *  laisse ses jetons au journal, sans coût : ils ont été consommés. */
export class ToursEnCours {
  private readonly ouverts = new Map<string, TourOuvert>()

  /** `ecrire` met un tour au journal ; `prevenir` signale que la synthèse a changé. */
  constructor(
    private readonly ecrire: (tour: TourConsomme) => void,
    private readonly prevenir: () => void
  ) {}

  ouvrir(cle: string, identite: IdentiteTour): void {
    this.ouverts.set(cle, { identite, messages: new Map() })
  }

  noterMessage(cle: string, idMessage: string, usage: UsageMessage): void {
    const tour = this.ouverts.get(cle)
    if (!tour) return
    tour.messages.set(idMessage, usage)
    this.prevenir()
  }

  /** Ferme le tour. `final` est ce que Claude Code a annoncé ; `null` si rien n'est venu. */
  terminer(cle: string, final: TourConsomme | null): void {
    const tour = this.ouverts.get(cle)
    this.ouverts.delete(cle)
    const retenu = final ?? (tour ? this.instantane(tour, new Date()) : null)
    if (retenu && (final !== null || retenu.modeles.length > 0)) this.ecrire(retenu)
    else if (tour) this.prevenir()
  }

  /** Les tours ouverts, tels que la synthèse doit les compter maintenant. */
  lister(maintenant: Date): TourConsomme[] {
    return [...this.ouverts.values()]
      .map((tour) => this.instantane(tour, maintenant))
      .filter((tour) => tour.modeles.length > 0)
  }

  private instantane(tour: TourOuvert, date: Date): TourConsomme {
    const parModele = new Map<string, number>()
    for (const { modele, jetons } of tour.messages.values()) {
      parModele.set(modele, (parModele.get(modele) ?? 0) + jetons)
    }
    return {
      ...tour.identite,
      date: date.toISOString(),
      coutUsd: 0,
      modeles: [...parModele].map(([modele, jetons]) => ({ modele, jetons, coutUsd: 0 }))
    }
  }
}
