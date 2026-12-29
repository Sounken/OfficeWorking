import { useSyncExternalStore } from 'react'
import type { ResultatDepot } from '@shared/contrat'

// Ce qui se prépare et se fait sur une copie de travail, gardé hors de l'onglet Changes : en
// changer ne recoche pas un fichier écarté, et ne perd pas la réponse à un push.

export interface SuiviDepot {
  /** Les fichiers écartés, pas les choisis : un fichier que l'agent vient d'écrire arrive coché. */
  ecartes: ReadonlySet<string>
  message: string
  /** Ce qui se fait en ce moment : « Commit en cours… ». */
  enCours: string | null
  resultat: ResultatDepot | null
}

const VIDE: SuiviDepot = { ecartes: new Set(), message: '', enCours: null, resultat: null }
const suivis = new Map<string, SuiviDepot>()
const abonnes = new Set<() => void>()

export function lireSuivi(dossier: string): SuiviDepot {
  return suivis.get(dossier) ?? VIDE
}

export function noterSuivi(dossier: string, partiel: Partial<SuiviDepot>): void {
  suivis.set(dossier, { ...lireSuivi(dossier), ...partiel })
  for (const abonne of abonnes) abonne()
}

export function useSuiviDepot(dossier: string): SuiviDepot {
  return useSyncExternalStore(
    (abonne) => {
      abonnes.add(abonne)
      return () => abonnes.delete(abonne)
    },
    () => lireSuivi(dossier)
  )
}
