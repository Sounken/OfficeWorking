import { Link } from 'react-router'
import type { PassageAutomatisation } from '@shared/contrat'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { useMoteur } from '@renderer/moteur/contexte'
import { STATUT_PASSAGE } from './phrases'

export function PastillePassage({
  passage
}: {
  passage: PassageAutomatisation
}): React.JSX.Element {
  const { libelle, ton } = STATUT_PASSAGE[passage.etat]
  return (
    <PastilleStatut ton={ton} anime={passage.etat === 'en_cours'}>
      {libelle}
    </PastilleStatut>
  )
}

/** Le lien vers le fil de l'automatisation ; rien avant le premier passage, ou s'il a été supprimé. */
export function LienDuFil({
  filId
}: {
  filId: string | null | undefined
}): React.JSX.Element | null {
  const { fils } = useMoteur()
  const fil = fils.find((candidat) => candidat.id === filId)
  if (!fil) return null
  return (
    <Link
      to={`/fil/${fil.id}`}
      title={fil.titre}
      className="rounded-sm text-petite font-medium whitespace-nowrap text-texte underline decoration-bordure-forte underline-offset-3 hover:decoration-texte focus-visible:outline-2 focus-visible:outline-vert"
    >
      Ouvrir le fil
    </Link>
  )
}
