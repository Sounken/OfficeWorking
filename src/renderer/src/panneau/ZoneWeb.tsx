import { useEffect, useRef, useState } from 'react'
import { BatteryFull, Signal, Wifi } from 'lucide-react'
import { APPAREILS, type Appareil, type VueWeb, type ZoneVue } from '@shared/contrat'
import { CADRES, type Cadre } from './cadres/cadres'
import { estClaire, seCroisent, zoneDeLaPage } from './zone-web'

const BLANC = 'rgb(255, 255, 255)'
const encreSur = (fond: string): string => (estClaire(fond) ? 'black' : 'white')

/** Ce qui se pose par-dessus la fenêtre : menus, info-bulles, modales et leur voile. */
const PAR_DESSUS =
  '[data-radix-popper-content-wrapper], [role="dialog"], [role="alertdialog"], [data-slot$="-overlay"]'

function rectangle(element: Element): Pick<ZoneVue, 'x' | 'y' | 'largeur' | 'hauteur'> {
  const { x, y, width, height } = element.getBoundingClientRect()
  return { x, y, largeur: width, hauteur: height }
}

/** L'appareil autour de la page, dessiné à sa taille puis réduit d'un bloc. Le moteur pose la page
 *  par-dessus, entre la barre d'état et la bande du bas : l'îlot et la caméra de l'image restent donc visibles. */
function AppareilDessine({
  appareil,
  cadre,
  echelle,
  couleurHaut,
  couleurBas,
  apercu
}: {
  appareil: Appareil
  cadre: Cadre
  echelle: number
  couleurHaut: string | null
  couleurBas: string | null
  apercu: string | null
}): React.JSX.Element {
  const { largeur, hauteur, barre, bas, rayon } = appareil
  const fondHaut = couleurHaut ?? BLANC
  const fondBas = couleurBas ?? BLANC
  return (
    <div
      className="shrink-0"
      style={{ width: cadre.largeur * echelle, height: cadre.hauteur * echelle }}
    >
      <div
        className="relative origin-top-left"
        style={{ width: cadre.largeur, height: cadre.hauteur, scale: echelle }}
      >
        <div
          className="absolute flex flex-col justify-between overflow-clip"
          style={{
            left: cadre.gauche,
            top: cadre.haut,
            width: largeur,
            height: hauteur,
            borderRadius: rayon,
            // Sous les coins arrondis de la page, chaque moitié montre la couleur de sa bande.
            background: `linear-gradient(${fondHaut} 50%, ${fondBas} 50%)`
          }}
        >
          <div
            aria-hidden="true"
            className="flex items-center justify-between font-semibold"
            style={{
              height: barre,
              color: encreSur(fondHaut),
              paddingInline: Math.max(12, rayon * 0.7),
              fontSize: barre > 30 ? 16 : 12
            }}
          >
            <span>9:41</span>
            <span className="flex items-center gap-1 [&>svg]:size-[1.15em]">
              <Signal />
              <Wifi />
              <BatteryFull />
            </span>
          </div>
          {apercu && (
            <img src={apercu} alt="" className="min-h-0 w-full flex-1 object-cover object-top" />
          )}
          <div
            aria-hidden="true"
            className="flex items-end justify-center"
            style={{ height: bas, paddingBottom: bas / 4 }}
          >
            {bas > 0 && (
              <span className="h-1 w-1/3 rounded-sm" style={{ background: encreSur(fondBas) }} />
            )}
          </div>
        </div>
        <img
          src={cadre.image}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 size-full"
        />
      </div>
    </div>
  )
}

/** La place de la page dans le panneau. La page est dessinée par le moteur, au-dessus de la
 *  fenêtre : quand un menu ou une modale doit passer devant, son image prend sa place. */
export function ZoneWeb({
  projetId,
  vue,
  appareilId,
  couleurHaut,
  couleurBas
}: {
  projetId: string
  vue: VueWeb
  appareilId: string | null
  couleurHaut: string | null
  couleurBas: string | null
}): React.JSX.Element {
  const place = useRef<HTMLDivElement>(null)
  const [zone, setZone] = useState<ZoneVue | null>(null)
  const [apercu, setApercu] = useState<string | null>(null)
  const appareil = APPAREILS.find(({ id }) => id === appareilId)
  const cadre = appareil && CADRES[appareil.id]

  useEffect(() => {
    const element = place.current
    if (!element) return
    let actif = true
    let couverte = false
    let image = 0
    const poser = (): void => {
      const nouvelle = zoneDeLaPage(rectangle(element), appareil, cadre)
      setZone(nouvelle)
      if (!couverte) void window.bureau.navigateur.placer(projetId, vue, nouvelle)
    }

    async function couvrir(): Promise<void> {
      const prise = await window.bureau.navigateur.apercu(projetId, vue).catch(() => null)
      if (!actif || !couverte) return
      setApercu(prise)
      void window.bureau.navigateur.placer(projetId, vue, null)
    }
    // Tant que quelque chose flotte, sa place se relit : un menu se pose après être apparu.
    const surveiller = (): void => {
      image = 0
      const flottants = [...document.querySelectorAll(PAR_DESSUS)]
      const page = rectangle(element)
      const devant = flottants.some((flottant) => seCroisent(page, rectangle(flottant)))
      if (devant !== couverte) {
        couverte = devant
        if (devant) void couvrir()
        else {
          poser()
          setApercu(null)
        }
      }
      if (flottants.length > 0) image = requestAnimationFrame(surveiller)
    }
    const mutations = new MutationObserver(() => {
      if (image === 0) image = requestAnimationFrame(surveiller)
    })
    mutations.observe(document.body, { childList: true })
    // Une modale déjà ouverte passe devant dès le début : la page ne se pose pas sur elle.
    surveiller()
    const taille = new ResizeObserver(poser)
    taille.observe(element)
    window.addEventListener('resize', poser)
    return () => {
      actif = false
      cancelAnimationFrame(image)
      mutations.disconnect()
      taille.disconnect()
      window.removeEventListener('resize', poser)
      void window.bureau.navigateur.placer(projetId, vue, null)
    }
  }, [projetId, vue, appareil, cadre])

  return (
    <div
      ref={place}
      className="flex min-h-0 flex-1 items-center justify-center overflow-clip bg-fond-page"
    >
      {zone && appareil && cadre && (
        <AppareilDessine
          appareil={appareil}
          cadre={cadre}
          echelle={zone.echelle}
          couleurHaut={couleurHaut}
          couleurBas={couleurBas}
          apercu={apercu}
        />
      )}
      {!appareil && apercu && (
        <img src={apercu} alt="" className="size-full object-cover object-top-left" />
      )}
    </div>
  )
}
