import type { Fil } from '@shared/contrat'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentDuFil, etatDe } from '@renderer/moteur/selecteurs'
import { EnTeteFil } from '@renderer/pages/fil/EnTeteFil'

interface ProprietesBarreDuHaut {
  /** Le fil ouvert ; absent, la barre est une bande vide qui sert à déplacer la fenêtre. */
  fil: Fil | undefined
  /** Place laissée aux boutons posés sur la barre (colonne repliée, boutons de la fenêtre). */
  className?: string
}

/** Le haut de la carte du contenu, à la hauteur des boutons de la colonne de gauche. Elle tient
 *  lieu de barre de titre : on y tire la fenêtre. */
export function BarreDuHaut({ fil, className }: ProprietesBarreDuHaut): React.JSX.Element {
  const { equipe, etats, projets } = useMoteur()
  if (!fil)
    return <div aria-hidden="true" className={cn('zone-tirable h-10 shrink-0', className)} />
  const agent = agentDuFil(equipe, fil)
  return (
    <EnTeteFil
      fil={fil}
      agent={agent}
      projet={projets.find((projet) => projet.id === fil.projetId)}
      etat={etatDe(etats, agent?.id)}
      className={className}
    />
  )
}
