import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Le premier lancement de bout en bout, côté moteur : l'équipe de départ réelle (`equipe/`), un
// dossier de données temporaire, et les appels tels que la fenêtre les fait (`serviceEquipe`).
// Un « redémarrage » est l'appel de `synchroniserEquipeDeDepart`, comme au démarrage.

const etat = vi.hoisted(() => ({ racine: '' }))

vi.mock('../noyau/stockage', async (importOriginal) => {
  const reel = await importOriginal<typeof import('../noyau/stockage')>()
  return {
    ...reel,
    cheminDonnees: (...segments: string[]): string => {
      const chemin = join(etat.racine, 'donnees', ...segments)
      mkdirSync(dirname(chemin), { recursive: true })
      return chemin
    }
  }
})
vi.mock('../noyau/diffusion', () => ({ diffuser: vi.fn() }))
vi.mock('./discussion-composition', () => ({ proposerComposition: vi.fn() }))

const { serviceEquipe, synchroniserEquipeDeDepart } = await import('./equipe')
const { proposerComposition } = await import('./discussion-composition')

const DEPART = join(__dirname, '..', '..', '..', 'equipe')
const TOUS = readdirSync(DEPART)
  .filter((fichier) => fichier.endsWith('.md'))
  .map((fichier) => fichier.slice(0, -3))
  .sort()
const AUTRES = TOUS.filter((id) => id !== 'claude')

function dossierEquipe(): string {
  return join(etat.racine, 'donnees', 'equipe')
}
function fichiers(): string[] {
  if (!existsSync(dossierEquipe())) return []
  return readdirSync(dossierEquipe()).sort()
}
function suivi(): { aComposer?: true; ecartes: string[]; fiches: Record<string, unknown> } | null {
  const chemin = join(etat.racine, 'donnees', 'equipe-depart.json')
  return existsSync(chemin) ? JSON.parse(readFileSync(chemin, 'utf8')) : null
}
/** Une photo du dossier de données : noms et contenus. */
function photo(): Record<string, string> {
  const resultat: Record<string, string> = {}
  for (const fichier of fichiers())
    resultat[fichier] = readFileSync(join(dossierEquipe(), fichier), 'utf8')
  resultat['equipe-depart.json'] = JSON.stringify(suivi())
  return resultat
}
function ficheDeDepart(id: string): string {
  return readFileSync(join(DEPART, `${id}.md`), 'utf8')
}
async function ids(): Promise<string[]> {
  return (await serviceEquipe.lister()).map((agent) => agent.id).sort()
}
async function propositions(): Promise<string[]> {
  return (await serviceEquipe.misesAJour()).map((m) => `${m.agentId}:${m.nature}`).sort()
}

beforeEach(() => {
  etat.racine = mkdtempSync(join(tmpdir(), 'ow-premier-'))
  vi.mocked(proposerComposition).mockClear()
})
afterEach(() => {
  rmSync(etat.racine, { recursive: true, force: true })
})

describe('premier lancement : installation neuve', () => {
  it('installe le chef seul, à composer, sans aucune proposition', async () => {
    synchroniserEquipeDeDepart()
    expect(fichiers()).toEqual(['claude.md'])
    expect(await serviceEquipe.aComposer()).toBe(true)
    expect(await propositions()).toEqual([])
    expect(suivi()).toMatchObject({ aComposer: true, ecartes: [] })
  })

  it('traite un dossier equipe existant mais vide comme une installation neuve', async () => {
    mkdirSync(dossierEquipe(), { recursive: true })
    synchroniserEquipeDeDepart()
    expect(fichiers()).toEqual(['claude.md'])
    expect(await serviceEquipe.aComposer()).toBe(true)
  })

  it("traite comme neuf un dossier equipe qui n'a qu'une fiche provisoire laissée par une coupure", async () => {
    mkdirSync(dossierEquipe(), { recursive: true })
    writeFileSync(join(dossierEquipe(), 'claude.md.tmp'), 'coupé', 'utf8')
    synchroniserEquipeDeDepart()
    expect(fichiers()).toContain('claude.md')
    expect(await serviceEquipe.aComposer()).toBe(true)
  })

  it('installe aussi au premier appel de la fenêtre, avant tout démarrage', async () => {
    expect(await serviceEquipe.aComposer()).toBe(true)
    expect(fichiers()).toEqual(['claude.md'])
  })

  it("n'accepte aucun nouvel agent par la voie des mises à jour avant le choix", async () => {
    synchroniserEquipeDeDepart()
    await expect(serviceEquipe.accepterMiseAJour('tom')).rejects.toThrow(/Aucune mise à jour/)
    expect(fichiers()).toEqual(['claude.md'])
  })
})

