import type { CpuInfo } from 'os'
import { describe, expect, it } from 'vitest'
import { pourcentageProcesseur, releverProcesseur } from './calculs-machine'

function coeur(actif: number, repos: number): CpuInfo {
  return {
    model: 'test',
    speed: 0,
    times: { user: actif, nice: 0, sys: 0, irq: 0, idle: repos }
  }
}

describe('pourcentage du processeur', () => {
  it('mesure la charge entre deux relevés, tous cœurs confondus', () => {
    const avant = releverProcesseur([coeur(100, 900), coeur(200, 800)])
    // Entre les deux : le premier cœur travaille 75 ms sur 100, le second 25 ms sur 100.
    const apres = releverProcesseur([coeur(175, 925), coeur(225, 875)])

    expect(pourcentageProcesseur(avant, apres)).toBe(50)
  })

  it('compte le temps système et les interruptions comme du travail', () => {
    const avant = releverProcesseur([coeur(0, 0)])
    const apres = releverProcesseur([
      { model: 'test', speed: 0, times: { user: 10, nice: 10, sys: 10, irq: 10, idle: 60 } }
    ])

    expect(pourcentageProcesseur(avant, apres)).toBe(40)
  })

  it('ne mesure rien quand aucun temps ne s’est écoulé', () => {
    const releve = releverProcesseur([coeur(100, 900)])

    expect(pourcentageProcesseur(releve, releve)).toBeNull()
  })

  it('reste entre 0 et 100 si les compteurs reculent', () => {
    const avant = releverProcesseur([coeur(500, 100)])
    const apres = releverProcesseur([coeur(400, 300)])

    expect(pourcentageProcesseur(avant, apres)).toBe(0)
  })
})
