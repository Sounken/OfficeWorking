import { NavLink } from 'react-router'
import { Building2 } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { BlocConsommation } from './BlocConsommation'
import { BlocEquipe } from './BlocEquipe'
import { MENU } from './menu'
import { SectionProjets } from './SectionProjets'

/** Colonne de gauche : nom de l'application, rubriques, projets et leurs fils, équipe. */
export function ColonneGauche(): React.JSX.Element {
  const { chargement } = useMoteur()

  return (
    <nav aria-label="Navigation principale" className="flex w-[288px] shrink-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-5">
        <span
          aria-hidden="true"
          className="inline-flex size-7 items-center justify-center rounded-md bg-vert-voile text-vert-fonce"
        >
          <Building2 className="size-4" strokeWidth={1.75} />
        </span>
        <span className="text-[15px] font-semibold tracking-[-0.01em]">OfficeWorking</span>
      </div>

      <ul className="shrink-0 space-y-px px-3">
        {MENU.map(({ chemin, libelle, icone: Icone }) => (
          <li key={chemin}>
            <NavLink
              to={chemin}
              end={chemin === '/'}
              draggable={false}
              className={({ isActive }) =>
                cn(
                  'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-libelle font-medium transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert',
                  isActive
                    ? 'bg-vert-voile text-vert-fonce'
                    : 'text-texte-doux hover:bg-fond-survol-page hover:text-texte'
                )
              }
            >
              <Icone aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {libelle}
            </NavLink>
          </li>
        ))}
      </ul>

      {chargement === 'pret' && (
        <>
          <SectionProjets />
          <BlocConsommation />
          <BlocEquipe />
        </>
      )}
    </nav>
  )
}
