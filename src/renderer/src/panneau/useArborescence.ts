import { useEffect, useState } from 'react'
import type { EntreeDossier, FichiersTrouves } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'
import { useFichiersModifies } from './brouillons'

interface Memoire {
  ouverts: ReadonlySet<string>
  choisi: string | null
}

/** Gardée par projet le temps de la session : changer d'onglet ne replie pas les dossiers. */
const memoires = new Map<string, Memoire>()
const VIDE: Memoire = { ouverts: new Set(), choisi: null }
const DELAI_RECHERCHE_MS = 150

export interface Arborescence extends Memoire {
  contenus: ReadonlyMap<string, EntreeDossier[]>
  erreur: string | null
  /** Les fichiers modifiés ici et pas encore enregistrés. */
  modifies: ReadonlySet<string>
  /** Change à chaque relecture. */
  passe: number
  basculer(dossier: string): void
  choisir(fichier: string | null): void
  toutReplier(): void
  relire(): void
}

export function useArborescence(projetId: string): Arborescence {
  const [memoire, setMemoire] = useState(() => memoires.get(projetId) ?? VIDE)
  const [contenus, setContenus] = useState<ReadonlyMap<string, EntreeDossier[]>>(new Map())
  const [erreur, setErreur] = useState<string | null>(null)
  const [passe, setPasse] = useState(0)
  const modifies = useFichiersModifies(projetId)

  const garder = (partiel: Partial<Memoire>): void => {
    const suivante = { ...memoire, ...partiel }
    memoires.set(projetId, suivante)
    setMemoire(suivante)
  }

  // La racine et chaque dossier déplié, relus ensemble : un fichier ajouté par l'agent apparaît
  // au prochain dépliage ou au bouton « Relire ».
  const { ouverts } = memoire
  useEffect(() => {
    let actif = true
    void Promise.all(
      ['', ...ouverts].map(async (dossier) => {
        try {
          return [dossier, await window.bureau.fichiers.dossier(projetId, dossier)] as const
        } catch (e) {
          // Un dossier déplié puis supprimé n'empêche pas de lire les autres.
          if (dossier === '' && actif) setErreur(messageErreur(e))
          return null
        }
      })
    ).then((lus) => {
      if (!actif) return
      const reussis = lus.filter((lu) => lu !== null)
      setContenus(new Map(reussis))
      if (reussis.some(([dossier]) => dossier === '')) setErreur(null)
    })
    return () => {
      actif = false
    }
  }, [projetId, ouverts, passe])

  return {
    ...memoire,
    contenus,
    erreur,
    modifies,
    passe,
    basculer(dossier) {
      const suivants = new Set(memoire.ouverts)
      if (!suivants.delete(dossier)) suivants.add(dossier)
      garder({ ouverts: suivants })
    },
    choisir: (choisi) => garder({ choisi }),
    toutReplier: () => garder({ ouverts: new Set() }),
    relire: () => setPasse((n) => n + 1)
  }
}

/** Les fichiers trouvés ; `null` : rien n'est cherché, ou pas encore de réponse. */
export function useRechercheFichiers(
  projetId: string,
  texte: string
): { trouves: FichiersTrouves | null; erreur: string | null } {
  const cherche = texte.trim()
  const [reponse, setReponse] = useState<{
    cherche: string
    trouves: FichiersTrouves | null
    erreur: string | null
  }>()
  useEffect(() => {
    if (!cherche) return
    let actif = true
    const attente = setTimeout(() => {
      window.bureau.fichiers.chercher(projetId, cherche).then(
        (trouves) => actif && setReponse({ cherche, trouves, erreur: null }),
        (e: unknown) => actif && setReponse({ cherche, trouves: null, erreur: messageErreur(e) })
      )
    }, DELAI_RECHERCHE_MS)
    return () => {
      actif = false
      clearTimeout(attente)
    }
  }, [projetId, cherche])
  // Pendant la frappe, la réponse précédente reste : la liste ne clignote pas.
  return cherche && reponse ? reponse : { trouves: null, erreur: null }
}
