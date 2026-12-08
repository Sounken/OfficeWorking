import { useEffect, useState } from 'react'
import { avatarsParLigne, TAILLE_AVATAR } from './avatars-par-ligne'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { LIBELLES_ACTIVITE } from '@renderer/components/statuts'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { compter } from '@renderer/lib/format'
import { useMoteur } from '@renderer/moteur/contexte'
import { etatDe } from '@renderer/moteur/selecteurs'

/** Synthèse de l'équipe en bas de la colonne : qui est occupé, d'un coup d'œil. */
export function BlocEquipe(): React.JSX.Element | null {
  const { equipe, etats } = useMoteur()
  const [liste, setListe] = useState<HTMLUListElement | null>(null)
  const [largeur, setLargeur] = useState(0)

  useEffect(() => {
    if (!liste) return
    const observateur = new ResizeObserver(([entree]) => setLargeur(entree.contentRect.width))
    observateur.observe(liste)
    return () => observateur.disconnect()
  }, [liste])

  if (equipe.length === 0) return null

  const occupes = equipe.filter((agent) => etatDe(etats, agent.id).activite !== 'libre').length

  return (
    <section
      aria-labelledby="titre-equipe"
      className="m-3 mt-2 shrink-0 rounded-lg border border-bordure bg-surface px-3.5 py-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="titre-equipe"
          className="text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
        >
          Équipe
        </h2>
        <p className="text-petite text-texte-doux">
          {occupes === 0
            ? 'Tous disponibles'
            : `${compter(occupes, 'occupé', 'occupés')} sur ${equipe.length}`}
        </p>
      </div>
      <ul
        ref={setListe}
        className="mt-2.5 grid justify-start gap-1"
        style={{
          gridTemplateColumns: `repeat(${avatarsParLigne(equipe.length, largeur)}, ${TAILLE_AVATAR}px)`
        }}
      >
        {equipe.map((agent) => {
          const etat = etatDe(etats, agent.id)
          return (
            <li key={agent.id} className="flex">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    {/* Le point n'apparaît que pour un agent occupé : huit points gris
                        « libre » ne diraient rien. */}
                    <AvatarAgent
                      agent={agent}
                      taille={24}
                      activite={etat.activite === 'libre' ? undefined : etat.activite}
                    />
                    {etat.activite === 'libre' && <span className="sr-only">, libre</span>}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <span className="font-medium">{agent.nom}</span> · {agent.role}
                  <br />
                  {LIBELLES_ACTIVITE[etat.activite]}
                  {etat.detail && ` : ${etat.detail}`}
                </TooltipContent>
              </Tooltip>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
