import { useState } from 'react'
import { FileCode2 } from 'lucide-react'
import type { LignesChangees } from '@shared/contrat'
import { DeltaLignes } from '@renderer/components/DeltaLignes'
import { actionsPanneau } from '@renderer/panneau/etat-panneau'
import { totalDuTour, type FichierDuTour } from './resume-tour'

/** Au-delà, la carte se replie : le fil reste une conversation. */
const FICHIERS_MONTRES = 6

/** La part d'ajouts et de suppressions, en un trait, comme dans Raycast Agents. */
function TraitDuTotal({ ajouts, suppressions }: LignesChangees): React.JSX.Element {
  return (
    <span aria-hidden="true" className="flex h-0.5 w-16 gap-0.5">
      {ajouts > 0 && <span className="rounded-full bg-succes-point" style={{ flexGrow: ajouts }} />}
      {suppressions > 0 && (
        <span className="rounded-full bg-danger-point" style={{ flexGrow: suppressions }} />
      )}
    </span>
  )
}

/** Les fichiers modifiés pendant le tour, comme la carte « Changes » de Raycast Agents : un
 *  clic ouvre le fichier dans l'onglet Changes du panneau de droite. */
export function CarteChanges({
  fichiers
}: {
  fichiers: FichierDuTour[]
}): React.JSX.Element | null {
  const [deplie, setDeplie] = useState(false)
  if (fichiers.length === 0) return null
  const total = totalDuTour(fichiers)
  // Un seul fichier de trop s'affiche : le bouton prendrait sa place.
  const repliable = fichiers.length > FICHIERS_MONTRES + 1
  const montres = repliable && !deplie ? fichiers.slice(0, FICHIERS_MONTRES) : fichiers
  return (
    <section
      aria-label="Fichiers modifiés pendant ce tour"
      className="mt-3 max-w-[560px] rounded-(--rayon) border border-bordure bg-fond-page/40 px-1.5 py-1.5"
    >
      <div className="flex items-center justify-between gap-3 px-2 pt-0.5 pb-1">
        <p className="text-petite text-texte-pale">Changes</p>
        {total && <TraitDuTotal {...total} />}
      </div>
      <ul>
        {montres.map(({ chemin, lignes }) => {
          const coupure = chemin.lastIndexOf('/')
          return (
            <li key={chemin}>
              <button
                type="button"
                onClick={() => actionsPanneau.montrerFichier(chemin)}
                title={`Voir ${chemin} dans le panneau Changes`}
                className="flex h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-left text-libelle transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:outline-vert"
              >
                <FileCode2
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-texte-pale"
                  strokeWidth={1.75}
                />
                {/* Le dossier se coupe d'abord : le nom du fichier reste lisible. */}
                <span className="flex min-w-0 flex-1">
                  {coupure >= 0 && (
                    <span className="min-w-0 truncate text-texte-pale">
                      {chemin.slice(0, coupure + 1)}
                    </span>
                  )}
                  <span className="max-w-full shrink-0 truncate text-texte">
                    {chemin.slice(coupure + 1)}
                  </span>
                </span>
                {lignes && <DeltaLignes {...lignes} />}
              </button>
            </li>
          )
        })}
      </ul>
      {repliable && (
        <button
          type="button"
          aria-expanded={deplie}
          onClick={() => setDeplie(!deplie)}
          className="h-7 w-full rounded-md px-2 text-left text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          {deplie
            ? 'Montrer moins'
            : `Voir les ${fichiers.length - FICHIERS_MONTRES} autres fichiers`}
        </button>
      )}
    </section>
  )
}
