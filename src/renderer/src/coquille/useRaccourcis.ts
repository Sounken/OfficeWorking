import { useEffect, useRef } from 'react'
import { useMatch, useNavigate } from 'react-router'
import { actionsPanneau } from '@renderer/panneau/etat-panneau'
import { basculerColonne } from './etat-colonne'
import { raccourciDe, type Raccourci } from './raccourcis'
import { useModales } from './useModales'

/** Les raccourcis clavier, de n'importe quel écran, même depuis un champ de saisie. Dans le
 *  terminal, les touches vont à PowerShell (Ctrl+K, Ctrl+N y ont un sens). */
export function useRaccourcis(): void {
  const modales = useModales()
  const navigate = useNavigate()
  const surUnFil = useMatch('/fil/:filId') !== null

  function lancer(raccourci: Raccourci): void {
    switch (raccourci) {
      case 'palette':
        return modales.ouvrirRecherche()
      case 'nouveau_fil':
        return modales.ouvrirNouveauFil()
      case 'colonne':
        return basculerColonne()
      case 'panneau':
        return surUnFil ? actionsPanneau.basculer() : undefined
      case 'reglages':
        return void navigate('/reglages')
    }
  }

  // La fonction change à chaque rendu : l'écouteur, posé une fois, lit la dernière.
  const derniere = useRef(lancer)
  useEffect(() => {
    derniere.current = lancer
  })
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent): void {
      const raccourci = raccourciDe(evenement)
      if (!raccourci || evenement.repeat) return
      if (evenement.target instanceof Element && evenement.target.closest('.xterm')) return
      // Une fenêtre ouverte garde la main : seule la palette peut la remplacer.
      const dialogue = document.querySelector('[role="dialog"], [role="alertdialog"]')
      if (dialogue && raccourci !== 'palette') return
      evenement.preventDefault()
      derniere.current(raccourci)
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [])
}
