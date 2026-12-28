import { useState } from 'react'
import {
  Armchair,
  Code2,
  Maximize2,
  Minimize2,
  PanelRightClose,
  SquareTerminal
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PROJET_TRANSVERSE_ID } from '@shared/contrat'
import { Bureau } from '@renderer/bureau/Bureau'
import { BarriereErreur } from '@renderer/components/BarriereErreur'
import { useProprietesBureau } from '@renderer/coquille/useProprietesBureau'
import { cn } from '@renderer/lib/utils'
import { actionsPanneau, usePanneau, type OngletPanneau } from './etat-panneau'
import { OngletChanges } from './OngletChanges'
import { OngletTerminal } from './OngletTerminal'

const ONGLETS: { id: OngletPanneau; libelle: string; icone: LucideIcon }[] = [
  { id: 'changes', libelle: 'Changes', icone: Code2 },
  { id: 'terminal', libelle: 'Terminal', icone: SquareTerminal },
  { id: 'bureau', libelle: 'Bureau', icone: Armchair }
]

/** Bouton rond de la barre du panneau, comme ceux de l'en-tête du fil. */
function BoutonPanneau({
  libelle,
  icone: Icone,
  onClick
}: {
  libelle: string
  icone: LucideIcon
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={libelle}
      title={libelle}
      onClick={onClick}
      className="inline-flex size-7 items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
    >
      <Icone aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </button>
  )
}

function OngletBureau(): React.JSX.Element {
  const proprietes = useProprietesBureau()
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center p-2">
      <Bureau presentation="miniature" {...proprietes} />
    </div>
  )
}

interface ProprietesPanneauFil {
  projetId: string
  /** Faux : le panneau est fermé, seul un terminal déjà ouvert reste en vie. */
  visible: boolean
  /** Place laissée, sur la barre du haut, aux boutons de la fenêtre et de la colonne. */
  classeBarre?: string
}

/** Panneau de droite d'un fil, à la manière de Raycast Agents : les changements du projet, un
 *  terminal, et le bureau en pixel art (décision de Damien du 18/12/2026). */
export function PanneauFil({
  projetId,
  visible,
  classeBarre
}: ProprietesPanneauFil): React.JSX.Element {
  const { onglet: choisi, elargi } = usePanneau()
  // Sans dépôt, le fil de tous les projets n'a ni changements ni terminal.
  const transverse = projetId === PROJET_TRANSVERSE_ID
  const onglets = transverse ? ONGLETS.filter(({ id }) => id === 'bureau') : ONGLETS
  const onglet = transverse ? 'bureau' : choisi
  // Une fois ouvert, le terminal reste monté, masqué : changer d'onglet, fermer le panneau ou
  // passer à un autre fil du projet ne tue pas le PowerShell ni ce qui y tourne.
  const [terminalOuvert, setTerminalOuvert] = useState(false)
  if (visible && onglet === 'terminal' && !terminalOuvert) setTerminalOuvert(true)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          'zone-tirable @container flex h-12 shrink-0 items-center gap-2 border-b border-bordure-ligne px-2',
          classeBarre
        )}
      >
        <div
          role="tablist"
          aria-label="Contenu du panneau"
          className="flex min-w-0 flex-1 items-center gap-0.5 rounded-full bg-fond-page p-0.5"
        >
          {onglets.map(({ id, libelle, icone: Icone }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`onglet-${id}`}
              aria-selected={onglet === id}
              aria-controls="contenu-panneau"
              onClick={() => actionsPanneau.choisir(id)}
              className={cn(
                'flex h-7 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-libelle transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert',
                onglet === id
                  ? 'bg-surface font-medium text-texte shadow-sm'
                  : 'text-texte-doux hover:text-texte'
              )}
            >
              <Icone
                aria-hidden="true"
                className="hidden size-3.5 shrink-0 @min-[340px]:block"
                strokeWidth={1.75}
              />
              <span className="truncate">{libelle}</span>
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center">
          <BoutonPanneau
            libelle={elargi ? 'Réduire le panneau' : 'Agrandir le panneau'}
            icone={elargi ? Minimize2 : Maximize2}
            onClick={() => actionsPanneau.elargir(!elargi)}
          />
          <BoutonPanneau
            libelle="Fermer le panneau"
            icone={PanelRightClose}
            onClick={actionsPanneau.fermer}
          />
        </div>
      </div>
      <div
        id="contenu-panneau"
        role="tabpanel"
        aria-labelledby={`onglet-${onglet}`}
        className="flex min-h-0 flex-1 flex-col"
      >
        <BarriereErreur zone="Cet onglet" cle={onglet} className="flex min-h-0 flex-1 flex-col">
          {visible && onglet === 'changes' && <OngletChanges projetId={projetId} />}
          {visible && onglet === 'bureau' && <OngletBureau />}
        </BarriereErreur>
        {terminalOuvert && (
          <div hidden={onglet !== 'terminal'} className="flex min-h-0 flex-1 flex-col">
            <BarriereErreur zone="Le terminal" className="flex min-h-0 flex-1 flex-col">
              <OngletTerminal projetId={projetId} />
            </BarriereErreur>
          </div>
        )}
      </div>
    </div>
  )
}
