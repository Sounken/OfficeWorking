import { useRef, useState } from 'react'
import { FolderPlus, Search } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { useMaintenant } from '@renderer/lib/dates'
import { useMoteur } from '@renderer/moteur/contexte'
import { filsDuChef, filsRecents } from '@renderer/moteur/selecteurs'
import { FiltreProjets } from './FiltreProjets'
import { ProjetDansMenu } from './ProjetDansMenu'
import { BoutonSection, TitreSection } from './TitreSection'
import { magasinTri, projetsAffiches } from './tri-projets'
import { useModales } from './useModales'

export function SectionProjets(): React.JSX.Element {
  const { projets, fils, equipe } = useMoteur()
  const modales = useModales()
  const maintenant = useMaintenant()
  const tri = magasinTri.utiliser()
  const [filtre, setFiltre] = useState(false)
  const [recherche, setRecherche] = useState('')
  const loupe = useRef<HTMLButtonElement>(null)
  const recents = filsRecents(filsDuChef(fils, equipe))
  const affiches = projetsAffiches(projets, fils, recherche, tri)

  // Refermée, la loupe ne laisse pas une recherche cachée retirer des projets de la liste.
  function basculerFiltre(ouvert: boolean): void {
    setFiltre(ouvert)
    if (!ouvert) setRecherche('')
  }

  return (
    <section aria-labelledby="titre-projets" className="mt-5 flex min-h-0 flex-1 flex-col">
      <TitreSection id="titre-projets" titre="Projets">
        {projets.length > 0 && (
          <BoutonSection
            ref={loupe}
            libelle="Chercher et trier les projets"
            icone={Search}
            enfonce={filtre}
            onClick={() => basculerFiltre(!filtre)}
          />
        )}
        <BoutonSection
          libelle="Importer un projet"
          icone={FolderPlus}
          onClick={modales.ouvrirImport}
        />
      </TitreSection>
      {filtre && (
        <FiltreProjets
          recherche={recherche}
          onRecherche={setRecherche}
          onFermer={() => {
            basculerFiltre(false)
            loupe.current?.focus()
          }}
        />
      )}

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
        <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {affiches.map((projet) => (
            <ProjetDansMenu
              key={projet.id}
              projet={projet}
              fils={recents.filter((fil) => fil.projetId === projet.id)}
              maintenant={maintenant}
            />
          ))}
          {affiches.length === 0 && (
            <li className="px-2 py-1.5 text-petite text-texte-doux">
              Aucun projet ne porte ce nom.
            </li>
          )}
        </ul>
      )}
    </section>
  )
}
