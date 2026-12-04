import { useNavigate } from 'react-router'
import { Bureau } from '@renderer/bureau/Bureau'
import { useModales } from '@renderer/coquille/useModales'
import { useMoteur } from '@renderer/moteur/contexte'
import { etatDe, filsRecents } from '@renderer/moteur/selecteurs'

/** Route `/bureau` : l'équipe dans son bureau. Choisir un agent ouvre le fil où il est
 *  occupé, sinon son fil direct le plus récent, sinon la création d'un fil. */
export function PageBureau(): React.JSX.Element {
  const { equipe, etats, accords, reglages, fils } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()

  function ouvrirFilDe(agentId: string): void {
    const filOccupe = etatDe(etats, agentId).filId
    const filDirect = filsRecents(fils).find(
      (fil) => fil.type === 'direct' && fil.participants[0] === agentId
    )
    const filId = filOccupe ?? filDirect?.id
    if (filId) navigate(`/fil/${filId}`)
    else modales.ouvrirNouveauFil()
  }

  return (
    <Bureau
      equipe={equipe}
      etats={etats}
      demandesAccord={accords}
      nomUtilisateur={reglages.nomUtilisateur}
      onChoisirAgent={ouvrirFilDe}
    />
  )
}
