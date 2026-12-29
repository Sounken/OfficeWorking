import { useSyncExternalStore } from 'react'

// Le panneau de droite d'un fil : des outils ouverts en onglets, à la manière de Paradev (demande
// de Damien du 29/12/2026). Partagé par l'en-tête du fil (qui l'ouvre) et la coquille (qui le
// pose). Une discussion s'ouvre toujours panneau fermé, sauf dans un espace qui a son outil
// (demandes des 23 et 29/12/2026) : seuls les onglets sont gardés d'une session à l'autre.

export const ONGLETS_PANNEAU = [
  'terminal',
  'navigateur',
  'changes',
  'fichiers',
  'page',
  'bureau'
] as const
export type OngletPanneau = (typeof ONGLETS_PANNEAU)[number]

export interface EtatPanneau {
  /** Le fil affiché : le panneau n'est ouvert que pour lui (`panneauOuvertSur`). */
  filId: string | null
  ouvert: boolean
  /** Les outils ouverts, dans l'ordre de leurs onglets. */
  onglets: OngletPanneau[]
  /** L'outil affiché ; `null` : le choix d'un outil. */
  onglet: OngletPanneau | null
  /** Le panneau prend la place du fil, pour relire un diff de près. */
  elargi: boolean
  /** Fichier à montrer dans l'onglet Changes, cliqué dans le fil ; jamais gardé. */
  fichierCible: string | null
  /** Copie de travail choisie dans l'onglet Changes ; `null` : le dossier du projet. Jamais gardée. */
  copieChoisie: string | null
}

const CLE = 'officeworking.panneau'
const DEFAUT: EtatPanneau = {
  filId: null,
  ouvert: false,
  onglets: [],
  onglet: null,
  elargi: false,
  fichierCible: null,
  copieChoisie: null
}

function estOnglet(valeur: unknown): valeur is OngletPanneau {
  return ONGLETS_PANNEAU.some((onglet) => onglet === valeur)
}

/** Relit les onglets gardés ; une valeur abîmée ou absente reprend le défaut. L'onglet affiché
 *  fait toujours partie des onglets ouverts. */
export function lireEtatPanneau(brut: string | null): EtatPanneau {
  if (!brut) return DEFAUT
  try {
    const lu = JSON.parse(brut) as Partial<Record<keyof EtatPanneau, unknown>>
    const onglet = estOnglet(lu.onglet) ? lu.onglet : null
    const gardes = Array.isArray(lu.onglets) ? lu.onglets.filter(estOnglet) : []
    return { ...DEFAUT, onglet, onglets: avecOnglet([...new Set(gardes)], onglet) }
  } catch {
    return DEFAUT
  }
}

function avecOnglet(onglets: OngletPanneau[], onglet: OngletPanneau | null): OngletPanneau[] {
  return onglet === null || onglets.includes(onglet) ? onglets : [...onglets, onglet]
}

/** Ferme un onglet ; s'il était affiché, son voisin prend sa place, sinon le choix d'un outil. */
export function sansOnglet(
  { onglets, onglet }: Pick<EtatPanneau, 'onglets' | 'onglet'>,
  ferme: OngletPanneau
): Pick<EtatPanneau, 'onglets' | 'onglet'> {
  const rang = onglets.indexOf(ferme)
  const restants = onglets.filter((candidat) => candidat !== ferme)
  if (onglet !== ferme) return { onglets: restants, onglet }
  return { onglets: restants, onglet: restants[Math.min(rang, restants.length - 1)] ?? null }
}

/** Vrai si le panneau est ouvert sur ce fil. Au premier rendu d'un fil, l'état est encore celui
 *  du précédent : sans cette comparaison, son terminal s'ouvrirait pour rien dans le nouveau. */
export function panneauOuvertSur(
  { filId, ouvert }: EtatPanneau,
  filAffiche: string | undefined
): boolean {
  return ouvert && filId === filAffiche
}

let etat: EtatPanneau = lireEtatPanneau(
  typeof localStorage === 'undefined' ? null : localStorage.getItem(CLE)
)
const abonnes = new Set<() => void>()

function changer(partiel: Partial<EtatPanneau>): void {
  etat = { ...etat, ...partiel }
  localStorage.setItem(CLE, JSON.stringify({ onglets: etat.onglets, onglet: etat.onglet }))
  for (const abonne of abonnes) abonne()
}

export const actionsPanneau = {
  /** Un fil s'affiche : son panneau est fermé, ou ouvert sur l'outil de son espace. */
  entrerDans(filId: string, outil: OngletPanneau | null): void {
    changer({ filId, ouvert: false, elargi: false })
    if (outil) actionsPanneau.montrer(outil)
  },
  basculer(): void {
    changer({ ouvert: !etat.ouvert, elargi: false })
  },
  /** Ouvre le panneau sur cet outil. */
  montrer(onglet: OngletPanneau): void {
    changer({ ouvert: true, onglet, onglets: avecOnglet(etat.onglets, onglet) })
  },
  /** Montre les outils à ouvrir. */
  choisirUnOutil(): void {
    changer({ onglet: null })
  },
  fermerOnglet(onglet: OngletPanneau): void {
    changer(sansOnglet(etat, onglet))
  },
  /** Ouvre l'onglet Changes sur ce fichier. */
  montrerFichier(chemin: string): void {
    actionsPanneau.montrer('changes')
    changer({ fichierCible: chemin })
  },
  /** Ouvre l'onglet Changes sur cette copie de travail ; `null` : le dossier du projet. */
  montrerCopie(dossier: string | null): void {
    actionsPanneau.montrer('changes')
    changer({ copieChoisie: dossier })
  },
  /** Change la copie montrée, sans toucher à l'onglet ; `null` : le dossier du projet. */
  choisirCopie(dossier: string | null): void {
    changer({ copieChoisie: dossier })
  },
  /** Le fichier visé a été montré : un second clic sur le même le remontrera. */
  fichierMontre(): void {
    if (etat.fichierCible !== null) changer({ fichierCible: null })
  },
  elargir(elargi: boolean): void {
    changer({ elargi })
  },
  fermer(): void {
    changer({ ouvert: false, elargi: false })
  }
}

export function usePanneau(): EtatPanneau {
  return useSyncExternalStore(
    (abonne) => {
      abonnes.add(abonne)
      return () => abonnes.delete(abonne)
    },
    () => etat
  )
}
