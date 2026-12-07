import * as React from 'react'
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui'

import { cn } from '@renderer/lib/utils'

// D'après le groupe de boutons radio shadcn/ui (new-york), aux couleurs et durées du thème.
// Les flèches du clavier passent d'une option à l'autre. `RadioGroupOption` laisse le contenu
// libre (une pastille de couleur…) et expose son état par `data-state`, à styler avec
// `data-[state=checked]:`.

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>): React.JSX.Element {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn('grid gap-2', className)}
      {...props}
    />
  )
}

function RadioGroupOption({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>): React.JSX.Element {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-option"
      className={cn(
        'transition-[background-color,border-color,box-shadow] duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
}

export { RadioGroup, RadioGroupOption }
