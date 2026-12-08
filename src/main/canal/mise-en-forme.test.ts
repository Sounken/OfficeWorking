import { describe, expect, it } from 'vitest'
import type { Agent, DemandeAccord, Evenement, Mission } from '@shared/contrat'
import { creerBanqueCanal } from '@shared/phrases-canal'
import {
  messagesPourEvenement,
  type MessageDuMoteur,
  nouveauSuivi,
  relecteurPour,
  texteDeQuestion,
  texteDeReponse,
  type ContexteCanal
} from './mise-en-forme'

function agent(id: string, nom: string, role: string, estChef = false): Agent {
  return {
    id,
    nom,
    role,
    description: '',
    consignes: '',
    modele: 'sonnet',
    effort: 'high',
    teinte: 'vert',
    estChef,
    connaissances: [],
    skills: [],
    lectureSeule: false
  }
}

const EQUIPE = [
  agent('claude', 'Claude', 'Chef d’équipe', true),
  agent('lea', 'Léa', 'Développeuse React'),
  agent('tom', 'Tom', 'Testeur')
]

const contexte = (equipe: Agent[] = EQUIPE): ContexteCanal => ({
  agent: (id) => equipe.find((a) => a.id === id),
  equipe: () => equipe
})

function mission(surcharge: Partial<Mission> = {}): Mission {
  return {
    id: 'm1',
    titre: 'Canal : une vraie discussion',
    consigne: 'SECRET : le détail de la consigne',
    agentId: 'lea',
    projetId: 'p1',
    filOrigineId: 'f0',
    filId: 'f1',
    toucheInterface: true,
    etat: 'en_cours',
    debut: '2026-12-08T09:00:00.000Z',
    fin: null,
    compteRendu: 'SECRET : le compte rendu',
    coutUsd: 0,
    ...surcharge
  }
}

function dire(evenement: Evenement, suivi = nouveauSuivi(), equipe?: Agent[]): MessageDuMoteur[] {
  const banque = creerBanqueCanal({ aleatoire: () => 0 })
  return messagesPourEvenement(evenement, contexte(equipe), suivi, banque)
}

describe('mission reçue', () => {
  it('fait parler le chef puis l’agent, avec le titre pour seul contenu', () => {
    const messages = dire({ type: 'mission_modifiee', mission: mission() })
    expect(messages.map((m) => m.agentId)).toEqual(['claude', 'lea'])
    expect(messages[0].texte).toContain('@Léa')
    expect(messages[0].texte).toContain('Canal : une vraie discussion')
    expect(messages.every((m) => m.projetId === 'p1')).toBe(true)
    expect(messages.map((m) => m.texte).join(' ')).not.toContain('SECRET')
  })

  it('ne ré-annonce pas la même mission', () => {
    const suivi = nouveauSuivi()
    dire({ type: 'mission_modifiee', mission: mission() }, suivi)
    expect(dire({ type: 'mission_modifiee', mission: mission() }, suivi)).toEqual([])
  })

  it('ne dit rien si l’agent n’existe plus', () => {
    expect(dire({ type: 'mission_modifiee', mission: mission({ agentId: 'parti' }) })).toEqual([])
  })

  it('laisse l’agent accuser réception sans chef dans l’équipe', () => {
    const messages = dire({ type: 'mission_modifiee', mission: mission() }, nouveauSuivi(), [
      EQUIPE[1]
    ])
    expect(messages.map((m) => m.agentId)).toEqual(['lea'])
  })
})

describe('mission commencée', () => {
  it('se dit une fois, au premier outil utilisé dans le fil de la mission', () => {
    const suivi = nouveauSuivi()
    dire({ type: 'mission_modifiee', mission: mission() }, suivi)
    const action: Evenement = {
      type: 'message_action',
      filId: 'f1',
      messageId: 'x',
      action: { id: 'a', outil: 'Read', resume: 'Lit SECRET.ts', etat: 'en_cours' }
    }
    const premiere = dire(action, suivi)
    expect(premiere).toHaveLength(1)
    expect(premiere[0].agentId).toBe('lea')
    expect(premiere[0].texte).not.toContain('SECRET')
    expect(dire(action, suivi)).toEqual([])
  })

  it('ignore un fil qui ne mène pas de mission', () => {
    expect(
      dire({
        type: 'message_action',
        filId: 'autre',
        messageId: 'x',
        action: { id: 'a', outil: 'Read', resume: '', etat: 'en_cours' }
      })
    ).toEqual([])
  })
})

