import { useEffect, useRef } from 'react'
import { ModaleImportProjet } from './ModaleImportProjet'
import { ModaleUsage } from '@renderer/usage/ModaleUsage'
import { ModaleRecherche } from '@renderer/recherche/ModaleRecherche'
import { ModaleNouveauFil } from './ModaleNouveauFil'
import { useModales } from './useModales'

/** Les modales ouvertes par l'adresse (voir `useModales`). */
export function ModalesCoquille(): React.JSX.Element {
  const modales = useModales()

  // Ctrl+K ouvre la recherche de n'importe quel écran, même depuis un champ de saisie. La
  // fonction d'ouverture change à chaque rendu : l'écouteur, posé une fois, lit la dernière.
  const ouvrirRecherche = useRef(modales.ouvrirRecherche)
  useEffect(() => {
    ouvrirRecherche.current = modales.ouvrirRecherche
  })
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent): void {
      if (!(evenement.ctrlKey || evenement.metaKey) || evenement.key.toLowerCase() !== 'k') return
      evenement.preventDefault()
      ouvrirRecherche.current()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [])

  return (
    <>
      <ModaleImportProjet ouverte={modales.ouverte === 'importer'} onFermer={modales.fermer} />
      <ModaleNouveauFil
        ouverte={modales.ouverte === 'nouveau-fil'}
        projetImpose={modales.projetId}
        agentInitial={modales.agentId}
        erreurInitiale={modales.erreur}
        onFermer={modales.fermer}
      />
      <ModaleUsage ouverte={modales.ouverte === 'usage'} onFermer={modales.fermer} />
      <ModaleRecherche ouverte={modales.ouverte === 'recherche'} onFermer={modales.fermer} />
    </>
  )
}
