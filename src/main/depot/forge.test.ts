import { describe, expect, it } from 'vitest'
import {
  adresseApi,
  forgeDe,
  lireListePr,
  lirePrBrute,
  messageDuSite,
  phraseDuRefus,
  prFusionneeDe,
  prOuverteDe,
  versPr,
  type Forge
} from './forge'

const gitea = forgeDe('http://git.exemple:3000/equipe/projet') as Forge
const github = forgeDe('https://github.com/equipe/projet') as Forge

function pr(partiel: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    number: 7,
    title: 'Essai',
    state: 'open',
    draft: false,
    merged: false,
    merged_at: null,
    mergeable: true,
    html_url: 'http://ailleurs.exemple/7',
    head: { ref: 'dev/a', sha: 'abc', repo: { full_name: 'Equipe/Projet' } },
    base: { ref: 'main' },
    ...partiel
  }
}

describe('site d’un dépôt', () => {
  it('reconnaît GitHub et Gitea, avec leur port et leur sous-chemin', () => {
    expect(gitea).toMatchObject({
      hebergeur: 'gitea',
      site: 'http://git.exemple:3000',
      depot: 'equipe/projet'
    })
    expect(adresseApi(gitea, '/pulls')).toBe(
      'http://git.exemple:3000/api/v1/repos/equipe/projet/pulls'
    )
    expect(adresseApi(github, '/pulls')).toBe('https://api.github.com/repos/equipe/projet/pulls')
    const sousChemin = forgeDe('https://exemple/git/equipe/projet') as Forge
    expect(adresseApi(sousChemin, '/pulls')).toBe(
      'https://exemple/git/api/v1/repos/equipe/projet/pulls'
    )
  })

  it('refuse une adresse qui n’est pas celle d’un dépôt', () => {
    for (const adresse of [
      'https://github.com/a/b/c',
      'http://github.com/a/b',
      'https://exemple/a%2Fb/c',
      'https://exemple/seul'
    ]) {
      expect(forgeDe(adresse)).toBeNull()
    }
  })

  it('n’appelle jamais un autre hôte que celui du site', () => {
    expect(() => adresseApi({ ...gitea, api: 'http://ailleurs.exemple/api/v1' }, '')).toThrow()
    expect(() => adresseApi({ ...gitea, api: 'http://git.exemple:3001/api/v1' }, '')).toThrow()
    expect(() => adresseApi({ ...gitea, api: 'https://api.github.com' }, '')).toThrow()
  })
})

describe('PR lue sur le site', () => {
  it('choisit la PR de la branche dans ce dépôt, de préférence vers la principale', () => {
    const liste = lireListePr([
      pr({ number: 1, head: { ref: 'dev/a', sha: 'x', repo: { full_name: 'autre/projet' } } }),
      pr({ number: 2, head: { ref: 'dev/a', sha: 'x', repo: null } }),
      pr({ number: 3, base: { ref: 'v2' } }),
      pr({ number: 4 }),
      pr({ number: 5, state: 'closed' })
    ])
    expect(prOuverteDe(liste ?? [], gitea.depot, 'dev/a', 'main')?.number).toBe(4)
    expect(prOuverteDe(liste ?? [], gitea.depot, 'dev/a', 'tronc')?.number).toBe(3)
    expect(prOuverteDe(liste ?? [], gitea.depot, 'dev/b', 'main')).toBeNull()
  })

  it('reconnaît la PR qui a fusionné ce commit, chez Gitea et GitHub', () => {
    const liste = lireListePr([
      pr({ number: 1, state: 'closed' }),
      pr({ number: 2, state: 'closed', merged: undefined, merged_at: '2026-12-01T00:00:00Z' })
    ])
    expect(prFusionneeDe(liste ?? [], 'abc')?.number).toBe(2)
    expect(prFusionneeDe(liste ?? [], 'autre')).toBeNull()
  })

  it('refuse une réponse qui n’a pas la forme attendue', () => {
    expect(lirePrBrute({ number: '7' })).toBeNull()
    expect(lireListePr({ message: 'non' })).toBeNull()
    expect(lireListePr(null)).toBeNull()
  })

  const lue = (forge: Forge, partiel: Record<string, unknown>): ReturnType<typeof versPr> => {
    const brute = lirePrBrute(pr(partiel))
    if (!brute) throw new Error('PR illisible')
    return versPr(brute, forge)
  }

  it('construit l’adresse de la PR sans reprendre celle de la réponse', () => {
    expect(lue(gitea, {}).adresse).toBe('http://git.exemple:3000/equipe/projet/pulls/7')
    expect(lue(github, {}).adresse).toBe('https://github.com/equipe/projet/pull/7')
  })

  it('dit si elle est fusionnable, et pourquoi elle ne l’est pas', () => {
    expect(lue(gitea, {})).toMatchObject({ etat: 'ouverte', fusionnable: 'oui', raison: null })
    expect(lue(gitea, { mergeable: false }).raison).toContain('contrôle encore en cours')
    expect(lue(gitea, { draft: true }).raison).toContain('brouillon')
    expect(lue(gitea, { merged: true }).etat).toBe('fusionnee')
    expect(lue(github, { mergeable: null, mergeable_state: 'unknown' })).toMatchObject({
      fusionnable: 'inconnu',
      raison: null
    })
    expect(lue(github, { mergeable_state: 'blocked' })).toMatchObject({ fusionnable: 'non' })
    expect(lue(github, { mergeable: false, mergeable_state: 'dirty' }).raison).toContain('conflit')
    expect(lue(github, { mergeable_state: 'clean' }).fusionnable).toBe('oui')
  })
})

describe('refus du site', () => {
  it('rend son message et ses précisions, sinon rien', () => {
    expect(messageDuSite({ message: 'Validation Failed', errors: [{ message: 'déjà là' }] })).toBe(
      'Validation Failed\ndéjà là'
    )
    expect(messageDuSite({ message: 'seul', errors: 'forme inconnue' })).toBe('seul')
    expect(messageDuSite(null)).toBeNull()
    expect(messageDuSite('<html>')).toBeNull()
  })

  it('dit une phrase selon la réponse', () => {
    expect(phraseDuRefus(401, "d'ouvrir la PR", gitea)).toContain('refuse le jeton')
    expect(phraseDuRefus(403, "d'ouvrir la PR", gitea)).toContain("pas le droit d'ouvrir la PR")
    expect(phraseDuRefus(404, "d'ouvrir la PR", gitea)).toContain('git.exemple:3000')
    expect(phraseDuRefus(500, "d'ouvrir la PR", gitea)).toContain('500')
  })
})
