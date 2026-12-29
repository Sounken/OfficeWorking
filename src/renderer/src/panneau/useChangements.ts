import { useCallback, useEffect, useState } from 'react'
import type { CopieDuProjet, FichierModifie } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'

/** Un agent travaille dans le projet : ses changements se suivent presque en direct. */
const RELECTURE_ACTIVE_MS = 4_000
/** Sinon, seul l'utilisateur change les fichiers : une relecture de temps en temps suffit. */
const RELECTURE_REPOS_MS = 20_000
export function rythmeDeRelecture(agentAuTravail: boolean): number {
  return agentAuTravail ? RELECTURE_ACTIVE_MS : RELECTURE_REPOS_MS
}
/** Les totaux de toutes les copies se relisent un passage sur trois. */
const PASSAGES_ENTRE_COPIES = 3

/** Garde l'ancienne valeur si la nouvelle dit la même chose : rien n'est redessiné. */
export function garder<T>(avant: T, apres: T): T {
  return JSON.stringify(avant) === JSON.stringify(apres) ? avant : apres
}

interface Changements {
  copies: CopieDuProjet[] | null
  /** Le diff de la copie choisie ; `null` tant qu'il n'est pas lu. */
  fichiers: FichierModifie[] | null
  erreur: string | null
  /** Change à chaque relecture demandée : bouton, retour dans la fenêtre, action sur le dépôt. */
  demande: number
  agentAuTravail: boolean
  relire(): void
}

/** Les copies de travail du projet et le diff de l'une d'elles (`choisie`, sinon le dossier du
 *  projet), relus tant que l'onglet est affiché. Une lecture part seulement quand la précédente
 *  est finie : sur un gros dépôt, elles ne s'empilent pas. */
export function useChangements(
  projetId: string,
  choisie: string | null,
  choisir: (dossier: string | null) => void
): Changements {
  const { fils, etats, projets } = useMoteur()
  const cheminDuProjet = projets.find((projet) => projet.id === projetId)?.chemin
  const [copies, setCopies] = useState<CopieDuProjet[] | null>(null)
  const [lu, setLu] = useState<{ dossier: string; fichiers: FichierModifie[] } | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [demande, setDemande] = useState(0)
  const relire = useCallback(() => setDemande((n) => n + 1), [])

  const agentAuTravail = Object.values(etats).some(
    (etat) =>
      etat.activite !== 'libre' &&
      fils.some((fil) => fil.id === etat.filId && fil.projetId === projetId)
  )
  useEffect(() => {
    let actif = true
    let minuterie: ReturnType<typeof setTimeout> | undefined
    let passages = 0

    async function lireDiff(dossier: string): Promise<void> {
      const fichiers = await window.bureau.changements.lire(projetId, dossier)
      if (actif) setLu((avant) => garder(avant, { dossier, fichiers }))
    }

    async function lireCopies(): Promise<void> {
      const lues = await window.bureau.changements.copies(projetId)
      if (!actif) return
      setCopies((avant) => garder(avant, lues))
      // La copie choisie n'existe plus (branche fusionnée, dossier retiré) : retour au projet.
      if (choisie && !lues.some((copie) => copie.dossier === choisie)) choisir(null)
    }

    async function passer(): Promise<void> {
      if (document.visibilityState === 'visible') {
        // Chaque commande Git coûte un processus : le diff affiché se relit à chaque passage, les
        // totaux des autres copies une fois sur trois.
        const lectures = [cheminDuProjet ? lireDiff(choisie ?? cheminDuProjet) : undefined]
        if (passages % PASSAGES_ENTRE_COPIES === 0) lectures.push(lireCopies())
        passages += 1
        const echec = (await Promise.allSettled(lectures)).find((l) => l.status === 'rejected')
        if (actif) setErreur(echec ? messageErreur(echec.reason) : null)
      }
      if (actif) minuterie = setTimeout(() => void passer(), rythmeDeRelecture(agentAuTravail))
    }
    void passer()
    return () => {
      actif = false
      clearTimeout(minuterie)
    }
    // `agentAuTravail` : quand un agent commence ou finit, on relit sans attendre le rythme lent.
  }, [projetId, cheminDuProjet, choisie, choisir, demande, agentAuTravail])

  // De retour dans la fenêtre, après un commit fait ailleurs : relu tout de suite.
  useEffect(() => {
    window.addEventListener('focus', relire)
    return () => window.removeEventListener('focus', relire)
  }, [relire])

  // Le diff d'une autre copie ne s'affiche pas sous celle qu'on vient de choisir.
  const affiche = lu?.dossier === (choisie ?? cheminDuProjet)
  return {
    copies,
    fichiers: affiche && lu ? lu.fichiers : null,
    erreur,
    demande,
    agentAuTravail,
    relire
  }
}
