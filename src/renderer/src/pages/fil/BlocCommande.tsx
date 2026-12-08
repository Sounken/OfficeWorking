import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { PRESENTATION_ETAT, type ActionCommande } from './etat-action'

/** Une commande Bash ou PowerShell, comme dans l'éditeur : une ligne repliée (outil et ce que
 *  l'agent dit faire), et dépliée, la commande exacte (IN) et ce qu'elle a affiché (OUT), dans
 *  un cadre de hauteur bornée qui défile. */
export function BlocCommande({ action }: { action: ActionCommande }): React.JSX.Element {
  const [deplie, setDeplie] = useState(false)
  const idDetail = useId()
  const { commande } = action
  const { icone: Icone, mot, classes } = PRESENTATION_ETAT[action.etat]
  const titre = commande.description ?? commande.entree.replace(/\s+/g, ' ').trim()

  return (
    <div className="fondu min-w-0">
      <button
        type="button"
        aria-expanded={deplie}
        aria-controls={idDetail}
        onClick={() => setDeplie(!deplie)}
        className="group/commande -ml-1 flex w-full min-w-0 items-center gap-2 rounded-md px-1 text-left text-petite leading-6 text-texte-doux transition-colors duration-(--duree-etat) hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
      >
        <Icone aria-hidden="true" className={cn('size-3.5 shrink-0', classes)} strokeWidth={1.75} />
        <span className="min-w-0 truncate" title={commande.entree}>
          <span className="font-medium text-texte">{action.outil}</span>
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {titre}
        </span>
        {mot && <span className={cn('shrink-0', classes)}>· {mot}</span>}
        {action.etat === 'en_cours' && <span className="sr-only">(en cours)</span>}
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'ml-auto size-3.5 shrink-0 opacity-60 transition-transform duration-(--duree-etat) ease-out group-hover/commande:opacity-100',
            deplie && 'rotate-90'
          )}
        />
      </button>
      {deplie && (
        <div
          id={idDetail}
          className="deplier barre-fine mt-1 mb-1.5 max-h-[240px] overflow-y-auto rounded-md border border-bordure-ligne bg-fond-page"
        >
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] font-mono text-code leading-relaxed">
            <dt className="px-2.5 pt-1.5 text-entete font-semibold tracking-[0.06em] text-texte-pale">
              IN
            </dt>
            <dd className="pt-1.5 pr-2.5 pb-1.5 break-all whitespace-pre-wrap text-texte select-text">
              {commande.entree}
            </dd>
            <dt className="border-t border-bordure-ligne px-2.5 pt-1.5 text-entete font-semibold tracking-[0.06em] text-texte-pale">
              OUT
            </dt>
            <dd className="border-t border-bordure-ligne pt-1.5 pr-2.5 pb-1.5 break-all whitespace-pre-wrap text-texte-doux select-text">
              {commande.sortie === null ? (
                <span className="font-sans italic">En cours…</span>
              ) : commande.sortie === '' ? (
                <span className="font-sans italic">Aucune sortie.</span>
              ) : (
                commande.sortie
              )}
            </dd>
          </dl>
          {commande.tronquee && (
            <p className="border-t border-bordure-ligne px-2.5 py-1 text-petite text-texte-pale">
              Trop long pour être gardé en entier : le début et la fin restent, le milieu est
              masqué.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
