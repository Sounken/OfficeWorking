import { memo, useEffect, useRef, type KeyboardEvent } from 'react'
import { cn } from '@renderer/lib/utils'
import { familleDe } from './coloration'
import { LigneColoree } from './LigneColoree'

const LIGNES_PAR_PAQUET = 100

/** Un paquet ne se redessine que si ses lignes changent : la frappe reste fluide. */
const Paquet = memo(function Paquet({
  texte,
  debut,
  famille,
  enModification
}: {
  texte: string
  debut: number
  famille: ReturnType<typeof familleDe>
  enModification: boolean
}): React.JSX.Element {
  const lignes = texte.split('\n')
  return (
    <div
      // En lecture, le navigateur ne dessine que ce qui est à l'écran, sur une hauteur estimée. Le
      // champ de saisie, posé dessus, exige la hauteur exacte.
      className={cn(!enModification && '[content-visibility:auto]')}
      style={enModification ? undefined : { containIntrinsicSize: `auto ${lignes.length * 20}px` }}
    >
      {lignes.map((ligne, rang) => (
        <div key={rang} className="grid grid-cols-[3.25rem_1fr]">
          <span
            aria-hidden="true"
            className="pr-3 text-right text-texte-pale tabular-nums select-none"
          >
            {debut + rang + 1}
          </span>
          <span className="pr-3 break-all whitespace-pre-wrap text-texte">
            <LigneColoree texte={ligne} famille={famille} />
          </span>
        </div>
      ))}
    </div>
  )
})

/** Le texte d'un fichier, coloré et numéroté. Avec `onChange`, un champ transparent posé dessus, aux
 *  mêmes retours à la ligne, le rend modifiable. */
export function TexteDuFichier({
  chemin,
  texte,
  onChange
}: {
  chemin: string
  texte: string
  onChange?: (texte: string) => void
}): React.JSX.Element {
  const champ = useRef<HTMLTextAreaElement>(null)
  const enModification = onChange !== undefined
  const famille = familleDe(chemin)
  const lignes = (enModification ? texte : texte.replace(/\n$/, '')).split('\n')
  const paquets = Array.from({ length: Math.ceil(lignes.length / LIGNES_PAR_PAQUET) }, (_, rang) =>
    lignes.slice(rang * LIGNES_PAR_PAQUET, (rang + 1) * LIGNES_PAR_PAQUET).join('\n')
  )

  useEffect(() => {
    if (!enModification || !champ.current) return
    champ.current.setSelectionRange(0, 0)
    champ.current.focus({ preventScroll: true })
  }, [enModification])

  function surTouche(evenement: KeyboardEvent): void {
    if (evenement.key !== 'Tab' || evenement.shiftKey || evenement.ctrlKey) return
    evenement.preventDefault()
    // Seule façon de taper à la place de l'utilisateur en gardant l'annulation (Ctrl+Z).
    document.execCommand('insertText', false, /^\t/m.test(texte) ? '\t' : '  ')
  }

  return (
    <div className="relative min-h-full py-2 font-mono text-petite leading-5 [tab-size:4]">
      <div aria-hidden={enModification}>
        {paquets.map((paquet, rang) => (
          <Paquet
            key={rang}
            texte={paquet}
            debut={rang * LIGNES_PAR_PAQUET}
            famille={famille}
            enModification={enModification}
          />
        ))}
      </div>
      {onChange && (
        <textarea
          ref={champ}
          aria-label={`Contenu de ${chemin}. Maj+Tab pour en sortir.`}
          value={texte}
          onChange={(evenement) => onChange(evenement.target.value)}
          onKeyDown={surTouche}
          spellCheck={false}
          autoComplete="off"
          className="absolute inset-y-2 right-3 left-[3.25rem] resize-none overflow-hidden bg-transparent break-all whitespace-pre-wrap text-transparent caret-texte outline-none selection:bg-vert/25 selection:text-transparent"
        />
      )}
    </div>
  )
}
