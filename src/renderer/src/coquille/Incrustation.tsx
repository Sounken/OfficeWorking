import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { Maximize2, MoveDiagonal, MoveDiagonal2, X, type LucideIcon } from 'lucide-react'
import { Bureau } from '@renderer/bureau/Bureau'
import { HAUTEUR_PX, LARGEUR_PX } from '@renderer/bureau/rendu'
import {
  LARGEUR_MINIMALE_PX,
  apercuTient,
  bornerLargeur,
  coinLePlusProche,
  ecrireCoin,
  VARIABLE_HAUTEUR_BANDEAUX,
  ecrireLargeur,
  largeurApresPas,
  largeurMaximale,
  largeurReservee,
  largeurTiree,
  lireCoin,
  lireLargeur,
  type Coin,
  type Zone
} from '@renderer/lib/incrustation'
import { cn } from '@renderer/lib/utils'
import { useProprietesBureau } from './useProprietesBureau'

const ROUTE_BUREAU = '/bureau'
const PROPORTION_PLAN = LARGEUR_PX / HAUTEUR_PX
/** Comme un curseur : vers le haut ou la droite agrandit. */
const SENS_DES_FLECHES: Partial<Record<string, 1 | -1>> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1
}
/** En deçà, un appui sur la scène est un clic qui ouvre le bureau, pas le début d'un glisser. */
const SEUIL_GLISSER_PX = 4
const TRANSITION_RANGEMENT =
  'translate var(--duree-modale) var(--courbe-sortie), top var(--duree-modale) var(--courbe-sortie)'

// L'aperçu se pose dans la colonne que lui réserve `largeurReservee`, aux mêmes marges que le
// contenu : il ne couvre jamais de texte.
const GAUCHE = 'left-2'
const DROITE = 'right-2'
/** Sous la barre de titre et sous les bandeaux du contenu (`--hauteur-bandeaux`, écrite par la
 *  coquille) : l'aperçu descend quand un bandeau apparaît, et remonte quand il part. */
const HAUT =
  'top-[calc(var(--hauteur-barre-titre)+var(--hauteur-bandeaux,0px))] motion-safe:transition-[top] motion-safe:duration-(--duree-modale) motion-safe:ease-(--courbe-sortie)'
const BAS = 'bottom-2'

function placement(coin: Coin): string {
  const vertical = coin.startsWith('haut') ? HAUT : BAS
  const horizontal = coin.endsWith('gauche') ? GAUCHE : DROITE
  return `${vertical} ${horizontal}`
}

/** La poignée de taille va dans l'angle opposé au coin de rangement, qui reste fixe ; les
 *  boutons, en haut, se mettent du côté de ce coin pour ne jamais la croiser. */
function placementPoignee(coin: Coin): string {
  const vertical = coin.startsWith('haut') ? 'bottom-2' : 'top-2'
  const horizontal = coin.endsWith('gauche') ? 'right-2' : 'left-2'
  return `${vertical} ${horizontal}`
}

function placementBoutons(coin: Coin): string {
  return coin.endsWith('gauche') ? 'left-2' : 'right-2'
}

/** La diagonale de la poignée : haut-gauche vers bas-droite, ou l'autre. */
function poigneeDescendante(coin: Coin): boolean {
  return coin === 'bas-droite' || coin === 'haut-gauche'
}

