import { describe, expect, it } from 'vitest'
import { BANQUE_CANAL, creerBanqueCanal, resumer, type SituationCanal } from './phrases-canal'
import { erreurTexte } from './regles-canal'

const TOUTES = Object.keys(BANQUE_CANAL) as SituationCanal[]

const COMPLETES = {
  agent: 'Léa',
  chef: 'Claude',
  relecteur: 'Tom',
  collegue: 'Kevin',
  demandeur: 'Jim',
  titre: 'Canal : une vraie discussion d’équipe',
  resume: 'Tu peux me dire où se trouve la table des accords ? Je ne la trouve pas. Merci.'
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

  it('ne laisse aucun emplacement vide, accolade ou espace double', () => {
    const banque = creerBanqueCanal({ aleatoire: alea(), memoire: 1 })
    for (const situation of TOUTES) {
      for (let i = 0; i < 60; i += 1) {
        const texte = banque.dire('p', situation, COMPLETES)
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
      resume: 'Une phrase interminable sans aucun point pour couper '.repeat(20)
    }
    for (const situation of TOUTES) {
      for (let i = 0; i < 60; i += 1) {
        const texte = banque.dire('p', situation, long) ?? ''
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
    expect(vues.size).toBe(BANQUE_CANAL.accord_attendu.length)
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
    const tout = TOUTES.flatMap((situation) => BANQUE_CANAL[situation]).join('\n')
    expect(tout).not.toMatch(/\b(bloqué|coincé|prêt à|désolé|content|ravi|arrivé)\b/i)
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
