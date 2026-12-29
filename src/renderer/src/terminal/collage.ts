/** Le texte à coller dans un terminal, tel que l'utilisateur peut le lire : ni caractère de contrôle
 *  (il pourrait refermer le collage encadré du shell), ni caractère invisible. `aConfirmer` : un saut
 *  de ligne ferait partir une commande, qu'un autre programme a pu mettre dans le presse-papiers. */
export function preparerCollage(brut: string): { texte: string; aConfirmer: boolean } {
  const texte = brut.replace(/\r\n?/g, '\n').replace(/(?![\t\n])[\p{Cc}\p{Cf}]/gu, '')
  return { texte, aConfirmer: texte.includes('\n') }
}
