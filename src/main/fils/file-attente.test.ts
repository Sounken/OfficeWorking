import { describe, expect, it } from 'vitest'
import {
  FILE_VIDE,
  ajouter,
  apresTour,
  prendre,
  remettreEnTete,
  retirer,
  type FileDuFil,
  type MessageEnFile
} from './file-attente'

function message(id: string): MessageEnFile {
  return { id, texte: `texte ${id}`, pieces: [] }
}

function fileDe(...ids: string[]): FileDuFil {
  return ids.reduce((file, id) => ajouter(file, message(id)), FILE_VIDE)
}

const ids = (file: FileDuFil): string[] => file.messages.map((m) => m.id)

describe('ordre de départ', () => {
  it("fait partir les messages dans l'ordre où ils ont été envoyés, un par tour", () => {
    let file = fileDe('a', 'b', 'c')
    const partis: string[] = []
    for (let tour = 0; tour < 3; tour++) {
      const suite = apresTour(file, 'termine')
      partis.push(suite.suivant?.id ?? '—')
      file = suite.file
    }
    expect(partis).toEqual(['a', 'b', 'c'])
    expect(file.messages).toEqual([])
    expect(apresTour(file, 'termine').suivant).toBeNull()
  })

  it('ne touche pas à une file vide, même après une erreur', () => {
    expect(apresTour(FILE_VIDE, 'erreur')).toEqual({ suivant: null, file: FILE_VIDE })
  })
})

describe('retrait', () => {
  it("retire seulement le message visé et garde l'ordre des autres", () => {
    expect(ids(retirer(fileDe('a', 'b', 'c'), 'b'))).toEqual(['a', 'c'])
  })

  it('ignore un message déjà parti', () => {
    expect(ids(retirer(fileDe('a'), 'absent'))).toEqual(['a'])
  })

  it('sort de la pause quand la file est vidée', () => {
    const enPause = apresTour(fileDe('a'), 'erreur').file
    expect(enPause.enPause).toBe(true)
    expect(retirer(enPause, 'a')).toEqual({ messages: [], enPause: false })
  })

  it('garde la pause tant qu’il reste un message', () => {
    const enPause = apresTour(fileDe('a', 'b'), 'interrompu').file
    expect(retirer(enPause, 'a').enPause).toBe(true)
  })
})

describe('fin de tour en erreur ou arrêté', () => {
  it.each(['erreur', 'interrompu'] as const)(
    'ne lance rien après un tour %s et garde tous les messages, en pause',
    (issue) => {
      const suite = apresTour(fileDe('a', 'b'), issue)
      expect(suite.suivant).toBeNull()
      expect(ids(suite.file)).toEqual(['a', 'b'])
      expect(suite.file.enPause).toBe(true)
    }
  )

  it('reste en pause quand un autre tour (retour de mission) se termine bien', () => {
    const enPause = apresTour(fileDe('a', 'b'), 'interrompu').file
    const suite = apresTour(enPause, 'termine')
    expect(suite.suivant).toBeNull()
    expect(suite.file).toEqual(enPause)
  })

  it('reprend par le premier message, dans l’ordre, et sort de la pause', () => {
    const enPause = apresTour(fileDe('a', 'b'), 'erreur').file
    const sortie = prendre(enPause)
    expect(sortie?.suivant.id).toBe('a')
    expect(sortie?.reste).toEqual({ messages: [message('b')], enPause: false })
  })
})

describe('message qui ne peut pas partir', () => {
  it('revient en tête de file, qui passe en pause', () => {
    const sortie = prendre(fileDe('a', 'b'))
    if (!sortie) throw new Error('file vide')
    const file = remettreEnTete(sortie.reste, sortie.suivant)
    expect(ids(file)).toEqual(['a', 'b'])
    expect(file.enPause).toBe(true)
  })
})
