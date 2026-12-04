import { useState, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@renderer/components/ui/alert-dialog'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'

interface ProprietesConfirmation {
  ouverte: boolean
  onOuvertureChange(ouverte: boolean): void
  titre: ReactNode
  description: ReactNode
  /** Le verbe de l'action : « Retirer », « Supprimer ». */
  libelleAction: string
  /** L'action confirmée. La modale se ferme quand elle aboutit, et affiche son erreur
   *  sinon. */
  onConfirmer(): Promise<void>
}

/** Demande de confirmation d'une action destructive. */
export function Confirmation({
  ouverte,
  onOuvertureChange,
  titre,
  description,
  libelleAction,
  onConfirmer
}: ProprietesConfirmation): React.JSX.Element {
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  function changerOuverture(valeur: boolean): void {
    if (enCours) return
    setErreur(null)
    onOuvertureChange(valeur)
  }

  async function confirmer(): Promise<void> {
    setEnCours(true)
    setErreur(null)
    try {
      await onConfirmer()
      onOuvertureChange(false)
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <AlertDialog open={ouverte} onOpenChange={changerOuverture}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titre}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {erreur && (
          <p role="alert" className="flex items-start gap-2 text-libelle text-danger-texte">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {erreur}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enCours}>Annuler</AlertDialogCancel>
          <Button variant="destructive" disabled={enCours} onClick={confirmer}>
            {libelleAction}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
