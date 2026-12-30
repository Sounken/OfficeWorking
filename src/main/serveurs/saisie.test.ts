import { describe, expect, it } from 'vitest'
import {
  estUneEmpreinte,
  LONGUEUR_MAX_COMMANDE,
  rendreLisible,
  verifierAdresse,
  verifierCommande
} from './saisie'

describe('commande soumise à l’accord', () => {
  it('admet une commande ordinaire, sur plusieurs lignes et avec des accents', () => {
    for (const commande of [
      'systemctl status mon-service',
      'cd /tmp\nls -l\t| head',
      "echo 'déjà prêt'"
    ])
      expect(() => verifierCommande(commande)).not.toThrow()
  })

  it('refuse ce que l’utilisateur ne lirait pas tel que cela partirait', () => {
    for (const commande of [
      '   ',
      'a'.repeat(LONGUEUR_MAX_COMMANDE + 1),
      'ls\r rm -rf x', // retour chariot : réécrit la ligne
      'ls \u202Ex fr- mr', // sens d'écriture inversé
      'ls\u200B', // espace sans chasse
      'ls\u001B[2K', // séquence de terminal
      'ls\u3164',
      'cat a\uFE0Fb', // sélecteur de variante : se lit « ab »
      'cat a\uFE00b',
      'cat a\u034Fb',
      'cat a\u180Bb',
      'cat a\u17B4b',
      'cat a\u{E0100}b',
      'cat a\u00A0b', // espace insécable : un seul nom de fichier, qui se lit comme deux
      `ls${' '.repeat(200)}; rm -rf x`,
      `ls${'\n'.repeat(60)}rm -rf x`,
      `ls${'\n '.repeat(60)}rm -rf x`,
      `ls${'\u2800'.repeat(200)}; rm -rf x`
    ])
      expect(() => verifierCommande(commande), JSON.stringify(commande.slice(0, 40))).toThrow()
  })
})

describe('adresse et empreinte', () => {
  it('admet un nom, une IPv4, une IPv6 ; refuse le reste', () => {
    for (const hote of ['serveur-1.exemple.fr', '192.0.2.10', '2001:db8::1'])
      expect(() => verifierAdresse(hote, 22)).not.toThrow()
    for (const hote of ['', 'compte@serveur', '-oProxyCommand=x', 'a b'])
      expect(() => verifierAdresse(hote, 22)).toThrow()
    for (const port of [0, 65_536, 2.5, Number.NaN])
      expect(() => verifierAdresse('serveur', port)).toThrow('port')
  })

  it('ne reconnaît que l’écriture de ssh-keygen', () => {
    expect(estUneEmpreinte(`SHA256:${'a'.repeat(43)}`)).toBe(true)
    expect(estUneEmpreinte(`SHA256:${'a'.repeat(42)}`)).toBe(false)
    expect(estUneEmpreinte(`MD5:${'a'.repeat(43)}`)).toBe(false)
  })
})

describe('texte montré', () => {
  it('écrit en clair ce qui ne se verrait pas', () => {
    expect(rendreLisible('é à\n  « x »')).toBe('é à\n  « x »')
    expect(rendreLisible('a\u202Eb\u200Bc')).toBe('a\\u{202e}b\\u{200b}c')
    expect(rendreLisible(`a${' '.repeat(300)}b`)).toBe('a [300 blancs] b')
  })
})
