import { createContext, useContext, useMemo, type RefObject } from 'react'
import { useNavigate } from 'react-router'
import type { BureauProps } from '@renderer/bureau/Bureau'
import {
  echangesDesMessages,
  echangesDesMissions,
  echangesDesQuestions,
  etatsPourLeBureau,
  questionsEnCours
} from '@renderer/bureau/echanges'
import type { Monde } from '@renderer/bureau/simulation'
import { useMoteur } from '@renderer/moteur/contexte'
import { etatDe, filsRecents } from '@renderer/moteur/selecteurs'
import { useModales } from './useModales'

/** Les missions d'avant le lancement ne se rejouent pas dans le bureau. */
const LANCEMENT = Date.now()

/** La simulation du bureau, gardée par la coquille : passer de la page à l'incrustation
 *  laisse chaque personnage où il en était, au lieu de le renvoyer à son poste. */
export const ContexteMondeBureau = createContext<RefObject<Monde> | null>(null)

/** Ce que la page du bureau et son incrustation donnent l'une comme l'autre à `Bureau`.
 *  Choisir un agent ouvre le fil où il est occupé, sinon son fil direct le plus récent,
 *  sinon la création d'un fil. */
export function useProprietesBureau(): Omit<BureauProps, 'presentation'> {
  const memoireMonde = useContext(ContexteMondeBureau)
  if (!memoireMonde) throw new Error('useProprietesBureau doit être appelé sous <Coquille>.')
  const { equipe, etats, accords, reglages, fils, missions, messages } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()
  const questions = useMemo(() => questionsEnCours(etats, fils), [etats, fils])
  const etatsAffiches = useMemo(
    () => etatsPourLeBureau(etats, questions, equipe),
    [etats, questions, equipe]
  )
  const echanges = useMemo(
    () => [
      ...echangesDesMessages(messages, fils, equipe, LANCEMENT),
      ...echangesDesMissions(missions, fils, equipe, LANCEMENT),
      ...echangesDesQuestions(questions, equipe)
    ],
    [messages, missions, fils, equipe, questions]
  )

  function ouvrirFilDe(agentId: string): void {
    const filOccupe = etatDe(etats, agentId).filId
    const filDirect = filsRecents(fils).find(
      (fil) => fil.type === 'direct' && fil.participants[0] === agentId
    )
    const filId = filOccupe ?? filDirect?.id
    if (filId) navigate(`/fil/${filId}`)
    else modales.ouvrirNouveauFil()
  }

  return {
    memoireMonde,
    equipe,
    etats: etatsAffiches,
    demandesAccord: accords,
    echanges,
    nomUtilisateur: reglages.nomUtilisateur,
    onChoisirAgent: ouvrirFilDe
  }
}
