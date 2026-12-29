import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Command,
  CornerLeftUp,
  FolderGit2,
  PanelRight,
  PanelRightClose,
  Pencil
} from 'lucide-react'
import { Link } from 'react-router'
import {
  PROJET_TRANSVERSE_ID,
  type Agent,
  type EtatAgent,
  type Fil,
  type Projet
} from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { ChampTitreFil } from '@renderer/components/ChampTitreFil'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { LIBELLES_ACTIVITE, TON_ACTIVITE } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@renderer/components/ui/popover'
import { LIBELLES_RACCOURCIS } from '@renderer/coquille/raccourcis'
import { useModales } from '@renderer/coquille/useModales'
import { BoutonRun } from '@renderer/lancement/BoutonRun'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { FicheDuProjet } from '@renderer/obsidian/FicheDuProjet'
import { actionsPanneau, usePanneau } from '@renderer/panneau/etat-panneau'
import { MenuFil } from './MenuFil'

interface ProprietesEnTeteFil {
  fil: Fil
  agent: Agent | undefined
  projet: Projet | undefined
  etat: EtatAgent
  className?: string
}

/** En-tête d'un fil, à la manière de Raycast Agents : « Projet › Fil » à gauche ; à droite, de quoi
 *  lancer le projet et ouvrir le panneau. */
export function EnTeteFil({
  fil,
  agent,
  projet,
  etat,
  className
}: ProprietesEnTeteFil): React.JSX.Element {
  const [renommage, setRenommage] = useState(false)
  const panneau = usePanneau()
  const modales = useModales()
  const { fils, espaces, missions } = useMoteur()
  const espace = espaces.find((candidat) => candidat.id === fil.espaceId)
  // Le fil d'une mission s'ouvre sous celui d'où elle est partie : le fil d'Ariane y ramène.
  const origineId = missions.find((mission) => mission.filId === fil.id)?.filOrigineId
  const origine = fils.find((candidat) => candidat.id === origineId)

  return (
    <header
      className={cn(
        'zone-tirable flex h-12 shrink-0 items-center gap-3 border-b border-bordure-ligne pr-2 pl-4',
        className
      )}
    >
      <nav aria-label="Emplacement du fil" className="flex min-w-0 flex-1 items-center gap-2">
        {projet && (
          <>
            <NomDuProjet projet={projet} />
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 text-texte-pale"
              strokeWidth={1.75}
            />
          </>
        )}
        {espace && (
          <>
            <span
              className="flex max-w-[140px] min-w-0 shrink-0 items-center gap-2 text-libelle text-texte-doux"
              title={`Espace ${espace.nom}`}
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: COULEURS_TEINTE[espace.teinte].point }}
              />
              <span className="truncate">
                <span className="sr-only">Espace </span>
                {espace.nom}
              </span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 text-texte-pale"
              strokeWidth={1.75}
            />
          </>
        )}
        {origine && (
          <>
            <Link
              to={`/fil/${origine.id}`}
              title={`Revenir au fil « ${origine.titre} »`}
              className="flex min-w-0 shrink items-center gap-1 rounded-sm text-libelle text-texte-doux hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
            >
              <CornerLeftUp aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
              <span className="max-w-[160px] truncate">{origine.titre}</span>
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 text-texte-pale"
              strokeWidth={1.75}
            />
          </>
        )}
        {renommage ? (
          <ChampTitreFil
            // Une saisie neuve à chaque ouverture, et si le fil change sous le champ.
            key={fil.id}
            filId={fil.id}
            titre={fil.titre}
            onFin={() => setRenommage(false)}
            className="-ml-2 max-w-[480px] text-libelle font-medium"
          />
        ) : (
          <div className="group/titre flex min-w-0 items-center gap-1">
            <h1
              className="truncate text-libelle font-medium text-texte"
              title="Double-cliquer pour renommer"
              onDoubleClick={() => setRenommage(true)}
            >
              {fil.titre}
            </h1>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Renommer le fil ${fil.titre}`}
              onClick={() => setRenommage(true)}
              className="shrink-0 text-texte-pale opacity-0 transition-opacity duration-(--duree-etat) group-hover/titre:opacity-100 hover:text-texte focus-visible:opacity-100"
            >
              <Pencil strokeWidth={1.75} />
            </Button>
          </div>
        )}
      </nav>

      {fil.lectureSeule && (
        <span
          className="flex shrink-0"
          title="Ouvert par une automatisation en lecture seule : l'agent n'y modifie rien, même quand vous lui répondez. Pour un changement, ouvrez un autre fil."
        >
          <PastilleStatut ton="neutre">Lecture seule</PastilleStatut>
        </span>
      )}
      {/* Occupé ailleurs, l'agent ne répondra qu'après : l'en-tête le dit. */}
      {agent && etat.activite !== 'libre' && (
        <PastilleStatut ton={TON_ACTIVITE[etat.activite]} anime={etat.activite === 'travaille'}>
          {LIBELLES_ACTIVITE[etat.activite]}
          {etat.filId !== fil.id && ' ailleurs'}
        </PastilleStatut>
      )}
      {projet && (
        <BoutonRun key={fil.id} projetId={projet.id} filId={fil.id} nomProjet={projet.nom} />
      )}
      <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-bordure p-px">
        {/* Branches et missions : le fil de tous les projets n'en a pas. */}
        {fil.projetId !== PROJET_TRANSVERSE_ID && <MenuFil fil={fil} projet={projet} />}
        <button
          type="button"
          onClick={modales.ouvrirRecherche}
          aria-label={`Commandes et recherche (${LIBELLES_RACCOURCIS.palette})`}
          title={`Commandes et recherche (${LIBELLES_RACCOURCIS.palette})`}
          className="inline-flex size-7 items-center justify-center rounded-sm text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          <Command aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={actionsPanneau.basculer}
          aria-pressed={panneau.ouvert}
          aria-label={panneau.ouvert ? 'Fermer le panneau' : 'Ouvrir le panneau'}
          title={
            panneau.ouvert
              ? `Fermer le panneau (${LIBELLES_RACCOURCIS.panneau})`
              : `Ouvrir le panneau (${LIBELLES_RACCOURCIS.panneau})`
          }
          className="inline-flex size-7 items-center justify-center rounded-sm text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          {panneau.ouvert ? (
            <PanelRightClose aria-hidden="true" className="size-4" strokeWidth={1.75} />
          ) : (
            <PanelRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          )}
        </button>
      </div>
    </header>
  )
}

/** Le nom du projet, qui ouvre sa fiche : son serveur, ses bases, tirés du coffre Obsidian. */
function NomDuProjet({ projet }: { projet: Projet }): React.JSX.Element {
  const [ouverte, setOuverte] = useState(false)
  return (
    <Popover open={ouverte} onOpenChange={setOuverte}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={projet.chemin}
          className="group -ml-1.5 flex max-w-[200px] min-w-0 shrink-0 items-center gap-2 rounded-sm px-1.5 py-1 text-libelle text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert data-[state=open]:bg-fond-survol data-[state=open]:text-texte"
        >
          <FolderGit2 aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
          <span className="truncate">
            <span className="sr-only">Fiche du projet </span>
            {projet.nom}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-3.5 shrink-0 text-texte-pale"
            strokeWidth={1.75}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={`Fiche du projet ${projet.nom}`}
        className="barre-fine max-h-(--radix-popover-content-available-height) w-[360px] overflow-y-auto"
      >
        <FicheDuProjet projet={projet} onQuitter={() => setOuverte(false)} />
      </PopoverContent>
    </Popover>
  )
}
