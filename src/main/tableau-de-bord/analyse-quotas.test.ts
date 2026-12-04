import { describe, expect, it } from 'vitest'
import {
  analyserQuotas,
  fusionnerQuotas,
  libelleFenetre,
  quotasEnregistres,
  quotasEnVigueur,
  type QuotaConnu
} from './analyse-quotas'

/** Relevé réel d'un abonné claude.ai. */
const RELEVE_REEL = {
  status: 'allowed',
  resetsAt: 1796410200,
  rateLimitType: 'five_hour',
  overageStatus: 'rejected',
  isUsingOverage: false,
  unifiedWindows: {
    five_hour: { utilization: 0.08, resetsAt: 1796410200, status: 'allowed' },
    seven_day: { utilization: 0.29, resetsAt: 1796810400, status: 'allowed' }
  }
}

describe('analyserQuotas', () => {
  it('lit une fenêtre par entrée de unifiedWindows', () => {
    expect(analyserQuotas(RELEVE_REEL)).toEqual([
      {
        cle: 'five_hour',
        libelle: '5 heures',
        pourcentage: expect.closeTo(8),
        remiseAZero: new Date(1796410200 * 1000).toISOString()
      },
      {
        cle: 'seven_day',
        libelle: '7 jours',
        pourcentage: expect.closeTo(29),
        remiseAZero: new Date(1796810400 * 1000).toISOString()
      }
    ])
  })

  it('se replie sur les champs de premier niveau sans unifiedWindows', () => {
    const quotas = analyserQuotas({
      status: 'allowed_warning',
      rateLimitType: 'seven_day_opus',
      utilization: 0.9,
      resetsAt: 1796810400
    })

    expect(quotas).toEqual([
      {
        cle: 'seven_day_opus',
        libelle: '7 jours (Opus)',
        pourcentage: 90,
        remiseAZero: new Date(1796810400 * 1000).toISOString()
      }
    ])
  })

  it('se replie aussi quand unifiedWindows ne contient rien d’exploitable', () => {
    const quotas = analyserQuotas({
      rateLimitType: 'five_hour',
      utilization: 0.5,
      unifiedWindows: { five_hour: 'plein' }
    })

    expect(quotas.map(({ cle, pourcentage }) => ({ cle, pourcentage }))).toEqual([
      { cle: 'five_hour', pourcentage: 50 }
    ])
  })

  it('ne rend rien sans part utilisée, comme dans le relevé réel privé de ses fenêtres', () => {
    const premierNiveau = { ...RELEVE_REEL, unifiedWindows: undefined }

    expect(analyserQuotas(premierNiveau)).toEqual([])
  })

  it('garde un quota sans date de remise à zéro', () => {
    expect(analyserQuotas({ rateLimitType: 'five_hour', utilization: 0.1 })).toEqual([
      { cle: 'five_hour', libelle: '5 heures', pourcentage: 10, remiseAZero: null }
    ])
  })

  it('ignore sans erreur ce qui n’a pas la forme attendue', () => {
    expect(analyserQuotas(undefined)).toEqual([])
    expect(analyserQuotas(null)).toEqual([])
    expect(analyserQuotas('five_hour')).toEqual([])
    expect(analyserQuotas([RELEVE_REEL])).toEqual([])
    expect(analyserQuotas({})).toEqual([])
    expect(analyserQuotas({ rateLimitType: 42, utilization: 0.1 })).toEqual([])
    expect(analyserQuotas({ unifiedWindows: [] })).toEqual([])
  })

  it('écarte les parts absurdes et borne celles qui dépassent la limite', () => {
    const quotas = analyserQuotas({
      unifiedWindows: {
        negative: { utilization: -0.2 },
        texte: { utilization: '0.5' },
        infinie: { utilization: Number.POSITIVE_INFINITY },
        absente: { utilization: Number.NaN },
        depassee: { utilization: 1.4 },
        '': { utilization: 0.3 }
      }
    })

    expect(quotas.map(({ cle, pourcentage }) => ({ cle, pourcentage }))).toEqual([
      { cle: 'depassee', pourcentage: 100 }
    ])
  })

  it('laisse la remise à zéro vide quand la date est absurde', () => {
    const quotas = analyserQuotas({
      unifiedWindows: {
        a: { utilization: 0.1, resetsAt: -5 },
        b: { utilization: 0.1, resetsAt: '1796410200' },
        c: { utilization: 0.1, resetsAt: 1e20 }
      }
    })

    expect(quotas.map(({ remiseAZero }) => remiseAZero)).toEqual([null, null, null])
  })
})

describe('libelleFenetre', () => {
  it('donne un libellé lisible aux clés connues et inconnues', () => {
    expect(libelleFenetre('five_hour')).toBe('5 heures')
    expect(libelleFenetre('seven_day')).toBe('7 jours')
    expect(libelleFenetre('seven_day_sonnet')).toBe('7 jours (Sonnet)')
    expect(libelleFenetre('seven_day_overage_included')).toBe('7 jours (dépassement compris)')
    expect(libelleFenetre('thirty_day')).toBe('Thirty day')
    expect(libelleFenetre('constructor')).toBe('Constructor')
  })
})

function quota(cle: string, pourcentage: number, remiseAZero: string | null): QuotaConnu {
  return { cle, libelle: libelleFenetre(cle), pourcentage, remiseAZero }
}

describe('fusionnerQuotas', () => {
  it('remplace la fenêtre relevée et garde les autres', () => {
    const connus = [quota('five_hour', 10, null), quota('seven_day', 20, null)]

    const fusion = fusionnerQuotas(connus, [quota('five_hour', 40, null)])

    expect(fusion).toEqual([quota('five_hour', 40, null), quota('seven_day', 20, null)])
  })
})

describe('quotasEnVigueur', () => {
  it('retire les quotas dont la remise à zéro est passée', () => {
    const maintenant = new Date('2026-12-04T10:00:00Z')
    const connus = [
      quota('five_hour', 10, '2026-12-04T09:59:59Z'),
      quota('seven_day', 20, '2026-12-04T10:00:01Z'),
      quota('overage', 30, null)
    ]

    expect(quotasEnVigueur(connus, maintenant)).toEqual([
      { libelle: '7 jours', pourcentage: 20, remiseAZero: '2026-12-04T10:00:01Z' },
      { libelle: 'Dépassement', pourcentage: 30, remiseAZero: null }
    ])
  })
})

describe('quotasEnregistres', () => {
  it('ne garde du fichier que les quotas bien formés', () => {
    const valide = quota('five_hour', 10, null)

    expect(quotasEnregistres([valide, { cle: 'x' }, null, 3])).toEqual([valide])
    expect(quotasEnregistres({ five_hour: valide })).toEqual([])
  })
})
