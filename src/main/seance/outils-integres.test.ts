import { describe, expect, it } from 'vitest'
import type { Agent } from '@shared/contrat'
import { outilsDeTravailDe, outilsDuProfil } from './outils-integres'

const agent: Agent = {
  id: 'hugo',
  nom: 'Hugo',
  role: 'Développeur .NET',
  description: 'Développe les API en C#.',
  consignes: 'Tu lis le code avant d’écrire.',
  modele: 'sonnet',
  effort: 'high',
  teinte: 'bleu',
  estChef: false,
  connaissances: [],
  skills: [],
  lectureSeule: false
}

const OUTILS_QUI_MODIFIENT = ['Edit', 'Write', 'Bash', 'PowerShell', 'Agent']

describe('outils d’un tour selon son profil', () => {
  it('ne donne que la lecture hors du travail, quelle que soit la fiche', () => {
    const chef = { ...agent, estChef: true, skills: ['pdf'] }
    expect(outilsDuProfil('transverse', chef)).toEqual(['Read', 'Grep', 'Glob'])
    expect(outilsDuProfil('discussion', chef)).toEqual(['Read', 'Grep', 'Glob'])
    expect(outilsDuProfil('moderation', chef)).toEqual([])
    expect(outilsDuProfil('travail', chef)).toEqual(outilsDeTravailDe(chef))
  })
})

describe('outils d’un agent au travail', () => {
  it('donne à un agent ordinaire de quoi lire, modifier et lancer des commandes', () => {
    expect(outilsDeTravailDe(agent)).toEqual(
      expect.arrayContaining(['Read', 'Grep', 'Glob', ...OUTILS_QUI_MODIFIENT, 'WebSearch'])
    )
  })

  it('ne donne à un agent en lecture seule que la lecture et la recherche web', () => {
    const outils = outilsDeTravailDe({ ...agent, lectureSeule: true })
    expect(outils).toEqual(['Read', 'Grep', 'Glob', 'WebSearch', 'WebFetch'])
    for (const outil of OUTILS_QUI_MODIFIENT) expect(outils).not.toContain(outil)
  })

  it('ajoute `Skill` au chef et à qui a des skills, en lecture seule aussi', () => {
    expect(outilsDeTravailDe(agent)).not.toContain('Skill')
    expect(outilsDeTravailDe({ ...agent, skills: ['pdf'] })).toContain('Skill')
    expect(outilsDeTravailDe({ ...agent, estChef: true })).toContain('Skill')
    const lecteur = outilsDeTravailDe({ ...agent, skills: ['pdf'], lectureSeule: true })
    expect(lecteur).toEqual(['Read', 'Grep', 'Glob', 'WebSearch', 'WebFetch', 'Skill'])
  })
})
