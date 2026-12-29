import { ArrowDownUp, Check } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/champs'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { LIBELLES_TRI, TRIS_PROJETS, magasinTri } from './tri-projets'

/** Sous le titre « Projets », quand la loupe est ouverte : chercher par nom, et choisir l'ordre. */
export function FiltreProjets({
  recherche,
  onRecherche,
  onFermer
}: {
  recherche: string
  onRecherche(texte: string): void
  onFermer(): void
}): React.JSX.Element {
  const tri = magasinTri.utiliser()
  return (
    <div className="fondu flex shrink-0 items-center gap-1 pr-3 pb-2 pl-2">
      <Input
        autoFocus
        type="search"
        value={recherche}
        onChange={(evenement) => onRecherche(evenement.target.value)}
        onKeyDown={(evenement) => {
          if (evenement.key === 'Escape') onFermer()
        }}
        placeholder="Chercher un projet"
        aria-label="Chercher un projet par son nom"
        className="h-8 text-libelle"
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="size-8 shrink-0 hover:bg-surface"
            aria-label={`Trier les projets (${LIBELLES_TRI[tri]})`}
            title={`Trier : ${LIBELLES_TRI[tri]}`}
          >
            <ArrowDownUp strokeWidth={1.75} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {TRIS_PROJETS.map((choix) => (
            <DropdownMenuItem
              key={choix}
              role="menuitemradio"
              aria-checked={choix === tri}
              onSelect={() => magasinTri.ecrire(choix)}
            >
              <Check className={choix === tri ? undefined : 'invisible'} strokeWidth={1.75} />
              {LIBELLES_TRI[choix]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
