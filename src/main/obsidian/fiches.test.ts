import { describe, expect, it } from 'vitest'
import { ficheDuProjet, lireEntete, presenterFiche, type NoteDuCoffre } from './fiches'

function note(chemin: string, contenu: string): NoteDuCoffre {
  const nom = chemin.slice(chemin.lastIndexOf('/') + 1, -3)
  return { chemin, nom, entete: lireEntete(contenu) }
}

const FICHE = note(
  'Projets/Planning du bloc.md',
  [
    '---',
    'status: production',
    'serveurs:',
    '  - "[[srv-essai]]"',
    'bases_de_donnees:',
    '  - "[[BDD/base-essai|Base d\'essai]]"',
    '  - Autre base (serveur à confirmer)',
    'emplacement_deploiement: ""',
    'contient_donnees_sante: a_confirmer',
    'depots:',
    '  - "C:/Projets/Planning (ancien poste)"',
    '  - "C:/Projets/Bloc"',
    'date_maj: 2026-12-01',
    '---',
    '# Planning'
  ].join('\r\n')
)
const SERVEUR = note(
  'Serveurs/srv-essai.md',
  '---\nrole: Applications internes\nos: ""\nadresse_ip: 10.0.0.1\nenvironnement: a_confirmer\n---\n'
)
const BASE = note(
  'BDD/base-essai.md',
  '---\nmoteur: SQL Server\nversion: 12.0.5000.0\nserveur: "[[srv-essai]]"\nport: 1433\n---\n'
)
const NOTES = [SERVEUR, BASE, FICHE]

describe('en-tête d’une note', () => {
  it('garde une date telle qu’elle est écrite', () => {
    expect(FICHE.entete?.date_maj).toBe('2026-12-01')
  })

  it('distingue une note sans en-tête d’un en-tête mal écrit', () => {
    expect(lireEntete('# Une note\n---\n')).toEqual({})
    expect(lireEntete('---\ncle: [a\n---\n')).toBeNull()
    expect(lireEntete('---\n- a\n- b\n---\n')).toBeNull()
  })
})

describe('fiche d’un projet', () => {
  it('se trouve par le dossier cité dans « depots », quels que soient la casse et les séparateurs', () => {
    expect(ficheDuProjet({ nom: 'Autre', chemin: 'c:\\projets\\bloc' }, NOTES)).toBe(FICHE)
    expect(ficheDuProjet({ nom: 'Autre', chemin: 'C:\\Projets\\Planning' }, NOTES)).toBe(FICHE)
  })

  it('un dossier voisin au nom plus long n’est pas le même', () => {
    expect(ficheDuProjet({ nom: 'Autre', chemin: 'C:\\Projets\\Blo' }, NOTES)).toBeUndefined()
    expect(ficheDuProjet({ nom: 'Autre', chemin: 'C:\\Projets\\Bloc2' }, NOTES)).toBeUndefined()
  })

  it('se trouve sinon par son nom, une fiche passant devant une note ordinaire', () => {
    const homonyme = note('Notes/planning-du-bloc.md', '# Réunion')
    const trouvee = ficheDuProjet({ nom: 'Planning_du_Bloc', chemin: 'D:\\x' }, [homonyme, FICHE])
    expect(trouvee).toBe(FICHE)
  })

  it('dit le serveur et la base avec ce que leur note en dit', () => {
    const { statut, majLe, rubriques } = presenterFiche(FICHE, NOTES)
    expect({ statut, majLe }).toEqual({ statut: 'production', majLe: '2026-12-01' })
    expect(rubriques).toEqual([
      {
        id: 'serveurs',
        elements: [
          {
            texte: 'srv-essai',
            note: 'Serveurs/srv-essai.md',
            details: ['Applications internes', '10.0.0.1']
          }
        ]
      },
      {
        id: 'bases',
        elements: [
          {
            texte: "Base d'essai",
            note: 'BDD/base-essai.md',
            details: ['SQL Server 12.0.5000.0', 'sur srv-essai', 'port 1433']
          },
          { texte: 'Autre base (serveur à confirmer)', note: null, details: [] }
        ]
      },
      { id: 'donnees_sante', elements: [{ texte: 'À confirmer', note: null, details: [] }] }
    ])
  })

  it('montre les serveurs et les bases même absents', () => {
    const vide = note('Vide.md', '---\ndepots: []\n---\n')
    expect(presenterFiche(vide, [vide]).rubriques).toEqual([
      { id: 'serveurs', elements: [] },
      { id: 'bases', elements: [] }
    ])
  })

  it('lit un lien écrit sans guillemets', () => {
    const fiche = note('F.md', '---\nserveurs:\n  - [[srv-essai]]\n---\n')
    expect(presenterFiche(fiche, [fiche, SERVEUR]).rubriques[0]?.elements[0]?.note).toBe(
      SERVEUR.chemin
    )
  })
})
