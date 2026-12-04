import type { DemandeAccord, Evenement, MotifAccord, ReponseAccord } from '@shared/contrat'

// Demandes d'accord en attente de la réponse de l'utilisateur. Gardées en mémoire seulement :
// une demande n'a de sens que pendant le tour qui l'a posée, et meurt avec lui.

export interface ContexteAccord {
  agentId: string
  projetId: string
  filId: string | null
  missionId: string | null
}

export interface ObjetAccord {
  motif: MotifAccord
  resume: string
  detail: string
}

/** Ce que le registre attend du reste du moteur, injecté pour être testé sans Electron. */
export interface DependancesAccords {
  diffuser(evenement: Evenement): void
  /** Met l'agent en attente d'accord ; rend la fonction qui le libère. */
  occuperAgent(agentId: string, filId: string | null, detail: string): () => void
  nouvelIdentifiant(): string
  maintenant(): Date
}

export interface RegistreAccords {
  demander(
    contexte: ContexteAccord,
    objet: ObjetAccord,
    signal: AbortSignal
  ): Promise<ReponseAccord>
  enAttente(): DemandeAccord[]
  repondre(demandeId: string, reponse: ReponseAccord): void
}

const REPONSES: readonly ReponseAccord[] = ['autoriser', 'autoriser_pour_le_tour', 'refuser']

interface Attente {
  demande: DemandeAccord
  conclure(reponse: ReponseAccord): void
}

export function creerRegistreAccords(dependances: DependancesAccords): RegistreAccords {
  const attentes = new Map<string, Attente>()

  function demander(
    contexte: ContexteAccord,
    objet: ObjetAccord,
    signal: AbortSignal
  ): Promise<ReponseAccord> {
    // Tour déjà interrompu : personne ne répondra, l'action est refusée sans rien afficher.
    if (signal.aborted) return Promise.resolve('refuser')

    return new Promise((resoudre) => {
      const demande: DemandeAccord = {
        id: dependances.nouvelIdentifiant(),
        agentId: contexte.agentId,
        projetId: contexte.projetId,
        filId: contexte.filId,
        missionId: contexte.missionId,
        motif: objet.motif,
        resume: objet.resume,
        detail: objet.detail,
        date: dependances.maintenant().toISOString()
      }
      const liberer = dependances.occuperAgent(contexte.agentId, contexte.filId, objet.resume)
      const surAnnulation = (): void => conclure('refuser')

      function conclure(reponse: ReponseAccord): void {
        attentes.delete(demande.id)
        signal.removeEventListener('abort', surAnnulation)
        liberer()
        dependances.diffuser({ type: 'accord_resolu', demandeId: demande.id })
        resoudre(reponse)
      }

      attentes.set(demande.id, { demande, conclure })
      signal.addEventListener('abort', surAnnulation, { once: true })
      dependances.diffuser({ type: 'accord_demande', demande })
    })
  }

  function enAttente(): DemandeAccord[] {
    return [...attentes.values()].map(({ demande }) => ({ ...demande }))
  }

  function repondre(demandeId: string, reponse: ReponseAccord): void {
    // La réponse vient de la fenêtre : elle est vérifiée comme toute entrée extérieure.
    if (!REPONSES.includes(reponse)) {
      throw new Error(`Réponse d'accord inconnue : « ${String(reponse)} ».`)
    }
    const attente = attentes.get(demandeId)
    if (!attente) {
      throw new Error(
        `La demande d'accord ${demandeId} n'attend plus de réponse : elle est inconnue ou déjà résolue.`
      )
    }
    if (
      reponse === 'autoriser_pour_le_tour' &&
      attente.demande.motif !== 'interface_hors_mission'
    ) {
      throw new Error("« Autoriser pour le tour » ne vaut que pour une modification d'interface.")
    }
    attente.conclure(reponse)
  }

  return { demander, enAttente, repondre }
}
