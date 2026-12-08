import { describe, expect, it } from 'vitest'
import { METIERS_CANAL } from './metiers'
import {
  BANQUE_CANAL,
  collegues,
  creerBanqueCanal,
  dureeLisible,
  resumer,
  texteDeLEntree,
  type Banque,
  type MemoireCanal,
  type SituationCanal
} from './phrases-canal'
import { erreurTexte } from './regles-canal'

const TOUTES = Object.keys(BANQUE_CANAL) as SituationCanal[]

const COMPLETES = {
  agent: 'Léa',
  chef: 'Claude',
  relecteur: 'Tom',
  collegue: 'Kevin',
  demandeur: 'Jim',
  titre: 'Canal : une vraie discussion d’équipe',
  resume: 'Tu peux me dire où se trouve la table des accords ? Je ne la trouve pas. Merci.',
  duree: '12 min',
  occupes: '2 collègues',
  attente: 'Kevin',
  precedente: 'Écran des accords',
  fait: '- Ajouté `banque-canal.ts`.\n- Tests verts.',
  livreur: 'Léa'
}

/** Les phrases qui ne demandent aucune variable, communes à tous. */
function sansEmplacement(situation: SituationCanal): string[] {
  return BANQUE_CANAL[situation]
    .filter((e): e is string => typeof e === 'string')
    .filter((t) => !/\{\w+\}/.test(t))
}

/** Un tirage qui parcourt la liste, pour passer par tous les modèles. */
function alea(): () => number {
  let i = 0
  return () => {
    i += 1
    return (i * 0.6180339887) % 1
  }
}

