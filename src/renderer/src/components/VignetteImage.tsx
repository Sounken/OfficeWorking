import { useEffect, useRef, useState } from 'react'
import { nomDuFichier, useImageLocale } from '@renderer/lib/image-locale'

interface Proprietes {
  chemin: string
  /** Ce que montre l'image ; à défaut, le nom du fichier. */
  legende?: string
  onAgrandir: () => void
  /** À la place de la vignette quand l'image ne se lit pas ; rien par défaut. */
  siIllisible?: (raison: string) => React.ReactNode
}

/** Vignette d'une image du disque dans un message, qui s'agrandit au clic. Sa hauteur est fixe,
 *  image chargée ou non : la conversation ne saute pas, et l'image n'y prend pas toute la place.
 *  L'image n'est lue qu'une fois la vignette à l'écran : un long fil peut en citer beaucoup. */
export function VignetteImage({
  chemin,
  legende,
  onAgrandir,
  siIllisible
}: Proprietes): React.JSX.Element {
  const cadre = useRef<HTMLButtonElement>(null)
  const [vue, setVue] = useState(false)
  const resultat = useImageLocale(vue ? chemin : null)
  const nom = legende || nomDuFichier(chemin)

  useEffect(() => {
    if (vue || !cadre.current) return
    const observateur = new IntersectionObserver((entrees) => {
      if (entrees.some((entree) => entree.isIntersecting)) setVue(true)
    })
    observateur.observe(cadre.current)
    return () => observateur.disconnect()
  }, [vue])

  if (resultat?.reussi === false) return <>{siIllisible?.(resultat.message)}</>
  return (
    <button
      ref={cadre}
      type="button"
      onClick={onAgrandir}
      aria-label={`Agrandir l'image « ${nom} »`}
      title={nom}
      className="inline-flex h-32 min-w-20 cursor-zoom-in items-center justify-center overflow-hidden rounded-lg border border-bordure bg-fond-page align-bottom transition-[border-color] duration-(--duree-etat) hover:border-bordure-forte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
    >
      {resultat && (
        <img
          src={resultat.adresse}
          alt=""
          className="fondu block max-h-full max-w-60 object-contain"
        />
      )}
    </button>
  )
}