describe('mission livrée, échouée, interrompue', () => {
  const enCours = (): ReturnType<typeof nouveauSuivi> => {
    const suivi = nouveauSuivi()
    dire({ type: 'mission_modifiee', mission: mission() }, suivi)
    return suivi
  }

  it('livrée : l’agent le dit, sans rien du compte rendu', () => {
    const messages = dire(
      { type: 'mission_modifiee', mission: mission({ etat: 'livree' }) },
      enCours()
    )
    expect(messages).toHaveLength(1)
    expect(messages[0].agentId).toBe('lea')
    expect(messages[0].texte).toContain('@Tom')
    expect(messages[0].texte).not.toContain('SECRET')
  })

  it('livrée sans testeur : ne désigne personne pour relire', () => {
    const messages = dire(
      { type: 'mission_modifiee', mission: mission({ etat: 'livree' }) },
      enCours(),
      [EQUIPE[1]]
    )
    expect(messages[0].texte).not.toContain('@Tom')
  })

  it('échouée : l’agent renvoie au fil', () => {
    const messages = dire(
      { type: 'mission_modifiee', mission: mission({ etat: 'echouee' }) },
      enCours()
    )
    expect(messages).toHaveLength(1)
    expect(messages[0].texte).toMatch(/fil|coince|passe|abouti|planté|bloque/)
    expect(messages[0].texte).not.toContain('SECRET')
  })

  it('interrompue : rien, l’utilisateur l’a arrêtée', () => {
    expect(
      dire({ type: 'mission_modifiee', mission: mission({ etat: 'interrompue' }) }, enCours())
    ).toEqual([])
  })

  it('une fois finie, la mission n’est plus suivie', () => {
    const suivi = enCours()
    dire({ type: 'mission_modifiee', mission: mission({ etat: 'livree' }) }, suivi)
    expect(suivi.parFil.size).toBe(0)
  })
})

describe('accord attendu', () => {
  const demande: DemandeAccord = {
    id: 'd1',
    agentId: 'lea',
    projetId: 'p1',
    filId: 'f1',
    missionId: null,
    motif: 'suppression',
    resume: 'Supprimer SECRET.ts',
    detail: 'rm SECRET.ts',
    date: '2026-12-08T09:00:00.000Z'
  }

  it('l’agent demande un feu vert, sans dire lequel', () => {
    const messages = dire({ type: 'accord_demande', demande })
    expect(messages).toHaveLength(1)
    expect(messages[0]).toMatchObject({ agentId: 'lea', projetId: 'p1' })
    expect(messages[0].texte).not.toMatch(/SECRET|rm /)
  })

  it('ne dit rien pour un agent inconnu', () => {
    expect(dire({ type: 'accord_demande', demande: { ...demande, agentId: 'parti' } })).toEqual([])
  })
})

describe('question à un collègue et réponse', () => {
  const banque = creerBanqueCanal({ aleatoire: () => 0 })
  const kevin = agent('kevin', 'Kevin', 'Spécialiste SQL Server')
  const lea = EQUIPE[1]

  it('résume la question et interpelle le collègue', () => {
    const texte = texteDeQuestion(
      banque,
      'p1',
      kevin,
      'Peux-tu me dire quelle table porte les accords ?\n\nJ’ai déjà regardé dans `Accord` sans succès. Voici le détail complet de ce que j’ai essayé…'
    )
    expect(texte).toContain('@Kevin')
    expect(texte).toContain('quelle table porte les accords')
    expect(texte).not.toContain('détail complet')
    expect(texte).not.toContain('`')
  })

  it('résume la réponse en s’adressant au demandeur', () => {
    const texte = texteDeReponse(
      creerBanqueCanal({ aleatoire: () => 0 }),
      'p1',
      lea,
      'C’est la table `Accords`. Elle est liée à `Projets`. Tout le reste est du bruit.'
    )
    expect(texte).toBe('@Léa C’est la table Accords. Elle est liée à Projets.')
  })

  it('ne poste rien pour une question vide', () => {
    expect(texteDeQuestion(banque, 'p1', kevin, '   ')).toBeNull()
  })
})

describe('relecteur', () => {
  it('est un testeur, jamais l’agent lui-même', () => {
    expect(relecteurPour(EQUIPE, 'lea')?.nom).toBe('Tom')
    expect(relecteurPour(EQUIPE, 'tom')).toBeUndefined()
  })
})
