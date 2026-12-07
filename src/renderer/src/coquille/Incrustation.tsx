import { useRef, useState, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { Maximize2, X, type LucideIcon } from 'lucide-react'
import { Bureau } from '@renderer/bureau/Bureau'
import { HAUTEUR_PX, LARGEUR_PX } from '@renderer/bureau/rendu'
import { coinLePlusProche, ecrireCoin, lireCoin, type Coin } from '@renderer/lib/incrustation'
import { cn } from '@renderer/lib/utils'
import { useProprietesBureau } from './useProprietesBureau'

const ROUTE_BUREAU = '/bureau'
const LARGEUR_INCRUSTATION_PX = 400
/** En deçà, un appui sur la scène est un clic qui ouvre le bureau, pas le début d'un glisser. */
const SEUIL_GLISSER_PX = 4
const TRANSITION_RANGEMENT = 'translate var(--duree-modale) var(--courbe-sortie)'

const PREFIXE_ROUTE_FIL = '/fil/'

const GAUCHE = 'left-4'
const DROITE = 'right-4'
const HAUT = 'top-[calc(var(--hauteur-barre-titre)+--spacing(4))]'
const BAS = 'bottom-4'
/** Sur un fil, la saisie occupe le bas de l'écran : l'incrustation se pose au-dessus d'elle,
 *  à sa hauteur de repos, pour ne jamais cacher le bouton d'envoi. */
const BAS_SUR_UN_FIL = 'bottom-32'

function placement(coin: Coin, surUnFil: boolean): string {
  const vertical = coin.startsWith('haut') ? HAUT : surUnFil ? BAS_SUR_UN_FIL : BAS
  const horizontal = coin.endsWith('gauche') ? GAUCHE : DROITE
  return `${vertical} ${horizontal}`
}

type Etat = 'ouverte' | 'en_fermeture' | 'fermee'

interface ProprietesIncrustation {
  /** Où rendre le focus quand l'incrustation se ferme sous le clavier. */
  idContenu: string
}

/** Vue vivante du bureau qui flotte au-dessus des autres écrans, comme l'incrustation d'une
 *  vidéo : elle se range dans un coin et ouvre la page du bureau d'un clic. */
export function Incrustation({ idContenu }: ProprietesIncrustation): React.JSX.Element | null {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const proprietes = useProprietesBureau()
  const [coin, setCoin] = useState(lireCoin)
  const [etat, setEtat] = useState<Etat>('ouverte')
  const cadreRef = useRef<HTMLElement>(null)
  const appuiRef = useRef<{ x: number; y: number; glisse: boolean } | null>(null)

  const surLaPage = pathname === ROUTE_BUREAU
  // Fermée, elle ne revient qu'après un passage par la page du bureau, comme dans Arc.
  if (surLaPage && etat !== 'ouverte') setEtat('ouverte')
  if (surLaPage || etat === 'fermee') return null

  function surAppui(evenement: PointerEvent<HTMLElement>): void {
    if (evenement.button !== 0) return
    if (evenement.target instanceof Element && evenement.target.closest('button')) return
    evenement.currentTarget.setPointerCapture(evenement.pointerId)
    appuiRef.current = { x: evenement.clientX, y: evenement.clientY, glisse: false }
  }

  function surDeplacement(evenement: PointerEvent<HTMLElement>): void {
    const appui = appuiRef.current
    const cadre = cadreRef.current
    if (!appui || !cadre) return
    const dx = evenement.clientX - appui.x
    const dy = evenement.clientY - appui.y
    if (!appui.glisse && Math.hypot(dx, dy) < SEUIL_GLISSER_PX) return
    appui.glisse = true
    // Suivi direct du pointeur, hors de React : un rendu par mouvement ferait traîner.
    cadre.style.transition = 'none'
    cadre.style.translate = `${dx}px ${dy}px`
  }

  function surRelachement(): void {
    const appui = appuiRef.current
    appuiRef.current = null
    if (!appui) return
    if (appui.glisse) ranger()
    else navigate(ROUTE_BUREAU)
  }

  function surAnnulation(): void {
    const appui = appuiRef.current
    appuiRef.current = null
    if (appui?.glisse) ranger()
  }

  /** Pose l'incrustation dans le coin le plus proche de l'endroit où on l'a lâchée, et l'y
   *  fait glisser depuis cet endroit. */
  function ranger(): void {
    const cadre = cadreRef.current
    if (!cadre) return
    const lache = cadre.getBoundingClientRect()
    const nouveau = coinLePlusProche(
      { x: lache.left + lache.width / 2, y: lache.top + lache.height / 2 },
      { largeur: window.innerWidth, hauteur: window.innerHeight }
    )
    ecrireCoin(nouveau)
    flushSync(() => setCoin(nouveau))

    cadre.style.translate = ''
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cadre.style.transition = ''
      return
    }
    const cible = cadre.getBoundingClientRect()
    cadre.style.translate = `${lache.left - cible.left}px ${lache.top - cible.top}px`
    // Lecture forcée : sans elle, le navigateur fusionne les deux positions et ne glisse pas.
    cadre.getBoundingClientRect()
    cadre.style.transition = TRANSITION_RANGEMENT
    cadre.style.translate = '0px 0px'
  }

  function fermer(): void {
    if (cadreRef.current?.contains(document.activeElement)) {
      document.getElementById(idContenu)?.focus()
    }
    setEtat('en_fermeture')
  }

  return (
    <aside
      ref={cadreRef}
      aria-label="Aperçu du bureau"
      onPointerDown={surAppui}
      onPointerMove={surDeplacement}
      onPointerUp={surRelachement}
      onPointerCancel={surAnnulation}
      onAnimationEnd={(evenement) => {
        if (evenement.animationName === 'fermeture-calque') setEtat('fermee')
      }}
      className={cn(
        'group/incrustation fixed z-40 cursor-grab touch-none overflow-hidden rounded-lg border border-bordure bg-fond-page shadow-calque select-none [app-region:no-drag] active:cursor-grabbing',
        placement(coin, pathname.startsWith(PREFIXE_ROUTE_FIL)),
        etat === 'en_fermeture' ? 'fermeture-calque pointer-events-none' : 'apparition-calque'
      )}
      style={{
        width: LARGEUR_INCRUSTATION_PX,
        aspectRatio: `${LARGEUR_PX} / ${HAUTEUR_PX}`
      }}
    >
      <Bureau presentation="miniature" {...proprietes} />
      <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity duration-(--duree-etat) group-focus-within/incrustation:opacity-100 group-hover/incrustation:opacity-100">
        <BoutonCommande
          libelle="Ouvrir le bureau"
          icone={Maximize2}
          onClick={() => navigate(ROUTE_BUREAU)}
        />
        <BoutonCommande libelle="Fermer" icone={X} onClick={fermer} />
      </div>
    </aside>
  )
}

function BoutonCommande({
  libelle,
  icone: Icone,
  onClick
}: {
  libelle: string
  icone: LucideIcon
  onClick(): void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={libelle}
      title={libelle}
      onClick={onClick}
      className="inline-flex size-7 cursor-default items-center justify-center rounded-full border border-bordure bg-surface/90 text-texte-doux transition-colors duration-(--duree-etat) hover:bg-surface hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
    >
      <Icone aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
    </button>
  )
}
