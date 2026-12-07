import { useLocation, useSearchParams } from 'react-router'

/** Les modales de la coquille, ouvertes depuis n'importe quel écran. La modale ouverte vit
 *  dans l'adresse (`?modale=nouveau-fil&projet=…`) : une seule instance de chaque, posée par
 *  la coquille, et un lien peut l'ouvrir. */
export const MODALES = ['importer', 'nouveau-fil', 'usage'] as const
export type Modale = (typeof MODALES)[number]

interface Modales {
  ouverte: Modale | null
  /** Projet de la modale « nouveau fil », s'il est imposé. */
  projetId: string | null
  /** Échec à montrer dans la modale « nouveau fil » : celui de l'ouverture directe du fil du
   *  chef, qui se rabat sur la modale. */
  erreur: string | null
  ouvrirImport(): void
  ouvrirNouveauFil(projetId?: string, erreur?: string): void
  ouvrirUsage(): void
  fermer(): void
}

function estModale(valeur: string | null): valeur is Modale {
  return MODALES.some((modale) => modale === valeur)
}

// L'erreur passe par l'état de navigation, pas par l'adresse : un message n'est pas un lien.
function erreurDe(etat: unknown): string | null {
  if (typeof etat !== 'object' || etat === null || !('erreur' in etat)) return null
  return typeof etat.erreur === 'string' ? etat.erreur : null
}

export function useModales(): Modales {
  const [parametres, setParametres] = useSearchParams()
  const { state } = useLocation()
  const valeur = parametres.get('modale')

  return {
    ouverte: estModale(valeur) ? valeur : null,
    projetId: parametres.get('projet'),
    erreur: erreurDe(state),
    ouvrirImport: () => setParametres({ modale: 'importer' }),
    ouvrirNouveauFil: (projetId, erreur) =>
      setParametres(
        projetId ? { modale: 'nouveau-fil', projet: projetId } : { modale: 'nouveau-fil' },
        erreur ? { state: { erreur } } : undefined
      ),
    ouvrirUsage: () => setParametres({ modale: 'usage' }),
    fermer: () => setParametres({}, { replace: true })
  }
}
