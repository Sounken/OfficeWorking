import { useId, useState } from 'react'
import { AideChamp, Input, Label } from '@renderer/components/ui/champs'
import { useMoteur } from '@renderer/moteur/contexte'
import { BlocFormulaire } from './BlocFormulaire'

// Reprise de `src/main/reglages/bornes.ts`, que l'interface ne peut pas importer : elle ne sert
// qu'à guider la saisie, le moteur la revérifie à l'enregistrement.
const LONGUEUR_NOM_MAX = 30

/** Le nom affiché sous le personnage de l'utilisateur dans la vue du bureau. */
export function BlocIdentite({ rang }: { rang: number }): React.JSX.Element {
  const { reglages, actions } = useMoteur()
  const [nom, setNom] = useState(reglages.nomUtilisateur)
  const id = useId()

  return (
    <BlocFormulaire
      idTitre={`${id}-titre`}
      titre="Vous"
      rang={rang}
      modifie={nom !== reglages.nomUtilisateur}
      onEnregistrer={async () => {
        const retenus = await actions.ecrireReglages({ ...reglages, nomUtilisateur: nom })
        setNom(retenus.nomUtilisateur)
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-nom`}>Nom affiché</Label>
        <Input
          id={`${id}-nom`}
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          maxLength={LONGUEUR_NOM_MAX}
          autoComplete="off"
          className="max-w-[320px]"
          aria-describedby={`${id}-aide-nom`}
        />
        <AideChamp id={`${id}-aide-nom`}>
          Affiché sous votre personnage, dans la vue du bureau. De 1 à {LONGUEUR_NOM_MAX}{' '}
          caractères.
        </AideChamp>
      </div>
    </BlocFormulaire>
  )
}
