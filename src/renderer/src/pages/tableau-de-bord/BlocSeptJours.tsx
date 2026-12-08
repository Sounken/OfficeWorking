import { useId, useRef, useState, type KeyboardEvent } from 'react'
import type { ConsommationJour, SyntheseConsommation } from '@shared/contrat'
import { formaterCout, formaterMontant } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { Carte, ContenuLecture, Squelette } from './Carte'
import { cheminLisse } from './courbe'
import type { Lecture } from './lecture'
import { jourCourt, jourLong } from './mise-en-forme'

/** Coût par jour sur la semaine écoulée, en courbe lissée. */
export function BlocSeptJours({
  lecture,
  rang
}: {
  lecture: Lecture<SyntheseConsommation>
  rang: number
}): React.JSX.Element {
  const total = lecture.donnees?.septDerniersJours.reduce((somme, j) => somme + j.coutUsd, 0)
  return (
    <Carte
      titre="Sept derniers jours"
      rang={rang}
      aside={total !== undefined && total > 0 && `${formaterCout(total)} au total`}
    >
      <ContenuLecture
        lecture={lecture}
        objet="L'historique de la semaine"
        squelette={<Squelette className="h-[150px] w-full" />}
      >
        {({ septDerniersJours }) =>
          total === 0 ? (
            <p className="flex flex-1 items-center px-5 pb-5 text-texte-doux">
              Aucune consommation sur les sept derniers jours.
            </p>
          ) : (
            <Courbe jours={septDerniersJours} />
          )
        }
      </ContenuLecture>
    </Carte>
  )
}

/** Marge au-dessus du plus haut point, pour que la courbe ne touche pas le haut du cadre. */
const MARGE_HAUTE = 1.18
/** Coordonnées du dessin : la courbe s'étire à la taille du bloc. */
const LARGEUR = 100
const HAUTEUR = 100

function Courbe({ jours }: { jours: ConsommationJour[] }): React.JSX.Element {
  const dernier = jours.length - 1
  // Jour lu : celui que la souris survole, sinon celui qui a le focus, sinon aujourd'hui.
  const [choisi, setChoisi] = useState(dernier)
  const [survole, setSurvole] = useState<number | null>(null)
  const boutons = useRef<(HTMLButtonElement | null)[]>([])
  // Un identifiant de React contient des caractères qu'une référence `url(#…)` refuse.
  const idDegrade = `degrade-${useId().replace(/[^\w-]/g, '')}`

  const lu = Math.min(survole ?? choisi, dernier)
  const plafond = Math.max(...jours.map((jour) => jour.coutUsd)) * MARGE_HAUTE
  const points = jours.map((jour, rang) => ({
    x: ((rang + 0.5) / jours.length) * LARGEUR,
    y: HAUTEUR - (jour.coutUsd / plafond) * HAUTEUR
  }))
  const ligne = cheminLisse(points)
  const aire = `${ligne} L${points[dernier].x},${HAUTEUR} L${points[0].x},${HAUTEUR} Z`

  function deplacer(evenement: KeyboardEvent, rang: number): void {
    const cibles: Record<string, number> = {
      ArrowLeft: rang - 1,
      ArrowRight: rang + 1,
      Home: 0,
      End: dernier
    }
    const cible = cibles[evenement.key]
    if (cible === undefined || cible < 0 || cible > dernier) return
    evenement.preventDefault()
    setChoisi(cible)
    boutons.current[cible]?.focus()
  }

  return (
    <div className="flex flex-1 flex-col px-5 pb-3">
      {/* La valeur lue : le jour survolé ou choisi au clavier, aujourd'hui par défaut. */}
      <p className="flex items-baseline gap-2">
        <span className="text-[18px] font-semibold text-texte tabular-nums">
          {formaterMontant(jours[lu].coutUsd)}
          <span className="ml-1 text-libelle font-medium text-texte-doux">$</span>
        </span>
        <span className="min-w-0 text-petite text-pretty text-texte-doux first-letter:uppercase">
          {lu === dernier ? 'aujourd’hui' : jourLong(jours[lu].jour)}
        </span>
      </p>

      <div className="relative mt-2 min-h-[92px] flex-1">
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <defs>
            <linearGradient id={idDegrade} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--anis)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--anis)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <line
            x1={0}
            x2={LARGEUR}
            y1={HAUTEUR}
            y2={HAUTEUR}
            stroke="var(--bordure)"
            vectorEffect="non-scaling-stroke"
          />
          <path d={aire} fill={`url(#${idDegrade})`} />
          <path
            d={ligne}
            fill="none"
            stroke="var(--anis)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Repère du jour lu et points : en HTML, pour rester ronds quand le dessin s'étire. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 w-px -translate-x-1/2 bg-bordure-forte transition-[left] duration-(--duree-etat) ease-out"
          style={{ left: `${points[lu].x}%` }}
        />
        {points.map((point, rang) =>
          rang === dernier || rang === lu ? (
            <span
              key={rang}
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface',
                rang === dernier ? 'bg-anis' : 'border-2 border-anis bg-surface'
              )}
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
            />
          ) : null
        )}

        <div
          role="group"
          aria-label="Coût par jour : flèches gauche et droite pour changer de jour"
          className="absolute inset-0 flex"
          onMouseLeave={() => setSurvole(null)}
        >
          {jours.map((jour, rang) => (
            <button
              key={jour.jour}
              ref={(bouton) => {
                boutons.current[rang] = bouton
              }}
              type="button"
              tabIndex={rang === choisi ? 0 : -1}
              aria-label={`${jourLong(jour.jour)}${rang === dernier ? ', aujourd’hui' : ''} : ${formaterCout(jour.coutUsd)}`}
              className="h-full flex-1 cursor-default rounded-md focus-visible:outline-2 focus-visible:outline-vert"
              onMouseEnter={() => setSurvole(rang)}
              onFocus={() => setChoisi(rang)}
              onKeyDown={(evenement) => deplacer(evenement, rang)}
            />
          ))}
        </div>
      </div>

      <ol aria-hidden="true" className="mt-1.5 flex">
        {jours.map((jour, rang) => (
          <li
            key={jour.jour}
            className={cn(
              'flex-1 text-center text-[11.5px] transition-colors duration-(--duree-etat)',
              rang === dernier ? 'font-semibold text-texte' : 'text-texte-pale',
              rang === lu && rang !== dernier && 'text-texte'
            )}
          >
            {jourCourt(jour.jour)}
          </li>
        ))}
      </ol>
    </div>
  )
}
