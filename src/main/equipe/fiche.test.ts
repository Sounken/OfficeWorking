import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { TEINTES_AGENT, type Agent } from '@shared/contrat'
import { ecrireFiche, lireFiche } from './fiche'

const hugo: Agent = {
  id: 'hugo',
  nom: 'Hugo',
  role: 'Développeur .NET',
  description: 'Développe les API en C#.',
  consignes: '## Ton fonctionnement\n\n- Tu lis le code avant d’écrire.',
  modele: 'opus',
  effort: 'medium',
  teinte: 'bleu',
  estChef: false,
  connaissances: [],
  skills: [],
  lectureSeule: false
}

describe('fiche d’agent', () => {
  it('relit à l’identique ce qu’elle écrit', () => {
    expect(lireFiche('hugo.md', ecrireFiche(hugo))).toEqual(hugo)
    const chef = { ...hugo, estChef: true }
    expect(lireFiche('hugo.md', ecrireFiche(chef))).toEqual(chef)
    const averti = { ...hugo, connaissances: ['clinique', 'reseau-interne'] }
    expect(ecrireFiche(averti)).toContain('\nconnaissances: clinique, reseau-interne\n')
    expect(lireFiche('hugo.md', ecrireFiche(averti))).toEqual(averti)
  })

  it('relit les skills, y compris celles d’un plugin', () => {
    const outille = { ...hugo, skills: ['CSTH-revue-code', 'anthropic-skills:docx'] }
    expect(ecrireFiche(outille)).toContain('\nskills: CSTH-revue-code, anthropic-skills:docx\n')
    expect(lireFiche('hugo.md', ecrireFiche(outille))).toEqual(outille)
  })

  it('signale un nom de skill mal formé sans écarter la fiche', () => {
    const fiche = ecrireFiche(hugo).replace('skills: ""', 'skills: pdf, revue code, plugin:')
    const agent = lireFiche('hugo.md', fiche)
    expect(agent.skills).toEqual(['pdf', 'revue code', 'plugin:'])
    expect(agent.avertissements).toHaveLength(2)
    expect(agent.avertissements?.[0]).toMatch(/« revue code » du fichier « hugo\.md »/)
    expect(agent.avertissements?.[1]).toMatch(/« plugin: »/)
    expect(ecrireFiche(agent)).not.toContain('avertissement')
    expect(lireFiche('hugo.md', ecrireFiche(hugo))).not.toHaveProperty('avertissements')
  })

  it('donne à une fiche sans clé « skills » ou « lectureSeule » celles de l’équipe de départ, et laisse sa clé à une fiche qui l’a', () => {
    const depart = { skills: ['dataviz'], lectureSeule: true }
    const sansCles = ecrireFiche(hugo)
      .replace('\nskills: ""\n', '\n')
      .replace('\nlectureSeule: false\n', '\n')
    expect(sansCles).not.toContain('skills')
    expect(sansCles).not.toContain('lectureSeule')
    expect(lireFiche('hugo.md', sansCles, depart)).toMatchObject(depart)
    expect(lireFiche('hugo.md', ecrireFiche(hugo), depart)).toMatchObject({
      skills: [],
      lectureSeule: false
    })
    const propre = { ...hugo, skills: ['pdf'], lectureSeule: true }
    expect(lireFiche('hugo.md', ecrireFiche(propre), { skills: [], lectureSeule: false })).toEqual(
      propre
    )
  })

  it('refuse une clé « lectureSeule » qui n’est ni true ni false', () => {
    const fiche = ecrireFiche(hugo).replace('lectureSeule: false', 'lectureSeule: oui')
    expect(() => lireFiche('hugo.md', fiche)).toThrow(
      /« lectureSeule » .* doit valoir true ou false/
    )
  })

  it('garde les deux-points, guillemets, dièses et barres obliques inverses d’une valeur', () => {
    const agent = {
      ...hugo,
      role: 'Dev: back "senior"',
      description: "Dit « bonjour » : l'API #1 en C:\\Projets, puis true"
    }
    expect(lireFiche('hugo.md', ecrireFiche(agent))).toEqual(agent)
  })

  it('lit les guillemets simples, les commentaires, la marque d’ordre des octets et les fins de ligne Windows', () => {
    const marqueDOrdre = String.fromCharCode(0xfeff)
    const contenu =
      marqueDOrdre +
      [
        '---',
        'name: hugo',
        "description: 'L''API, côté serveur'",
        'model: opus # le plus fiable',
        'prenom: Hugo',
        'role: Développeur',
        'teinte: bleu',
        'tools: Read, Grep',
        '---',
        '',
        'Consignes.'
      ].join('\r\n')
    expect(lireFiche('hugo.md', contenu)).toMatchObject({
      description: "L'API, côté serveur",
      modele: 'opus',
      // Une fiche écrite avant le réglage de l'effort prend l'effort par défaut.
      effort: 'high',
      consignes: 'Consignes.',
      estChef: false
    })
  })

  it('refuse une fiche sans en-tête', () => {
    expect(() => lireFiche('hugo.md', 'Consignes seules')).toThrow(
      'Le fichier « hugo.md » ne commence pas par une ligne « --- ».'
    )
  })

  it('nomme le fichier et la clé manquante', () => {
    const contenu = ecrireFiche(hugo).replace('prenom: Hugo\n', '')
    expect(() => lireFiche('hugo.md', contenu)).toThrow(
      "Le fichier « hugo.md » n'a pas de valeur pour la clé « prenom »."
    )
  })

  it('nomme le fichier et la clé dont la valeur est inconnue', () => {
    const contenu = ecrireFiche(hugo).replace('model: opus', 'model: haiku')
    expect(() => lireFiche('hugo.md', contenu)).toThrow(
      /La clé « model » du fichier « hugo\.md » vaut « haiku »/
    )
  })

  it('refuse des guillemets mal fermés, une ligne illisible et un name qui n’est pas le fichier', () => {
    const fiche = ecrireFiche(hugo)
    expect(() => lireFiche('hugo.md', fiche.replace('prenom: Hugo', 'prenom: "Hugo'))).toThrow(
      /« prenom » du fichier « hugo\.md » a des guillemets mal fermés/
    )
    expect(() => lireFiche('hugo.md', fiche.replace('prenom: Hugo', 'Hugo'))).toThrow(
      /La ligne 6 du fichier « hugo\.md »/
    )
    expect(() => lireFiche('leo.md', fiche)).toThrow(/doit reprendre le nom du fichier, « leo »/)
  })
})

