import { describe, expect, it } from 'vitest'
import { adresseSaisie, estLocale, estUnePage, typeServi } from './adresses'

describe('adresse tapée dans le navigateur', () => {
  it('complète une adresse : local en http, web en https', () => {
    expect(adresseSaisie('localhost:5173')).toBe('http://localhost:5173/')
    expect(adresseSaisie('127.0.0.1:8080/app')).toBe('http://127.0.0.1:8080/app')
    expect(adresseSaisie('10.0.0.5')).toBe('http://10.0.0.5/')
    expect(adresseSaisie('intranet:8080')).toBe('http://intranet:8080/')
    expect(adresseSaisie(' exemple.fr/page?a=1 ')).toBe('https://exemple.fr/page?a=1')
    expect(adresseSaisie('http://exemple.fr')).toBe('http://exemple.fr/')
  })

  it('cherche ce qui n’est pas une adresse', () => {
    expect(adresseSaisie('couleur du bouton')).toBe(
      'https://www.google.com/search?q=couleur%20du%20bouton'
    )
    expect(adresseSaisie('tailwind')).toContain('search?q=tailwind')
  })

  it('refuse un fichier du poste, un script et une page interne', () => {
    for (const saisie of [
      'file:///C:/Windows/win.ini',
      'javascript:alert(1)',
      'chrome://settings',
      'data:text/html,x',
      ''
    ]) {
      expect(adresseSaisie(saisie)).toBeNull()
    }
  })

  it('ne prend pas un nom qui ressemble à localhost pour ce poste', () => {
    expect(estLocale('http://localhost:3000/')).toBe(true)
    expect(estLocale('http://localhost.exemple.fr/')).toBe(false)
    expect(estLocale('http://127.0.0.1.exemple.fr/')).toBe(false)
    expect(estLocale('http://localhost@exemple.fr/')).toBe(false)
  })
})

describe('fichiers servis à une page du projet', () => {
  it('sert une maquette et ses ressources', () => {
    expect(typeServi('docs/maquettes/Accueil.HTML')).toContain('text/html')
    expect(typeServi('docs\\maquettes\\style.css')).toContain('text/css')
    expect(estUnePage('docs/plan.png')).toBe(true)
    expect(estUnePage('docs/style.css')).toBe(false)
  })

  it('ne sert ni secret, ni élément caché, ni code', () => {
    for (const chemin of ['.env', 'local.env', '.git/config.html', 'src/api.ts', 'donnees.json']) {
      expect(typeServi(chemin)).toBeNull()
    }
  })
})
