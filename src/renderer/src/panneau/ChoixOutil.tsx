import type { LucideIcon } from 'lucide-react'
import { APPAREIL_PAR_DEFAUT, MOBILE, OUTILS } from './outils'
import { actionsPanneau, type OngletPanneau } from './etat-panneau'

function Tuile({
  libelle,
  icone: Icone,
  onClick
}: {
  libelle: string
  icone: LucideIcon
  onClick(): void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-11 min-w-0 items-center gap-3 rounded-lg border border-bordure-ligne bg-fond-page px-3.5 text-left text-libelle text-texte-doux transition-colors duration-(--duree-etat) hover:border-bordure hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
    >
      <Icone aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
      <span className="truncate">{libelle}</span>
    </button>
  )
}

/** Les outils à ouvrir dans le panneau, en tuiles. */
export function ChoixOutil({
  projetId,
  outils
}: {
  projetId: string
  outils: readonly OngletPanneau[]
}): React.JSX.Element {
  return (
    <section
      aria-labelledby="titre-outils"
      className="@container min-h-0 flex-1 overflow-y-auto p-4"
    >
      <h2 id="titre-outils" className="pb-2.5 text-petite font-medium text-texte-pale">
        Outils
      </h2>
      <div className="grid gap-2 @min-[340px]:grid-cols-2">
        {outils
          .filter((outil) => outil !== 'bureau')
          .map((outil) => (
            <Tuile key={outil} {...OUTILS[outil]} onClick={() => actionsPanneau.montrer(outil)} />
          ))}
        {outils.includes('navigateur') && (
          <Tuile
            {...MOBILE}
            onClick={() => {
              void window.bureau.navigateur.imiter(projetId, 'navigateur', APPAREIL_PAR_DEFAUT)
              actionsPanneau.montrer('navigateur')
            }}
          />
        )}
        {outils.includes('bureau') && (
          <Tuile {...OUTILS.bureau} onClick={() => actionsPanneau.montrer('bureau')} />
        )}
      </div>
    </section>
  )
}
