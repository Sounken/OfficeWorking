import { colorer, type familleDe, type GenreJeton } from './coloration'

const CLASSES_JETON: Record<GenreJeton, string> = {
  mot_cle: 'text-(--terminal-magenta-vif)',
  chaine: 'text-(--terminal-cyan-vif)',
  nombre: 'text-(--terminal-bleu-vif)',
  commentaire: 'text-texte-doux'
}

/** Une ligne de code, colorée ; une ligne vide garde sa hauteur. */
export function LigneColoree({
  texte: ligne,
  famille
}: {
  texte: string
  famille: ReturnType<typeof familleDe>
}): React.ReactNode {
  if (!ligne) return ' '
  return colorer(ligne, famille).map(({ texte, genre }, rang) =>
    genre ? (
      <span key={rang} className={CLASSES_JETON[genre]}>
        {texte}
      </span>
    ) : (
      texte
    )
  )
}
