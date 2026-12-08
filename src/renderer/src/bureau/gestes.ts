// Ce que fait un personnage de ses mains à un instant donné : il tape s'il travaille, il marche
// s'il se déplace, et, libre, il reste assis normalement en ne faisant qu'un geste de temps en
// temps. Fonction pure du temps et de l'agent : chacun a son propre calendrier de gestes, si
// bien que les agents ne boivent ni ne s'étirent tous en même temps.
import type { ActiviteAgent } from '@shared/contrat'
import type { Pose } from './personnages'
import { placeDe, postureDe, type Personnage } from './simulation'
import { tirage } from './vie'

/** Un agent libre assis fait au plus un geste par période. */
export const PERIODE_DES_GESTES_MS = 20_000

/** Un geste occupe une part des périodes, pour la durée donnée. L'étirement est rare et bref :
 *  bras levés, il attire l'œil. */
const GESTES = [
  { pose: 'tasse', part: 0.4, dureeMs: 2_800 },
  { pose: 'etire', part: 0.06, dureeMs: 1_400 },
  // Le bâillement vient de la fatigue et du soir (voir `partDe`) : en journée, reposé, jamais.
  { pose: 'baille', part: 0, dureeMs: 2_000 }
] as const satisfies readonly { pose: Pose; part: number; dureeMs: number }[]

/** Fatigué, on s'étire plus souvent : jusqu'à ce surcroît de part des périodes. */
const ETIREMENTS_EN_PLUS_FATIGUE = 0.14
/** Bâillements : un peu avec la fatigue, nettement plus le soir. */
const BAILLEMENTS_FATIGUE = 0.04
const BAILLEMENTS_DU_SOIR = 0.18

export type Geste = (typeof GESTES)[number]['pose']

/** Places où l'on se tient debout une tasse à la main. */
const PLACES_A_TASSE: ReadonlySet<string> = new Set(['cafe', 'frigo', 'fontaine', 'detente_debout'])

/** Décalage propre à chaque agent, pour que tous ne clignent pas ou ne tapent pas en même temps. */
export function phase(agentId: string): number {
  return Math.floor(tirage(agentId) * PERIODE_DES_GESTES_MS)
}

/** Le geste que fait un agent libre assis à cet instant, ou `null` : il est assis normalement.
 *  `fatigue` (0 à 1) rend l'étirement et le bâillement plus fréquents, le soir aussi. */
export function gesteDuLibre(
  agentId: string,
  temps: number,
  fatigue = 0,
  soir = false
): Geste | null {
  const t = temps + phase(agentId)
  const periode = Math.floor(t / PERIODE_DES_GESTES_MS)
  const dans = t - periode * PERIODE_DES_GESTES_MS
  const las = Math.max(0, Math.min(1, fatigue))
  let tire = tirage(`${agentId}:${periode}`)
  for (const geste of GESTES) {
    const part =
      geste.pose === 'etire'
        ? geste.part + ETIREMENTS_EN_PLUS_FATIGUE * las
        : geste.pose === 'baille'
          ? BAILLEMENTS_FATIGUE * las + (soir ? BAILLEMENTS_DU_SOIR : 0)
          : geste.part
    if (tire >= part) {
      tire -= part
      continue
    }
    const debut = tirage(`${agentId}:${periode}:debut`) * (PERIODE_DES_GESTES_MS - geste.dureeMs)
    return dans >= debut && dans < debut + geste.dureeMs ? geste.pose : null
  }
  return null
}

/** Ce que fait le personnage, de façon visible même en tout petit : celui qui travaille tape au
 *  clavier ; celui qui est libre est assis, et boit, s'étire ou bâille de temps en temps. Le
 *  soir, celui qui travaille bâille aussi, entre deux rafales. */
export function poseDe(
  p: Personnage,
  activite: ActiviteAgent,
  temps: number,
  mouvementReduit: boolean,
  soir = false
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
      if (soir && gesteDuLibre(p.agentId, temps, 0, true) === 'baille') return 'baille'
      // Frappe par rafales, avec de courtes pauses pour relire.
      const enRafale = Math.sin(t / 700) + Math.sin(t / 1900) > -0.7
      if (enRafale) return Math.floor(t / 130) % 2 === 0 ? 'tape0' : 'tape1'
    }
    if (libre && !mouvementReduit && (genre === 'poste' || genre === 'detente')) {
      const geste = gesteDuLibre(p.agentId, temps, p.jauges.fatigue, soir)
      if (geste !== null) return geste
    }
    return cligne ? 'assis-cligne' : 'assis'
  }
  if (libre && genre !== undefined && PLACES_A_TASSE.has(genre)) return 'debout-tasse'
  return cligne ? 'debout-cligne' : 'debout'
}
