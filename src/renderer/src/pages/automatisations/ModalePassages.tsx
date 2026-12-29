import { useEffect, useState } from 'react'
import {
  AUTOMATISATION_PASSAGES_AFFICHES,
  type Automatisation,
  type PassageAutomatisation
} from '@shared/contrat'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { dateComplete, horodatage, useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { lignesHistorique, mesuresDe, phraseHoraire, type LigneHistorique } from './phrases'
import { LienDuFil, PastillePassage } from './ResumePassage'

type Lecture =
  | { etat: 'chargement' }
  | { etat: 'pret'; passages: PassageAutomatisation[] }
  | { etat: 'erreur'; message: string }

/** Les passages d'une automatisation, le plus récent d'abord. */
export function ModalePassages({
  automatisation,
  onFermer
}: {
  automatisation: Automatisation | undefined
  onFermer(): void
}): React.JSX.Element {
  return (
    <Dialog open={automatisation !== undefined} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent className="flex flex-col sm:max-w-[640px]">
        {automatisation && (
          <>
            <DialogHeader>
              <DialogTitle>Passages de « {automatisation.nom} »</DialogTitle>
              <DialogDescription>
                {phraseHoraire(automatisation.horaire)}. Les {AUTOMATISATION_PASSAGES_AFFICHES}{' '}
                derniers se lisent dans son fil.
              </DialogDescription>
              <span>
                <LienDuFil filId={automatisation.filId} />
              </span>
            </DialogHeader>
            <ListePassages key={automatisation.id} automatisation={automatisation} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function ListePassages({
  automatisation: { id: automatisationId, filId }
}: {
  automatisation: Automatisation
}): React.JSX.Element {
  const { versionAutomatisations } = useMoteur()
  const [lecture, setLecture] = useState<Lecture>({ etat: 'chargement' })

  useEffect(() => {
    let actif = true
    window.bureau.automatisations.historique(automatisationId).then(
      (passages) => actif && setLecture({ etat: 'pret', passages }),
      (e: unknown) => actif && setLecture({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [automatisationId, versionAutomatisations])

  if (lecture.etat === 'chargement') {
    return <p className="text-libelle text-texte-doux">Lecture des passages…</p>
  }
  if (lecture.etat === 'erreur') {
    return (
      <p role="alert" className="text-libelle text-danger-texte">
        Les passages n&apos;ont pas pu être lus : {lecture.message}
      </p>
    )
  }
  if (lecture.passages.length === 0) {
    return (
      <p className="text-libelle text-texte-doux">
        Aucun passage pour l&apos;instant : chacun apparaîtra ici avec son résultat.
      </p>
    )
  }
  return (
    <ul className="-mx-2 max-h-[460px] min-h-0 divide-y divide-bordure-ligne overflow-y-auto px-2">
      {lignesHistorique(lecture.passages).map((ligne) => (
        <Passage key={ligne.passage.id} ligne={ligne} filActuel={filId} />
      ))}
    </ul>
  )
}

function Passage({
  ligne: { passage, nombre, depuis },
  filActuel
}: {
  ligne: LigneHistorique
  filActuel: string | undefined
}): React.JSX.Element {
  const maintenant = useMaintenant()
  const quand = horodatage(passage.prevuLe, maintenant)
  return (
    <li className="flex items-start gap-4 py-2">
      <span className="w-[104px] shrink-0">
        <PastillePassage passage={passage} />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className="block text-libelle text-texte tabular-nums"
          title={dateComplete(passage.prevuLe)}
        >
          {nombre > 1 ? `${nombre} passages : ${horodatage(depuis, maintenant)} – ${quand}` : quand}
        </span>
        {passage.raison && (
          <span className="block text-petite break-words text-texte-doux">{passage.raison}</span>
        )}
      </span>
      <span className="shrink-0 text-petite leading-5 text-texte-doux tabular-nums">
        {mesuresDe(passage)}
      </span>
      {/* Un passage d'avant le fil unique a gardé le sien. */}
      {passage.filId && passage.filId !== filActuel && <LienDuFil filId={passage.filId} />}
    </li>
  )
}
