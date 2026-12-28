import { StringDecoder } from 'node:string_decoder'

// Ce qu'une commande affiche, gardé dans une taille bornée : le début, qui dit ce qui se passe, et
// surtout la fin, où se trouvent le résultat et l'erreur.

const TETE_MAX = 10_000
const QUEUE_MAX = 20_000

export interface CollecteurSortie {
  ajouter(morceau: Buffer): void
  texte(): string
}

export function collecterSortie(teteMax = TETE_MAX, queueMax = QUEUE_MAX): CollecteurSortie {
  // Un caractère accentué peut arriver coupé entre deux morceaux.
  const decodeur = new StringDecoder('utf8')
  let tete = ''
  let queue = ''
  let omis = 0

  return {
    ajouter(morceau) {
      const texte = decodeur.write(morceau)
      const place = teteMax - tete.length
      tete += texte.slice(0, place)
      queue += texte.slice(place)
      if (queue.length > queueMax) {
        omis += queue.length - queueMax
        queue = queue.slice(-queueMax)
      }
    },
    texte() {
      return omis === 0 ? tete + queue : `${tete}\n[… ${omis} caractères omis …]\n${queue}`
    }
  }
}
