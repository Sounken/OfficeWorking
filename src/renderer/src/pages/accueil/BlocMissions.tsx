import { Link } from 'react-router'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import type { TonStatut } from '@renderer/components/statuts'
import { dateComplete, dateRelative, useMaintenant } from '@renderer/lib/dates'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { dureeEcoulee, missionsSuivies, type EtatSuivi } from './missions-en-cours'

const LIBELLES: Record<EtatSuivi, string> = {
  attend_accord: 'Attend un accord',
  en_cours: 'En cours',
  en_file: 'En file',
  echouee: 'Échouée',
  livree: 'Livrée'
}

/** Mêmes couleurs que l'activité des agents : travail en vert, accord en ambre. */
const TONS: Record<EtatSuivi, TonStatut> = {
  attend_accord: 'attention',
  en_cours: 'succes',
  en_file: 'neutre',
  echouee: 'danger',
  livree: 'information'
}

const ANIMES: ReadonlySet<EtatSuivi> = new Set(['attend_accord', 'en_cours'])

const LIGNE =
  'flex h-12 items-center gap-3 px-5 transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-vert'

/** Qui fait quoi : les missions qui courent, puis celles finies dans la journée. Une ligne
 *  ouvre le fil de la mission. */
export function BlocMissions(): React.JSX.Element {
  const { missions, accords, etats, equipe, projets } = useMoteur()
  const maintenant = useMaintenant()
  const suivies = missionsSuivies(missions, accords, etats, maintenant)

  if (suivies.length === 0) {
    return (
      <p className="px-5 pt-1 pb-4 text-texte-doux">
        Aucune mission en cours. Le chef d&apos;équipe en confie quand vous lui demandez un travail.
      </p>
    )
  }

  return (
    // Cinq lignes visibles, les suivantes défilent dans le bloc.
    <ul className="max-h-[248px] overflow-y-auto pb-2">
      {suivies.map(({ mission, etat, depuis }) => {
        const agent = agentParId(equipe, mission.agentId)
        const projet = projets.find((candidat) => candidat.id === mission.projetId)
        const termine = etat === 'livree' || etat === 'echouee'
        return (
          <li key={mission.id}>
            <Link
              to={`/fil/${mission.filId}`}
              draggable={false}
              className={LIGNE}
              title={mission.titre}
            >
              {agent && <AvatarAgent agent={agent} taille={26} />}
              <span className="w-16 shrink-0 truncate font-medium text-texte">
                {agent?.nom ?? 'Agent retiré'}
              </span>
              <span className="min-w-0 flex-1 truncate text-texte">{mission.titre}</span>
              {projet && (
                <span className="max-w-[160px] shrink-0 truncate text-petite text-texte-pale">
                  {projet.nom}
                </span>
              )}
              <time
                dateTime={depuis}
                title={dateComplete(depuis)}
                className={cn(
                  'w-[104px] shrink-0 text-right text-petite whitespace-nowrap tabular-nums',
                  termine ? 'text-texte-pale' : 'text-texte-doux'
                )}
              >
                {termine
                  ? dateRelative(depuis, maintenant)
                  : `depuis ${dureeEcoulee(depuis, maintenant)}`}
              </time>
              <PastilleStatut ton={TONS[etat]} anime={ANIMES.has(etat)} className="w-[132px]">
                {LIBELLES[etat]}
              </PastilleStatut>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
