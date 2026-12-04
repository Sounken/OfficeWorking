import { useSearchParams } from 'react-router'

/** Les modales de la coquille, ouvertes depuis n'importe quel écran. La modale ouverte vit
 *  dans l'adresse (`?modale=nouveau-fil&projet=…`) : une seule instance de chaque, posée par
 *  la coquille, et un lien peut l'ouvrir. */
export const MODALES = ['importer', 'nouveau-fil'] as const
export type Modale = (typeof MODALES)[number]

interface Modales {
  ouverte: Modale | null
  /** Projet de la modale « nouveau fil », s'il est imposé. */
  projetId: string | null
  ouvrirImport(): void
  ouvrirNouveauFil(projetId?: string): void
  fermer(): void
}

function estModale(valeur: string | null): valeur is Modale {
  return MODALES.some((modale) => modale === valeur)
}

export function useModales(): Modales {
  const [parametres, setParametres] = useSearchParams()
  const valeur = parametres.get('modale')

  return {
    ouverte: estModale(valeur) ? valeur : null,
    projetId: parametres.get('projet'),
    ouvrirImport: () => setParametres({ modale: 'importer' }),
    ouvrirNouveauFil: (projetId) =>
      setParametres(
        projetId ? { modale: 'nouveau-fil', projet: projetId } : { modale: 'nouveau-fil' }
      ),
    fermer: () => setParametres({}, { replace: true })
  }
}
