import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Archive, ArchiveRestore, ListChecks, MessageSquareShare } from 'lucide-react'
import type { MissionDuPoint, PointDuJour } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { FichiersTouches } from '@renderer/components/FichiersTouches'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { Button } from '@renderer/components/ui/button'
import { useFilDuChef } from '@renderer/coquille/useFilDuChef'
import { dateComplete, dateRelative, useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { compter, formaterCout } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import {
  amorceChef,
  pointsASuivre,
  pointVide,
  repartirPoints,
  type PointASuivre
} from './point-du-jour'

type Lecture =
  | { etat: 'chargement' }
  | { etat: 'erreur'; message: string }
  | { etat: 'pret'; point: PointDuJour }

const SOUS_TITRE = 'mb-1 text-petite font-medium text-texte-doux'
const LIGNE =
  'flex min-h-9 items-center gap-2.5 rounded-md px-2 -mx-2 transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-vert'

/** Ce qui s'est passé depuis hier : missions finies, ce qu'elles laissent à trancher ou à
 *  vérifier, questionnaires sans réponse, dépense de la veille. Relu quand une mission change ou
 *  qu'un tour est compté. */
export function BlocPointDuJour(): React.JSX.Element {
  const { missions, versionConsommation } = useMoteur()
  const [lecture, setLecture] = useState<Lecture>({ etat: 'chargement' })
  const finies = missions.filter((mission) => mission.etat !== 'en_cours').length

  useEffect(() => {
    let actif = true
    window.bureau.tableauDeBord
      .pointDuJour()
      .then((point) => actif && setLecture({ etat: 'pret', point }))
      .catch(
        (erreur: unknown) => actif && setLecture({ etat: 'erreur', message: messageErreur(erreur) })
      )
    return () => {
      actif = false
    }
  }, [finies, versionConsommation])

  if (lecture.etat === 'chargement') {
    return <div aria-hidden="true" className="mx-5 mb-4 h-5 w-64 rounded-sm bg-fond-page" />
  }
  if (lecture.etat === 'erreur') {
    return (
      <p role="alert" className="px-5 pb-4 text-danger-texte">
        Le point du jour n&apos;a pas pu être lu : {lecture.message}
      </p>
    )
  }
  if (pointVide(lecture.point)) {
    return <p className="px-5 pb-4 text-texte-doux">Rien de neuf depuis hier.</p>
  }
  const { point } = lecture
  return (
    <ContenuPoint
      point={point}
      onClasses={(pointsClasses) =>
        setLecture({ etat: 'pret', point: { ...point, pointsClasses } })
      }
    />
  )
}

function ContenuPoint({
  point,
  onClasses
}: {
  point: PointDuJour
  onClasses: (cles: string[]) => void
}): React.JSX.Element {
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-x-8 gap-y-4 px-5 pb-4">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label="Missions finies depuis hier">
            <h3 className={SOUS_TITRE}>Missions finies</h3>
            {point.missionsFinies.length === 0 ? (
              <p className="text-libelle text-texte-pale">Aucune mission finie depuis hier.</p>
            ) : (
              // Le fond de survol des lignes déborde de 8 px : la marge le contient, sinon le
              // défilement vertical fait aussi paraître une barre horizontale.
              <ul className="-mx-2 max-h-[240px] overflow-y-auto px-2">
                {point.missionsFinies.map((mission) => (
                  <LigneMission key={mission.missionId} mission={mission} />
                ))}
              </ul>
            )}
          </section>
          {point.questionnairesSansReponse.length > 0 && <Questionnaires point={point} />}
        </div>
        <PointsASuivre point={point} onClasses={onClasses} />
      </div>
      <p className="border-t border-bordure-ligne px-5 py-2 text-petite text-texte-doux">
        Dépense d&apos;hier :{' '}
        <span className="font-medium text-texte tabular-nums">
          {formaterCout(point.coutHierUsd)}
        </span>{' '}
        <span className="text-texte-pale">(estimée au tarif de l&apos;API)</span>
      </p>
    </>
  )
}

