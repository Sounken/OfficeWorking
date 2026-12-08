import { useId, useState } from 'react'
import { AideChamp, Input, Label } from '@renderer/components/ui/champs'
import { useMoteur } from '@renderer/moteur/contexte'
import { BlocFormulaire } from './BlocFormulaire'

// Bornes reprises de `src/main/reglages/bornes.ts`, que l'interface ne peut pas importer : elles
// ne servent qu'à guider la saisie, le moteur les revérifie à l'enregistrement.
const BUDGET_TOURS = { min: 2, max: 30 }
const PLAFOND_LIGNES = { min: 10, max: 5000 }

/** Les nombres restent du texte pendant la saisie : un champ vidé pour retaper n'est pas 0. */
export function BlocSalonsEtLectures({ rang }: { rang: number }): React.JSX.Element {
  const { reglages, actions } = useMoteur()
  const [budget, setBudget] = useState(String(reglages.budgetToursParDefaut))
  const [plafond, setPlafond] = useState(String(reglages.plafondLignesLecture))
  const id = useId()

  return (
    <BlocFormulaire
      idTitre={`${id}-titre`}
      titre="Salons et lectures de bases"
      rang={rang}
      modifie={
        budget.trim() !== String(reglages.budgetToursParDefaut) ||
        plafond.trim() !== String(reglages.plafondLignesLecture)
      }
      onEnregistrer={async () => {
        const retenus = await actions.ecrireReglages({
          ...reglages,
          // Un champ vide donne 0 : le moteur le refuse en disant la borne.
          budgetToursParDefaut: Number(budget),
          plafondLignesLecture: Number(plafond)
        })
        setBudget(String(retenus.budgetToursParDefaut))
        setPlafond(String(retenus.plafondLignesLecture))
      }}
    >
      <div className="grid grid-cols-2 gap-6">
        <ChampNombre
          id={`${id}-budget`}
          libelle="Prises de parole d'un salon"
          aide={`Proposées à la création d'un salon, avant qu'il vous rende la main. De ${BUDGET_TOURS.min} à ${BUDGET_TOURS.max}.`}
          valeur={budget}
          onChange={setBudget}
          {...BUDGET_TOURS}
        />
        <ChampNombre
          id={`${id}-plafond`}
          libelle="Lignes au plus par lecture"
          aide={`Rendues à un agent par une lecture de base. De ${PLAFOND_LIGNES.min} à ${PLAFOND_LIGNES.max}.`}
          valeur={plafond}
          onChange={setPlafond}
          {...PLAFOND_LIGNES}
        />
      </div>
    </BlocFormulaire>
  )
}

interface ProprietesChampNombre {
  id: string
  libelle: string
  aide: string
  valeur: string
  onChange(valeur: string): void
  min: number
  max: number
}

function ChampNombre({
  id,
  libelle,
  aide,
  valeur,
  onChange,
  min,
  max
}: ProprietesChampNombre): React.JSX.Element {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{libelle}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        className="w-28 tabular-nums"
        aria-describedby={`${id}-aide`}
      />
      <AideChamp id={`${id}-aide`}>{aide}</AideChamp>
    </div>
  )
}