describe('premier lancement : « Plus tard »', () => {
  it("garde le chef seul et l'écran à composer après plusieurs redémarrages", async () => {
    synchroniserEquipeDeDepart()
    const avant = photo()
    synchroniserEquipeDeDepart()
    synchroniserEquipeDeDepart()
    expect(photo()).toEqual(avant)
    expect(await serviceEquipe.aComposer()).toBe(true)
    expect(await propositions()).toEqual([])
  })

  it("garde une fiche ajoutée à la main avant le choix, même non cochée, sans l'écarter", async () => {
    synchroniserEquipeDeDepart()
    writeFileSync(join(dossierEquipe(), 'tom.md'), ficheDeDepart('tom'), 'utf8')
    await serviceEquipe.composer([])
    expect(await ids()).toEqual(['claude', 'tom'])
    expect(suivi()?.ecartes).not.toContain('tom')
  })
})

describe('premier lancement : choix', () => {
  it("installe les agents cochés et écarte les autres ; l'écran ne revient pas", async () => {
    synchroniserEquipeDeDepart()
    const equipe = await serviceEquipe.composer(['tom', 'kevin'])
    expect(equipe.map((agent) => agent.id).sort()).toEqual(['claude', 'kevin', 'tom'])
    expect(fichiers()).toEqual(['claude.md', 'kevin.md', 'tom.md'])
    expect(readFileSync(join(dossierEquipe(), 'tom.md'), 'utf8')).toBe(ficheDeDepart('tom'))
    const apres = suivi()
    expect(apres?.aComposer).toBeUndefined()
    expect([...(apres?.ecartes ?? [])].sort()).toEqual(
      AUTRES.filter((id) => id !== 'tom' && id !== 'kevin')
    )

    synchroniserEquipeDeDepart()
    expect(await serviceEquipe.aComposer()).toBe(false)
    expect(await propositions()).toEqual([])
    expect(await ids()).toEqual(['claude', 'kevin', 'tom'])
  })

  it('liste vide : le chef seul, tous les autres écartés, rien reproposé au redémarrage', async () => {
    synchroniserEquipeDeDepart()
    expect((await serviceEquipe.composer([])).map((agent) => agent.id)).toEqual(['claude'])
    expect([...(suivi()?.ecartes ?? [])].sort()).toEqual(AUTRES)
    synchroniserEquipeDeDepart()
    expect(await serviceEquipe.aComposer()).toBe(false)
    expect(await propositions()).toEqual([])
    expect(fichiers()).toEqual(['claude.md'])
  })

  it('le chef coché explicitement et les doublons ne changent rien', async () => {
    synchroniserEquipeDeDepart()
    await serviceEquipe.composer(['tom', 'tom', 'claude'])
    expect(await ids()).toEqual(['claude', 'tom'])
  })

  it('composer deux fois : le second appel est refusé et ne touche à rien', async () => {
    synchroniserEquipeDeDepart()
    await serviceEquipe.composer(['tom'])
    const avant = photo()
    await expect(serviceEquipe.composer(['kevin', 'jim'])).rejects.toThrow('déjà composée')
    await expect(serviceEquipe.composer([])).rejects.toThrow('déjà composée')
    expect(photo()).toEqual(avant)
  })

  it("refuse de parler au chef une fois l'équipe composée, sans lancer de tour", async () => {
    synchroniserEquipeDeDepart()
    await serviceEquipe.composer([])
    await expect(
      serviceEquipe.proposerComposition([{ auteur: 'utilisateur', texte: 'je suis comptable' }])
    ).rejects.toThrow('déjà composée')
    expect(proposerComposition).not.toHaveBeenCalled()
  })
})

describe('premier lancement : choix refusés', () => {
  const illisibles: [string, unknown][] = [
    ['un identifiant inconnu', ['tom', 'inconnu']],
    ['un chemin', ['../reglages']],
    ['une autre casse', ['Tom']],
    ['une chaîne vide', ['']],
    ["autre chose qu'une liste", 'tom'],
    ['un élément non texte', [null]],
    ['rien', undefined]
  ]
  for (const [cas, choix] of illisibles) {
    it(`refuse ${cas} sans rien écrire, l'équipe reste à composer`, async () => {
      synchroniserEquipeDeDepart()
      const avant = photo()
      await expect(serviceEquipe.composer(choix as string[])).rejects.toThrow()
      expect(photo()).toEqual(avant)
      expect(await serviceEquipe.aComposer()).toBe(true)
    })
  }
})

