import { useNavigate } from 'react-router'
import { AGENT_TRANSVERSE_ID, PROJET_TRANSVERSE_ID, type Agent, type Fil } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { useModales } from './useModales'

interface FilTransverse {
  /** L'agent qui tient le fil ; absent tant que l'utilisateur ne l'a pas pris dans l'équipe. */
  agent: Agent | undefined
  /** Absent avant la première ouverture. */
  fil: Fil | undefined
  ouvrir(): Promise<void>
}

/** Le fil unique où l'on parle de tous les projets. */
export function useFilTransverse(): FilTransverse {
  const { equipe, fils, actions } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()
  const fil = fils.find(
    (candidat) => candidat.projetId === PROJET_TRANSVERSE_ID && !candidat.automatisationId
  )

  return {
    agent: agentParId(equipe, AGENT_TRANSVERSE_ID),
    fil,
    async ouvrir() {
      try {
        const ouvert = fil ?? (await actions.ouvrirFilTransverse())
        navigate(`/fil/${ouvert.id}`)
      } catch (erreur) {
        modales.ouvrirNouveauFil(undefined, messageErreur(erreur))
      }
    }
  }
}
