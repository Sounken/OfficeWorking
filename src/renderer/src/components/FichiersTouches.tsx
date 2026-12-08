import { useId, useState } from 'react'
import { ChevronRight, FileDiff } from 'lucide-react'
import { libelleFichiersTouches } from '@renderer/lib/fichiers-touches'
import { cn } from '@renderer/lib/utils'

/** « 3 fichiers touchés », repliée : un clic déplie le résumé `git diff --stat` de la mission, en
 *  chasse fixe. */
export function FichiersTouches({
  resume,
  className
}: {
  resume: string
  className?: string
}): React.JSX.Element {
  const [deplie, setDeplie] = useState(false)
  const idResume = useId()

  return (
    <div className={cn('min-w-0 text-petite', className)}>
      <button
        type="button"
        aria-expanded={deplie}
        aria-controls={idResume}
        onClick={() => setDeplie(!deplie)}
        className="inline-flex items-center gap-1 rounded-sm text-texte-doux transition-colors duration-(--duree-etat) hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
      >
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'size-3.5 shrink-0 transition-transform duration-(--duree-etat)',
            deplie && 'rotate-90'
          )}
          strokeWidth={1.75}
        />
        <FileDiff aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
        {libelleFichiersTouches(resume)}
      </button>
      {deplie && (
        <pre
          id={idResume}
          className="deplier barre-fine mt-1.5 max-h-60 overflow-auto rounded-md border border-bordure-ligne bg-fond-page px-3 py-2 text-left font-mono text-[12px] leading-relaxed text-texte-doux"
        >
          {resume}
        </pre>
      )}
    </div>
  )
}