describe('banque de phrases du canal', () => {
  it('a au moins sept variantes par situation', () => {
    for (const situation of TOUTES) {
      expect(BANQUE_CANAL[situation].length, situation).toBeGreaterThanOrEqual(7)
    }
  })

  it('ne contient aucune phrase en double dans une situation', () => {
    for (const situation of TOUTES) {
      const textes = BANQUE_CANAL[situation].map(texteDeLEntree)
      expect(new Set(textes).size, situation).toBe(textes.length)
    }
  })

  it('ne réserve une phrase qu’à des métiers connus, jamais à personne', () => {
    for (const situation of TOUTES) {
      for (const entree of BANQUE_CANAL[situation]) {
        if (typeof entree === 'string') continue
        expect(entree.metiers.length, entree.texte).toBeGreaterThan(0)
        for (const m of entree.metiers) expect(METIERS_CANAL).toContain(m)
      }
    }
  })

  it('ne laisse aucun emplacement vide, accolade ou espace double', () => {
    const banque = creerBanqueCanal({ aleatoire: alea(), memoire: 1 })
    for (const situation of TOUTES) {
      for (let i = 0; i < 60; i += 1) {
        const texte = banque.dire('p', situation, COMPLETES, METIERS_CANAL[i % 8])
        expect(texte, situation).not.toBeNull()
        expect(texte).not.toMatch(/[{}]/)
        expect(texte).not.toMatch(/\s{2,}/)
        expect(texte).not.toMatch(/@\s|@$/)
        expect(texte).toBe(texte?.trim())
      }
    }
  })

  it('reste dans les règles du canal, même avec un titre et un résumé très longs', () => {
    const banque = creerBanqueCanal({ aleatoire: alea(), memoire: 1 })
    const long = {
      ...COMPLETES,
      titre: 'Un titre de mission vraiment trop long '.repeat(10),
      precedente: 'Une mission précédente au titre bien trop long '.repeat(10),
      resume: 'Une phrase interminable sans aucun point pour couper '.repeat(20),
      fait: 'Un compte rendu qui ne finit pas '.repeat(40)
    }
    for (const situation of TOUTES) {
      for (let i = 0; i < 60; i += 1) {
        const texte = banque.dire('p', situation, long, METIERS_CANAL[i % 8]) ?? ''
        expect(erreurTexte(texte), `${situation} : ${texte}`).toBeNull()
      }
    }
  })

  it('ne tire pas un modèle dont un emplacement manque', () => {
    const banque = creerBanqueCanal({ aleatoire: alea(), memoire: 1 })
    for (let i = 0; i < 80; i += 1) {
      const texte = banque.dire('p', 'mission_livree', { titre: 'T' }) ?? ''
      expect(texte).not.toMatch(/@/)
    }
  })

  it('rend null quand aucun modèle ne peut être rempli', () => {
    expect(creerBanqueCanal().dire('p', 'mission_confiee', {})).toBeNull()
    expect(
      creerBanqueCanal().dire('p', 'question_posee', { collegue: 'Kevin', resume: '  ' })
    ).toBeNull()
  })

  it('ne répète pas une phrase avant que d’autres soient passées', () => {
    // Un tirage qui retombe toujours sur le premier modèle libre : sans mémoire, tout serait pareil.
    const banque = creerBanqueCanal({ aleatoire: () => 0, memoire: 4 })
    const dites: string[] = []
    for (let i = 0; i < 5; i += 1) dites.push(banque.dire('p', 'accord_attendu', {}) ?? '')
    expect(new Set(dites).size).toBe(5)
  })

  it('retient dix phrases par défaut avant d’en redire une', () => {
    const banque = creerBanqueCanal({ aleatoire: () => 0 })
    const dites: string[] = []
    for (let i = 0; i < 11; i += 1) dites.push(banque.dire('p', 'mission_livree', COMPLETES) ?? '')
    expect(new Set(dites).size).toBe(11)
  })

  it('ne dit jamais deux fois de suite la même phrase, sur un grand nombre de tirages', () => {
    const banque = creerBanqueCanal()
    for (const situation of TOUTES) {
      let precedente = ''
      for (let i = 0; i < 300; i += 1) {
        const texte = banque.dire('p', situation, COMPLETES) ?? ''
        expect(texte, situation).not.toBe(precedente)
        precedente = texte
      }
    }
  })

  it('tient la mémoire séparément par projet', () => {
    const banque = creerBanqueCanal({ aleatoire: () => 0, memoire: 4 })
    const a = banque.dire('projet-a', 'accord_attendu', {})
    const b = banque.dire('projet-b', 'accord_attendu', {})
    expect(b).toBe(a)
  })

  it('varie : toutes les phrases d’une situation sortent au bout de quelques dizaines de tirages', () => {
    const banque = creerBanqueCanal({ aleatoire: alea() })
    const vues = new Set<string>()
    for (let i = 0; i < 200; i += 1) vues.add(banque.dire('p', 'accord_attendu', {}) ?? '')
    expect(vues.size).toBe(sansEmplacement('accord_attendu').length)
  })

  it('met le titre, le collègue et le relecteur à leur place', () => {
    const banque = creerBanqueCanal({ aleatoire: () => 0, memoire: 1 })
    expect(banque.dire('p', 'mission_confiee', { agent: 'Léa', titre: 'Écran du canal' })).toBe(
      '@Léa, j’ai une mission pour toi : Écran du canal'
    )
    expect(
      banque.dire('p', 'mission_livree', { relecteur: 'Tom', chef: 'Claude', titre: 'X' })
    ).toBe('C’est bon de mon côté, @Tom tu peux relire ?')
  })

  it('ne contient aucun accord de genre sur l’agent', () => {
    const tout = TOUTES.flatMap((situation) => BANQUE_CANAL[situation].map(texteDeLEntree)).join(
      '\n'
    )
    expect(tout).not.toMatch(/\b(bloqué|coincé|prêt à|désolé|content|ravi|arrivé)\b/i)
  })
})

