import { extname } from 'path'

// Ce que les vues du panneau acceptent d'ouvrir. Fonctions pures ; les vues sont dans `vues.ts`.

const RECHERCHE = 'https://www.google.com/search?q='

const HOTE_LOCAL = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i
const ADRESSE_IP = /^\d{1,3}(?:\.\d{1,3}){3}$/

export function estLocale(adresse: string): boolean {
  try {
    return HOTE_LOCAL.test(new URL(adresse).hostname)
  } catch {
    return false
  }
}

/** Le web seulement : ni fichier du poste, ni page interne de Chromium, ni script. */
export function estOuvrable(adresse: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(adresse).protocol)
  } catch {
    return false
  }
}

/** L'adresse à ouvrir pour ce que l'utilisateur a tapé ; une recherche si ce n'en est pas une.
 *  `null` : rien à ouvrir, ou une adresse que la vue refuse (`file:`, `javascript:`). */
export function adresseSaisie(saisie: string): string | null {
  const texte = saisie.trim()
  if (texte === '') return null
  if (/^https?:\/\//i.test(texte)) return estOuvrable(texte) ? new URL(texte).href : null
  // « localhost:5173 » a la forme d'un protocole : le port la distingue de « javascript:… ».
  if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(texte)) return null
  const hote = /^(\[[\da-f:]+\]|[^\s/:?#]+)(?::\d{1,5})?(?:[/?#]\S*)?$/i.exec(texte)?.[1]
  const interne = hote !== undefined && (HOTE_LOCAL.test(hote) || ADRESSE_IP.test(hote))
  const adresse = hote !== undefined && (interne || hote.includes('.') || /:\d/.test(texte))
  if (!adresse) return RECHERCHE + encodeURIComponent(texte)
  // Un serveur local ou une adresse du réseau n'a le plus souvent pas de certificat.
  const url = `${interne || !hote.includes('.') ? 'http' : 'https'}://${texte}`
  return estOuvrable(url) ? new URL(url).href : null
}

/** Ce que la vue « Page » sert d'un projet : de quoi afficher une maquette, rien d'autre. */
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
}

const PAGES = new Set(['.html', '.htm', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp'])

/** Vrai pour un fichier qui se montre seul, pas pour une feuille de style ou un script. */
export function estUnePage(chemin: string): boolean {
  return PAGES.has(extname(chemin).toLowerCase())
}

/** Le type d'un fichier servi à une page ; `null` s'il ne l'est pas : autre extension, ou élément
 *  caché (`.env`, `.git`). */
export function typeServi(chemin: string): string | null {
  if (chemin.split(/[\\/]/).some((partie) => partie.startsWith('.'))) return null
  return TYPES[extname(chemin).toLowerCase()] ?? null
}

/** D'où une maquette charge ses styles, polices, scripts et photos. Une liste fermée : par une
 *  image de n'importe quel site, un script de la page ferait sortir ce qu'il lit du projet. */
export const SITES_DES_MAQUETTES = [
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net',
  'https://unpkg.com',
  'https://cdnjs.cloudflare.com',
  'https://images.unsplash.com'
]

export const REGLES_DE_LA_PAGE = [
  `default-src 'self' ${SITES_DES_MAQUETTES.join(' ')} data: blob: 'unsafe-inline' 'unsafe-eval'`,
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "worker-src 'none'",
  "form-action 'none'",
  "webrtc 'block'"
].join('; ')

export function estUneRecherche(adresse: string): boolean {
  return adresse.startsWith(RECHERCHE)
}