describe('équipe de départ', () => {
  const dossier = join(__dirname, '../../../equipe')
  const equipe = readdirSync(dossier)
    .filter((fichier) => fichier.endsWith('.md'))
    .map((fichier) => lireFiche(fichier, readFileSync(join(dossier, fichier), 'utf8')))

  // Douze agents pour dix teintes : toutes servent, et deux agents qui en partagent une n'ont pas
  // la même initiale, pour qu'aucune pastille ne se confonde.
  it('se lit sans erreur, avec un seul chef, des prénoms distincts et des pastilles distinctes', () => {
    expect(equipe).toHaveLength(12)
    expect(equipe.filter((agent) => agent.estChef).map((agent) => agent.id)).toEqual(['claude'])
    expect(new Set(equipe.map((agent) => agent.nom)).size).toBe(equipe.length)
    expect(new Set(equipe.map((agent) => agent.teinte))).toEqual(new Set(TEINTES_AGENT))
    const pastilles = equipe.map((agent) => `${agent.teinte}:${agent.nom[0]}`)
    expect(new Set(pastilles).size).toBe(equipe.length)
  })

  it('donne des skills à chacun sauf au chef, à Andy, à Darryl, à Jim, à Kevin et à Oscar', () => {
    const sans = equipe.filter((agent) => agent.skills.length === 0).map((agent) => agent.id)
    expect(sans.sort()).toEqual(['andy', 'claude', 'darryl', 'jim', 'kevin', 'oscar'])
  })

  it('met Oscar en lecture seule, et lui seul', () => {
    const lecteurs = equipe.filter((agent) => agent.lectureSeule).map((agent) => agent.id)
    expect(lecteurs).toEqual(['oscar'])
  })

  it('ne cite que des connaissances qui existent dans le dépôt', () => {
    const disponibles = readdirSync(join(dossier, 'connaissances')).map((fichier) =>
      fichier.replace(/\.md$/, '')
    )
    const citees = equipe.flatMap((agent) => agent.connaissances)
    expect(citees).toContain('clinique')
    expect(citees.filter((nom) => !disponibles.includes(nom))).toEqual([])
  })
})
