import { describe, expect, it } from 'vitest'
import {
  cheminDeLAdresse,
  extraireCheminsImages,
  remarkImagesCitees,
  type Noeud
} from './images-citees'

/** Un texte tel que le lit remark : `value` sans antislash d'échappement, `position` sur la source. */
const texte = (source: string, value: string): Noeud => ({
  type: 'text',
  value,
  position: { start: { offset: 0 }, end: { offset: source.length } }
})

describe('chemins d’images cités', () => {
  it('trouve un chemin complet, sans la ponctuation qui suit', () => {
    expect(
      extraireCheminsImages(String.raw`Voir C:\Projets\x\out-captures\6-app-page.png.`)
    ).toEqual([String.raw`C:\Projets\x\out-captures\6-app-page.png`])
  })

  it('accepte les quatre formats et les espaces dans un dossier', () => {
    const source = String.raw`C:\a b\1.JPG puis D:\c\2.jpeg, E:\3.gif et F:\4.webp`
    expect(extraireCheminsImages(source)).toHaveLength(4)
  })

  it('reconnaît aussi les chemins écrits avec des barres obliques', () => {
    expect(extraireCheminsImages('Voir C:/Projets/x/out-captures/a.png et D:/c/2.jpg.')).toEqual([
      'C:/Projets/x/out-captures/a.png',
      'D:/c/2.jpg'
    ])
    expect(extraireCheminsImages('https://exemple.invalid/a.png C:/Projets/')).toEqual([])
  })

  it('ignore un dossier, un nom seul, un chemin relatif et une autre extension', () => {
    expect(extraireCheminsImages('C:\\Projets\\out-captures\\')).toEqual([])
    expect(extraireCheminsImages('6-app-page.png')).toEqual([])
    expect(extraireCheminsImages(String.raw`captures\6.png`)).toEqual([])
    expect(extraireCheminsImages(String.raw`C:\a\notes.txt C:\a\img.pngx`)).toEqual([])
  })

  it('ne rattache pas au chemin la phrase qui suit un dossier', () => {
    const phrase = String.raw`le dossier C:\a\b) ou un nom comme 6-app.png`
    expect(extraireCheminsImages(phrase)).toEqual([])
  })

  it('transforme le texte et le code en ligne en liens, pas un bloc de code', () => {
    const chemin = String.raw`C:\a\b.png`
    const source = `Voir ${chemin} ici`
    const arbre: Noeud = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            texte(source, source),
            { type: 'inlineCode', value: chemin },
            { type: 'inlineCode', value: `ls ${chemin}` }
          ]
        },
        { type: 'code', value: chemin }
      ]
    }
    remarkImagesCitees()(arbre, source)
    const [paragraphe, bloc] = arbre.children ?? []
    expect(paragraphe.children?.map((n) => n.type)).toEqual([
      'text',
      'link',
      'text',
      'link',
      'inlineCode'
    ])
    expect(cheminDeLAdresse(paragraphe.children?.[1].url)).toBe(chemin)
    expect(bloc).toEqual({ type: 'code', value: chemin })
  })

  it('garde les antislashs que Markdown a pris pour des échappements', () => {
    const chemin = String.raw`C:\Projets\.claude\_x\a.png`
    const source = `Voir ${chemin}`
    // remark a lu `\.` et `\_` comme des échappements : sa valeur n'a plus ces antislashs.
    const arbre: Noeud = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [texte(source, String.raw`Voir C:\Projets.claude_x\a.png`)]
        }
      ]
    }
    remarkImagesCitees()(arbre, source)
    expect(cheminDeLAdresse(arbre.children?.[0].children?.[1].url)).toBe(chemin)
  })

  it('ne lève pas sur une adresse mal encodée écrite par un agent', () => {
    expect(cheminDeLAdresse('image-locale:%FF')).toBeNull()
    expect(cheminDeLAdresse('https://exemple.invalid')).toBeNull()
  })
})
