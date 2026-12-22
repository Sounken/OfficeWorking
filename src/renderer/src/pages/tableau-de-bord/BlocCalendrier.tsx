import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import type { CalendrierContributions, NiveauContribution } from '@shared/contrat'
import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import {
  caseVisee,
  dateEnToutesLettres,
  detailDuJour,
  enSemaines,
  etiquettesDesMois,
  libelleDeCase,
  totalDesContributions
} from './calendrier'
import { Carte, ContenuLecture, Squelette } from './Carte'
import type { Lecture } from './lecture'

/** Teinte de chaque niveau : une seule teinte, du plus pâle au plus soutenu. Le vide reprend le
 *  gris des pastilles neutres ; les niveaux 1 et 2 mêlent l'anis à la surface, le 3 est l'anis,
 *  le 4 le vert de la clinique. En clair, le vert est plus foncé que l'anis ; en sombre (Gruvbox),
 *  plus clair : dans les deux thèmes, plus c'est marqué, plus la case se détache du fond. */
const TEINTES: Record<NiveauContribution, string> = {
  0: 'var(--neutre-fond)',
  1: 'color-mix(in oklab, var(--anis) 35%, var(--surface))',
  2: 'color-mix(in oklab, var(--anis) 65%, var(--surface))',
  3: 'var(--anis)',
  4: 'var(--vert)'
}
const NIVEAUX: NiveauContribution[] = [0, 1, 2, 3, 4]

/** Jours nommés à gauche, sur leur ligne (lundi en haut). */
const JOURS_NOMMES = [
  { ligne: 0, libelle: 'lun.' },
  { ligne: 2, libelle: 'mer.' },
  { ligne: 4, libelle: 'ven.' }
]

/** Commits des projets importés et tours d'agents, jour par jour, sur un an. */
export function BlocCalendrier({
  lecture,
  rang
}: {
  lecture: Lecture<CalendrierContributions>
  rang: number
}): React.JSX.Element {
  const donnees = lecture.donnees
  return (
    <Carte
      titre="Contributions"
      rang={rang}
      aside={
        donnees &&
        `${compter(donnees.totalCommits, 'commit', 'commits')} · ${compter(donnees.totalTours, 'tour d’agent', 'tours d’agents')}`
      }
    >
      <ContenuLecture
        lecture={lecture}
        objet="Le calendrier des contributions"
        squelette={<Squelette className="h-[150px] w-full" />}
      >
        {(calendrier) => <Calendrier calendrier={calendrier} />}
      </ContenuLecture>
    </Carte>
  )
}

/** Case survolée ou choisie au clavier, avec la place de son info-bulle dans le cadre. */
interface CaseLue {
  rang: number
  x: number
  haut: number
  bas: number
}

