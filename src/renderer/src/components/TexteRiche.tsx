import { useMemo, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@renderer/lib/utils'
import {
  cheminDeLAdresse,
  extraireCheminsImages,
  remarkImagesCitees,
  SCHEMA_IMAGE
} from '@renderer/lib/images-citees'
import { VisionneuseImages } from './VisionneuseImages'
import './texte-riche.css'

// Le HTML brut écrit dans le Markdown n'est pas interprété (pas de rehype-raw). Les liens
// s'ouvrent hors de la fenêtre ; les images, qui viendraient d'ailleurs, sont remplacées par
// leur texte. Un chemin d'image du disque devient un lien qui ouvre la visionneuse.
const composantsCommuns: Components = {
  img: ({ alt }) => <span className="text-texte-doux">[image{alt ? ` : ${alt}` : ''}]</span>,
  table: ({ children }) => (
    <div className="tableau">
      <table>{children}</table>
    </div>
  )
}

const extensions = [remarkGfm, remarkImagesCitees]

/** Les liens `image-locale:` que le plugin a ajoutés passent ; les autres suivent la règle
 *  de react-markdown. */
const garderLesImages = (url: string): string =>
  url.startsWith(SCHEMA_IMAGE) ? url : defaultUrlTransform(url)

/** Markdown d'un agent : titres, listes, tableaux, code, liens. */
export function TexteRiche({
  texte,
  className
}: {
  texte: string
  className?: string
}): React.JSX.Element {
  const [ouverte, setOuverte] = useState<number | null>(null)
  const [horsListe, setHorsListe] = useState<string | null>(null)
  const chemins = useMemo(() => extraireCheminsImages(texte), [texte])

  // Stable tant que les chemins cités ne changent pas : sinon les liens sont remontés à chaque
  // rendu, et le focus que la visionneuse rend au lien à sa fermeture tombe sur `body`.
  const composants = useMemo<Components>(
    () => ({
      ...composantsCommuns,
      a: ({ href, title, children }) => {
        const chemin = cheminDeLAdresse(href)
        if (chemin === null) {
          return (
            <a href={href} title={title} target="_blank" rel="noreferrer">
              {children}
            </a>
          )
        }
        const position = chemins.indexOf(chemin)
        return (
          <a
            href="#"
            title="Voir l'image"
            onClick={(evenement) => {
              evenement.preventDefault()
              // Un chemin que le texte brut ne contient pas (caractère échappé en Markdown)
              // s'ouvre seul plutôt que de montrer une autre image.
              setHorsListe(position === -1 ? chemin : null)
              setOuverte(position === -1 ? 0 : position)
            }}
          >
            {children}
          </a>
        )
      }
    }),
    [chemins]
  )

  return (
    <div className={cn('texte-riche', className)}>
      <Markdown remarkPlugins={extensions} components={composants} urlTransform={garderLesImages}>
        {texte}
      </Markdown>
      <VisionneuseImages
        chemins={horsListe === null ? chemins : [horsListe]}
        ouverte={ouverte}
        onChanger={setOuverte}
      />
    </div>
  )
}
