import { FolderPlus } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { useMaintenant } from '@renderer/lib/dates'
import { useMoteur } from '@renderer/moteur/contexte'
import { filsDuChef, filsRecents } from '@renderer/moteur/selecteurs'
import { EntreeTransverse } from './EntreeTransverse'
import { ProjetDansMenu } from './ProjetDansMenu'
import { useModales } from './useModales'

export function SectionProjets(): React.JSX.Element {
  const { projets, fils, equipe } = useMoteur()
  const modales = useModales()
  const maintenant = useMaintenant()
  const recents = filsRecents(filsDuChef(fils, equipe))

  return (
    <section aria-labelledby="titre-projets" className="mt-6 flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between pr-3 pb-1 pl-5">
        <h2 id="titre-projets" className="text-petite font-medium text-texte-pale">
          Projets
        </h2>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="hover:bg-surface"
              aria-label="Importer un projet"
              onClick={modales.ouvrirImport}
            >
              <FolderPlus strokeWidth={1.75} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Importer un projet</TooltipContent>
        </Tooltip>
      </div>

      {projets.length === 0 ? (
        <div className="mx-3 rounded-lg border border-dashed border-bordure-forte px-4 py-4">
          <p className="text-libelle text-texte-doux">
            Importez un dossier du poste pour y ouvrir des fils avec l&apos;équipe.
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={modales.ouvrirImport}>
            <FolderPlus strokeWidth={1.75} />
            Importer un projet
          </Button>
        </div>
      ) : (
        <>
          <div className="shrink-0 px-3">
            <EntreeTransverse />
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {projets.map((projet) => (
              <ProjetDansMenu
                key={projet.id}
                projet={projet}
                fils={recents.filter((fil) => fil.projetId === projet.id)}
                maintenant={maintenant}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
