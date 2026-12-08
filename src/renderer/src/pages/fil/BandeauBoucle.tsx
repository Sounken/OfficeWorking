import { useNavigate } from 'react-router'
import { RefreshCcw } from 'lucide-react'
import type { AlerteBoucle, Message } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { dateComplete } from '@renderer/lib/dates'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { commandeAbregee, messageDeLAlerte } from './alerte-boucle'

/** Bande sous l'en-tête du fil quand un agent relance la même commande en échec, dans ce fil ou
 *  dans une mission partie de ce fil. Rien n'est arrêté. « Voir » mène au message de
 *  l'application qui le dit (dans le fil de la mission s'il le faut) ; « Masquer » écarte
 *  l'alerte, et la pastille de la colonne avec elle. */
export function BandeauBoucle({
  filId,
  alerte,
  messages
}: {
  /** Le fil affiché. */
  filId: string
  alerte: AlerteBoucle
  messages: Message[] | undefined
}): React.JSX.Element {
  const { equipe, actions } = useMoteur()
  const navigate = useNavigate()
  const nom = agentParId(equipe, alerte.agentId)?.nom ?? "L'agent"
  const ailleurs = alerte.filId !== null && alerte.filId !== filId
  const cible = !ailleurs && messages ? messageDeLAlerte(messages, alerte) : undefined

  function voir(): void {
    if (ailleurs) {
      navigate(`/fil/${alerte.filId}`)
      return
    }
    if (!cible) return
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document
      .querySelector(`[data-message-id="${CSS.escape(cible.id)}"]`)
      ?.scrollIntoView({ block: 'center', behavior: reduit ? 'instant' : 'smooth' })
  }

  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-3 border-b border-bordure bg-attention-fond px-6 py-1.5 text-libelle text-attention-texte"
    >
      <RefreshCcw aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
      <p className="flex min-w-0 flex-1 items-baseline gap-2" title={dateComplete(alerte.date)}>
        <span className="shrink-0">
          {nom} relance la même commande en échec ({alerte.echecs} fois)
          {ailleurs && ', dans sa mission'}
        </span>
        <code
          className="min-w-0 truncate rounded-sm bg-surface/60 px-1.5 font-mono text-[12px]"
          title={alerte.commande}
        >
          {commandeAbregee(alerte.commande)}
        </code>
      </p>
      {(ailleurs || cible) && (
        <Button size="xs" variant="outline" onClick={voir}>
          Voir
        </Button>
      )}
      {alerte.filId && (
        <Button
          size="xs"
          variant="ghost"
          onClick={() => alerte.filId && actions.ecarterAlerteBoucle(alerte.filId)}
        >
          Masquer
        </Button>
      )}
    </div>
  )
}