describe('installation ancienne, sans suivi', () => {
  function installationAncienne(): void {
    mkdirSync(dossierEquipe(), { recursive: true })
    for (const id of TOUS.filter((id) => id !== 'andy' && id !== 'darryl')) {
      writeFileSync(join(dossierEquipe(), `${id}.md`), ficheDeDepart(id), 'utf8')
    }
    writeFileSync(
      join(dossierEquipe(), 'tom.md'),
      `${ficheDeDepart('tom')}\nLigne ajoutée par l'utilisateur.\n`,
      'utf8'
    )
  }

  it("n'ouvre pas l'écran, ne réécrit aucune fiche et propose les nouveaux agents", async () => {
    installationAncienne()
    const avant = photo()
    synchroniserEquipeDeDepart()
    const apres = photo()
    delete avant['equipe-depart.json']
    delete apres['equipe-depart.json']
    expect(apres).toEqual(avant)
    expect(await serviceEquipe.aComposer()).toBe(false)
    expect(await propositions()).toEqual([
      'andy:nouvel_agent',
      'darryl:nouvel_agent',
      'tom:nouvelle_version'
    ])
  })

  it('refuse la composition : son équipe est déjà là', async () => {
    installationAncienne()
    synchroniserEquipeDeDepart()
    await expect(serviceEquipe.composer(['andy'])).rejects.toThrow('déjà composée')
    expect(fichiers()).not.toContain('andy.md')
  })
})

describe('premier lancement : coupure pendant l’installation', () => {
  // Une version antérieure écrivait la fiche du chef avant le suivi : une coupure entre les deux
  // laissait un chef seul sans suivi, pris au démarrage suivant pour une installation ancienne.
  it("après une coupure entre la fiche du chef et le suivi, l'écran revient", async () => {
    mkdirSync(dossierEquipe(), { recursive: true })
    writeFileSync(join(dossierEquipe(), 'claude.md'), ficheDeDepart('claude'), 'utf8')
    synchroniserEquipeDeDepart()
    expect(await serviceEquipe.aComposer()).toBe(true)
    expect(await propositions()).toEqual([])
    expect(suivi()).toMatchObject({ aComposer: true, ecartes: [] })
  })

  it('le même cas au premier appel de la fenêtre, avant tout démarrage', async () => {
    mkdirSync(dossierEquipe(), { recursive: true })
    writeFileSync(join(dossierEquipe(), 'claude.md'), ficheDeDepart('claude'), 'utf8')
    expect(await serviceEquipe.aComposer()).toBe(true)
  })

  it("écrit le suivi avant la fiche : une coupure sur la fiche laisse l'équipe à composer", async () => {
    // Un dossier à la place de la fiche provisoire fait échouer l'écriture de la fiche.
    mkdirSync(join(dossierEquipe(), 'claude.md.tmp'), { recursive: true })
    expect(() => synchroniserEquipeDeDepart()).toThrow()
    expect(suivi()).toMatchObject({ aComposer: true })
    expect(fichiers()).not.toContain('claude.md')

    rmSync(join(dossierEquipe(), 'claude.md.tmp'), { recursive: true })
    synchroniserEquipeDeDepart()
    expect(fichiers()).toEqual(['claude.md'])
    expect(await serviceEquipe.aComposer()).toBe(true)
  })

  it('un chef seul modifié, sans suivi, reste une installation ancienne', async () => {
    mkdirSync(dossierEquipe(), { recursive: true })
    const modifiee = `${ficheDeDepart('claude')}\nLigne ajoutée par l'utilisateur.\n`
    writeFileSync(join(dossierEquipe(), 'claude.md'), modifiee, 'utf8')
    synchroniserEquipeDeDepart()
    expect(await serviceEquipe.aComposer()).toBe(false)
    expect(readFileSync(join(dossierEquipe(), 'claude.md'), 'utf8')).toBe(modifiee)
    expect(await propositions()).toContain('claude:nouvelle_version')
  })

  it("un chef seul avec un suivi déjà composé n'est pas réinstallé", async () => {
    synchroniserEquipeDeDepart()
    await serviceEquipe.composer([])
    synchroniserEquipeDeDepart()
    expect(await serviceEquipe.aComposer()).toBe(false)
  })
})

describe('premier lancement : suivi relu', () => {
  it("un suivi précédé d'une marque d'octets reste lisible : l'écran revient", async () => {
    synchroniserEquipeDeDepart()
    const chemin = join(etat.racine, 'donnees', 'equipe-depart.json')
    writeFileSync(chemin, String.fromCharCode(0xfeff) + readFileSync(chemin, 'utf8'), 'utf8')
    synchroniserEquipeDeDepart()
    expect(await serviceEquipe.aComposer()).toBe(true)
    expect(await propositions()).toEqual([])
  })

  it('un dossier equipe vidé à la main après la composition repart comme neuf', async () => {
    synchroniserEquipeDeDepart()
    await serviceEquipe.composer(['tom'])
    for (const fichier of fichiers()) rmSync(join(dossierEquipe(), fichier))
    synchroniserEquipeDeDepart()
    expect(fichiers()).toEqual(['claude.md'])
    expect(await serviceEquipe.aComposer()).toBe(true)
  })
})
