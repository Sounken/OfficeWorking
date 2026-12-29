import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'

/** Titre d'une section de la colonne de gauche, avec ses boutons à droite. */
export function TitreSection({
  id,
  titre,
  children
}: {
  id: string
  titre: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center justify-between pr-3 pb-1 pl-4">
      <h2 id={id} className="text-petite font-medium text-texte-doux">
        {titre}
      </h2>
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  )
}

export function BoutonSection({
  libelle,
  icone: Icone,
  enfonce,
  onClick,
  ref
}: {
  libelle: string
  icone: LucideIcon
  /** Pour un bouton qui montre ou cache quelque chose. */
  enfonce?: boolean
  onClick(): void
  ref?: React.Ref<HTMLButtonElement>
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          ref={ref}
          variant="ghost"
          size="icon-xs"
          className="size-7 hover:bg-surface aria-pressed:bg-surface aria-pressed:text-texte"
          aria-label={libelle}
          aria-pressed={enfonce}
          onClick={onClick}
        >
          <Icone strokeWidth={1.75} />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{libelle}</TooltipContent>
    </Tooltip>
  )
}
