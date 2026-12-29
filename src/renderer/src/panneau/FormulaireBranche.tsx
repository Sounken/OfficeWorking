import { useId, useState } from 'react'
import { BRANCHE_MAX, type EtatDepot } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { AideChamp, Input, Label } from '@renderer/components/ui/champs'

/** Sur la branche principale, on ne commite pas : on crée d'abord une branche. */
export function FormulaireBranche({
  etat,
  occupe,
  onCreer
}: {
  etat: EtatDepot
  occupe: boolean
  onCreer(nom: string): Promise<boolean>
}): React.JSX.Element {
  const [nom, setNom] = useState('')
  const id = useId()
  return (
    <form
      className="space-y-1.5"
      onSubmit={(evenement) => {
        evenement.preventDefault()
        if (!occupe) void onCreer(nom)
      }}
    >
      <Label htmlFor={id}>Nouvelle branche</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          maxLength={BRANCHE_MAX}
          autoComplete="off"
          spellCheck={false}
          placeholder="dev/ma-modification"
          aria-describedby={`${id}-aide`}
          className="h-8 min-w-0 px-2.5 font-mono text-code"
        />
        <Button type="submit" size="sm" disabled={occupe || nom.trim() === ''}>
          Créer la branche
        </Button>
      </div>
      <AideChamp id={`${id}-aide`}>
        Pas de commit direct sur « {etat.branche} » : vos modifications suivent dans la branche.
      </AideChamp>
    </form>
  )
}