const ETATS_FIN: Record<
  MissionDuPoint['etat'],
  { ton: 'information' | 'danger' | 'attention'; libelle: string }
> = {
  livree: { ton: 'information', libelle: 'Livrée' },
  echouee: { ton: 'danger', libelle: 'Échouée' },
  interrompue: { ton: 'attention', libelle: 'Interrompue' }
}

function LigneMission({ mission }: { mission: MissionDuPoint }): React.JSX.Element {
  const { equipe, missions } = useMoteur()
  const maintenant = useMaintenant()
  const agent = agentParId(equipe, mission.agentId)
  const complete = missions.find((candidate) => candidate.id === mission.missionId)
  // Le titre a la ligne du haut pour lui seul : le prénom, l'état et l'heure, plus courts et
  // de longueur connue, passent dessous, comme dans les fils récents.
  const contenu = (
    <>
      {agent && <AvatarAgent agent={agent} taille={22} />}
      <span className="min-w-0 flex-1 py-1 leading-tight">
        <span className="block truncate text-texte">{mission.titre}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-petite text-texte-doux">
          <span className="min-w-0 truncate">{agent?.nom ?? 'Agent retiré'}</span>
          {mission.etat !== 'livree' && (
            <PastilleStatut ton={ETATS_FIN[mission.etat].ton} className="py-0 leading-4">
              {ETATS_FIN[mission.etat].libelle}
            </PastilleStatut>
          )}
          <span aria-hidden="true" className="text-texte-pale">
            ·
          </span>
          <time
            dateTime={mission.fin}
            title={dateComplete(mission.fin)}
            className="shrink-0 whitespace-nowrap text-texte-pale tabular-nums"
          >
            {dateRelative(mission.fin, maintenant)}
          </time>
        </span>
      </span>
    </>
  )

  return (
    <li>
      {complete ? (
        <Link
          to={`/fil/${complete.filId}`}
          draggable={false}
          className={LIGNE}
          title={mission.titre}
        >
          {contenu}
        </Link>
      ) : (
        <div className={cn(LIGNE, 'hover:bg-transparent')}>{contenu}</div>
      )}
      {complete?.fichiersTouches && (
        <FichiersTouches resume={complete.fichiersTouches} className="mb-1 pl-8" />
      )}
    </li>
  )
}

/** Ce que les comptes rendus laissent à trancher ou à vérifier. Chaque point se confie au chef
 *  d'équipe (son fil s'ouvre avec la saisie amorcée) ou se classe : le moteur s'en souvient, le
 *  point ne revient plus. Les points classés se rouvrent d'un lien, pour les déclasser. */
