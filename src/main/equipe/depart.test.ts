import { describe, expect, it } from 'vitest'
import {
  differenceLignes,
  empreinteDeDepart,
  examinerEquipe,
  SUIVI_VIDE,
  suiviApresAcceptation,
  suiviApresRefus,
  suiviEcartant,
  suiviValide,
  type FicheBrute,
  type SuiviDepart
} from './depart'

function fiche(id: string, prenom: string, consignes: string): FicheBrute {
  return {
    id,
    contenu: `---\nname: ${id}\ndescription: Agent ${prenom}.\nmodel: sonnet\nprenom: ${prenom}\nrole: Testeur\nteinte: bleu\n---\n\n${consignes}\n`
  }
}

const tomV1 = fiche('tom', 'Tom', 'Tu testes.')
const tomV2 = fiche('tom', 'Tom', 'Tu testes, puis tu rejoues le cas réel.')
const tomRetouche = fiche('tom', 'Tom', 'Tu testes à ma façon.')
const ryan = fiche('ryan', 'Ryan', 'Tu cherches les failles.')

/** Le suivi d'une installation faite avec l'équipe de départ `departs`. */
function installe(departs: FicheBrute[]): SuiviDepart {
  return examinerEquipe(departs, departs, SUIVI_VIDE).suivi
}

describe("fiches de l'équipe de départ", () => {
  it("met à jour une fiche intacte quand l'équipe de départ change", () => {
    const examen = examinerEquipe([tomV1], [tomV2], installe([tomV1]))
    expect(examen.aEcrire).toEqual([tomV2])
    expect(examen.propositions).toEqual([])
    expect(examen.suivi.fiches.tom.origine).toBe(empreinteDeDepart(tomV2))
  })

  it('reconnaît intacte une fiche réécrite sans changement de sens (fins de ligne Windows)', () => {
    const windows = { id: 'tom', contenu: tomV1.contenu.replace(/\n/g, '\r\n') }
    expect(examinerEquipe([windows], [tomV2], installe([tomV1])).aEcrire).toEqual([tomV2])
  })

  it('garde une fiche modifiée et signale la nouvelle version', () => {
    const examen = examinerEquipe([tomRetouche], [tomV2], installe([tomV1]))
    expect(examen.aEcrire).toEqual([])
    expect(examen.propositions).toHaveLength(1)
    const [proposition] = examen.propositions
    expect(proposition).toMatchObject({
      nature: 'nouvelle_version',
      agentId: 'tom',
      nom: 'Tom',
      actuelle: tomRetouche.contenu,
      proposee: tomV2.contenu
    })
    expect(proposition.difference).toContainEqual({ type: 'retiree', texte: 'Tu testes à ma façon.' })
    expect(proposition.difference).toContainEqual({
      type: 'ajoutee',
      texte: 'Tu testes, puis tu rejoues le cas réel.'
    })
    // L'origine reste celle de la version d'où vient la fiche.
    expect(examen.suivi.fiches.tom.origine).toBe(empreinteDeDepart(tomV1))
  })

  it("traite comme modifiée une fiche d'une installation sans empreinte", () => {
    const examen = examinerEquipe([tomV1], [tomV2], SUIVI_VIDE)
    expect(examen.aEcrire).toEqual([])
    expect(examen.propositions.map((p) => [p.nature, p.agentId])).toEqual([
      ['nouvelle_version', 'tom']
    ])
  })

  it("retient l'empreinte d'une fiche sans empreinte déjà identique au départ", () => {
    const examen = examinerEquipe([tomV2], [tomV2], SUIVI_VIDE)
    expect(examen.propositions).toEqual([])
    expect(examen.suivi.fiches.tom.origine).toBe(empreinteDeDepart(tomV2))
  })

  it('ne remplace jamais une fiche illisible', () => {
    const cassee = { id: 'tom', contenu: 'plus de fiche ici' }
    const examen = examinerEquipe([cassee], [tomV2], installe([tomV1]))
    expect(examen.aEcrire).toEqual([])
    expect(examen.propositions[0]?.nature).toBe('nouvelle_version')
  })

  it('propose un nouvel agent sans l’installer', () => {
    const examen = examinerEquipe([tomV1], [tomV1, ryan], installe([tomV1]))
    expect(examen.aEcrire).toEqual([])
    expect(examen.propositions).toHaveLength(1)
    expect(examen.propositions[0]).toMatchObject({
      nature: 'nouvel_agent',
      agentId: 'ryan',
      nom: 'Ryan',
      actuelle: null,
      proposee: ryan.contenu
    })
    expect(examen.propositions[0].difference.every((ligne) => ligne.type === 'ajoutee')).toBe(true)
  })

  it('ne repropose ni un nouvel agent refusé ni un agent de départ supprimé', () => {
    const refuse = suiviApresRefus(installe([tomV1]), 'nouvel_agent', 'ryan', empreinteDeDepart(ryan))
    expect(examinerEquipe([tomV1], [tomV1, ryan], refuse).propositions).toEqual([])
    const supprime = suiviEcartant(installe([tomV1, ryan]), 'ryan')
    expect(examinerEquipe([tomV1], [tomV1, ryan], supprime).propositions).toEqual([])
  })

  it('ne repropose pas une version refusée, mais propose la suivante', () => {
    const refuse = suiviApresRefus(
      installe([tomV1]),
      'nouvelle_version',
      'tom',
      empreinteDeDepart(tomV2)
    )
    expect(examinerEquipe([tomRetouche], [tomV2], refuse).propositions).toEqual([])
    const tomV3 = fiche('tom', 'Tom', 'Tu testes encore autrement.')
    expect(examinerEquipe([tomRetouche], [tomV3], refuse).propositions).toHaveLength(1)
  })

  it('une fiche acceptée redevient intacte et suit les versions suivantes', () => {
    const accepte = suiviApresAcceptation(SUIVI_VIDE, 'tom', empreinteDeDepart(tomV2))
    const tomV3 = fiche('tom', 'Tom', 'Tu testes encore autrement.')
    expect(examinerEquipe([tomV2], [tomV3], accepte).aEcrire).toEqual([tomV3])
  })

  it("ne modifie pas le suivi reçu et garde les agents hors de l'équipe de départ", () => {
    const suivi = installe([tomV1])
    const copie = structuredClone(suivi)
    const andy = fiche('andy', 'Andy', 'Tu fais les écrans.')
    const examen = examinerEquipe([tomV1, andy], [tomV2], suivi)
    expect(suivi).toEqual(copie)
    expect(examen.aEcrire).toEqual([tomV2])
    expect(examen.propositions).toEqual([])
  })

  it('lève une erreur pour une fiche de départ illisible', () => {
    expect(() => examinerEquipe([], [{ id: 'x', contenu: 'rien' }], SUIVI_VIDE)).toThrow(
      /illisible/
    )
  })
})

