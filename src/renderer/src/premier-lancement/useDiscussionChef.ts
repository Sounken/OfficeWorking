import { useEffect, useRef, useState } from 'react'
import type { EchangeComposition } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'
import { ajouterMessage, discussionPleine } from './selection'

interface DiscussionChef {
  discussion: EchangeComposition[]
  /** Le chef réfléchit : un seul tour à la fois. */
  enAttente: boolean
  erreur: string | null
  pleine: boolean
  /** Envoie le message de l'utilisateur. Faux s'il est refusé (la raison va dans `erreur`). */
  envoyer: (texte: string) => boolean
  /** Rejoue le dernier tour après un échec, sur la même discussion. */
  reessayer: () => void
}

/** La petite discussion du premier lancement. L'écran garde tout l'historique et le renvoie en
 *  entier à chaque tour : le moteur n'en retient rien. Une réponse qui arrive après la
 *  fermeture de l'écran est ignorée. */
export function useDiscussionChef(
  /** Le chef propose des agents : l'écran les coche. */
  surProposition: (agentIds: string[]) => void
): DiscussionChef {
  const [discussion, setDiscussion] = useState<EchangeComposition[]>([])
  const [enAttente, setEnAttente] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  // Seule la réponse du dernier tour compte.
  const dernier = useRef(0)
  const proposition = useRef(surProposition)
  useEffect(() => {
    proposition.current = surProposition
  })
  useEffect(() => {
    const compteur = dernier
    return () => {
      compteur.current++
    }
  }, [])

  function lancer(aEnvoyer: EchangeComposition[]): void {
    const numero = ++dernier.current
    setEnAttente(true)
    setErreur(null)
    window.bureau.equipe.proposerComposition(aEnvoyer).then(
      (reponse) => {
        if (numero !== dernier.current) return
        setDiscussion([...aEnvoyer, { auteur: 'chef', texte: reponse.texte }])
        setEnAttente(false)
        if (reponse.agentIds) proposition.current(reponse.agentIds)
      },
      (echec: unknown) => {
        if (numero !== dernier.current) return
        setErreur(messageErreur(echec))
        setEnAttente(false)
      }
    )
  }

  function envoyer(texte: string): boolean {
    if (enAttente) return false
    const verdict = ajouterMessage(discussion, texte)
    if (verdict.type === 'vide') return false
    if (verdict.type === 'trop_long') {
      setErreur('Ce message est trop long : résumez en quelques phrases.')
      return false
    }
    if (verdict.type === 'discussion_pleine') {
      setErreur('La discussion est assez longue : cochez les agents dans la liste.')
      return false
    }
    setDiscussion(verdict.discussion)
    lancer(verdict.discussion)
    return true
  }

  function reessayer(): void {
    if (!enAttente && discussion.length > 0) lancer(discussion)
  }

  return { discussion, enAttente, erreur, pleine: discussionPleine(discussion), envoyer, reessayer }
}