function Calendrier({ calendrier }: { calendrier: CalendrierContributions }): React.JSX.Element {
  const { jours } = calendrier
  const dernier = jours.length - 1
  const semaines = enSemaines(jours)
  const etiquettes = etiquettesDesMois(semaines.map((semaine) => semaine[0].jour))
  const total = calendrier.totalCommits + calendrier.totalTours

  // Case qui reçoit le focus en entrant dans la grille (aujourd'hui par défaut), case lue.
  const [choisi, setChoisi] = useState(dernier)
  const [lue, setLue] = useState<CaseLue | null>(null)
  const boutons = useRef<(HTMLButtonElement | null)[]>([])
  const defilement = useRef<HTMLDivElement>(null)

  // Fenêtre étroite : la grille défile, et s'ouvre sur les semaines les plus récentes.
  useEffect(() => {
    const cadre = defilement.current
    if (cadre) cadre.scrollLeft = cadre.scrollWidth
  }, [])

  function lire(rang: number, bouton: HTMLButtonElement): void {
    setLue({
      rang,
      x: bouton.offsetLeft + bouton.offsetWidth / 2,
      haut: bouton.offsetTop,
      bas: bouton.offsetTop + bouton.offsetHeight
    })
  }

  function deplacer(evenement: KeyboardEvent, rang: number): void {
    const cible = caseVisee(evenement.key, rang, jours.length)
    if (cible === null) return
    evenement.preventDefault()
    setChoisi(cible)
    boutons.current[cible]?.focus()
  }

  function quitter(evenement: FocusEvent): void {
    if (!evenement.currentTarget.contains(evenement.relatedTarget)) setLue(null)
  }

  const jourLu = lue ? jours[lue.rang] : null
  const colonneLue = lue ? Math.floor(lue.rang / 7) : 0
  // Les trois premières lignes ouvrent l'info-bulle dessous, les autres dessus : elle reste dans
  // le cadre, qui coupe ce qui déborde quand il défile.
  const dessous = lue !== null && lue.rang % 7 <= 2

  return (
    <div className="flex flex-col gap-3 px-5 pb-4">
      <p className="text-[15px] font-semibold text-texte tabular-nums">
        {totalDesContributions(total)}
      </p>

      <div ref={defilement} className="overflow-x-auto">
        <div className="relative max-w-[960px] min-w-[600px]">
          <div
            className="grid gap-[3px]"
            style={{ gridTemplateColumns: `auto repeat(${semaines.length}, minmax(0, 1fr))` }}
          >
            {etiquettes.map(({ colonne, libelle }) => (
              <span
                key={colonne}
                aria-hidden="true"
                className="pb-0.5 text-[11px] leading-none whitespace-nowrap text-texte-pale"
                style={{ gridRow: 1, gridColumn: `${colonne + 2} / span 3` }}
              >
                {libelle}
              </span>
            ))}
            {JOURS_NOMMES.map(({ ligne, libelle }) => (
              <span
                key={libelle}
                aria-hidden="true"
                className="flex items-center pr-1.5 text-[11px] leading-none text-texte-pale"
                style={{ gridRow: ligne + 2, gridColumn: 1 }}
              >
                {libelle}
              </span>
            ))}

            <div
              role="group"
              aria-label="Contributions par jour : flèches haut et bas pour changer de jour, gauche et droite pour changer de semaine"
              className="contents"
              onMouseLeave={() => setLue(null)}
              onBlur={quitter}
            >
              {jours.map((jour, rang) => (
                <button
                  key={jour.jour}
                  ref={(bouton) => {
                    boutons.current[rang] = bouton
                  }}
                  type="button"
                  tabIndex={rang === choisi ? 0 : -1}
                  aria-label={`${libelleDeCase(jour)}${rang === dernier ? ', aujourd’hui' : ''}`}
                  className={cn(
                    'aspect-square w-full cursor-default rounded-[3px] outline-offset-1 transition-[outline-color] duration-(--duree-etat)',
                    'focus-visible:outline-2 focus-visible:outline-vert',
                    lue?.rang === rang && 'outline-1 outline-texte-doux'
                  )}
                  style={{
                    gridRow: (rang % 7) + 2,
                    gridColumn: Math.floor(rang / 7) + 2,
                    background: TEINTES[jour.niveau]
                  }}
                  onMouseEnter={(evenement) => lire(rang, evenement.currentTarget)}
                  onFocus={(evenement) => {
                    setChoisi(rang)
                    lire(rang, evenement.currentTarget)
                  }}
                  onKeyDown={(evenement) => deplacer(evenement, rang)}
                />
              ))}
            </div>
          </div>

          {lue && jourLu && (
            <div
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute z-10 rounded-md bg-texte px-2.5 py-1.5 text-petite whitespace-nowrap text-surface',
                colonneLue < 5
                  ? '-translate-x-3'
                  : colonneLue > semaines.length - 6
                    ? '-translate-x-[calc(100%-0.75rem)]'
                    : '-translate-x-1/2',
                dessous ? 'translate-y-1.5' : '-translate-y-[calc(100%+0.375rem)]'
              )}
              style={{ left: lue.x, top: dessous ? lue.bas : lue.haut }}
            >
              <p className="font-semibold tabular-nums">{detailDuJour(jourLu)}</p>
              <p className="opacity-80 first-letter:uppercase">
                {dateEnToutesLettres(jourLu.jour)}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-petite text-pretty text-texte-pale">
          Commits des projets importés (branches locales) et tours d&apos;agents.
          {calendrier.projetsIgnores.length > 0 &&
            ` Non lus, hors Git ou Git en échec : ${calendrier.projetsIgnores.join(', ')}.`}
        </p>
        <div aria-hidden="true" className="flex items-center gap-[3px] text-[11px] text-texte-pale">
          <span className="mr-1">Moins</span>
          {NIVEAUX.map((niveau) => (
            <span
              key={niveau}
              className="size-[11px] rounded-[3px]"
              style={{ background: TEINTES[niveau] }}
            />
          ))}
          <span className="ml-1">Plus</span>
        </div>
      </div>
    </div>
  )
}
