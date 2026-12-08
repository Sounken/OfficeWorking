import { useState, type CSSProperties } from 'react'
import { CircleAlert, RefreshCw } from 'lucide-react'
import type { LigneDifference, MiseAJourFiche } from '@shared/contrat'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { Button } from '@renderer/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { compterChangements, regrouperDifference } from './difference'

function pluriel(nombre: number, singulier: string, plurielForme: string): string {
  return `${nombre} ${nombre > 1 ? plurielForme : singulier}`
}

/** Bandeau discret en tête de la page Équipe : il n'apparaît que s'il y a quelque chose à décider. */
export function BandeauMisesAJour({
  nombre,
  rang,
  onOuvrir
}: {
  nombre: number
  rang: number
  onOuvrir(): void
}): React.JSX.Element {
  return (
    <div
      role="status"
      className="cascade-page flex items-center gap-3 rounded-lg border border-bordure bg-surface px-4 py-2.5"
      style={{ '--rang': rang } as CSSProperties}
    >
      <RefreshCw
        aria-hidden="true"
        className="size-4 shrink-0 text-information-texte"
        strokeWidth={1.75}
      />
      <p className="min-w-0 flex-1 text-libelle text-texte">
        {pluriel(nombre, "mise à jour de l'équipe de départ", "mises à jour de l'équipe de départ")}
        <span className="text-texte-doux"> : rien ne change sans votre accord.</span>
      </p>
      <Button variant="outline" size="sm" onClick={onOuvrir}>
        Voir
      </Button>
    </div>
  )
}