describe('suivi lu sur le disque', () => {
  it('accepte un suivi bien formé et refuse le reste', () => {
    const bon = { fiches: { tom: { origine: 'a', refusee: 'b' } }, ecartes: ['ryan'] }
    expect(suiviValide(bon)).toEqual(bon)
    expect(suiviValide(null)).toBeNull()
    expect(suiviValide({ fiches: {}, ecartes: [1] })).toBeNull()
    expect(suiviValide({ fiches: { tom: { origine: 3 } }, ecartes: [] })).toBeNull()
    expect(suiviValide({ fiches: [], ecartes: [] })).toBeNull()
  })
})

describe('différence ligne à ligne', () => {
  it('garde les lignes communes et marque les autres', () => {
    expect(differenceLignes('a\nb\nc\n', 'a\nx\nc\n')).toEqual([
      { type: 'egale', texte: 'a' },
      { type: 'retiree', texte: 'b' },
      { type: 'ajoutee', texte: 'x' },
      { type: 'egale', texte: 'c' }
    ])
    expect(differenceLignes('', 'a')).toEqual([{ type: 'ajoutee', texte: 'a' }])
    expect(differenceLignes('a\r\nb', 'a\nb')).toEqual([
      { type: 'egale', texte: 'a' },
      { type: 'egale', texte: 'b' }
    ])
  })
})
