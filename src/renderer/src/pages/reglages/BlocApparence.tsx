import { useState } from 'react'
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import type { Reglages } from '@shared/contrat'
import { cn } from '@renderer/lib/utils'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'

const CHOIX: { valeur: Reglages['theme']; libelle: string; icone: LucideIcon }[] = [
  { valeur: 'systeme', libelle: 'Comme Windows', icone: Monitor },
  { valeur: 'clair', libelle: 'Clair', icone: Sun },
  { valeur: 'sombre', libelle: 'Sombre', icone: Moon }
]

/** Choix du thème, enregistré dès le clic : le moteur l'applique aussitôt à la fenêtre. */
export function BlocApparence(): React.JSX.Element {
  const { reglages, actions } = useMoteur()
  const [erreur, setErreur] = useState<string | null>(null)

  async function choisir(theme: Reglages['theme']): Promise<void> {
    setErreur(null)
    try {
      await actions.ecrireReglages({ ...reglages, theme })
    } catch (echec) {
      setErreur(messageErreur(echec))
    }
  }

  return (
    <section
      aria-labelledby="titre-apparence"
      className="cascade-page flex flex-col gap-3 rounded-lg border border-bordure bg-surface px-5 pt-4 pb-5"
    >
      <h2
        id="titre-apparence"
        className="text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
      >
        Apparence
      </h2>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-texte-doux">
          Thème de l&apos;application. « Comme Windows » suit le mode clair ou sombre du système.
        </legend>
        <div className="inline-flex w-fit gap-0.5 rounded-md border border-bordure bg-fond-page p-0.5">
          {CHOIX.map(({ valeur, libelle, icone: Icone }) => {
            const choisi = reglages.theme === valeur
            return (
              <label
                key={valeur}
                className={cn(
                  'flex h-8 items-center gap-2 rounded-[6px] px-3 text-libelle font-medium transition-colors duration-(--duree-etat) has-focus-visible:outline-2 has-focus-visible:outline-vert',
                  choisi
                    ? 'bg-vert-voile text-vert-fonce'
                    : 'cursor-pointer text-texte-doux hover:bg-fond-survol-page hover:text-texte'
                )}
              >
                <input
                  type="radio"
                  name="theme"
                  value={valeur}
                  checked={choisi}
                  onChange={() => void choisir(valeur)}
                  className="sr-only"
                />
                <Icone aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {libelle}
              </label>
            )
          })}
        </div>
      </fieldset>
      {erreur && (
        <p role="alert" className="text-libelle text-danger-texte">
          {erreur}
        </p>
      )}
    </section>
  )
}
