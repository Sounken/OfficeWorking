import { Bureau } from '@renderer/bureau/Bureau'
import { useProprietesBureau } from '@renderer/coquille/useProprietesBureau'

/** Route `/bureau` : l'équipe dans son bureau. */
export function PageBureau(): React.JSX.Element {
  const proprietes = useProprietesBureau()
  return <Bureau presentation="page" {...proprietes} />
}
