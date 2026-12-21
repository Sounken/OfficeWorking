import { useSyncExternalStore } from 'react'

// Petit état d'affichage gardé d'une session à l'autre (localStorage) et partagé entre des
// composants éloignés, sans passer par le moteur.

export interface Magasin<T> {
  lire(): T
  ecrire(valeur: T): void
  /** Lit la valeur et redessine le composant quand elle change. */
  utiliser(): T
}

/** Le texte gardé sous cette clé ; `null` s'il n'y en a pas, ou hors d'une fenêtre (tests). */
export function texteGarde(cle: string): string | null {
  return typeof window === 'undefined' ? null : window.localStorage.getItem(cle)
}

/** `relire` reçoit le texte gardé (`null` s'il n'y en a pas) et rend toujours une valeur valable. */
export function creerMagasin<T>(cle: string, relire: (brut: string | null) => T): Magasin<T> {
  let valeur = relire(texteGarde(cle))
  const abonnes = new Set<() => void>()
  const abonner = (abonne: () => void): (() => void) => {
    abonnes.add(abonne)
    return () => abonnes.delete(abonne)
  }
  const lire = (): T => valeur
  return {
    lire,
    ecrire(nouvelle) {
      valeur = nouvelle
      localStorage.setItem(cle, JSON.stringify(nouvelle))
      for (const abonne of abonnes) abonne()
    },
    utiliser: function useValeur() {
      return useSyncExternalStore(abonner, lire)
    }
  }
}