export function ModaleMisesAJour({
  ouverte,
  onOuvertureChange,
  misesAJour,
  onAccepter,
  onRefuser
}: {
  ouverte: boolean
  onOuvertureChange(ouverte: boolean): void
  misesAJour: MiseAJourFiche[]
  onAccepter(agentId: string): Promise<void>
  onRefuser(agentId: string): Promise<void>
}): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={onOuvertureChange}>
      <DialogContent className="flex flex-col sm:max-w-[880px]">
        <DialogHeader>
          <DialogTitle>Mises à jour de l&apos;équipe de départ</DialogTitle>
          <DialogDescription>
            Cette version de l&apos;application apporte une nouvelle version de fiches que vous avez
            modifiées, ou de nouveaux agents. Un choix refusé n&apos;est plus proposé.
          </DialogDescription>
        </DialogHeader>
        <ul className="-mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto px-1 py-0.5">
          {misesAJour.map((miseAJour) => (
            <li key={miseAJour.agentId}>
              <CarteMiseAJour
                miseAJour={miseAJour}
                onAccepter={() => onAccepter(miseAJour.agentId)}
                onRefuser={() => onRefuser(miseAJour.agentId)}
              />
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

function CarteMiseAJour({
  miseAJour,
  onAccepter,
  onRefuser
}: {
  miseAJour: MiseAJourFiche
  onAccepter(): Promise<void>
  onRefuser(): Promise<void>
}): React.JSX.Element {
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const nouvelAgent = miseAJour.nature === 'nouvel_agent'
  const idTitre = `mise-a-jour-${miseAJour.agentId}`

  async function decider(action: () => Promise<void>): Promise<void> {
    setEnCours(true)
    setErreur(null)
    try {
      await action()
    } catch (echec) {
      setErreur(messageErreur(echec))
      setEnCours(false)
    }
  }

  return (
    <article
      aria-labelledby={idTitre}
      className="flex flex-col gap-3 rounded-lg border border-bordure bg-surface p-4"
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 id={idTitre} className="font-medium text-texte">
            {miseAJour.nom}
          </h3>
          <p className="text-libelle text-texte-doux">{miseAJour.role}</p>
        </div>
        <PastilleStatut ton={nouvelAgent ? 'succes' : 'information'}>
          {nouvelAgent ? 'Nouvel agent' : 'Nouvelle version'}
        </PastilleStatut>
      </header>

      {nouvelAgent ? (
        <>
          <p className="text-libelle text-texte-doux">
            Sa fiche, telle qu&apos;elle sera ajoutée :
          </p>
          <pre className="max-h-[280px] overflow-auto rounded-md border border-bordure bg-fond-page px-3 py-2 font-mono text-code whitespace-pre-wrap break-words text-texte">
            {miseAJour.proposee}
          </pre>
        </>
      ) : (
        <>
          <ResumeChangements difference={miseAJour.difference} />
          <Difference difference={miseAJour.difference} />
        </>
      )}

      <footer className="flex items-center justify-end gap-3">
        <p className="min-w-0 flex-1 text-petite text-texte-pale">
          {nouvelAgent
            ? "S'il n'est pas ajouté, il ne sera plus proposé."
            : 'Accepter remplace votre fiche ; refuser la garde telle quelle.'}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={enCours}
          onClick={() => void decider(onRefuser)}
        >
          {nouvelAgent ? "Ne pas l'ajouter" : 'Refuser'}
        </Button>
        <Button size="sm" disabled={enCours} onClick={() => void decider(onAccepter)}>
          {nouvelAgent ? "Ajouter à l'équipe" : 'Accepter'}
        </Button>
      </footer>
      {erreur && (
        <p role="alert" className="fondu flex items-start gap-2 text-libelle text-danger-texte">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          {erreur}
        </p>
      )}
    </article>
  )
}

function ResumeChangements({ difference }: { difference: LigneDifference[] }): React.JSX.Element {
  const { ajoutees, retirees } = compterChangements(difference)
  if (ajoutees === 0 && retirees === 0) {
    return <p className="text-libelle text-texte-doux">Aucune ligne ne diffère de votre fiche.</p>
  }
  return (
    <p className="text-libelle text-texte-doux">
      De votre fiche à la nouvelle version :{' '}
      <span className="text-succes-texte">
        + {pluriel(ajoutees, 'ligne ajoutée', 'lignes ajoutées')}
      </span>
      ,{' '}
      <span className="text-danger-texte">
        − {pluriel(retirees, 'ligne retirée', 'lignes retirées')}
      </span>
      .
    </p>
  )
}

const STYLE_LIGNE: Record<
  LigneDifference['type'],
  { prefixe: string; lu: string; classes: string }
> = {
  ajoutee: { prefixe: '+', lu: 'Ajoutée : ', classes: 'bg-succes-fond text-succes-texte' },
  retiree: { prefixe: '−', lu: 'Retirée : ', classes: 'bg-danger-fond text-danger-texte' },
  egale: { prefixe: ' ', lu: '', classes: 'text-texte-doux' }
}

/** La différence ligne à ligne : le préfixe + ou − dit le sens, la couleur ne fait que l'appuyer. */
function Difference({ difference }: { difference: LigneDifference[] }): React.JSX.Element {
  return (
    <div className="max-h-[320px] overflow-auto rounded-md border border-bordure bg-fond-page py-1 font-mono text-code">
      {regrouperDifference(difference).map((morceau, rang) =>
        morceau.type === 'replie' ? (
          <p key={rang} className="px-3 py-0.5 font-sans text-petite text-texte-pale italic">
            ··· {pluriel(morceau.nombre, 'ligne identique', 'lignes identiques')}
          </p>
        ) : (
          <p
            key={rang}
            className={cn(
              'flex gap-2 px-3 whitespace-pre-wrap',
              STYLE_LIGNE[morceau.ligne.type].classes
            )}
          >
            <span aria-hidden="true" className="w-3 shrink-0 select-none">
              {STYLE_LIGNE[morceau.ligne.type].prefixe}
            </span>
            <span className="min-w-0 break-words">
              {STYLE_LIGNE[morceau.ligne.type].lu && (
                <span className="sr-only">{STYLE_LIGNE[morceau.ligne.type].lu}</span>
              )}
              {/* Une ligne vide garde sa hauteur. */}
              {morceau.ligne.texte || ' '}
            </span>
          </p>
        )
      )}
    </div>
  )
}
