import { useRef } from 'react'
import { useNavigate } from 'react-router'
import type { Fil } from '@shared/contrat'
import { ecrireBrouillon, lireBrouillon } from '@renderer/lib/brouillons'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { filsRecents } from '@renderer/moteur/selecteurs'
import { useModales } from './useModales'

/** On parle d'abord au chef d'équipe : ouvrir un projet ouvre un fil direct avec lui, sans
 *  demander l'agent. Un fil du chef resté vide dans ce projet est rouvert plutôt que d'en
 *  empiler un autre. En cas d'échec, la modale « nouveau fil » s'ouvre avec le message :
 *  elle permet de réessayer ou de choisir un autre agent. */
export function useFilDuChef(): (
  projetId: string,
  options?: { amorce?: string; espaceId?: string }
) => Promise<void> {
  const { equipe, fils, messages, actions } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()
  // Un double clic ne doit pas créer deux fils.
  const enCours = useRef(false)

  async function filVide(candidats: Fil[]): Promise<Fil | undefined> {
    const nombres = await Promise.all(
      candidats.map(
        async (fil) => (messages[fil.id] ?? (await window.bureau.fils.messages(fil.id))).length
      )
    )
    return candidats.find((_, rang) => nombres[rang] === 0)
  }

  return async function ouvrirFilDuChef(projetId, { amorce, espaceId } = {}) {
    if (enCours.current) return
    enCours.current = true
    try {
      const chef = equipe.find((agent) => agent.estChef)
      if (!chef) throw new Error("L'équipe n'a pas de chef d'équipe.")
      const filsDuChef = filsRecents(fils).filter(
        (fil) =>
          fil.type === 'direct' &&
          fil.projetId === projetId &&
          fil.espaceId === espaceId &&
          fil.participants[0] === chef.id
      )
      const fil =
        (await filVide(filsDuChef)) ??
        (await actions.creerFilDirect(projetId, chef.id, { espaceId }))
      if (amorce) {
        // La saisie du fil lit son brouillon à l'ouverture : l'amorce y est posée, à la suite d'un
        // brouillon déjà commencé plutôt qu'à sa place. Rien n'est envoyé.
        const commence = lireBrouillon(fil.id)
        ecrireBrouillon(fil.id, commence ? `${commence}\n\n${amorce}` : amorce)
      }
      navigate(`/fil/${fil.id}`)
    } catch (e) {
      modales.ouvrirNouveauFil(projetId, messageErreur(e))
    } finally {
      enCours.current = false
    }
  }
}