function PointsASuivre({
  point,
  onClasses
}: {
  point: PointDuJour
  onClasses: (cles: string[]) => void
}): React.JSX.Element {
  const { aSuivre, classes } = repartirPoints(
    pointsASuivre(point.missionsFinies),
    point.pointsClasses
  )
  const [classesVisibles, setClassesVisibles] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  function changer(appel: Promise<string[]>): void {
    appel.then(
      (cles) => {
        setErreur(null)
        onClasses(cles)
      },
      (e: unknown) => setErreur(messageErreur(e))
    )
  }

  const montrerClasses = classesVisibles && classes.length > 0

  return (
    <section aria-label="À trancher et à vérifier">
      <h3 className={SOUS_TITRE}>À trancher, à vérifier</h3>
      {aSuivre.length === 0 ? (
        <p className="text-libelle text-texte-pale">Rien de laissé en suspens.</p>
      ) : (
        <ul className="flex max-h-[240px] flex-col gap-2.5 overflow-y-auto">
          {aSuivre.map((element) => (
            <ElementASuivre
              key={element.cle}
              element={element}
              onClasser={() => changer(window.bureau.tableauDeBord.classerPoint(element.cle))}
            />
          ))}
        </ul>
      )}
      {erreur && (
        <p role="alert" className="mt-1.5 text-petite text-danger-texte">
          Le classement n&apos;a pas pu être enregistré : {erreur}
        </p>
      )}
      {classes.length > 0 && (
        <button
          type="button"
          aria-expanded={montrerClasses}
          onClick={() => setClassesVisibles((visibles) => !visibles)}
          className="mt-2 rounded-sm text-petite text-texte-doux underline-offset-2 hover:text-texte hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
        >
          {montrerClasses ? 'Masquer' : 'Voir'} les points classés ({classes.length})
        </button>
      )}
      {montrerClasses && (
        <ul className="mt-1.5 flex max-h-[160px] flex-col gap-2 overflow-y-auto">
          {classes.map((element) => (
            <ElementASuivre
              key={element.cle}
              element={element}
              onDeclasser={() => changer(window.bureau.tableauDeBord.declasserPoint(element.cle))}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function ElementASuivre({
  element,
  onClasser,
  onDeclasser
}: {
  element: PointASuivre
  /** Présent pour un point à suivre : « Confier au chef » et « Classer ». */
  onClasser?: () => void
  /** Présent pour un point classé : « Déclasser ». */
  onDeclasser?: () => void
}): React.JSX.Element {
  const { equipe } = useMoteur()
  const ouvrirFilDuChef = useFilDuChef()
  const nom = agentParId(equipe, element.mission.agentId)?.nom ?? 'Agent retiré'
  const classe = onDeclasser !== undefined
  return (
    <li className={cn('text-libelle leading-snug text-texte', classe && 'text-texte-doux')}>
      <PastilleStatut
        ton={element.sorte === 'aDecider' ? 'attention' : 'information'}
        className="mr-1.5 align-[1px]"
      >
        {element.sorte === 'aDecider' ? 'À décider' : 'Non vérifié'}
      </PastilleStatut>
      {element.texte}
      <span className="text-petite text-texte-pale">
        {' '}
        — {nom}, {element.mission.titre}
      </span>
      <span className="mt-1 flex gap-1">
        {onClasser && (
          <>
            <Button
              variant="outline"
              size="xs"
              onClick={() =>
                void ouvrirFilDuChef(element.mission.projetId, {
                  amorce: amorceChef(element, nom)
                })
              }
            >
              <MessageSquareShare strokeWidth={1.75} />
              Confier au chef
            </Button>
            <Button variant="ghost" size="xs" onClick={onClasser}>
              <Archive strokeWidth={1.75} />
              Classer
            </Button>
          </>
        )}
        {onDeclasser && (
          <Button variant="ghost" size="xs" onClick={onDeclasser}>
            <ArchiveRestore strokeWidth={1.75} />
            Déclasser
          </Button>
        )}
      </span>
    </li>
  )
}

function Questionnaires({ point }: { point: PointDuJour }): React.JSX.Element {
  const { fils, projets } = useMoteur()
  const maintenant = useMaintenant()
  return (
    <section aria-label="Questionnaires sans réponse">
      <h3 className={SOUS_TITRE}>Questionnaires sans réponse</h3>
      <ul>
        {point.questionnairesSansReponse.map((questionnaire) => {
          const fil = fils.find((candidat) => candidat.id === questionnaire.filId)
          const projet = projets.find((candidat) => candidat.id === questionnaire.projetId)
          return (
            <li key={questionnaire.messageId}>
              <Link to={`/fil/${questionnaire.filId}`} draggable={false} className={LIGNE}>
                <ListChecks
                  aria-hidden="true"
                  className="size-4 shrink-0 text-attention-texte"
                  strokeWidth={1.75}
                />
                <span className="min-w-0 flex-1 truncate text-texte">
                  {fil?.titre ?? 'Fil du chef d’équipe'}
                  {projet && <span className="text-texte-pale"> · {projet.nom}</span>}
                </span>
                <span className="shrink-0 text-petite text-texte-doux">
                  {compter(questionnaire.nombreQuestions, 'question', 'questions')}
                </span>
                <time
                  dateTime={questionnaire.date}
                  title={dateComplete(questionnaire.date)}
                  className="shrink-0 text-petite text-texte-pale tabular-nums"
                >
                  {dateRelative(questionnaire.date, maintenant)}
                </time>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
