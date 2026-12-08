import { describe, expect, it } from 'vitest'
import type { Agent, DemandeAccord, Evenement, Mission } from '@shared/contrat'
import { BANQUE_CANAL, creerBanqueCanal, type Banque } from '@shared/phrases-canal'
import { extraireFait } from '../tableau-de-bord/point-du-jour'
import {
  delaiReponseRelecteurMs,
  messagesPourEvenement,
  type MessageDuMoteur,
  nouveauSuivi,
  relecteurPour,
  reponseDuRelecteur,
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

const contexte = (equipe: Agent[] = EQUIPE, missions: Mission[] = []): ContexteCanal => ({
  agent: (id) => equipe.find((a) => a.id === id),
  equipe: () => equipe,
  missions: () => missions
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
      lea,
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
      kevin,
      lea,
      'C’est la table `Accords`. Elle est liée à `Projets`. Tout le reste est du bruit.'
    )
    expect(texte).toBe('@Léa C’est la table Accords. Elle est liée à Projets.')
  })

  it('ne poste rien pour une question vide', () => {
    expect(texteDeQuestion(banque, 'p1', lea, kevin, '   ')).toBeNull()
  })
})

describe('ligne « Fait » du compte rendu', () => {
  it('rend la rubrique Fait, sur sa ligne ou en paragraphe', () => {
    expect(extraireFait('Fait : écran branché.\nPreuve : npm test')).toBe('écran branché.')
    expect(extraireFait('**Fait**\n- contrat modifié\n- tests ajoutés\n\nNon vérifié : rien')).toBe(
      '- contrat modifié\n- tests ajoutés'
    )
    expect(extraireFait('- **Fait** — moteur branché')).toBe('moteur branché')
  })

  it('est absente sans rubrique Fait, vide ou « rien »', () => {
    expect(extraireFait('J’ai fait le ménage dans le code.')).toBeNull()
    expect(extraireFait('Fait le ménage.')).toBeNull()
    expect(extraireFait('Fait : rien\nPreuve : x')).toBeNull()
    expect(extraireFait(null)).toBeNull()
  })
})

describe('faits réels dans les annonces', () => {
  /** Une banque d'une phrase par situation, pour voir chaque fait à sa place. */
  const FAITS: Banque = {
    ...BANQUE_CANAL,
    mission_confiee: ['@{agent} {titre} ; avant : {precedente}', '@{agent} {titre}'],
    mission_recue: ['{occupes} occupés, {attente} attend', 'Reçu'],
    mission_commencee: ['{attente} attend', 'Parti'],
    mission_livree: ['En {duree} : {fait}', 'Livré'],
    mission_echouee: ['Après {duree}', 'Échec'],
    accord_attendu: ['Comme {attente}', 'Accord']
  }

  const banque = (): ReturnType<typeof creerBanqueCanal> =>
    creerBanqueCanal({ aleatoire: () => 0, modeles: FAITS })

  const kevin = agent('kevin', 'Kevin', 'Spécialiste SQL Server')
  const equipe = [...EQUIPE, kevin]

  it('cite la mission précédente, les collègues occupés et ceux qui attendent un accord', () => {
    const suivi = nouveauSuivi()
    const b = banque()
    const ctx = contexte(equipe, [
      mission({ id: 'm0', titre: 'Écran des accords', debut: '2026-12-07T09:00:00.000Z' }),
      mission({
        id: 'mx',
        titre: 'Autre projet',
        projetId: 'p2',
        debut: '2026-12-08T08:00:00.000Z'
      })
    ])
    messagesPourEvenement(
      { type: 'mission_modifiee', mission: mission({ id: 'k1', agentId: 'kevin', filId: 'fk' }) },
      ctx,
      suivi,
      b
    )
    messagesPourEvenement(
      {
        type: 'accord_demande',
        demande: {
          id: 'd1',
          agentId: 'kevin',
          projetId: 'p1',
          filId: 'fk',
          missionId: null,
          motif: 'suppression',
          resume: '',
          detail: '',
          date: '2026-12-08T09:00:00.000Z'
        }
      },
      ctx,
      suivi,
      b
    )
    const messages = messagesPourEvenement(
      { type: 'mission_modifiee', mission: mission() },
      ctx,
      suivi,
      b
    )
    expect(messages.map((m) => m.texte)).toEqual([
      '@Léa Canal : une vraie discussion ; avant : Écran des accords',
      '1 collègue occupés, Kevin attend'
    ])

    // L'accord résolu, Kevin n'attend plus.
    messagesPourEvenement({ type: 'accord_resolu', demandeId: 'd1' }, ctx, suivi, b)
    const commencee = messagesPourEvenement(
      {
        type: 'message_action',
        filId: 'f1',
        messageId: 'x',
        action: { id: 'a', outil: 'Read', resume: '', etat: 'en_cours' }
      },
      ctx,
      suivi,
      b
    )
    expect(commencee[0].texte).toBe('Parti')
  })

  it('cite à la livraison la durée et la ligne Fait, sans Markdown', () => {
    const suivi = nouveauSuivi()
    const b = banque()
    messagesPourEvenement({ type: 'mission_modifiee', mission: mission() }, contexte(), suivi, b)
    const [livree] = messagesPourEvenement(
      {
        type: 'mission_modifiee',
        mission: mission({
          etat: 'livree',
          fin: '2026-12-08T09:12:30.000Z',
          compteRendu: 'Fait : **canal** branché sur `humain.ts`.\nPreuve : SECRET de la sortie'
        })
      },
      contexte(),
      suivi,
      b
    )
    expect(livree.texte).toBe('En 12 min : canal branché sur humain.ts.')
  })

  it('se passe d’une phrase à fait quand il manque', () => {
    const suivi = nouveauSuivi()
    const b = banque()
    messagesPourEvenement({ type: 'mission_modifiee', mission: mission() }, contexte(), suivi, b)
    const [livree] = messagesPourEvenement(
      { type: 'mission_modifiee', mission: mission({ etat: 'livree', fin: null }) },
      contexte(),
      suivi,
      b
    )
    expect(livree.texte).toBe('Livré')
  })
})

