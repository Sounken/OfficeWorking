import { NavLink } from 'react-router'
import { Search, SquarePen } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { BlocConsommation } from './BlocConsommation'
import { BlocEquipe } from './BlocEquipe'
import { MENU } from './menu'
import { SectionProjets } from './SectionProjets'
import { useModales } from './useModales'
import logo from '../../../../resources/logo.svg'

/** Colonne de gauche : nom de l'application, rubriques, projets et leurs fils, équipe. */
export function ColonneGauche(): React.JSX.Element {
  const { chargement } = useMoteur()
  const modales = useModales()

  return (
    <nav aria-label="Navigation principale" className="flex w-[288px] shrink-0 flex-col">
      {/* L'en-tête occupe la bande du haut de la fenêtre, d'où on la déplace (voir Coquille). */}
      <div className="flex h-(--hauteur-barre-titre) shrink-0 items-center gap-2.5 px-4">
        {/* Dessiné sur une grille de 16 : 32 px en garde les pixels nets. */}
        <img src={logo} alt="" draggable={false} className="size-8 [image-rendering:pixelated]" />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">OfficeWorking</span>
        {chargement === 'pret' && (
          // Au-dessus de la bande qu'on tire pour déplacer la fenêtre, et hors d'elle.
          <div className="relative z-10 ml-auto flex items-center gap-0.5 rounded-full bg-fond-survol-page p-0.5 [app-region:no-drag]">
            <button
              type="button"
              onClick={modales.ouvrirRecherche}
              aria-label="Rechercher dans les fils (Ctrl K)"
              title="Rechercher dans les fils (Ctrl K)"
              className="inline-flex size-7 items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-surface hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
            >
              <Search aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => modales.ouvrirNouveauFil()}
              aria-label="Nouveau fil"
              title="Nouveau fil"
              className="inline-flex size-7 items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-surface hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
            >
              <SquarePen aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        )}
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
                  'flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-libelle font-medium transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert',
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