/** La fenêtre moins les bandeaux : si l'aperçu ne tient plus dessous, il rétrécit. */
function zoneFenetre(): Zone {
  const bandeaux = parseFloat(
    document.documentElement.style.getPropertyValue(VARIABLE_HAUTEUR_BANDEAUX)
  )
  return {
    largeur: window.innerWidth,
    hauteur: window.innerHeight - (Number.isFinite(bandeaux) ? bandeaux : 0)
  }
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
  /** La largeur choisie ; celle affichée y revient quand la fenêtre le permet de nouveau. */
  const [largeurVoulue, setLargeurVoulue] = useState(lireLargeur)
  const [zone, setZone] = useState(zoneFenetre)
  const cadreRef = useRef<HTMLElement>(null)
  const reserveRef = useRef<HTMLDivElement>(null)
  const appuiRef = useRef<{ x: number; y: number; glisse: boolean } | null>(null)
  const tirageRef = useRef<{ x: number; y: number; depart: number; largeur: number } | null>(null)

  useEffect(() => {
    const mesurer = (): void => setZone(zoneFenetre())
    window.addEventListener('resize', mesurer)
    // La coquille écrit la hauteur des bandeaux dans le style de la racine.
    const observateur = new MutationObserver(mesurer)
    observateur.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    return () => {
      window.removeEventListener('resize', mesurer)
      observateur.disconnect()
    }
  }, [])

  const largeur = bornerLargeur(largeurVoulue, zone, PROPORTION_PLAN)
  const surLaPage = pathname === ROUTE_BUREAU
  // Fermée, elle ne revient qu'après un passage par la page du bureau, comme dans Arc.
  if (surLaPage && etat !== 'ouverte') setEtat('ouverte')
  // Trop étroite, la fenêtre n'a pas de place pour l'aperçu à côté du contenu : il revient
  // quand elle s'élargit.
  if (surLaPage || etat === 'fermee' || !apercuTient(zone, PROPORTION_PLAN)) return null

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

  function changerLargeur(nouvelle: number): void {
    ecrireLargeur(nouvelle)
    setLargeurVoulue(nouvelle)
  }

  // Tirer la poignée ne doit ni déplacer l'incrustation ni ouvrir le bureau : ses événements
  // ne remontent pas jusqu'au cadre.
  function surAppuiPoignee(evenement: PointerEvent<HTMLElement>): void {
    evenement.stopPropagation()
    if (evenement.button !== 0) return
    evenement.currentTarget.setPointerCapture(evenement.pointerId)
    tirageRef.current = { x: evenement.clientX, y: evenement.clientY, depart: largeur, largeur }
  }

  function surTiragePoignee(evenement: PointerEvent<HTMLElement>): void {
    evenement.stopPropagation()
    const tirage = tirageRef.current
    const cadre = cadreRef.current
    if (!tirage || !cadre) return
    tirage.largeur = largeurTiree(
      tirage.depart,
      { x: evenement.clientX - tirage.x, y: evenement.clientY - tirage.y },
      coin,
      zoneFenetre(),
      PROPORTION_PLAN
    )
    // Suivi direct du pointeur, hors de React, comme pour le déplacement ; la colonne réservée
    // suit, pour que le contenu se resserre au lieu d'être couvert pendant le geste.
    cadre.style.width = `${tirage.largeur}px`
    if (reserveRef.current) {
      reserveRef.current.style.width = `${largeurReservee(tirage.largeur, coin)}px`
    }
  }

  function surFinTirage(evenement: PointerEvent<HTMLElement>): void {
    evenement.stopPropagation()
    const tirage = tirageRef.current
    tirageRef.current = null
    if (tirage) changerLargeur(tirage.largeur)
  }

  function surTouchePoignee(evenement: KeyboardEvent<HTMLElement>): void {
    const zoneActuelle = zoneFenetre()
    const sens = SENS_DES_FLECHES[evenement.key]
    const nouvelle =
      sens !== undefined
        ? largeurApresPas(largeur, sens, zoneActuelle, PROPORTION_PLAN)
        : evenement.key === 'Home'
          ? bornerLargeur(LARGEUR_MINIMALE_PX, zoneActuelle, PROPORTION_PLAN)
          : evenement.key === 'End'
            ? largeurMaximale(zoneActuelle, PROPORTION_PLAN)
            : null
    if (nouvelle === null) return
    evenement.preventDefault()
    changerLargeur(nouvelle)
  }

  function fermer(): void {
    if (cadreRef.current?.contains(document.activeElement)) {
      document.getElementById(idContenu)?.focus()
    }
    setEtat('en_fermeture')
  }

  return (
    <>
      {/* La colonne de l'aperçu dans la rangée de la coquille : le contenu se resserre à côté.
        À gauche, elle passe avant la navigation. */}
      <div
        ref={reserveRef}
        aria-hidden="true"
        className={cn('shrink-0', coin.endsWith('gauche') && '-order-1')}
        style={{ width: largeurReservee(largeur, coin) }}
      />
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
          placement(coin),
          etat === 'en_fermeture' ? 'fermeture-calque pointer-events-none' : 'apparition-calque'
        )}
        style={{
          width: largeur,
          aspectRatio: `${LARGEUR_PX} / ${HAUTEUR_PX}`
        }}
      >
        <Bureau presentation="miniature" {...proprietes} />
        <div
          className={cn('absolute top-2 flex gap-1', APPARITION_AU_SURVOL, placementBoutons(coin))}
        >
          <BoutonCommande
            libelle="Ouvrir le bureau"
            icone={Maximize2}
            onClick={() => navigate(ROUTE_BUREAU)}
          />
          <BoutonCommande libelle="Fermer" icone={X} onClick={fermer} />
        </div>
        <PoigneeTaille
          coin={coin}
          largeur={largeur}
          largeurMaximale={largeurMaximale(zone, PROPORTION_PLAN)}
          onPointerDown={surAppuiPoignee}
          onPointerMove={surTiragePoignee}
          onPointerUp={surFinTirage}
          onPointerCancel={surFinTirage}
          onKeyDown={surTouchePoignee}
        />
      </aside>
    </>
  )
}

const APPARITION_AU_SURVOL =
  'opacity-0 transition-opacity duration-(--duree-etat) group-focus-within/incrustation:opacity-100 group-hover/incrustation:opacity-100'
const PASTILLE =
  'inline-flex size-7 items-center justify-center rounded-full border border-bordure bg-surface/90 text-texte-doux transition-colors duration-(--duree-etat) hover:bg-surface hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert'

interface ProprietesPoignee {
  coin: Coin
  largeur: number
  largeurMaximale: number
  onPointerDown(evenement: PointerEvent<HTMLElement>): void
  onPointerMove(evenement: PointerEvent<HTMLElement>): void
  onPointerUp(evenement: PointerEvent<HTMLElement>): void
  onPointerCancel(evenement: PointerEvent<HTMLElement>): void
  onKeyDown(evenement: KeyboardEvent<HTMLElement>): void
}

/** Un curseur au sens de l'accessibilité : nommé, il annonce la largeur et ses bornes, et se
 *  règle aux flèches. */
function PoigneeTaille({
  coin,
  largeur,
  largeurMaximale,
  ...evenements
}: ProprietesPoignee): React.JSX.Element {
  const descendante = poigneeDescendante(coin)
  const Icone = descendante ? MoveDiagonal2 : MoveDiagonal
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Taille de l'aperçu"
      aria-valuemin={Math.min(LARGEUR_MINIMALE_PX, largeurMaximale)}
      aria-valuemax={largeurMaximale}
      aria-valuenow={largeur}
      aria-valuetext={`${largeur} pixels de large`}
      title="Redimensionner"
      {...evenements}
      className={cn(
        'absolute',
        PASTILLE,
        APPARITION_AU_SURVOL,
        placementPoignee(coin),
        descendante ? 'cursor-nwse-resize' : 'cursor-nesw-resize'
      )}
    >
      <Icone aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
    </div>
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
      className={cn('cursor-default', PASTILLE)}
    >
      <Icone aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
    </button>
  )
}
