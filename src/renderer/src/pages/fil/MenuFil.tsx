import { useState } from 'react'
import { Link } from 'react-router'
import {
  Armchair,
  Code2,
  ExternalLink,
  GitBranch,
  GitPullRequestArrow,
  List,
  SquareTerminal,
  type LucideIcon
} from 'lucide-react'
import type { CopieDuProjet, Fil, Projet } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { DeltaLignes } from '@renderer/components/DeltaLignes'
import { Popover, PopoverContent, PopoverTrigger } from '@renderer/components/ui/popover'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId, missionsDuFil } from '@renderer/moteur/selecteurs'
import { actionsPanneau } from '@renderer/panneau/etat-panneau'

const LIGNE =
  'flex h-8 w-full min-w-0 items-center gap-2.5 rounded-md px-2 text-left text-libelle text-texte transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:outline-vert'
/** Missions montrées d'abord, les plus récentes ; un bouton montre les autres. */
const MISSIONS_MONTREES = 5

function Groupe({
  titre,
  children
}: {
  titre: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section aria-label={titre} className="not-first:mt-2">
      <h2 className="px-2 pt-1 pb-1 text-petite font-medium text-texte-pale">{titre}</h2>
      {children}
    </section>
  )
}

function Icone({ de: Dessin }: { de: LucideIcon }): React.JSX.Element {
  return (
    <Dessin aria-hidden="true" className="size-4 shrink-0 text-texte-doux" strokeWidth={1.75} />
  )
}

type Lecture =
  | { etat: 'en_cours' }
  | { etat: 'pret'; copies: CopieDuProjet[] }
  | { etat: 'erreur'; message: string }

/** Le menu d'un fil, comme celui de Raycast Agents : le panneau du projet, ses branches et leurs
 *  changements, les PR à ouvrir, et les missions parties du fil. Git n'est lu qu'à l'ouverture. */
export function MenuFil({
  fil,
  projet
}: {
  fil: Fil
  projet: Projet | undefined
}): React.JSX.Element {
  const { missions, equipe } = useMoteur()
  const [ouvert, setOuvert] = useState(false)
  const [toutesLesMissions, setToutesLesMissions] = useState(false)
  const [lecture, setLecture] = useState<Lecture>({ etat: 'en_cours' })

  function basculer(valeur: boolean): void {
    setOuvert(valeur)
    if (!valeur) return
    setToutesLesMissions(false)
    window.bureau.changements.copies(fil.projetId).then(
      (copies) => setLecture({ etat: 'pret', copies }),
      (erreur: unknown) => setLecture({ etat: 'erreur', message: messageErreur(erreur) })
    )
  }
  /** Ferme le menu, puis agit : le panneau s'ouvre sans que le menu le couvre. */
  const puis = (action: () => void) => (): void => {
    setOuvert(false)
    action()
  }

  const copies = lecture.etat === 'pret' ? lecture.copies : []
  const aOuvrir = copies.filter((copie) => copie.liens?.poussee)
  const parties = missionsDuFil(missions, fil.id).reverse()
  const montrees = toutesLesMissions ? parties : parties.slice(0, MISSIONS_MONTREES)

  return (
    <Popover open={ouvert} onOpenChange={basculer}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Branches, changements et missions du fil"
          title="Branches, changements et missions du fil"
          className="inline-flex size-7 items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert data-[state=open]:bg-fond-survol data-[state=open]:text-texte"
        >
          <List aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[70vh] w-[340px] overflow-y-auto p-1.5">
        <Groupe titre={projet ? `Sur ${projet.nom}` : 'Projet'}>
          {lecture.etat === 'en_cours' && (
            <p className="px-2 py-1.5 text-petite text-texte-pale">Lecture des branches…</p>
          )}
          {lecture.etat === 'erreur' && (
            <p role="alert" className="px-2 py-1.5 text-petite text-danger-texte">
              {lecture.message}
            </p>
          )}
          {copies.map((copie) => (
            <button
              key={copie.dossier}
              type="button"
              onClick={puis(() =>
                actionsPanneau.montrerCopie(copie.principale ? null : copie.dossier)
              )}
              title={copie.dossier}
              className={LIGNE}
            >
              <Icone de={GitBranch} />
              <span className="min-w-0 flex-1 truncate">{copie.branche ?? 'Copie détachée'}</span>
              {copie.illisible ? (
                <span className="shrink-0 text-petite text-attention-texte">illisible</span>
              ) : (
                <DeltaLignes ajouts={copie.ajouts} suppressions={copie.suppressions} />
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={puis(() => actionsPanneau.montrer('changes'))}
            className={LIGNE}
          >
            <Icone de={Code2} />
            Changes
          </button>
          <button
            type="button"
            onClick={puis(() => actionsPanneau.montrer('terminal'))}
            className={LIGNE}
          >
            <Icone de={SquareTerminal} />
            Terminal
          </button>
          <button
            type="button"
            onClick={puis(() => actionsPanneau.montrer('bureau'))}
            className={LIGNE}
          >
            <Icone de={Armchair} />
            Bureau
          </button>
        </Groupe>
        {aOuvrir.length > 0 && (
          <Groupe titre="Comparer ou ouvrir une PR">
            {aOuvrir.map((copie) => (
              <a
                key={copie.dossier}
                href={copie.liens?.comparaison}
                target="_blank"
                rel="noreferrer"
                className={LIGNE}
              >
                <Icone de={GitPullRequestArrow} />
                <span className="min-w-0 flex-1 truncate">{copie.branche}</span>
                <ExternalLink
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-texte-pale"
                  strokeWidth={1.75}
                />
              </a>
            ))}
          </Groupe>
        )}
        {parties.length > 0 && (
          <Groupe titre="Missions">
            {montrees.map((mission) => {
              const agent = agentParId(equipe, mission.agentId)
              return (
                <Link
                  key={mission.id}
                  to={`/fil/${mission.filId}`}
                  onClick={() => setOuvert(false)}
                  className={LIGNE}
                >
                  {agent && <AvatarAgent agent={agent} taille={16} />}
                  <span className="min-w-0 flex-1 truncate">{mission.titre}</span>
                </Link>
              )
            })}
            {montrees.length < parties.length && (
              <button
                type="button"
                onClick={() => setToutesLesMissions(true)}
                className={cn(LIGNE, 'text-texte-doux')}
              >
                Voir les {parties.length} missions
              </button>
            )}
          </Groupe>
        )}
      </PopoverContent>
    </Popover>
  )
}
