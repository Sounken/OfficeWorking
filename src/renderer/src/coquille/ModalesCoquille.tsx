import { ModaleImportProjet } from './ModaleImportProjet'
import { ModaleUsage } from '@renderer/usage/ModaleUsage'
import { ModaleRecherche } from '@renderer/recherche/ModaleRecherche'
import { ModaleNouveauFil } from './ModaleNouveauFil'
import { useModales } from './useModales'
import { useRaccourcis } from './useRaccourcis'

/** Les modales ouvertes par l'adresse (voir `useModales`). */
export function ModalesCoquille(): React.JSX.Element {
  const modales = useModales()
  useRaccourcis()

  return (
    <>
      <ModaleImportProjet
        ouverte={modales.ouverte === 'importer'}
        onOuvrir={modales.ouvrirImport}
        onFermer={modales.fermer}
      />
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