describe('réponse du relecteur', () => {
  const textes = BANQUE_CANAL.reponse_relecteur.map(texteDeLEntree)

  it('a une trentaine de phrases, dont plus de la moitié de ton testeur', () => {
    expect(textes.length).toBeGreaterThanOrEqual(30)
    const testeur = BANQUE_CANAL.reponse_relecteur.filter(
      (e) => typeof e !== 'string' && e.metiers.includes('test')
    )
    expect(testeur.length).toBeGreaterThan(textes.length / 2)
  })

  it('ne dit jamais que la relecture est faite ni ne la promet : rien n’est lancé', () => {
    for (const texte of textes) {
      expect(texte).not.toMatch(
        /relu|relis|relire|relecture|valid|je vais|je m[’']en occupe|je regarde|je jette|je passe sur/i
      )
    }
  })

  it('remplit toutes les variables et reste dans les règles du canal', () => {
    for (const metier of [null, ...METIERS_CANAL]) {
      for (const variables of [COMPLETES, { livreur: 'Léa' }]) {
        const banque = creerBanqueCanal({ aleatoire: alea(), memoire: 1 })
        for (let i = 0; i < 60; i += 1) {
          const texte = banque.dire('p', 'reponse_relecteur', variables, metier)
          expect(texte, String(metier)).not.toBeNull()
          expect(texte).not.toMatch(/[{}]/)
          expect(erreurTexte(texte ?? '')).toBeNull()
        }
      }
    }
  })

  it('n’emploie que des variables que la réponse sait remplir', () => {
    for (const texte of textes) {
      for (const [, nom] of texte.matchAll(/\{(\w+)\}/g)) expect(['livreur', 'chef']).toContain(nom)
    }
  })

  it('ne cite pas le chef quand il n’y en a pas, et n’interpelle que le livreur', () => {
    const banque = creerBanqueCanal({ aleatoire: alea(), memoire: 1 })
    for (let i = 0; i < 120; i += 1) {
      const texte = banque.dire('p', 'reponse_relecteur', { livreur: 'Léa' }, 'test') ?? ''
      expect(texte).not.toMatch(/Claude/)
      expect(texte.match(/@\p{L}+/gu) ?? []).toSatisfy((m: string[]) =>
        m.every((mention) => mention === '@Léa')
      )
    }
  })
})

describe('phrases par métier', () => {
  const MODELES: Banque = {
    ...BANQUE_CANAL,
    mission_recue: [
      'Commune',
      { texte: 'Pour les devs', metiers: ['dev'] },
      { texte: 'Pour les tests et la sécurité', metiers: ['test', 'securite'] }
    ]
  }

  function tirages(
    metier: Parameters<ReturnType<typeof creerBanqueCanal>['dire']>[3]
  ): Set<string> {
    const banque = creerBanqueCanal({ aleatoire: alea(), modeles: MODELES })
    const vues = new Set<string>()
    for (let i = 0; i < 30; i += 1) vues.add(banque.dire('p', 'mission_recue', {}, metier) ?? '')
    return vues
  }

  it('tire parmi les phrases communes et celles du métier qui parle', () => {
    expect(tirages('dev')).toEqual(new Set(['Commune', 'Pour les devs']))
    expect(tirages('securite')).toEqual(new Set(['Commune', 'Pour les tests et la sécurité']))
  })

  it('ne donne que les phrases communes à un métier inconnu ou sans phrase', () => {
    expect(tirages(null)).toEqual(new Set(['Commune']))
    expect(tirages(undefined)).toEqual(new Set(['Commune']))
    expect(tirages('design')).toEqual(new Set(['Commune']))
  })

  it('la vraie banque a des phrases propres à chaque métier à la réception', () => {
    for (const metier of METIERS_CANAL.filter((m) => m !== 'chef')) {
      const propres = BANQUE_CANAL.mission_recue.filter(
        (e) => typeof e !== 'string' && e.metiers.includes(metier)
      )
      expect(propres.length, metier).toBeGreaterThan(0)
    }
  })
})

describe('faits réels', () => {
  /** Tous les textes qu'une situation peut donner avec ces variables. */
  function possibles(situation: SituationCanal, variables: object): Set<string> {
    const banque = creerBanqueCanal({ aleatoire: alea() })
    const vues = new Set<string>()
    for (let i = 0; i < 300; i += 1) vues.add(banque.dire('p', situation, variables, 'dev') ?? '')
    return vues
  }

  it('ne tire pas une phrase dont le fait est absent ou vide', () => {
    for (const situation of TOUTES) {
      const sansFaits = {
        ...COMPLETES,
        duree: '',
        occupes: undefined,
        attente: ' ',
        precedente: undefined,
        // Rien de lisible une fois le Markdown retiré : absent aussi.
        fait: '```\ncode\n```'
      }
      for (const texte of possibles(situation, sansFaits)) {
        expect(texte, situation).not.toMatch(
          /\d min|collègues|Écran des accords|En bref|Fini en|comme Kevin|Kevin attend/
        )
      }
    }
  })

  it('cite chaque fait quand il est connu', () => {
    const livree = [...possibles('mission_livree', COMPLETES)].join('\n')
    expect(livree).toContain('12 min')
    expect(livree).toContain('Ajouté banque-canal.ts. Tests verts.')
    const recue = [...possibles('mission_recue', COMPLETES)].join('\n')
    expect(recue).toContain('« Écran des accords »')
    expect(recue).toContain('2 collègues')
    expect([...possibles('mission_commencee', COMPLETES)].join('\n')).toContain('Kevin attend')
    expect([...possibles('accord_attendu', COMPLETES)].join('\n')).toContain('comme Kevin')
  })

  it('écrit une durée lisible', () => {
    expect(dureeLisible(20_000)).toBe('moins d’une minute')
    expect(dureeLisible(12 * 60_000 + 59_000)).toBe('12 min')
    expect(dureeLisible(65 * 60_000)).toBe('1 h 05')
    expect(dureeLisible(120 * 60_000)).toBe('2 h')
    expect(dureeLisible(-1)).toBeUndefined()
    expect(dureeLisible(Number.NaN)).toBeUndefined()
  })

  it('accorde le nombre de collègues, rien pour zéro', () => {
    expect(collegues(0)).toBeUndefined()
    expect(collegues(1)).toBe('1 collègue')
    expect(collegues(3)).toBe('3 collègues')
  })
})

describe('mémoire de la banque', () => {
  it('repart de la mémoire donnée et signale chaque tirage', () => {
    const premieres = sansEmplacement('accord_attendu').slice(0, 4)
    const recents: MemoireCanal = { p: { accord_attendu: premieres } }
    const etats: MemoireCanal[] = []
    const banque = creerBanqueCanal({
      aleatoire: () => 0,
      recents,
      apresTirage: (etat) => etats.push(structuredClone(etat))
    })
    const texte = banque.dire('p', 'accord_attendu', {})
    expect(premieres).not.toContain(texte)
    expect(etats).toHaveLength(1)
    expect(etats[0].p?.accord_attendu?.at(-1)).toBe(texte)
    // La mémoire donnée n'est pas modifiée sur place.
    expect(recents.p?.accord_attendu).toHaveLength(4)
  })

  it('plafonne la mémoire à dix phrases, moins si la situation en a peu', () => {
    let dernier: MemoireCanal = {}
    const banque = creerBanqueCanal({ apresTirage: (etat) => (dernier = etat) })
    for (let i = 0; i < 50; i += 1) {
      banque.dire('p', 'mission_livree', COMPLETES)
      banque.dire('p', 'question_repondue', COMPLETES)
    }
    expect(dernier.p?.mission_livree).toHaveLength(10)
    expect(dernier.p?.question_repondue).toHaveLength(10)
  })
})

describe('résumé', () => {
  it('garde une ou deux phrases qui tiennent', () => {
    expect(
      resumer('Oui, la table est dans src/main. Elle est lue au démarrage. Autre chose.', 200)
    ).toBe('Oui, la table est dans src/main. Elle est lue au démarrage.')
  })

  it('ne garde que la première phrase si les deux ne tiennent pas', () => {
    expect(
      resumer('Première phrase assez courte. Une seconde phrase beaucoup plus longue.', 40)
    ).toBe('Première phrase assez courte.')
  })

  it('coupe avec une ellipse quand une phrase seule dépasse', () => {
    const resume = resumer('mot '.repeat(100), 30)
    expect([...resume].length).toBeLessThanOrEqual(30)
    expect(resume.endsWith('…')).toBe(true)
  })

  it('retire le Markdown et les blocs de code', () => {
    const resume = resumer(
      '## Titre\n\n- **Oui**, voir `canal.ts`.\n\n```ts\nconst a = 1\n```\n',
      200
    )
    expect(resume).toBe('Titre Oui, voir canal.ts.')
  })

  it('rend une ligne sans caractère invisible', () => {
    const invisible = String.fromCharCode(0x200b)
    const resume = resumer(`Bonjour${invisible}\n\nvous.`, 200)
    expect(resume).not.toContain(invisible)
    expect(resume).not.toContain('\n')
    expect(erreurTexte(resume)).toBeNull()
  })

  it('rend vide un texte vide', () => {
    expect(resumer('  \n ', 100)).toBe('')
  })
})
