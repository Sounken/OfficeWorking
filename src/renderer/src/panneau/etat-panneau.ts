import { useSyncExternalStore } from 'react'

// Le panneau de droite d'un fil (Changes, Terminal, Bureau), comme celui de Raycast Agents :
// ouvert ou fermé, son onglet, élargi ou non. Partagé par l'en-tête du fil (qui l'ouvre) et la
// coquille (qui le pose). Une discussion s'ouvre toujours panneau fermé (demande de Damien du
// 23/12/2026) : seul l'onglet est gardé d'une session à l'autre.

export const ONGLETS_PANNEAU = ['changes', 'terminal', 'bureau'] as const
export type OngletPanneau = (typeof ONGLETS_PANNEAU)[number]

export interface EtatPanneau {
  /** Le fil affiché : le panneau n'est ouvert que pour lui (`panneauOuvertSur`). */
  filId: string | null
  ouvert: boolean
  onglet: OngletPanneau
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
  onglet: 'bureau',
  elargi: false,
  fichierCible: null,
  copieChoisie: null
}

function estOnglet(valeur: unknown): valeur is OngletPanneau {
  return ONGLETS_PANNEAU.some((onglet) => onglet === valeur)
}

/** Relit l'onglet gardé ; une valeur abîmée ou absente reprend le défaut. */
export function lireEtatPanneau(brut: string | null): EtatPanneau {
  if (!brut) return DEFAUT
  try {
    const lu = JSON.parse(brut) as Partial<Record<keyof EtatPanneau, unknown>>
    return { ...DEFAUT, onglet: estOnglet(lu.onglet) ? lu.onglet : DEFAUT.onglet }
  } catch {
    return DEFAUT
  }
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
  localStorage.setItem(CLE, JSON.stringify({ onglet: etat.onglet }))
  for (const abonne of abonnes) abonne()
}

export const actionsPanneau = {
  /** Un fil s'affiche : son panneau est fermé. */
  entrerDans(filId: string): void {
    changer({ filId, ouvert: false, elargi: false })
  },
  basculer(): void {
    changer({ ouvert: !etat.ouvert, elargi: false })
  },
  /** Ouvre le panneau sur cet onglet. */
  montrer(onglet: OngletPanneau): void {
    changer({ ouvert: true, onglet })
  },
  choisir(onglet: OngletPanneau): void {
    changer({ onglet })
  },
  /** Ouvre l'onglet Changes sur ce fichier. */
  montrerFichier(chemin: string): void {
    changer({ ouvert: true, onglet: 'changes', fichierCible: chemin })
  },
  /** Ouvre l'onglet Changes sur cette copie de travail ; `null` : le dossier du projet. */
  montrerCopie(dossier: string | null): void {
    changer({ ouvert: true, onglet: 'changes', copieChoisie: dossier })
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
