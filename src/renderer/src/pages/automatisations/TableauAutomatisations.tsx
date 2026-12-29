import type { CSSProperties } from 'react'
import { Ellipsis, History, Pause, Pencil, Play, RotateCcw, Trash2 } from 'lucide-react'
import { PROJET_TRANSVERSE_ID, type AutomatisationSuivie } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { dateComplete, echeance, horodatage, useMaintenant } from '@renderer/lib/dates'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { mesuresDe, phraseHoraire } from './phrases'
import { LienDuFil, PastillePassage } from './ResumePassage'

const ENTETE =
  'h-9 px-4 text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase shadow-[inset_0_-1px_0_var(--bordure-ligne)]'
const CELLULE = 'border-b border-bordure-ligne px-4 py-3 align-top group-last:border-b-0'

export interface ActionsLigne {
  lancer(automatisation: AutomatisationSuivie): void
  mettreEnPause(automatisation: AutomatisationSuivie): void
  reprendre(automatisation: AutomatisationSuivie): void
  modifier(automatisation: AutomatisationSuivie): void
  historique(automatisation: AutomatisationSuivie): void
  supprimer(automatisation: AutomatisationSuivie): void
}

export function TableauAutomatisations({
  automatisations,
  actions
}: {
  automatisations: AutomatisationSuivie[]
  actions: ActionsLigne
}): React.JSX.Element {
  const maintenant = useMaintenant()
  return (
    <section
      aria-label="Automatisations"
      className="cascade-page overflow-hidden rounded-lg border border-bordure bg-surface"
      style={{ '--rang': 2 } as CSSProperties}
    >
      <table className="w-full table-fixed border-separate border-spacing-0 text-left">
        <colgroup>
          <col />
          <col className="w-[21%]" />
          <col className="w-[21%]" />
          <col className="w-[25%]" />
          <col className="w-[96px]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={ENTETE}>
              Automatisation
            </th>
            <th scope="col" className={ENTETE}>
              Horaire
            </th>
            <th scope="col" className={ENTETE}>
              Prochain passage
            </th>
            <th scope="col" className={ENTETE}>
              Dernier passage
            </th>
            <th scope="col" className={ENTETE}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {automatisations.map((automatisation) => (
            <Ligne
              key={automatisation.id}
              automatisation={automatisation}
              actions={actions}
              maintenant={maintenant}
            />
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Ligne({
  automatisation,
  actions,
  maintenant
}: {
  automatisation: AutomatisationSuivie
  actions: ActionsLigne
  maintenant: number
}): React.JSX.Element {
  const { equipe, projets } = useMoteur()
  const { nom, projetId, agentId, horaire, active, raisonPause, prochainLe, dernier } =
    automatisation
  const agent = agentParId(equipe, agentId)
  const projet =
    projetId === PROJET_TRANSVERSE_ID
      ? 'Tous les projets'
      : (projets.find((candidat) => candidat.id === projetId)?.nom ?? 'Projet retiré')
  const enRoute = dernier?.etat === 'en_cours' || dernier?.etat === 'en_attente'

  return (
    <tr className="group">
      <td className={CELLULE}>
        <span className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="mt-0.5">
            <AvatarAgent agent={agent ?? { nom: 'Agent retiré', teinte: 'ardoise' }} taille={28} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-libelle font-medium text-texte" title={nom}>
              {nom}
            </span>
            <span className="block truncate text-petite text-texte-doux">
              {projet} · {agent?.nom ?? 'Agent retiré'}
              {automatisation.peutModifier && ' · peut modifier'}
            </span>
          </span>
        </span>
      </td>
      <td className={`${CELLULE} text-libelle text-texte`}>{phraseHoraire(horaire)}</td>
      <td className={CELLULE}>
        {active ? (
          <PastilleStatut ton="succes">Active</PastilleStatut>
        ) : (
          <PastilleStatut ton={raisonPause ? 'attention' : 'neutre'}>En pause</PastilleStatut>
        )}
        {prochainLe && (
          <time
            dateTime={prochainLe}
            title={dateComplete(prochainLe)}
            className="mt-1 block text-petite text-texte-doux tabular-nums first-letter:uppercase"
          >
            {echeance(prochainLe, maintenant)}
          </time>
        )}
        {raisonPause && <p className="mt-1 text-petite text-texte-doux">{raisonPause}</p>}
      </td>
      <td className={CELLULE}>
        {dernier ? (
          <>
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <PastillePassage passage={dernier} />
              <LienDuFil passage={dernier} />
            </span>
            <p className="mt-1 text-petite text-texte-doux tabular-nums">
              <time dateTime={dernier.prevuLe} title={dateComplete(dernier.prevuLe)}>
                {horodatage(dernier.prevuLe, maintenant)}
              </time>
              {mesuresDe(dernier) && ` · ${mesuresDe(dernier)}`}
            </p>
            {dernier.raison && (
              <p className="line-clamp-2 text-petite text-texte-doux" title={dernier.raison}>
                {dernier.raison}
              </p>
            )}
          </>
        ) : (
          <span className="text-libelle text-texte-doux">Aucun pour l&apos;instant</span>
        )}
      </td>
      <td className={`${CELLULE} pr-3`}>
        <span className="flex items-center justify-end gap-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={enRoute}
            aria-label={`Lancer « ${nom} » maintenant`}
            title={enRoute ? 'Un passage est déjà en route' : 'Lancer maintenant'}
            onClick={() => actions.lancer(automatisation)}
          >
            <Play strokeWidth={1.75} />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions de « ${nom} »`}>
                <Ellipsis strokeWidth={1.75} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => actions.modifier(automatisation)}>
                <Pencil strokeWidth={1.75} />
                Modifier
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => actions.historique(automatisation)}>
                <History strokeWidth={1.75} />
                Voir les passages
              </DropdownMenuItem>
              {active ? (
                <DropdownMenuItem onSelect={() => actions.mettreEnPause(automatisation)}>
                  <Pause strokeWidth={1.75} />
                  Mettre en pause
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => actions.reprendre(automatisation)}>
                  <RotateCcw strokeWidth={1.75} />
                  Reprendre
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => actions.supprimer(automatisation)}
              >
                <Trash2 strokeWidth={1.75} />
                Supprimer
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </td>
    </tr>
  )
}
