import { useRef, useState } from 'react'
import { Maximize2, Minimize2, PanelRightClose, Plus, X, type LucideIcon } from 'lucide-react'
import { PROJET_TRANSVERSE_ID } from '@shared/contrat'
import { Bureau } from '@renderer/bureau/Bureau'
import { BarriereErreur } from '@renderer/components/BarriereErreur'
import { useProprietesBureau } from '@renderer/coquille/useProprietesBureau'
import { cn } from '@renderer/lib/utils'
import { ChoixOutil } from './ChoixOutil'
import {
  actionsPanneau,
  ONGLETS_PANNEAU,
  sansOnglet,
  usePanneau,
  type OngletPanneau
} from './etat-panneau'
import { OngletChanges } from './OngletChanges'
import { OngletFichiers } from './OngletFichiers'
import { OngletTerminal } from './OngletTerminal'
import { OngletWeb } from './OngletWeb'
import { OUTILS } from './outils'

/** Une session n'a pas de dépôt : ni changements, ni terminal, ni fichiers. */
const OUTILS_DE_SESSION: readonly OngletPanneau[] = ['navigateur', 'bureau']

/** Bouton rond de la barre du panneau, comme ceux de l'en-tête du fil. */
function BoutonPanneau({
  libelle,
  icone: Icone,
  enfonce,
  onClick,
  ref
}: {
  libelle: string
  icone: LucideIcon
  enfonce?: boolean
  onClick: () => void
  ref?: React.Ref<HTMLButtonElement>
}): React.JSX.Element {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={libelle}
      title={libelle}
      aria-pressed={enfonce}
      onClick={onClick}
      className="inline-flex size-7 shrink-0 aria-pressed:bg-fond-page aria-pressed:text-texte items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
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
  filId: string
  /** Faux : le panneau est fermé, seul un terminal déjà ouvert reste en vie. */
  visible: boolean
  /** Place laissée, sur la barre du haut, aux boutons de la fenêtre et de la colonne. */
  classeBarre?: string
}

/** Panneau de droite d'un fil : des outils en onglets, et « + » pour en ouvrir un autre. */
export function PanneauFil({
  projetId,
  filId,
  visible,
  classeBarre
}: ProprietesPanneauFil): React.JSX.Element {
  const { onglet: choisi, onglets: ouverts, elargi } = usePanneau()
  const offerts = projetId === PROJET_TRANSVERSE_ID ? OUTILS_DE_SESSION : ONGLETS_PANNEAU
  const onglets = ouverts.filter((outil) => offerts.includes(outil))
  const onglet = choisi && offerts.includes(choisi) ? choisi : null
  // Une fois montré, le terminal reste monté, masqué : changer d'onglet, fermer le panneau ou
  // passer à un autre fil du projet ne tue pas le PowerShell ni ce qui y tourne. Fermer son onglet
  // le tue.
  const [terminalMontre, setTerminalMontre] = useState(false)
  if (visible && onglet === 'terminal' && !terminalMontre) setTerminalMontre(true)
  if (terminalMontre && !onglets.includes('terminal')) setTerminalMontre(false)
  const ajout = useRef<HTMLButtonElement>(null)

  function fermerOnglet(ferme: OngletPanneau): void {
    // Sa page se ferme avec lui : cachée, elle continuerait à tourner, son compris.
    if (ferme === 'navigateur' || ferme === 'page') {
      void window.bureau.navigateur.fermer(projetId, ferme)
    }
    const { onglet: suivant } = sansOnglet({ onglets: ouverts, onglet: choisi }, ferme)
    actionsPanneau.fermerOnglet(ferme)
    // Le bouton cliqué disparaît : sans cela, le clavier repartirait du haut de la fenêtre.
    requestAnimationFrame(() =>
      (document.getElementById(`onglet-${suivant}`) ?? ajout.current)?.focus()
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          'zone-tirable @container flex h-12 shrink-0 items-center gap-1 border-b border-bordure-ligne px-2',
          classeBarre
        )}
      >
        <div
          role="tablist"
          aria-label="Outils ouverts"
          className="flex min-w-0 items-center gap-0.5"
        >
          {onglets.map((id) => {
            const { libelle, icone: Icone } = OUTILS[id]
            const actif = onglet === id
            return (
              <div
                key={id}
                className={cn(
                  'group/onglet flex h-8 min-w-0 items-center rounded-full transition-colors duration-(--duree-etat)',
                  actif ? 'bg-fond-page text-texte' : 'text-texte-doux hover:text-texte'
                )}
              >
                <button
                  type="button"
                  role="tab"
                  id={`onglet-${id}`}
                  aria-selected={actif}
                  aria-controls="contenu-panneau"
                  title={libelle}
                  onClick={() => actionsPanneau.montrer(id)}
                  className="flex h-full min-w-0 items-center gap-1.5 rounded-full pl-2.5 text-libelle focus-visible:outline-2 focus-visible:outline-vert"
                >
                  <Icone aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
                  {/* À l'étroit, seul l'onglet affiché garde son nom ; les autres, leur icône. */}
                  <span
                    className={cn('truncate', actif ? 'font-medium' : 'hidden @min-[520px]:inline')}
                  >
                    {libelle}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Fermer l'onglet ${libelle}`}
                  title="Fermer l'onglet"
                  onClick={() => fermerOnglet(id)}
                  className={cn(
                    'mx-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-texte-pale transition-opacity duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-vert',
                    !actif && 'opacity-0 group-hover/onglet:opacity-100'
                  )}
                >
                  <X aria-hidden="true" className="size-3" strokeWidth={2} />
                </button>
              </div>
            )
          })}
        </div>
        <BoutonPanneau
          ref={ajout}
          libelle="Ouvrir un outil"
          icone={Plus}
          enfonce={onglet === null}
          onClick={actionsPanneau.choisirUnOutil}
        />
        <div className="ml-auto flex shrink-0 items-center">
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
        aria-label={onglet === null ? 'Choix d’un outil' : OUTILS[onglet].libelle}
        className="flex min-h-0 flex-1 flex-col"
      >
        <BarriereErreur
          zone="Cet onglet"
          cle={onglet ?? 'outils'}
          className="flex min-h-0 flex-1 flex-col"
        >
          {visible && onglet === null && <ChoixOutil projetId={projetId} outils={offerts} />}
          {visible && onglet === 'changes' && <OngletChanges projetId={projetId} />}
          {visible && onglet === 'fichiers' && <OngletFichiers projetId={projetId} />}
          {visible && (onglet === 'navigateur' || onglet === 'page') && (
            <OngletWeb key={onglet} projetId={projetId} filId={filId} vue={onglet} />
          )}
          {visible && onglet === 'bureau' && <OngletBureau />}
        </BarriereErreur>
        {terminalMontre && (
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
