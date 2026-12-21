import { useLocation, useSearchParams } from 'react-router'

/** Les modales de la coquille, ouvertes depuis n'importe quel écran. La modale ouverte vit
 *  dans l'adresse (`?modale=nouveau-fil&projet=…`) : une seule instance de chaque, posée par
 *  la coquille, et un lien peut l'ouvrir. */
export const MODALES = ['importer', 'nouveau-fil', 'usage', 'recherche'] as const
const CLES_MODALE = ['modale', 'projet', 'agent']
export type Modale = (typeof MODALES)[number]

interface Modales {
  ouverte: Modale | null
  /** Projet de la modale « nouveau fil », s'il est imposé. */
  projetId: string | null
  /** Agent coché d'avance dans la modale « nouveau fil » (« Lui écrire » du résumé d'un agent). */
  agentId: string | null
  /** Échec à montrer dans la modale « nouveau fil » : celui de l'ouverture directe du fil du
   *  chef, qui se rabat sur la modale. */
  erreur: string | null
  ouvrirImport(): void
  ouvrirNouveauFil(projetId?: string, erreur?: string, agentId?: string): void
  ouvrirUsage(): void
  /** Palette de commandes et recherche dans les fils, aussi par Ctrl+K. */
  ouvrirRecherche(): void
  fermer(): void
}

/** L'adresse sans les paramètres de la modale : ceux de l'écran (filtre, onglet…) restent. */
export function sansParametresModale(parametres: URLSearchParams): URLSearchParams {
  const restants = new URLSearchParams(parametres)
  for (const cle of CLES_MODALE) restants.delete(cle)
  return restants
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

  // Les autres paramètres de l'adresse (ceux de l'écran) restent en place.
  function ouvrir(modale: Record<string, string>, options?: { state: { erreur: string } }): void {
    setParametres((courants) => {
      const suivants = sansParametresModale(courants)
      for (const [cle, valeur] of Object.entries(modale)) suivants.set(cle, valeur)
      return suivants
    }, options)
  }

  return {
    ouverte: estModale(valeur) ? valeur : null,
    projetId: parametres.get('projet'),
    agentId: parametres.get('agent'),
    erreur: erreurDe(state),
    ouvrirImport: () => ouvrir({ modale: 'importer' }),
    ouvrirNouveauFil: (projetId, erreur, agentId) =>
      ouvrir(
        {
          modale: 'nouveau-fil',
          ...(projetId && { projet: projetId }),
          ...(agentId && { agent: agentId })
        },
        erreur ? { state: { erreur } } : undefined
      ),
    ouvrirUsage: () => ouvrir({ modale: 'usage' }),
    ouvrirRecherche: () => ouvrir({ modale: 'recherche' }),
    fermer: () => setParametres((courants) => sansParametresModale(courants), { replace: true })
  }
}
