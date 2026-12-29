import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Les tailles et l'ombre du thème (theme.css) sont inconnues de tailwind-merge : sans cette
// déclaration, il prendrait `text-libelle` pour une couleur et l'effacerait devant
// `text-texte-doux`.
const fusionner = extendTailwindMerge({
  extend: {
    theme: {
      text: ['petite', 'libelle', 'sous-titre', 'titre', 'valeur', 'code'],
      shadow: ['calque']
    }
  }
})

export function cn(...inputs: ClassValue[]): string {
  return fusionner(clsx(inputs))
}
