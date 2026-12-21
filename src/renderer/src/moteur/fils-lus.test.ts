import { describe, expect, it } from 'vitest'
import { avecFilLu, estNonLu, relireFilsLus, type FilsLus } from './fils-lus'

const DEPART = '2026-12-01T00:00:00.000Z'
const lus: FilsLus = { depuis: DEPART, vus: { a: '2026-12-05T00:00:00.000Z' } }

describe('fils non lus', () => {
  it('compare à la dernière ouverture, ou au départ pour un fil jamais ouvert', () => {
    expect(estNonLu({ id: 'a', modifieLe: '2026-12-05T00:00:00.000Z' }, lus)).toBe(false)
    expect(estNonLu({ id: 'a', modifieLe: '2026-12-06T00:00:00.000Z' }, lus)).toBe(true)
    expect(estNonLu({ id: 'b', modifieLe: '2026-11-30T00:00:00.000Z' }, lus)).toBe(false)
    expect(estNonLu({ id: 'b', modifieLe: '2026-12-02T00:00:00.000Z' }, lus)).toBe(true)
  })

  it('marque un fil lu sans revenir en arrière', () => {
    const fil = { id: 'a', modifieLe: '2026-12-06T00:00:00.000Z' }
    const apres = avecFilLu(lus, fil)
    expect(estNonLu(fil, apres)).toBe(false)
    expect(avecFilLu(apres, { id: 'a', modifieLe: DEPART })).toBe(apres)
  })

  it('repart à neuf d’une valeur abîmée', () => {
    expect(relireFilsLus('{cassé', DEPART)).toEqual({ depuis: DEPART, vus: {} })
    expect(relireFilsLus('{"depuis":3}', DEPART)).toEqual({ depuis: DEPART, vus: {} })
    expect(relireFilsLus(JSON.stringify(lus), 'x')).toEqual(lus)
  })
})
