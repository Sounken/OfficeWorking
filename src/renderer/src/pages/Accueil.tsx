import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronDown, FolderGit2, FolderPlus, MessageSquarePlus, Plus, Users } from 'lucide-react'
import type { Agent, Fil, Projet } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { EnTetePage } from '@renderer/components/EnTetePage'
import { EtatVide } from '@renderer/components/EtatVide'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { LIBELLES_ACTIVITE, TON_ACTIVITE } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { useFilDuChef } from '@renderer/coquille/useFilDuChef'
import { useModales } from '@renderer/coquille/useModales'
import { dateRelative, useMaintenant } from '@renderer/lib/dates'
import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentDuFil, etatDe, filsRecents, occupeDansLeFil } from '@renderer/moteur/selecteurs'
import { BlocMissions } from './accueil/BlocMissions'
import { BlocPointDuJour } from './accueil/BlocPointDuJour'
import { missionsActives } from './accueil/missions-en-cours'

export function Accueil(): React.JSX.Element {
  const { projets, equipe, fils, missions, accords, etats } = useMoteur()
  const modales = useModales()
  const actives = missionsActives(missions, accords, etats)

  if (projets.length === 0) {
    return (
      <EtatVide
        className="flex-1"
        visuel={<RangeeAvatars equipe={equipe} />}
        titre="Importez un premier projet"
        description={`${equipe.length > 1 ? `Votre équipe de ${equipe.length} agents travaille` : "Votre chef d'équipe travaille"} dans les dossiers de ce poste. Choisissez un dossier où Claude Code a déjà travaillé, ou n'importe quel autre.`}
        action={
          <Button onClick={modales.ouvrirImport}>
            <FolderPlus strokeWidth={1.75} />
            Importer un projet
          </Button>
        }
      />
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1080px] flex-col gap-8 px-8 pt-4 pb-8">
        <EnTetePage
          className="cascade-page"
          titre="Accueil"
          description="Reprenez un fil, ou ouvrez-en un nouveau avec le chef d'équipe."
          actions={<BoutonNouveauFil projets={projets} />}
        />
        <section
          aria-labelledby="titre-point-du-jour"
          className="cascade-page rounded-lg border border-bordure"
          style={{ '--rang': 1 } as CSSProperties}
        >
          <h2 id="titre-point-du-jour" className="px-4 pt-4 pb-2 text-sous-titre font-semibold">
            Point du jour
          </h2>
          <BlocPointDuJour />
        </section>
        {/* Les missions qui courent seulement : les finies sont dans le point du jour. Sans
          mission active, le bloc n'a rien à dire et s'efface. */}
        {actives.length > 0 && (
          <Section titre="Missions" rang={2}>
            <BlocMissions suivies={actives} />
          </Section>
        )}
        <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-8">
          <Section titre="Fils récents" rang={3}>
            <FilsRecents fils={filsRecents(fils).slice(0, 12)} projets={projets} />
          </Section>
          <Section titre="Projets" rang={4}>
            <ListeProjets projets={projets} fils={fils} />
          </Section>
        </div>
        <Section titre="Équipe" rang={5}>
          <GrilleEquipe equipe={equipe} />
        </Section>
      </div>
    </div>
  )
}

/** Un filet sous le titre suffit à séparer : seul le point du jour porte un cadre. */
function Section({
  titre,
  rang,
  children
}: {
  titre: string
  rang: number
  children: ReactNode
}): React.JSX.Element {
  return (
    <section
      aria-label={titre}
      className="cascade-page flex min-w-0 flex-col"
      style={{ '--rang': rang } as CSSProperties}
    >
      <h2 className="mb-2 border-b border-bordure pb-2 font-medium text-texte">{titre}</h2>
      {children}
    </section>
  )
}

/** Le fond de survol déborde de 8 px, pour que le contenu reste aligné sur le titre ; la liste
 *  reprend ces 8 px (`-mx-2 px-2`), sinon elle défilerait aussi de côté. */
const LIGNE =
  '-mx-2 flex items-center gap-3 rounded-md px-2 transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-vert'

