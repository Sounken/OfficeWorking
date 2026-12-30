import { useEffect, useRef, useState } from 'react'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { useFilDuChef } from './useFilDuChef'

export interface Clonage {
  lien: string
  changerLien(lien: string): void
  /** Le dossier où le dépôt se range ; `null` tant qu'il n'est pas connu. */
  parent: string | null
  proposerParent(): Promise<void>
  changerParent(): Promise<void>
  enCours: boolean
  erreur: { message: string; detail: string | null; aImporter?: string } | null
  cloner(): Promise<void>
  /** Importe un dépôt récupéré dont l'utilisateur a lu les réglages. */
  importer(dossier: string): Promise<void>
  /** La modale se ferme : un clonage en cours continue, le reste s'oublie. */
  quitter(): void
}

/** Un clonage peut durer : son état vit hors de la modale, qui se ferme sans l'arrêter. S'il échoue
 *  alors, `rouvrir` la ramène avec le message. */
export function useClonage(ouverte: boolean, rouvrir: () => void): Clonage {
  const { actions } = useMoteur()
  const ouvrirFilDuChef = useFilDuChef()
  const [lien, setLien] = useState('')
  const [parent, setParent] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<Clonage['erreur']>(null)

  // Lus à la fin du clonage : l'utilisateur a pu fermer la modale et changer d'écran.
  const dernier = useRef({ ouverte, rouvrir, ouvrirFilDuChef })
  useEffect(() => {
    dernier.current = { ouverte, rouvrir, ouvrirFilDuChef }
  })

  const echouer = (e: unknown): void => setErreur({ message: messageErreur(e), detail: null })

  return {
    lien,
    changerLien(suivant) {
      setLien(suivant)
      setErreur(null)
    },
    parent,
    async proposerParent() {
      try {
        const propose = await window.bureau.projets.dossierDesClones()
        setParent((choisi) => choisi ?? propose)
      } catch (e) {
        echouer(e)
      }
    },
    async changerParent() {
      try {
        const choisi = await window.bureau.projets.choisirDossierDesClones()
        if (choisi) setParent(choisi)
      } catch (e) {
        echouer(e)
      }
    },
    enCours,
    erreur,
    async cloner() {
      if (parent === null || enCours) return
      setEnCours(true)
      setErreur(null)
      try {
        const clonage = await actions.clonerProjet(lien, parent)
        if (clonage.reussi) {
          setLien('')
          // Modale fermée entre-temps : l'utilisateur veut rester où il est.
          if (dernier.current.ouverte) await dernier.current.ouvrirFilDuChef(clonage.projet.id)
          return
        }
        setErreur(clonage)
      } catch (e) {
        echouer(e)
      } finally {
        setEnCours(false)
      }
      if (!dernier.current.ouverte) dernier.current.rouvrir()
    },
    async importer(dossier) {
      setEnCours(true)
      setErreur(null)
      try {
        const projet = await actions.importerProjet(dossier)
        setLien('')
        if (projet) await ouvrirFilDuChef(projet.id)
      } catch (e) {
        echouer(e)
      } finally {
        setEnCours(false)
      }
    },
    quitter() {
      if (enCours) return
      setLien('')
      setErreur(null)
    }
  }
}
