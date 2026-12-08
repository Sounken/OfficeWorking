/** Aperçu en texte simple d'un texte Markdown : sans titres, puces, gras, code ni liens, sur une
 *  seule ligne. Les titres deviennent « Titre : » et les lignes se suivent séparées par un
 *  point-virgule quand rien ne les sépare déjà. Sert à l'aperçu replié d'un retour de mission. */
export function apercuTexteSimple(markdown: string): string {
  let dansCode = false
  const lignes: string[] = []
  for (const brute of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(brute)) {
      dansCode = !dansCode
      continue
    }
    let ligne = brute.trim()
    if (dansCode || ligne === '' || /^([-*_])(\s*\1){2,}$/.test(ligne)) continue
    const titre = /^#{1,6}\s+(.*)$/.exec(ligne)
    ligne = ligne
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s?/, '')
      .replace(/^([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/, '')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/(?<![\w*])[*_]([^*_\n]+)[*_](?![\w*])/g, '$1')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\s+/g, ' ')
      .trim()
    if (ligne === '') continue
    lignes.push(titre && !/[.!?:;…]$/.test(ligne) ? `${ligne} :` : ligne)
  }
  return lignes.reduce(
    (texte, ligne) =>
      texte === '' ? ligne : `${texte}${/[.!?:;…]$/.test(texte) ? ' ' : ' ; '}${ligne}`,
    ''
  )
}
