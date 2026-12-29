import { useId, useState } from 'react'
import { DESCRIPTION_PR_MAX, TITRE_PR_MAX } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { Input, Label, Textarea } from '@renderer/components/ui/champs'

export function FormulairePr({
  titreInitial,
  vers,
  occupe,
  onOuvrir,
  onAnnuler
}: {
  titreInitial: string
  /** Branche qui reçoit la PR. */
  vers: string
  occupe: boolean
  onOuvrir(titre: string, description: string): Promise<void>
  onAnnuler(): void
}): React.JSX.Element {
  const [titre, setTitre] = useState(titreInitial.slice(0, TITRE_PR_MAX))
  const [description, setDescription] = useState('')
  const id = useId()
  return (
    <form
      className="space-y-2.5"
      onSubmit={(evenement) => {
        evenement.preventDefault()
        if (!occupe) void onOuvrir(titre, description)
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-titre`}>Titre de la PR</Label>
        <Input
          id={`${id}-titre`}
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
          maxLength={TITRE_PR_MAX}
          autoComplete="off"
          autoFocus
          className="h-8 px-2.5 text-libelle"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-description`}>Description (facultative)</Label>
        <Textarea
          id={`${id}-description`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={DESCRIPTION_PR_MAX}
          rows={3}
          className="min-h-16 px-2.5 py-1.5 text-libelle"
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={occupe || titre.trim() === ''}>
          Ouvrir la PR vers {vers}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={occupe} onClick={onAnnuler}>
          Annuler
        </Button>
      </div>
    </form>
  )
}
