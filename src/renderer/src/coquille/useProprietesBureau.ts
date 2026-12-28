import { useContext, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { AGENT_TRANSVERSE_ID } from '@shared/contrat'
import type { BureauProps } from '@renderer/bureau/Bureau'
import {
  echangesDesMessages,
  echangesDesMissions,
  echangesDesQuestions,
  etatsPourLeBureau,
  questionsEnCours
} from '@renderer/bureau/echanges'
import { useMoteur } from '@renderer/moteur/contexte'
import { filAOuvrirPour } from '@renderer/moteur/selecteurs'
import { ContexteMondeBureau } from './contexte-monde-bureau'
import { useFilTransverse } from './useFilTransverse'
import { useModales } from './useModales'

/** Les missions d'avant le lancement ne se rejouent pas dans le bureau. */
const LANCEMENT = Date.now()

/** Ce que la page du bureau et son incrustation donnent l'une comme l'autre à `Bureau`.
 *  Choisir un agent ouvre le fil où il est occupé, sinon son fil direct le plus récent,
 *  sinon la création d'un fil. */
export function useProprietesBureau(): Omit<BureauProps, 'presentation'> {
  const memoireMonde = useContext(ContexteMondeBureau)
  if (!memoireMonde) throw new Error('useProprietesBureau doit être appelé sous <Coquille>.')
  const { equipe, etats, accords, reglages, fils, missions, messages } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()
  const transverse = useFilTransverse()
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
    if (agentId === AGENT_TRANSVERSE_ID) {
      void transverse.ouvrir()
      return
    }
    const filId = filAOuvrirPour(etats, fils, agentId)
    if (filId) navigate(`/fil/${filId}`)
    // Sans fil : la modale s'ouvre avec l'agent cliqué coché ; le projet de l'écran courant (ou,
    // à défaut, celui de la tâche de l'agent) est choisi d'avance par la modale elle-même.
    else modales.ouvrirNouveauFil(undefined, undefined, agentId)
  }

  return {
    memoireMonde,
    equipe,
    etats: etatsAffiches,
    demandesAccord: accords,
    echanges,
    missions,
    nomUtilisateur: reglages.nomUtilisateur,
    onChoisirAgent: ouvrirFilDe
  }
}
