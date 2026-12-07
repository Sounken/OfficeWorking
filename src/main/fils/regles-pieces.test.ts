import { describe, expect, it } from 'vitest'
import { NOMBRE_MAX_PIECES, TAILLE_MAX_PIECE_OCTETS } from '@shared/contrat'
import { nomDeFichierPiece, nomPropre, texteAvecPieces, validerPieces } from './regles-pieces'

const piece = (nom: string, taille = 3, typeMime = 'image/png'): unknown => ({
  nom,
  typeMime,
  contenu: new Uint8Array(taille)
})

function erreurDe(pieces: unknown): string | null {
  const resultat = validerPieces(pieces)
  return resultat.valide ? null : resultat.erreur
}

describe('pièces reçues de la fenêtre', () => {
  it('accepte un message sans pièce', () => {
    expect(validerPieces(undefined)).toEqual({ valide: true, pieces: [] })
    expect(validerPieces([])).toEqual({ valide: true, pieces: [] })
  })

  it('refuse plus de pièces que permis', () => {
    const trop = Array.from({ length: NOMBRE_MAX_PIECES + 1 }, (_, i) => piece(`p${i}.png`))
    expect(erreurDe(trop)).toBe(`Un message porte ${NOMBRE_MAX_PIECES} pièces jointes au plus.`)
    expect(erreurDe(trop.slice(1))).toBeNull()
  })

  it('refuse un fichier trop gros ou vide, en le nommant', () => {
    expect(erreurDe([piece('plan.pdf', TAILLE_MAX_PIECE_OCTETS + 1)])).toBe(
      'Le fichier « plan.pdf » dépasse 20 Mo.'
    )
    expect(erreurDe([piece('plan.pdf', TAILLE_MAX_PIECE_OCTETS)])).toBeNull()
    expect(erreurDe([piece('vide.txt', 0)])).toBe('Le fichier « vide.txt » est vide.')
  })

  it('refuse une forme inattendue ou un nom vide', () => {
    expect(erreurDe('capture.png')).not.toBeNull()
    expect(erreurDe([{ nom: 'a.png', typeMime: 'image/png', contenu: [1, 2] }])).not.toBeNull()
    expect(erreurDe([null])).not.toBeNull()
    expect(erreurDe([piece('  ')])).toBe("Une pièce jointe n'a pas de nom.")
  })

  it('nettoie le nom et le type', () => {
    const resultat = validerPieces([
      piece('C:\\Users\\x\\rapport\u0007.pdf', 3, 'Text/HTML; x=<y>')
    ])
    expect(resultat.valide && resultat.pieces[0]).toMatchObject({
      nom: 'rapport.pdf',
      typeMime: 'application/octet-stream'
    })
  })
})

describe('nom du fichier rangé', () => {
  it('garde l’extension, jamais le nom donné', () => {
    expect(nomDeFichierPiece({ id: 'id1', nom: 'Capture.PNG' })).toBe('id1.png')
    expect(nomDeFichierPiece({ id: 'id1', nom: '..\\..\\CON.txt' })).toBe('id1.txt')
    expect(nomDeFichierPiece({ id: 'id1', nom: 'script.ps1. . ' })).toBe('id1.ps1')
  })

  it('laisse une extension douteuse ou absente', () => {
    expect(nomDeFichierPiece({ id: 'id1', nom: 'notes' })).toBe('id1')
    expect(nomDeFichierPiece({ id: 'id1', nom: 'a.p/n' })).toBe('id1')
    expect(nomDeFichierPiece({ id: 'id1', nom: 'a.extensiontroplongue' })).toBe('id1')
  })

  it('retire le dossier d’un nom affiché', () => {
    expect(nomPropre('../../secret.txt')).toBe('secret.txt')
  })
})

describe('texte reçu par l’agent', () => {
  const capture = { nom: 'capture.png', typeMime: 'image/png', chemin: 'D:/pieces/f/1.png' }

  it('ajoute la liste des pièces après le texte', () => {
    const texte = texteAvecPieces('  Que vois-tu ?  ', [capture])
    expect(texte.split('\n')).toEqual([
      'Que vois-tu ?',
      '',
      "Pièces jointes (fichiers donnés par l'utilisateur ; lis-les avec ton outil de lecture, au chemin indiqué) :",
      '- « capture.png » (image/png) : D:/pieces/f/1.png'
    ])
  })

  it('se contente du texte sans pièce, et des pièces sans texte', () => {
    expect(texteAvecPieces('Bonjour', [])).toBe('Bonjour')
    expect(texteAvecPieces('', [capture]).startsWith('Pièces jointes')).toBe(true)
  })
})
