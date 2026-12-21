import { NavLink } from 'react-router'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { BlocConsommation } from './BlocConsommation'
import { BlocEquipe } from './BlocEquipe'
import { BoutonsFenetre } from './BoutonsFenetre'
import { useColonneRepliee } from './etat-colonne'
import { MENU } from './menu'
import { SectionProjets } from './SectionProjets'
import logo from '../../../../resources/logo.svg'

/** Colonne de gauche : nom de l'application, rubriques, projets et leurs fils, équipe. */
export function ColonneGauche(): React.JSX.Element {
  const { chargement } = useMoteur()
  const repliee = useColonneRepliee()

  return (
    // Repliée, elle reste montée : ses projets dépliés et son défilement reviennent tels quels.
    <nav
      aria-label="Navigation principale"
      className={cn('w-[288px] shrink-0 flex-col', repliee ? 'hidden' : 'flex')}
    >
      {/* L'en-tête occupe la bande du haut de la fenêtre, d'où on la déplace (voir Coquille). */}
      <div className="flex h-(--hauteur-barre-titre) shrink-0 items-center gap-2.5 px-4">
        {/* Dessiné sur une grille de 16 : 32 px en garde les pixels nets. */}
        <img src={logo} alt="" draggable={false} className="size-8 [image-rendering:pixelated]" />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">OfficeWorking</span>
        {chargement === 'pret' && <BoutonsFenetre className="relative z-10 ml-auto" />}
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
