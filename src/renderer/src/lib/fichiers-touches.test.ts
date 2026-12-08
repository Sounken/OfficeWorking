import { describe, expect, it } from 'vitest'
import type { Mission } from '@shared/contrat'
import {
  libelleFichiersTouches,
  nombreDeFichiersTouches,
  separerFichiersTouches
} from './fichiers-touches'

const RESUME = [
  'Fichiers touchés (projet, modifications non commitées) :',
  ' src/a.ts | 2 +-',
  ' src/b.ts | 5 +++++',
  ' 2 files changed, 6 insertions(+), 1 deletion(-)',
  ' 1 fichier(s) non suivi(s) : src/c.ts'
].join('\n')

function mission(extra: Partial<Mission> = {}): Mission {
  return {
    id: 'm1',
    titre: 'Bouton',
    consigne: '',
    agentId: 'lea',
    projetId: 'p1',
    filOrigineId: 'f-chef',
    filId: 'f-mission',
    toucheInterface: false,
    etat: 'livree',
    debut: '2026-12-08T09:00:00.000Z',
    fin: '2026-12-08T10:00:00.000Z',
    compteRendu: 'Fait : ok.',
    coutUsd: 0,
    fichiersTouches: RESUME,
    ...extra
  }
}

describe('nombre de fichiers touchés', () => {
  it('additionne le total de Git et les fichiers non suivis', () => {
    expect(nombreDeFichiersTouches(RESUME)).toBe(3)
    expect(libelleFichiersTouches(RESUME)).toBe('3 fichiers touchés')
  })

  it('compte les lignes de fichiers et le reste borné quand le total manque', () => {
    const borne = 'Fichiers touchés (projet) :\n a.ts | 1 +\n b.ts | 1 +\n … et 4 autres fichiers'
    expect(nombreDeFichiersTouches(borne)).toBe(6)
  })

  it('accorde au singulier', () => {
    expect(libelleFichiersTouches('Fichiers touchés :\n a.ts | 1 +\n 1 file changed')).toBe(
      '1 fichier touché'
    )
  })

  it('ne donne pas de nombre quand Git était indisponible', () => {
    const texte = 'Fichiers touchés : non disponibles (projet hors Git, ou Git en échec).'
    expect(nombreDeFichiersTouches(texte)).toBeNull()
    expect(libelleFichiersTouches(texte)).toBe('Fichiers touchés')
  })
})

describe('retour de mission et fichiers touchés', () => {
  const texte = `Mission « Bouton » livrée par Léa.\n\nFait : ok.\n\n${RESUME}`

  it('sépare le résumé ajouté à la fin du retour', () => {
    expect(separerFichiersTouches({ filId: 'f-chef', texte }, [mission()])).toEqual({
      texte: 'Mission « Bouton » livrée par Léa.\n\nFait : ok.',
      resume: RESUME
    })
  })

  it("ignore une mission partie d'un autre fil, ou sans résumé", () => {
    expect(separerFichiersTouches({ filId: 'autre', texte }, [mission()])).toBeNull()
    expect(
      separerFichiersTouches({ filId: 'f-chef', texte }, [mission({ fichiersTouches: undefined })])
    ).toBeNull()
  })

  it('ignore un message qui ne finit pas par le résumé', () => {
    expect(
      separerFichiersTouches({ filId: 'f-chef', texte: `${texte}\n\nSuite.` }, [mission()])
    ).toBeNull()
  })
})