function FilsRecents({ fils, projets }: { fils: Fil[]; projets: Projet[] }): React.JSX.Element {
  const { equipe, etats } = useMoteur()
  const maintenant = useMaintenant()

  if (fils.length === 0) {
    return (
      <p className="pt-1 text-texte-doux">
        Aucun fil pour l&apos;instant. Ouvrez le premier avec « Nouveau fil ».
      </p>
    )
  }

  return (
    // Six lignes visibles, les suivantes défilent dans le bloc.
    <ul className="-mx-2 max-h-[336px] overflow-y-auto px-2">
      {fils.map((fil) => {
        const agent = agentDuFil(equipe, fil)
        const etat = etatDe(etats, agent?.id)
        const projet = projets.find((candidat) => candidat.id === fil.projetId)
        return (
          <li key={fil.id}>
            <Link to={`/fil/${fil.id}`} draggable={false} className={cn(LIGNE, 'h-14')}>
              {agent && <AvatarAgent agent={agent} taille={32} />}
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium text-texte">{fil.titre}</span>
                <span className="mt-0.5 block truncate text-petite text-texte-doux">
                  {agent?.nom ?? 'Agent retiré'}
                  {projet && ` · ${projet.nom}`}
                </span>
              </span>
              {occupeDansLeFil(etat, fil.id) ? (
                <PastilleStatut ton={TON_ACTIVITE[etat.activite]} anime>
                  {LIBELLES_ACTIVITE[etat.activite]}
                </PastilleStatut>
              ) : (
                <span className="shrink-0 text-petite text-texte-pale">
                  {dateRelative(fil.modifieLe, maintenant)}
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** Un nouveau fil s'ouvre avec le chef d'équipe : directement s'il n'y a qu'un projet, sinon
 *  après le choix du projet. Parler à un autre agent reste possible, en second choix. */
function BoutonNouveauFil({ projets }: { projets: Projet[] }): React.JSX.Element {
  const modales = useModales()
  const ouvrirFilDuChef = useFilDuChef()

  if (projets.length === 1) {
    return (
      <Button onClick={() => ouvrirFilDuChef(projets[0].id)}>
        <MessageSquarePlus strokeWidth={1.75} />
        Nouveau fil
      </Button>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          <MessageSquarePlus strokeWidth={1.75} />
          Nouveau fil
          <ChevronDown strokeWidth={1.75} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[320px] overflow-y-auto">
        {projets.map((projet) => (
          <DropdownMenuItem key={projet.id} onSelect={() => ouvrirFilDuChef(projet.id)}>
            <FolderGit2 strokeWidth={1.75} />
            {projet.nom}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => modales.ouvrirNouveauFil()}>
          <Users strokeWidth={1.75} />
          Parler à un autre agent…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ListeProjets({ projets, fils }: { projets: Projet[]; fils: Fil[] }): React.JSX.Element {
  const modales = useModales()
  const ouvrirFilDuChef = useFilDuChef()
  return (
    <>
      <ul className="max-h-[336px] overflow-y-auto">
        {projets.map((projet) => {
          const nombre = fils.filter((fil) => fil.projetId === projet.id).length
          return (
            <li key={projet.id} className="flex h-14 items-center gap-3">
              <FolderGit2
                aria-hidden="true"
                className="size-4 shrink-0 text-texte-pale"
                strokeWidth={1.75}
              />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium text-texte">{projet.nom}</span>
                <span
                  className="mt-0.5 block truncate font-mono text-petite text-texte-pale"
                  title={projet.chemin}
                >
                  {projet.chemin}
                </span>
              </span>
              <span className="shrink-0 text-petite text-texte-pale">
                {compter(nombre, 'fil', 'fils')}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Nouveau fil avec le chef d'équipe dans ${projet.nom}`}
                onClick={() => ouvrirFilDuChef(projet.id)}
              >
                <Plus strokeWidth={1.75} />
              </Button>
            </li>
          )
        })}
      </ul>
      <div className="mt-1 -ml-3">
        <Button variant="ghost" size="sm" onClick={modales.ouvrirImport}>
          <FolderPlus strokeWidth={1.75} />
          Importer un projet
        </Button>
      </div>
    </>
  )
}

function GrilleEquipe({ equipe }: { equipe: Agent[] }): React.JSX.Element {
  const { etats } = useMoteur()
  return (
    <ul className="grid grid-cols-4 gap-x-4 gap-y-1">
      {equipe.map((agent) => {
        const etat = etatDe(etats, agent.id)
        return (
          <li key={agent.id} className="flex min-w-0 items-center gap-3 py-2">
            <AvatarAgent
              agent={agent}
              taille={32}
              activite={etat.activite === 'libre' ? undefined : etat.activite}
            />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-medium text-texte">{agent.nom}</span>
              <span className="mt-0.5 block truncate text-petite text-texte-doux">
                {etat.activite === 'libre'
                  ? agent.role
                  : (etat.detail ?? LIBELLES_ACTIVITE[etat.activite])}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function RangeeAvatars({ equipe }: { equipe: Agent[] }): React.JSX.Element {
  return (
    <div aria-hidden="true" className="mb-4 flex gap-2">
      {equipe.map((agent) => (
        <AvatarAgent key={agent.id} agent={agent} taille={32} />
      ))}
    </div>
  )
}
