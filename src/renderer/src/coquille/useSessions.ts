import { useRef } from 'react'
import { useNavigate } from 'react-router'
import { PROJET_TRANSVERSE_ID, type Fil } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { filsRecents } from '@renderer/moteur/selecteurs'
import { useModales } from './useModales'

interface Sessions {
  /** De la plus récente à la plus ancienne. */
  sessions: Fil[]
  nouvelle(): Promise<void>
  /** Rouvre la dernière session, ou en crée une première. */
  reprendre(): Promise<void>
}

/** Les sessions : les fils où l'on parle de tous les projets à la fois. */
export function useSessions(): Sessions {
  const { fils, actions } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()
  // Un double clic ne doit pas créer deux fils.
  const enCours = useRef(false)
  const sessions = filsRecents(fils.filter((fil) => fil.projetId === PROJET_TRANSVERSE_ID))

  async function nouvelle(): Promise<void> {
    if (enCours.current) return
    enCours.current = true
    try {
      const fil = await actions.creerSession()
      navigate(`/fil/${fil.id}`)
    } catch (erreur) {
      modales.ouvrirNouveauFil(undefined, messageErreur(erreur))
    } finally {
      enCours.current = false
    }
  }

  return {
    sessions,
    nouvelle,
    async reprendre() {
      const derniere = sessions[0]
      if (derniere) navigate(`/fil/${derniere.id}`)
      else await nouvelle()
    }
  }
}
