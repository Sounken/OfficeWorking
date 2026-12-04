import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@renderer/lib/utils'
import './texte-riche.css'

// Le HTML brut écrit dans le Markdown n'est pas interprété (pas de rehype-raw). Les liens
// s'ouvrent hors de la fenêtre ; les images, qui viendraient d'ailleurs, sont remplacées par
// leur texte.
const composants: Components = {
  a: ({ href, title, children }) => (
    <a href={href} title={title} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  img: ({ alt }) => <span className="text-texte-doux">[image{alt ? ` : ${alt}` : ''}]</span>,
  table: ({ children }) => (
    <div className="tableau">
      <table>{children}</table>
    </div>
  )
}

const extensions = [remarkGfm]

/** Markdown d'un agent : titres, listes, tableaux, code, liens. */
export function TexteRiche({
  texte,
  className
}: {
  texte: string
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('texte-riche', className)}>
      <Markdown remarkPlugins={extensions} components={composants}>
        {texte}
      </Markdown>
    </div>
  )
}
