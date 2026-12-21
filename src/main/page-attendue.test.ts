import { describe, expect, it } from 'vitest'
import { memePage } from './page-attendue'

describe('memePage', () => {
  const page = 'file:///C:/Program%20Files/App/out/renderer/index.html'

  it('reconnaît la page construite, quelle que soit l’ancre ou la casse', () => {
    expect(memePage(`${page}#/fil/1`, page)).toBe(true)
    expect(memePage('file:///c:/program%20files/app/out/renderer/index.html', page)).toBe(true)
  })

  it('refuse un autre fichier, une page web ou une adresse vide', () => {
    expect(memePage('file:///C:/Users/x/page.html', page)).toBe(false)
    expect(memePage('https://exemple.fr/index.html', page)).toBe(false)
    expect(memePage('about:blank', page)).toBe(false)
    expect(memePage('', page)).toBe(false)
  })

  it('en développement, s’en tient à l’origine', () => {
    expect(memePage('http://localhost:5173/#/bureau', 'http://localhost:5173')).toBe(true)
    expect(memePage('http://localhost:5174/', 'http://localhost:5173')).toBe(false)
  })
})