describe('relecteur', () => {
  it('est un testeur, jamais l’agent lui-même', () => {
    expect(relecteurPour(EQUIPE, 'lea')?.nom).toBe('Tom')
    expect(relecteurPour(EQUIPE, 'tom')).toBeUndefined()
  })
})

describe('réponse du relecteur', () => {
  const livraison = (equipe: Agent[] = EQUIPE, texte?: string): MessageDuMoteur => {
    const banque = creerBanqueCanal({ aleatoire: () => 0 })
    const [message] = messagesPourEvenement(
      {
        type: 'mission_modifiee',
        mission: mission({ etat: 'livree', fin: '2026-12-08T09:12:00.000Z' })
      },
      contexte(equipe),
      nouveauSuivi(),
      banque
    )
    return texte === undefined ? message : { ...message, texte }
  }
  const reponse = (message: MessageDuMoteur, equipe: Agent[] = EQUIPE): MessageDuMoteur | null =>
    reponseDuRelecteur(message, contexte(equipe), creerBanqueCanal({ aleatoire: () => 0 }))

  it('vient du testeur, dans le même projet, quand la livraison l’interpelle', () => {
    const message = livraison()
    expect(message.situation).toBe('mission_livree')
    expect(message.texte).toContain('@Tom')
    const r = reponse(message)
    expect(r?.agentId).toBe('tom')
    expect(r?.projetId).toBe('p1')
    expect(r?.texte).toBeTruthy()
  })

  it('n’est pas produite sans relecteur dans l’équipe', () => {
    const sansTesteur = EQUIPE.filter((a) => a.id !== 'tom')
    expect(reponse(livraison(), sansTesteur)).toBeNull()
  })

  it('n’est pas produite quand le testeur est celui qui a livré', () => {
    const message: MessageDuMoteur = { ...livraison(), agentId: 'tom', texte: 'Fini ! @Tom' }
    expect(reponse(message)).toBeNull()
  })

  it('n’est pas produite si la phrase tirée n’interpelle pas le relecteur', () => {
    expect(reponse(livraison(EQUIPE, 'C’est livré, bonne journée.'))).toBeNull()
    // Un prénom plus long qui commence pareil n’est pas le relecteur.
    expect(reponse(livraison(EQUIPE, 'Fini ! @Tomas, un œil ?'))).toBeNull()
    expect(reponse(livraison(EQUIPE, 'Fini ! Tom, un œil ?'))).toBeNull()
  })

  it('n’est produite que pour une livraison, pas pour une mission confiée à un testeur', () => {
    const banque = creerBanqueCanal({ aleatoire: () => 0 })
    const messages = messagesPourEvenement(
      { type: 'mission_modifiee', mission: mission({ agentId: 'tom' }) },
      contexte(),
      nouveauSuivi(),
      banque
    )
    expect(messages.length).toBeGreaterThan(0)
    for (const m of messages) expect(reponse(m)).toBeNull()
  })

  it('ne cite ni la consigne ni le compte rendu', () => {
    expect(reponse(livraison())?.texte).not.toMatch(/SECRET/)
  })

  it('passe par la mémoire anti-redite : pas de répétition avant dix autres phrases', () => {
    const banque = creerBanqueCanal({ aleatoire: () => 0 })
    const message = livraison()
    const dites = new Set<string>()
    for (let i = 0; i < 10; i += 1) {
      dites.add(reponseDuRelecteur(message, contexte(), banque)?.texte ?? '')
    }
    expect(dites.size).toBe(10)
  })

  it('part après quelques secondes, au hasard', () => {
    expect(delaiReponseRelecteurMs(() => 0)).toBe(2000)
    expect(delaiReponseRelecteurMs(() => 0.9999)).toBeLessThan(6000)
    expect(delaiReponseRelecteurMs(() => 0.5)).toBe(4000)
    for (let i = 0; i < 50; i += 1) {
      const d = delaiReponseRelecteurMs()
      expect(d).toBeGreaterThanOrEqual(2000)
      expect(d).toBeLessThan(6000)
    }
  })
})
