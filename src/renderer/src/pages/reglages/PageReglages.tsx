import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import {
  Bell,
  GitPullRequestArrow,
  KeyRound,
  MonitorCog,
  NotebookText,
  Palette,
  ShieldCheck,
  type LucideIcon
} from 'lucide-react'
import { EnTetePage } from '@renderer/components/EnTetePage'
import { cn } from '@renderer/lib/utils'
import { BlocAlertes } from './BlocAlertes'
import { BlocApparence } from './BlocApparence'
import { BlocClesApi } from './BlocClesApi'
import { BlocIdentite } from './BlocIdentite'
import { BlocJetons } from './BlocJetons'
import { BlocMiseAJour } from './BlocMiseAJour'
import { BlocModeAccord } from './BlocModeAccord'
import { BlocObsidian } from './BlocObsidian'
import { BlocSalonsEtLectures } from './BlocSalonsEtLectures'
import { BlocVerificationPoste } from './BlocVerificationPoste'

// La catégorie ouverte vit dans l'adresse (`?categorie=agents`) : on la retrouve en revenant
// sur la page.
const PARAMETRE_CATEGORIE = 'categorie'

interface Categorie {
  id: string
  libelle: string
  icone: LucideIcon
  /** Les blocs de la catégorie ; `rang` est leur place dans la cascade d'entrée. */
  blocs: ReactNode
}

/** Les blocs restent indépendants : chacun lit les réglages et enregistre les siens. Ajouter un
 *  bloc, c'est l'ajouter à une catégorie ici. */
const CATEGORIES: Categorie[] = [
  {
    id: 'general',
    libelle: 'Général',
    icone: Palette,
    blocs: (
      <>
        <BlocApparence />
        <BlocIdentite rang={1} />
      </>
    )
  },
  {
    id: 'agents',
    libelle: 'Agents et accords',
    icone: ShieldCheck,
    blocs: (
      <>
        <BlocModeAccord rang={0} />
        <BlocSalonsEtLectures rang={1} />
      </>
    )
  },
  {
    id: 'alertes',
    libelle: 'Alertes et notifications',
    icone: Bell,
    blocs: <BlocAlertes rang={0} />
  },
  {
    id: 'depots',
    libelle: 'Dépôts Git',
    icone: GitPullRequestArrow,
    blocs: <BlocJetons rang={0} />
  },
  {
    id: 'cles',
    libelle: 'Clés API',
    icone: KeyRound,
    blocs: <BlocClesApi rang={0} />
  },
  {
    id: 'obsidian',
    libelle: 'Coffre Obsidian',
    icone: NotebookText,
    blocs: <BlocObsidian rang={0} />
  },
  {
    id: 'poste',
    libelle: 'Poste et mises à jour',
    icone: MonitorCog,
    blocs: (
      <>
        <BlocVerificationPoste rang={0} />
        <BlocMiseAJour />
      </>
    )
  }
]

const idOnglet = (id: string): string => `reglages-onglet-${id}`
const idPanneau = (id: string): string => `reglages-panneau-${id}`

/** Les réglages rangés en catégories : navigation à gauche (en haut quand la page est étroite)
 *  et blocs de la catégorie choisie. Onglets ARIA au clavier : flèches, Début et Fin. Les
 *  panneaux non choisis restent montés, masqués : une saisie en cours n'est pas perdue en
 *  changeant de catégorie. */
export function PageReglages(): React.JSX.Element {
  const [parametres, setParametres] = useSearchParams()
  const onglets = useRef<(HTMLButtonElement | null)[]>([])
  const demandee = parametres.get(PARAMETRE_CATEGORIE)
  const active = CATEGORIES.find((categorie) => categorie.id === demandee) ?? CATEGORIES[0]

  function choisir(id: string): void {
    setParametres({ [PARAMETRE_CATEGORIE]: id }, { replace: true })
  }

  function deplacer(evenement: KeyboardEvent, rang: number): void {
    const dernier = CATEGORIES.length - 1
    const precedent = rang === 0 ? dernier : rang - 1
    const suivant = rang === dernier ? 0 : rang + 1
    // Verticale à gauche, horizontale en haut : les deux paires de flèches marchent.
    const cibles: Record<string, number> = {
      ArrowUp: precedent,
      ArrowLeft: precedent,
      ArrowDown: suivant,
      ArrowRight: suivant,
      Home: 0,
      End: dernier
    }
    const cible = cibles[evenement.key]
    if (cible === undefined) return
    evenement.preventDefault()
    choisir(CATEGORIES[cible].id)
    onglets.current[cible]?.focus()
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="@container mx-auto flex max-w-[1080px] flex-col gap-6 px-8 pt-4 pb-8">
        <EnTetePage
          className="cascade-page"
          titre="Réglages"
          description="Valables pour tous les projets de ce poste."
        />
        <div className="grid grid-cols-1 items-start gap-6 @2xl:grid-cols-[208px_minmax(0,1fr)] @2xl:gap-8">
          <nav aria-label="Catégories de réglages" className="cascade-page @2xl:sticky @2xl:top-0">
            <div role="tablist" className="flex flex-wrap gap-1 @2xl:flex-col @2xl:flex-nowrap">
              {CATEGORIES.map(({ id, libelle, icone: Icone }, rang) => {
                const choisie = id === active.id
                return (
                  <button
                    key={id}
                    ref={(bouton) => {
                      onglets.current[rang] = bouton
                    }}
                    type="button"
                    role="tab"
                    id={idOnglet(id)}
                    aria-selected={choisie}
                    aria-controls={idPanneau(id)}
                    tabIndex={choisie ? 0 : -1}
                    onClick={() => choisir(id)}
                    onKeyDown={(evenement) => deplacer(evenement, rang)}
                    className={cn(
                      'flex min-h-8 items-center gap-2 rounded-md px-2 py-1 text-left text-libelle font-medium transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert',
                      choisie
                        ? 'bg-vert-voile text-vert-fonce'
                        : 'text-texte-doux hover:bg-fond-survol-page hover:text-texte'
                    )}
                  >
                    <Icone aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
                    {libelle}
                  </button>
                )
              })}
            </div>
          </nav>

          {CATEGORIES.map(({ id, blocs }) => (
            // Les panneaux occupent la même case de la grille : un seul est visible à la fois.
            <section
              key={id}
              role="tabpanel"
              id={idPanneau(id)}
              aria-labelledby={idOnglet(id)}
              hidden={id !== active.id}
              className="flex max-w-[720px] min-w-0 flex-col gap-8 [&>*+*]:border-t [&>*+*]:border-bordure [&>*+*]:pt-8 @2xl:col-start-2 @2xl:row-start-1"
            >
              {blocs}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
