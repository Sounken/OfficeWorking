// Ce que fait un personnage de ses mains à un instant donné : il tape s'il travaille, il marche
// s'il se déplace, et, libre, il reste assis normalement en ne faisant qu'un geste de temps en
// temps. Fonction pure du temps et de l'agent : chacun a son propre calendrier de gestes, si
// bien que les agents ne boivent ni ne s'étirent tous en même temps.
import type { ActiviteAgent } from '@shared/contrat'
import type { Pose } from './personnages'
import { placeDe, postureDe, type Personnage } from './simulation'

/** Un agent libre assis fait au plus un geste par période. */
export const PERIODE_DES_GESTES_MS = 20_000

/** Un geste occupe une part des périodes, pour la durée donnée. L'étirement est rare et bref :
 *  bras levés, il attire l'œil. */
const GESTES = [
  { pose: 'tasse', part: 0.4, dureeMs: 2_800 },
  { pose: 'etire', part: 0.06, dureeMs: 1_400 }
] as const satisfies readonly { pose: Pose; part: number; dureeMs: number }[]

export type Geste = (typeof GESTES)[number]['pose']

/** Places où l'on se tient debout une tasse à la main. */
const PLACES_A_TASSE: ReadonlySet<string> = new Set(['cafe', 'frigo', 'fontaine', 'detente_debout'])

/** Nombre stable entre 0 et 1, propre à un texte : le calendrier d'un agent ne dépend que de lui. */
function tirage(texte: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  // Mélange final : des textes voisins (« a:1 », « a:2 ») donnent des tirages éloignés.
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  return (h >>> 0) / 4294967296
}

/** Décalage propre à chaque agent, pour que tous ne clignent pas ou ne tapent pas en même temps. */
export function phase(agentId: string): number {
  return Math.floor(tirage(agentId) * PERIODE_DES_GESTES_MS)
}

/** Le geste que fait un agent libre assis à cet instant, ou `null` : il est assis normalement. */
export function gesteDuLibre(agentId: string, temps: number): Geste | null {
  const t = temps + phase(agentId)
  const periode = Math.floor(t / PERIODE_DES_GESTES_MS)
  const dans = t - periode * PERIODE_DES_GESTES_MS
  let tire = tirage(`${agentId}:${periode}`)
  for (const geste of GESTES) {
    if (tire >= geste.part) {
      tire -= geste.part
      continue
    }
    const debut = tirage(`${agentId}:${periode}:debut`) * (PERIODE_DES_GESTES_MS - geste.dureeMs)
    return dans >= debut && dans < debut + geste.dureeMs ? geste.pose : null
  }
  return null
}

/** Ce que fait le personnage, de façon visible même en tout petit : celui qui travaille tape au
 *  clavier ; celui qui est libre est assis, et boit ou s'étire de temps en temps. */
export function poseDe(
  p: Personnage,
  activite: ActiviteAgent,
  temps: number,
  mouvementReduit: boolean
): Pose {
  const posture = postureDe(p)
  const t = temps + phase(p.agentId)
  if (posture === 'marche') return `marche${Math.floor(p.distance * 4) % 4}` as Pose
  const cligne = p.direction === 'bas' && t % 4300 < 130
  const genre = placeDe(p)?.genre
  const libre = activite === 'libre'
  if (posture === 'assis') {
    if (activite === 'travaille' && genre === 'poste') {
      // Les mains restent sur le clavier sans animation.
      if (mouvementReduit) return 'tape0'
      // Frappe par rafales, avec de courtes pauses pour relire.
      const enRafale = Math.sin(t / 700) + Math.sin(t / 1900) > -0.7
      if (enRafale) return Math.floor(t / 130) % 2 === 0 ? 'tape0' : 'tape1'
    }
    if (libre && !mouvementReduit && (genre === 'poste' || genre === 'detente')) {
      const geste = gesteDuLibre(p.agentId, temps)
      if (geste !== null) return geste
    }
    return cligne ? 'assis-cligne' : 'assis'
  }
  if (libre && genre !== undefined && PLACES_A_TASSE.has(genre)) return 'debout-tasse'
  return cligne ? 'debout-cligne' : 'debout'
}
