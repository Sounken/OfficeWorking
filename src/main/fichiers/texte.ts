// Lire un fichier pour le modifier, puis l'écrire sans rien changer d'autre que ce que
// l'utilisateur a tapé : encodage, marque d'ordre des octets et fins de ligne restent ceux du
// fichier.

export interface TexteLu {
  /** Fins de ligne en `\n`, sans marque d'ordre des octets. */
  texte: string
  marque: boolean
  crlf: boolean
  /** Pourquoi le réécrire l'abîmerait, en une phrase ; `null` s'il se modifie. */
  refus: string | null
}

const MARQUE = '\uFEFF'

export function analyserTexte(octets: Buffer): TexteLu {
  // `toString` garde la marque d'ordre des octets.
  const brut = octets.toString('utf8')
  const marque = brut.startsWith(MARQUE)
  const ecrit = marque ? brut.slice(1) : brut
  const texte = ecrit.replace(/\r\n/g, '\n')
  const crlf = texte.length < ecrit.length
  const refus = ((): string | null => {
    if (!Buffer.from(brut, 'utf8').equals(octets)) {
      return "Ce fichier n'est pas en UTF-8 : l'enregistrer ici abîmerait ses accents."
    }
    const lignes = texte.split('\n').length - 1
    if (texte.includes('\r') || (crlf && ecrit.length - texte.length < lignes)) {
      return "Les fins de ligne de ce fichier sont mélangées : l'enregistrer ici les changerait toutes."
    }
    return null
  })()
  return { texte, marque, crlf, refus }
}

/** Le texte de l'utilisateur, dans la forme du fichier d'origine. */
export function remettreEnForme(texte: string, { marque, crlf }: TexteLu): string {
  const propre = texte.replace(/\r\n?/g, '\n')
  return (marque ? MARQUE : '') + (crlf ? propre.replace(/\n/g, '\r\n') : propre)
}
