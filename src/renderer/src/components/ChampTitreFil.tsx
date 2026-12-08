import { useEffect, useId, useRef, useState } from 'react'
import { TITRE_FIL_MAX } from '@shared/contrat'
import { validerTitreFil } from '@shared/titre-fil'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'

interface ProprietesChampTitreFil {
  filId: string
  titre: string
  /** Fin de la saisie : titre enregistré, inchangé ou abandonné. */
  onFin(): void
  className?: string
}

/** Le titre d'un fil en cours de modification : Entrée enregistre, Échap abandonne ; quitter le
 *  champ enregistre un titre valable et changé, abandonne sinon. L'erreur s'écrit sous le champ. */
export function ChampTitreFil({
  filId,
  titre,
  onFin,
  className
}: ProprietesChampTitreFil): React.JSX.Element {
  const { actions } = useMoteur()
  const [saisie, setSaisie] = useState(titre)
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const champ = useRef<HTMLInputElement>(null)
  const idErreur = useId()
  // Échap ou Entrée terminent la saisie : la perte du focus qui suit ne doit rien refaire.
  const termine = useRef(false)

  useEffect(() => {
    champ.current?.focus()
    champ.current?.select()
  }, [])

  function abandonner(): void {
    termine.current = true
    onFin()
  }

  async function enregistrer(depuisLeFocus: boolean): Promise<void> {
    if (termine.current || envoi) return
    const valide = validerTitreFil(saisie)
    if (!valide.valide || valide.titre === titre) {
      // Quitter le champ sur un titre refusé abandonne, comme Échap ; Entrée laisse corriger.
      if (valide.valide || depuisLeFocus) abandonner()
      else setErreur(valide.erreur)
      return
    }
    setEnvoi(true)
    try {
      await actions.renommerFil(filId, valide.titre)
      abandonner()
    } catch (raison) {
      setErreur(messageErreur(raison))
      setEnvoi(false)
      champ.current?.focus()
    }
  }

  return (
    <span className={cn('relative block min-w-0', className)}>
      <input
        ref={champ}
        value={saisie}
        // Une marge au-delà de la borne : la règle dit l'erreur, plutôt que de couper sans bruit.
        maxLength={TITRE_FIL_MAX + 20}
        aria-label="Titre du fil"
        aria-invalid={erreur !== null}
        aria-describedby={erreur ? idErreur : undefined}
        disabled={envoi}
        onChange={(evenement) => {
          setSaisie(evenement.target.value)
          setErreur(null)
        }}
        onKeyDown={(evenement) => {
          if (evenement.key === 'Enter') {
            evenement.preventDefault()
            void enregistrer(false)
          } else if (evenement.key === 'Escape') {
            evenement.preventDefault()
            evenement.stopPropagation()
            abandonner()
          }
        }}
        onBlur={() => void enregistrer(true)}
        onClick={(evenement) => evenement.stopPropagation()}
        onDoubleClick={(evenement) => evenement.stopPropagation()}
        className="w-full rounded-[5px] border border-bordure-forte bg-surface px-1.5 [font:inherit] text-texte shadow-[var(--anneau-saisie)] outline-none aria-invalid:border-danger-point"
      />
      {erreur && (
        <span
          id={idErreur}
          role="alert"
          className="absolute top-full left-0 z-20 mt-1 rounded-md border border-bordure bg-surface px-2 py-1 text-petite font-normal whitespace-nowrap text-danger-texte shadow-calque"
        >
          {erreur}
        </span>
      )}
    </span>
  )
}
