// Ce que les personnages se disent pendant une pause. Tout est écrit ici : aucun appel à
// Claude, donc aucun jeton dépensé pour animer le bureau.
import type { GenrePlace } from './plan'

const PETITES_PHRASES: Partial<Record<GenrePlace, readonly string[]>> = {
  cafe: [
    'Troisième café. J’arrête au cinquième.',
    'Qui a fini le café sans en refaire ?',
    'Ce café a le goût d’un lundi.',
    'Un café, et je relis tout. Juré.'
  ],
  frigo: [
    'Qui a pris mon yaourt ?',
    'Il y avait pourtant une étiquette dessus.',
    'Ce plat est là depuis la version précédente.'
  ],
  fontaine: [
    'Tu as vu la dernière relecture ?',
    'Il paraît qu’on change encore le plan du bureau.',
    'On dit que la réunion de 14 h saute.'
  ],
  distributeur: [
    'Il a encore gardé ma pièce.',
    'B4. Toujours B4.',
    'Un jour, il rendra la monnaie.'
  ],
  fenetre: [
    'Il fait beau. On compile dehors ?',
    'Tiens, il pleut. Bon temps pour relire du code.',
    'Deux minutes d’air, et j’y retourne.'
  ],
  bibliotheque: [
    'Je cherchais la doc, j’ai trouvé un roman.',
    'Ce manuel est plus vieux que moi.',
    'La réponse est dans la doc. Toujours.'
  ],
  detente: ['Cinq minutes, pas plus.', 'Je réfléchis mieux assis ici.', 'Pause méritée.'],
  visite: [
    'Tu as deux minutes ?',
    'Tu peux jeter un œil à mon écran ?',
    'Dis, tu déjeunes où ce midi ?',
    'Ça avance, de ton côté ?'
  ]
}

const REPONSES_A_UNE_VISITE = [
  'Oui, dis-moi.',
  'Deux minutes, je finis ça.',
  'Vas-y, je t’écoute.',
  'Tu tombes bien.'
] as const

const REPONSES_EN_PAUSE = [
  'Ne m’en parle pas.',
  'Ah, toi aussi ?',
  'J’allais le dire.',
  'On en reparle au café.',
  'Carrément.'
] as const

function tirer<T>(liste: readonly T[], tirage: number): T {
  return liste[Math.min(liste.length - 1, Math.floor(tirage * liste.length))]
}

/** Petite phrase de qui arrive à une place de ce genre ; `null` si l'on n'y dit rien.
 *  `tirage` : un nombre au hasard entre 0 et 1. */
export function petitePhrase(genre: GenrePlace, tirage: number): string | null {
  const phrases = PETITES_PHRASES[genre]
  return phrases ? tirer(phrases, tirage) : null
}

/** Ce que répond le collègue : celui qu'on vient voir à son poste, ou le voisin de pause. */
export function reponseA(genre: GenrePlace, tirage: number): string {
  return tirer(genre === 'visite' ? REPONSES_A_UNE_VISITE : REPONSES_EN_PAUSE, tirage)
}
