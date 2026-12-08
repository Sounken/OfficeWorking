import { useEffect, type RefObject } from 'react'
import { deplacementAuClavier, type FocusAuClavier } from './defilement-clavier'

/** Délai pendant lequel une nouvelle pression part de la position visée par la précédente, et
 *  non de celle atteinte : trois pressions rapides descendent bien de trois pages. */
const ENCHAINEMENT_MS = 450

/** Page suivante et Page précédente font défiler la liste des messages de la page ouverte,
 *  même quand le focus est dans la saisie ou sur la zone de contenu (voir `defilement-clavier`). */
export function useDefilementClavier(liste: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let visee: { top: number; le: number } | null = null

    function surTouche(evenement: KeyboardEvent): void {
      const element = liste.current
      // Une touche déjà prise par un composant (menu ouvert, liste déroulante) lui reste.
      if (!element || evenement.defaultPrevented || evenement.isComposing) return
      const deplacement = deplacementAuClavier(
        {
          touche: evenement.key,
          modifiee: evenement.ctrlKey || evenement.altKey || evenement.shiftKey || evenement.metaKey
        },
        focusAuClavier(evenement.target, element),
        element.clientHeight
      )
      if (deplacement === null) return
      evenement.preventDefault()
      const maintenant = performance.now()
      const depart =
        visee && maintenant - visee.le < ENCHAINEMENT_MS ? visee.top : element.scrollTop
      const max = element.scrollHeight - element.clientHeight
      const top = Math.min(max, Math.max(0, depart + deplacement))
      visee = { top, le: maintenant }
      const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      element.scrollTo({ top, behavior: reduit ? 'instant' : 'smooth' })
    }

    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [liste])
}

function focusAuClavier(cible: EventTarget | null, liste: HTMLElement): FocusAuClavier {
  if (!(cible instanceof HTMLElement) || cible === document.body) return { genre: 'page' }
  if (liste.contains(cible)) return { genre: 'liste' }
  if (cible instanceof HTMLTextAreaElement) {
    return { genre: 'saisie', lignes: lignesDuTexte(cible) }
  }
  if (
    cible instanceof HTMLInputElement ||
    cible instanceof HTMLSelectElement ||
    cible.isContentEditable
  ) {
    return { genre: 'champ' }
  }
  // La zone de contenu (`main`) prend le focus à chaque clic dans la page : elle en fait partie.
  return liste.closest('main')?.contains(cible) ? { genre: 'page' } : { genre: 'ailleurs' }
}

/** Lignes qu'occupe le texte d'une zone de saisie, retours à la ligne automatiques compris. */
function lignesDuTexte(champ: HTMLTextAreaElement): number {
  // Un retour à la ligne suffit : au moins deux lignes.
  if (champ.value.includes('\n')) return 2
  const style = getComputedStyle(champ)
  const interligne = parseFloat(style.lineHeight)
  if (!Number.isFinite(interligne) || interligne <= 0) return 1
  const hauteurTexte =
    champ.scrollHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
  return Math.max(1, Math.round(hauteurTexte / interligne))
}
