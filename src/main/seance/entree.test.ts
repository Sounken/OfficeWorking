import { describe, expect, it } from 'vitest'
import { EntreeDuTour, identifiantsLus } from './entree'

interface Envoye {
  uuid: string
  message: { content: string }
  priority?: string
}

/** Ouvre l'entrée et lit la question qu'elle envoie en premier. */
async function ouvrir(): Promise<{
  entree: EntreeDuTour
  question: string
  suite: () => Promise<Envoye>
}> {
  const entree = new EntreeDuTour()
  const flux = entree.flux('Question')[Symbol.asyncIterator]()
  const premier = (await flux.next()).value as Envoye
  return {
    entree,
    question: premier.uuid,
    suite: async () => (await flux.next()).value as Envoye
  }
}

describe('messages remis pendant le tour', () => {
  it("envoie la question, puis chaque message remis, à lire à l'étape suivante", async () => {
    const { entree, suite } = await ouvrir()
    entree.remettre('Encore ceci')
    const remis = await suite()
    expect(remis.message.content).toBe('Encore ceci')
    expect(remis.priority).toBe('next')
  })

  it('envoie la question telle quelle, sans priorité', async () => {
    const entree = new EntreeDuTour()
    const premier = (await entree.flux('Question')[Symbol.asyncIterator]().next()).value as Envoye
    expect(premier.message.content).toBe('Question')
    expect(premier.priority).toBeUndefined()
  })

  it("reconnaît les messages lus parmi ce qu'annonce Claude Code, dans l'ordre de remise", async () => {
    const { entree, question } = await ouvrir()
    const a = entree.remettre('a') ?? ''
    const b = entree.remettre('b') ?? ''
    expect(entree.noterLus([question, b, a])).toEqual([a, b])
    expect(entree.enAttente).toBe(false)
    // Annoncés de nouveau sur les messages suivants : déjà comptés.
    expect(entree.noterLus([question, a, b])).toEqual([])
    expect(entree.lectures).toBe(3)
  })

  it("attend tant qu'un message remis n'est pas lu", async () => {
    const { entree, question } = await ouvrir()
    const a = entree.remettre('a') ?? ''
    entree.remettre('b')
    expect(entree.noterLus([question, a])).toEqual([a])
    expect(entree.enAttente).toBe(true)
  })

  it("attend tant que la question n'est pas lue : un résultat d'avant elle n'y répond pas", async () => {
    const { entree, question } = await ouvrir()
    entree.noterLus(['autre-chose'], true)
    expect(entree.enAttente).toBe(true)
    entree.noterLus([question], true)
    expect(entree.enAttente).toBe(false)
  })

  it('met à part un message lu vu pour la première fois sur le résultat : sa place est inconnue', async () => {
    const { entree, question } = await ouvrir()
    const a = entree.remettre('a') ?? ''
    expect(entree.noterLus([question, a], true)).toEqual([])
    expect(entree.lusApresLaReponse()).toEqual([a])
    expect(entree.enAttente).toBe(false)
  })

  it('tour arrêté : ne prend plus rien, mais garde le flux ouvert pour la demande d’arrêt', async () => {
    const { entree } = await ouvrir()
    entree.refuserLaSuite()
    expect(entree.remettre('a')).toBeNull()
    expect(entree.fermee).toBe(true)
  })

  it("une fois fermée, ne prend plus rien et rend les messages que l'agent n'a pas lus", async () => {
    const { entree, question } = await ouvrir()
    const a = entree.remettre('a') ?? ''
    const b = entree.remettre('b') ?? ''
    entree.noterLus([question, a])
    expect(entree.fermer()).toEqual([b])
    expect(entree.fermee).toBe(true)
    expect(entree.remettre('c')).toBeNull()
  })

  it('arrête le flux à la fermeture, sans envoyer ce qui restait à envoyer', async () => {
    const entree = new EntreeDuTour()
    const messages: unknown[] = []
    const lecture = (async () => {
      for await (const message of entree.flux('Question')) messages.push(message)
    })()
    await Promise.resolve()
    entree.fermer()
    await lecture
    expect(messages).toHaveLength(1)
  })
})

describe('identifiants annoncés par Claude Code', () => {
  it('lit la liste des messages consommés', () => {
    expect(identifiantsLus({ type: 'system', user_message_uuids: ['a', 'b', 3] })).toEqual([
      'a',
      'b'
    ])
  })

  it('se replie sur le seul identifiant quand la liste manque', () => {
    expect(identifiantsLus({ type: 'assistant', user_message_uuid: 'a' })).toEqual(['a'])
  })

  it("ne trouve rien sur un message qui n'en porte pas", () => {
    // Le résultat qu'une séance reprise donne d'abord pour l'avis d'une tâche de fond.
    expect(identifiantsLus({ type: 'result', subtype: 'success', result: '' })).toEqual([])
    expect(identifiantsLus({ type: 'user', uuid: 'x' })).toEqual([])
    expect(identifiantsLus(null)).toEqual([])
  })
})
