import * as React from 'react'
import { Check } from 'lucide-react'
import { Checkbox as CheckboxPrimitive } from 'radix-ui'

import { cn } from '@renderer/lib/utils'

// Champs de formulaire communs, aux couleurs, rayons et durées du thème. Un champ en erreur
// porte `aria-invalid` : sa bordure passe au ton « danger ».

const CONTOUR =
  'w-full rounded-md border border-bordure bg-surface text-texte transition-[border-color,box-shadow] duration-(--duree-etat) placeholder:text-texte-pale hover:border-bordure-forte focus-visible:border-bordure-forte focus-visible:shadow-[var(--anneau-saisie)] focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-fond-page disabled:text-texte-doux aria-invalid:border-danger-point'

function Input({ className, ...props }: React.ComponentProps<'input'>): React.JSX.Element {
  return <input data-slot="input" className={cn(CONTOUR, 'h-9 px-3', className)} {...props} />
}

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>): React.JSX.Element {
  return (
    <textarea
      data-slot="textarea"
      className={cn(CONTOUR, 'min-h-24 resize-y px-3 py-2 leading-normal', className)}
      {...props}
    />
  )
}

function Label({ className, ...props }: React.ComponentProps<'label'>): React.JSX.Element {
  return (
    <label
      data-slot="label"
      className={cn('block text-libelle font-medium text-texte', className)}
      {...props}
    />
  )
}

/** Texte d'aide ou d'erreur sous un champ ; le relier au champ par `aria-describedby`. */
function AideChamp({
  className,
  erreur = false,
  ...props
}: React.ComponentProps<'p'> & { erreur?: boolean }): React.JSX.Element {
  return (
    <p
      role={erreur ? 'alert' : undefined}
      className={cn('text-petite', erreur ? 'text-danger-texte' : 'text-texte-doux', className)}
      {...props}
    />
  )
}

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>): React.JSX.Element {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'inline-flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border border-bordure-forte bg-surface text-sur-vert transition-[background-color,border-color] duration-(--duree-etat) hover:border-texte-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-vert data-[state=checked]:bg-vert',
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { AideChamp, Checkbox, Input, Label, Textarea }
