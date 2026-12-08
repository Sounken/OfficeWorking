import { ModaleImportProjet } from './ModaleImportProjet'
import { ModaleUsage } from '@renderer/usage/ModaleUsage'
import { ModaleNouveauFil } from './ModaleNouveauFil'
import { useModales } from './useModales'

/** Les modales ouvertes par l'adresse (voir `useModales`). */
export function ModalesCoquille(): React.JSX.Element {
  const modales = useModales()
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
    </>
  )
}
