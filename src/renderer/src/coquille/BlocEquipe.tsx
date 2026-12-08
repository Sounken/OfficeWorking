import { useEffect, useState } from 'react'
import type { Agent } from '@shared/contrat'
import { avatarsParLigne, tailleAvatar } from './avatars-par-ligne'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { LIBELLES_ACTIVITE } from '@renderer/components/statuts'
import { Popover, PopoverContent, PopoverTrigger } from '@renderer/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { compter } from '@renderer/lib/format'
import { useMoteur } from '@renderer/moteur/contexte'
import { etatDe } from '@renderer/moteur/selecteurs'
import { PanneauAgent } from './PanneauAgent'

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
  const parLigne = avatarsParLigne(equipe.length, largeur)
  // La grille n'a pas d'écart de colonne : justify-between répartit ce qui reste, si bien
  // qu'une ligne de taille de base tient toujours dans la largeur.
  const taille = tailleAvatar(parLigne, largeur)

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
        className="mt-2.5 grid justify-between gap-y-2"
        style={{ gridTemplateColumns: `repeat(${parLigne}, ${taille}px)` }}
      >
        {equipe.map((agent) => (
          <li key={agent.id} className="flex">
            <AgentDansListe agent={agent} taille={taille} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** L'avatar d'un agent : le survol donne l'essentiel, le clic (ou Entrée, Espace) ouvre son
 *  résumé. */
function AgentDansListe({ agent, taille }: { agent: Agent; taille: number }): React.JSX.Element {
  const { etats } = useMoteur()
  const [ouvert, setOuvert] = useState(false)
  const etat = etatDe(etats, agent.id)

  return (
    <Popover open={ouvert} onOpenChange={setOuvert}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
            >
              {/* Le point n'apparaît que pour un agent occupé : huit points gris « libre »
                  ne diraient rien. */}
              <AvatarAgent
                agent={agent}
                taille={taille}
                activite={etat.activite === 'libre' ? undefined : etat.activite}
              />
              {etat.activite === 'libre' && <span className="sr-only">, libre</span>}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        {!ouvert && (
          <TooltipContent>
            <span className="font-medium">{agent.nom}</span> · {agent.role}
            <br />
            {LIBELLES_ACTIVITE[etat.activite]}
            {etat.detail && ` : ${etat.detail}`}
          </TooltipContent>
        )}
      </Tooltip>
      <PopoverContent side="right" align="end">
        <PanneauAgent agent={agent} onFermer={() => setOuvert(false)} />
      </PopoverContent>
    </Popover>
  )
}
