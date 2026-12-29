import { Link } from 'react-router'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import type { TonStatut } from '@renderer/components/statuts'
import { dateComplete, useMaintenant } from '@renderer/lib/dates'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { dureeEcoulee, type EtatSuivi, type MissionSuivie } from './missions-en-cours'

const LIBELLES: Record<EtatSuivi, string> = {
  attend_accord: 'Attend un accord',
  en_cours: 'En cours',
  en_file: 'En file'
}

/** Mêmes couleurs que l'activité des agents : travail en vert, accord en ambre. */
const TONS: Record<EtatSuivi, TonStatut> = {
  attend_accord: 'attention',
  en_cours: 'succes',
  en_file: 'neutre'
}

const ANIMES: ReadonlySet<EtatSuivi> = new Set(['attend_accord', 'en_cours'])

const LIGNE =
  '-mx-2 flex h-12 items-center gap-3 rounded-md px-2 transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-vert'

/** Qui fait quoi : les missions qui courent (les finies sont dans le point du jour). Une ligne
 *  ouvre le fil de la mission. L'accueil ne montre pas le bloc quand aucune ne court. */
export function BlocMissions({ suivies }: { suivies: MissionSuivie[] }): React.JSX.Element {
  const { equipe, projets } = useMoteur()
  const maintenant = useMaintenant()

  return (
    // Cinq lignes visibles, les suivantes défilent dans le bloc.
    <ul className="-mx-2 max-h-[240px] overflow-y-auto px-2">
      {suivies.map(({ mission, etat, depuis }) => {
        const agent = agentParId(equipe, mission.agentId)
        const projet = projets.find((candidat) => candidat.id === mission.projetId)
        return (
          <li key={mission.id}>
            <Link
              to={`/fil/${mission.filId}`}
              draggable={false}
              className={LIGNE}
              title={mission.titre}
            >
              {agent && <AvatarAgent agent={agent} taille={24} />}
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
                className="w-[104px] shrink-0 text-right text-petite whitespace-nowrap text-texte-doux tabular-nums"
              >
                depuis {dureeEcoulee(depuis, maintenant)}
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
