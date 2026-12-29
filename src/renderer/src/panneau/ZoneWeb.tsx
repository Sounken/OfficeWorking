import { useEffect, useRef, useState } from 'react'
import { APPAREILS, type VueWeb, type ZoneVue } from '@shared/contrat'
import { seCroisent, zoneDeLaPage } from './zone-web'

/** Ce qui se pose par-dessus la fenêtre : menus, info-bulles, modales et leur voile. */
const PAR_DESSUS =
  '[data-radix-popper-content-wrapper], [role="dialog"], [role="alertdialog"], [data-slot$="-overlay"]'

function rectangle(element: Element): Pick<ZoneVue, 'x' | 'y' | 'largeur' | 'hauteur'> {
  const { x, y, width, height } = element.getBoundingClientRect()
  return { x, y, largeur: width, hauteur: height }
}

/** La place de la page dans le panneau. La page est dessinée par le moteur, au-dessus de la
 *  fenêtre : quand un menu ou une modale doit passer devant, son image prend sa place. */
export function ZoneWeb({
  projetId,
  vue,
  appareilId
}: {
  projetId: string
  vue: VueWeb
  appareilId: string | null
}): React.JSX.Element {
  const place = useRef<HTMLDivElement>(null)
  const [zone, setZone] = useState<ZoneVue | null>(null)
  const [apercu, setApercu] = useState<string | null>(null)
  const appareil = APPAREILS.find(({ id }) => id === appareilId)

  useEffect(() => {
    const element = place.current
    if (!element) return
    let actif = true
    let couverte = false
    let image = 0
    const poser = (): void => {
      const nouvelle = zoneDeLaPage(rectangle(element), appareil)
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
  }, [projetId, vue, appareil])

  const cadre = zone && {
    width: zone.largeur,
    height: zone.hauteur,
    borderRadius: appareil ? 28 * zone.echelle : 0
  }
  return (
    <div
      ref={place}
      className="flex min-h-0 flex-1 items-center justify-center overflow-clip bg-fond-page"
    >
      {cadre && (
        <div
          style={cadre}
          className={
            appareil
              ? 'shrink-0 overflow-clip bg-surface outline-8 outline-bordure-forte'
              : 'size-full shrink-0'
          }
        >
          {apercu && <img src={apercu} alt="" className="size-full object-cover object-top-left" />}
        </div>
      )}
    </div>
  )
}
