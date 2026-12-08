import type { DureesMoyennes, SyntheseEfficacite } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { compter, formaterDuree } from '@renderer/lib/format'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { Carte, ContenuLecture, Squelette, ValeurForte } from './Carte'
import type { Lecture } from './lecture'

const ENTETE = 'sticky top-0 z-10 bg-surface py-1.5 font-semibold'
const CELLULE = 'border-t border-bordure-ligne'

/** « 12 min », ou un tiret quand il n'y a rien à moyenner. */
function moyenne(durees: DureesMoyennes): string {
  return durees.nombre === 0 ? '—' : formaterDuree(durees.moyenneMs)
}

/** Le temps des tours et des missions sur sept jours, et ce qui a fait attendre. */
export function BlocEfficacite({
  lecture,
  rang
}: {
  lecture: Lecture<SyntheseEfficacite>
  rang: number
}): React.JSX.Element {
  return (
    <Carte titre="Efficacité" rang={rang} aside="7 derniers jours">
      <ContenuLecture
        lecture={lecture}
        objet="Les durées"
        squelette={
          <div className="space-y-4 pt-1">
            <div className="flex gap-10">
              <Squelette className="h-[52px] w-28" />
              <Squelette className="h-[52px] w-28" />
              <Squelette className="h-[52px] w-28" />
              <Squelette className="h-[52px] w-28" />
            </div>
            <Squelette className="h-32 w-full" />
          </div>
        }
      >
        {(synthese) => <ContenuEfficacite synthese={synthese} />}
      </ContenuLecture>
    </Carte>
  )
}

function ContenuEfficacite({ synthese }: { synthese: SyntheseEfficacite }): React.JSX.Element {
  const { equipe } = useMoteur()
  const vide = synthese.tours.nombre === 0 && synthese.missions.nombre === 0

  if (vide) {
    return (
      <p className="px-5 pb-4 text-libelle text-pretty text-texte-doux">
        Aucun tour mesuré ces sept derniers jours. Les durées se comptent à la fin de chaque tour et
        de chaque mission.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 px-5 @4xl:grid-cols-4">
        <ValeurForte
          libelle="Tour moyen"
          valeur={moyenne(synthese.tours)}
          unite={compter(synthese.tours.nombre, 'tour', 'tours')}
        />
        <ValeurForte
          libelle="Mission moyenne"
          valeur={moyenne(synthese.missions)}
          unite={compter(synthese.missions.nombre, 'mission', 'missions')}
        />
        <ValeurForte
          libelle="Attente d’accord"
          valeur={formaterDuree(synthese.attenteAccordMs)}
          unite="en tout"
        />
        <ValeurForte
          libelle="En file"
          valeur={formaterDuree(synthese.attenteFileMs)}
          unite="en tout"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 px-5 @4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="barre-fine max-h-[252px] overflow-y-auto">
          <table className="w-full table-fixed border-separate border-spacing-0 tabular-nums">
            <caption className="sr-only">Durées moyennes par agent</caption>
            <thead>
              <tr className="text-entete tracking-[0.06em] text-texte-pale uppercase">
                <th scope="col" className={`${ENTETE} text-left`}>
                  Agent
                </th>
                <th scope="col" className={`${ENTETE} w-[88px] text-right`}>
                  Tour
                </th>
                <th scope="col" className={`${ENTETE} w-[88px] text-right`}>
                  Mission
                </th>
                <th
                  scope="col"
                  className={`${ENTETE} w-[88px] text-right`}
                  title="Attente d’accord et en file"
                >
                  Attente
                </th>
              </tr>
            </thead>
            <tbody>
              {synthese.parAgent.map((ligne) => {
                const agent = agentParId(equipe, ligne.agentId)
                const attente = ligne.attenteAccordMs + ligne.attenteFileMs
                return (
                  <tr key={ligne.agentId}>
                    <th scope="row" className={`${CELLULE} h-10 pr-3 text-left font-normal`}>
                      <span className="flex items-center gap-2.5">
                        {agent && <AvatarAgent agent={agent} taille={22} />}
                        <span
                          className="truncate font-medium text-texte"
                          title={agent?.nom ?? ligne.agentId}
                        >
                          {agent?.nom ?? ligne.agentId}
                        </span>
                      </span>
                    </th>
                    <td className={`${CELLULE} text-right text-libelle text-texte`}>
                      {moyenne(ligne.tours)}
                      <span className="block text-petite text-texte-pale">
                        {compter(ligne.tours.nombre, 'tour', 'tours')}
                      </span>
                    </td>
                    <td className={`${CELLULE} text-right text-libelle text-texte`}>
                      {moyenne(ligne.missions)}
                      <span className="block text-petite text-texte-pale">
                        {compter(ligne.missions.nombre, 'mission', 'missions')}
                      </span>
                    </td>
                    <td
                      className={`${CELLULE} text-right text-libelle ${attente > 0 ? 'text-attention-texte' : 'text-texte-pale'}`}
                      title={`Accord : ${formaterDuree(ligne.attenteAccordMs)} · En file : ${formaterDuree(ligne.attenteFileMs)}`}
                    >
                      {attente > 0 ? formaterDuree(attente) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="min-w-0">
          <h3 className="py-1.5 text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase">
            Missions les plus longues
          </h3>
          {synthese.missionsLongues.length === 0 ? (
            <p className="border-t border-bordure-ligne pt-2 text-petite text-texte-doux">
              Aucune mission terminée ces sept derniers jours.
            </p>
          ) : (
            <ol className="tabular-nums">
              {synthese.missionsLongues.map((mission) => {
                const agent = agentParId(equipe, mission.agentId)
                return (
                  // Le titre dit de quelle mission il s'agit : il passe sur deux lignes avant
                  // d'être coupé, et l'infobulle le donne en entier.
                  <li
                    key={mission.missionId}
                    className="flex min-h-10 items-center gap-2.5 border-t border-bordure-ligne py-1.5"
                  >
                    {agent && <AvatarAgent agent={agent} taille={22} />}
                    <span className="min-w-0 flex-1 leading-tight">
                      <span
                        className="line-clamp-2 text-libelle text-pretty text-texte"
                        title={mission.titre}
                      >
                        {mission.titre}
                      </span>
                      <span className="mt-0.5 block text-petite text-pretty text-texte-pale">
                        {agent?.nom ?? mission.agentId}
                        {mission.attenteAccordMs > 0 &&
                          ` · dont ${formaterDuree(mission.attenteAccordMs)} d’attente d’accord`}
                      </span>
                    </span>
                    {mission.etat === 'echouee' && (
                      <PastilleStatut ton="danger">Échec</PastilleStatut>
                    )}
                    <span className="shrink-0 text-libelle font-medium text-texte">
                      {formaterDuree(mission.dureeMs)}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}
