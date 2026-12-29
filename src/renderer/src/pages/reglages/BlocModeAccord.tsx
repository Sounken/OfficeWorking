import { useId, useState } from 'react'
import type { ModeAccord } from '@shared/contrat'
import { RadioGroup, RadioGroupOption } from '@renderer/components/ui/radio-group'
import { useMoteur } from '@renderer/moteur/contexte'
import { cn } from '@renderer/lib/utils'
import { BlocFormulaire } from './BlocFormulaire'

interface ChoixMode {
  valeur: ModeAccord
  titre: string
  explication: string
}

const CHOIX: ChoixMode[] = [
  {
    valeur: 'automatique',
    titre: 'Automatique',
    explication:
      'Les agents travaillent sans rien vous demander. Ce que le poste interdit reste interdit, mais tout le reste part tout de suite.'
  },
  {
    valeur: 'tout_sauf_sensible',
    titre: 'Demander pour le sensible',
    explication:
      "Les agents demandent votre accord avant de supprimer quelque chose, d'agir sur une base de données, d'aller sur un site web, de modifier un écran que vous n'avez pas demandé de toucher ou de changer l'équipe. Le reste part sans question."
  },
  {
    valeur: 'demander',
    titre: 'Tout demander',
    explication:
      'Les agents demandent votre accord avant de modifier un fichier ou de lancer une commande, comme dans Claude Code. Les lectures dans le projet, et ce que les réglages de Claude Code de ce poste autorisent déjà, partent sans question. Le plus prudent, mais aussi le plus de clics.'
  }
]

/** Quand les agents doivent attendre l'accord de l'utilisateur. Enregistré par le bouton du
 *  bloc : un clic de trop sur « Automatique » ne doit pas lever les garde-fous. */
export function BlocModeAccord({ rang }: { rang: number }): React.JSX.Element {
  const { reglages, actions } = useMoteur()
  const [mode, setMode] = useState<ModeAccord>(reglages.modeAccord)
  const id = useId()

  return (
    <BlocFormulaire
      idTitre={`${id}-titre`}
      titre="Accord des agents"
      rang={rang}
      modifie={mode !== reglages.modeAccord}
      onEnregistrer={async () => {
        const retenus = await actions.ecrireReglages({ ...reglages, modeAccord: mode })
        setMode(retenus.modeAccord)
      }}
    >
      <fieldset>
        <legend className="mb-3 text-texte-doux">
          Dans quels cas un agent doit-il attendre votre réponse avant d&apos;agir ? Ce choix vaut
          pour tous les agents et tous les projets, dès le prochain geste.
        </legend>
        <RadioGroup
          value={mode}
          onValueChange={(valeur) => setMode(valeur as ModeAccord)}
          aria-label="Mode d'accord"
        >
          {CHOIX.map(({ valeur, titre, explication }) => (
            <RadioGroupOption
              key={valeur}
              value={valeur}
              id={`${id}-${valeur}`}
              className={cn(
                'flex w-full cursor-pointer items-start gap-3 rounded-md border border-bordure bg-surface px-3.5 py-3 text-left hover:border-bordure-forte data-[state=checked]:border-vert data-[state=checked]:bg-vert-voile'
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-bordure-forte',
                  mode === valeur && 'border-vert'
                )}
              >
                {mode === valeur && <span className="size-2 rounded-full bg-vert" />}
              </span>
              <span className="min-w-0">
                <span className="block text-libelle font-medium text-texte">{titre}</span>
                <span className="mt-0.5 block text-petite text-texte-doux">{explication}</span>
              </span>
            </RadioGroupOption>
          ))}
        </RadioGroup>
      </fieldset>
    </BlocFormulaire>
  )
}
