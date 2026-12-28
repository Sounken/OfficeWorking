import { createContext, useContext, useMemo, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@renderer/lib/utils'
import {
  cheminDeLAdresse,
  cheminsAMontrer,
  extraireCheminsImages,
  remarkImagesCitees,
  SCHEMA_IMAGE
} from '@renderer/lib/images-citees'
import { VignetteImage } from './VignetteImage'
import { VisionneuseImages } from './VisionneuseImages'
import './texte-riche.css'

/** Au-delà, un message qui cite beaucoup d'images noierait la conversation : la visionneuse
 *  montre les suivantes. */
const VIGNETTES_MAX = 6

const OuvrirImage = createContext<(chemin: string) => void>(() => {})
const LiensLisibles = createContext(false)

// Le HTML brut écrit dans le Markdown n'est pas interprété (pas de rehype-raw). Les liens
// s'ouvrent hors de la fenêtre. Une image du disque s'affiche en vignette ; une image qui
// viendrait d'ailleurs est remplacée par son texte.
// Constants : recréés à chaque rendu, ils remonteraient liens et vignettes, et le focus que la
// visionneuse rend à sa fermeture tomberait sur `body`.
const composants: Components = {
  img: ({ src, alt }) => <ImageDuTexte adresse={src} legende={alt} />,
  a: ({ href, title, children }) => (
    <LienDuTexte href={href} title={title}>
      {children}
    </LienDuTexte>
  ),
  table: ({ children }) => (
    <div className="tableau">
      <table>{children}</table>
    </div>
  )
}

function ImageDuTexte({
  adresse,
  legende
}: {
  adresse: string | undefined
  legende: string | undefined
}): React.JSX.Element {
  const ouvrir = useContext(OuvrirImage)
  const chemin = cheminDeLAdresse(adresse)
  const remplacement = (raison?: string): React.JSX.Element => (
    <span className="text-texte-doux" title={raison}>
      [image{legende ? ` : ${legende}` : ''}]
    </span>
  )
  if (chemin === null) return remplacement()
  return (
    <VignetteImage
      chemin={chemin}
      legende={legende}
      onAgrandir={() => ouvrir(chemin)}
      siIllisible={remplacement}
    />
  )
}

function LienDuTexte({
  href,
  title,
  children
}: {
  href: string | undefined
  title: string | undefined
  children: React.ReactNode
}): React.JSX.Element {
  const ouvrir = useContext(OuvrirImage)
  const lisible = useContext(LiensLisibles)
  const chemin = cheminDeLAdresse(href)
  if (chemin === null && lisible) {
    return (
      <span>
        {children} <span className="text-texte-doux">({href})</span>
      </span>
    )
  }
  if (chemin === null) {
    return (
      <a href={href} title={title} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  }
  return (
    <a
      href="#"
      title="Voir l'image"
      onClick={(evenement) => {
        evenement.preventDefault()
        ouvrir(chemin)
      }}
    >
      {children}
    </a>
  )
}

const extensions = [remarkGfm, remarkImagesCitees]

/** Les adresses `image-locale:` que le plugin a posées passent ; les autres suivent la règle
 *  de react-markdown. */
const garderLesImages = (url: string): string =>
  url.startsWith(SCHEMA_IMAGE) ? url : defaultUrlTransform(url)

/** Markdown d'un agent : titres, listes, tableaux, code, liens, images du disque. Une image
 *  écrite `![légende](chemin)` s'affiche à sa place ; un chemin seulement cité, sous le texte. */
export function TexteRiche({
  texte,
  className,
  liensLisibles = false
}: {
  texte: string
  className?: string
  /** Un lien vers le web montre son adresse au lieu de s'ouvrir au clic : pour un agent qui lit des
   *  données sensibles, une adresse piégée pourrait en emporter une. */
  liensLisibles?: boolean
}): React.JSX.Element {
  const [ouverte, setOuverte] = useState<number | null>(null)
  const [horsListe, setHorsListe] = useState<string | null>(null)
  const chemins = useMemo(() => extraireCheminsImages(texte), [texte])
  const aMontrer = useMemo(() => cheminsAMontrer(texte), [texte])
  const enPlus = aMontrer.slice(VIGNETTES_MAX)

  function ouvrir(chemin: string): void {
    const position = chemins.indexOf(chemin)
    // Un chemin que le texte brut ne contient pas (espace dans le nom, caractère échappé en
    // Markdown) s'ouvre seul plutôt que de montrer une autre image.
    setHorsListe(position === -1 ? chemin : null)
    setOuverte(position === -1 ? 0 : position)
  }

  return (
    <OuvrirImage value={ouvrir}>
      <div className={cn('texte-riche', className)}>
        <LiensLisibles value={liensLisibles}>
          <Markdown
            remarkPlugins={extensions}
            components={composants}
            urlTransform={garderLesImages}
          >
            {texte}
          </Markdown>
        </LiensLisibles>
      </div>
      {aMontrer.length > 0 && (
        <div
          role="group"
          aria-label="Images citées"
          className="mt-2.5 flex flex-wrap items-center gap-2 empty:hidden"
        >
          {aMontrer.slice(0, VIGNETTES_MAX).map((chemin) => (
            <VignetteImage key={chemin} chemin={chemin} onAgrandir={() => ouvrir(chemin)} />
          ))}
          {enPlus.length > 0 && (
            <button
              type="button"
              onClick={() => ouvrir(enPlus[0])}
              aria-label={`Voir les autres images (${enPlus.length})`}
              className="rounded-full border border-bordure bg-surface px-3 py-1 text-libelle text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
            >
              + {enPlus.length}
            </button>
          )}
        </div>
      )}
      <VisionneuseImages
        chemins={horsListe === null ? chemins : [horsListe]}
        ouverte={ouverte}
        onChanger={setOuverte}
      />
    </OuvrirImage>
  )
}
