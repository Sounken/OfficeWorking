import { describe, expect, it } from 'vitest'
import {
  SEUIL_BOUCLE,
  commandeDeLAppel,
  noterAppel,
  noterResultat,
  nouveauSuiviBoucle,
  texteAlerteBoucle,
  type SuiviBoucle
} from './boucle'

let numero = 0
/** Un appel de shell et son résultat ; rend l'alerte éventuelle. */
function jouer(
  suivi: SuiviBoucle,
  commande: string,
  enErreur: boolean,
  outil = 'Bash'
): ReturnType<typeof noterResultat> {
  const id = `appel-${++numero}`
  noterAppel(suivi, id, outil, { command: commande, description: 'peu importe' })
  return noterResultat(suivi, id, enErreur)
}

describe('alerte de boucle', () => {
  it('prévient au troisième échec de la même commande, pas avant', () => {
    const suivi = nouveauSuiviBoucle()
    expect(SEUIL_BOUCLE).toBe(3)
    expect(jouer(suivi, 'npm test', true)).toBeNull()
    expect(jouer(suivi, 'npm test', true)).toBeNull()
    expect(jouer(suivi, 'npm test', true)).toEqual({ commande: 'npm test', echecs: 3 })
  })

  it('ne prévient qu’une fois par commande dans le tour', () => {
    const suivi = nouveauSuiviBoucle()
    for (let i = 0; i < 3; i++) jouer(suivi, 'npm test', true)
    expect(jouer(suivi, 'npm test', true)).toBeNull()
    expect(jouer(suivi, 'npm test', true)).toBeNull()
  })

  it('une réussite remet le compte à zéro', () => {
    const suivi = nouveauSuiviBoucle()
    jouer(suivi, 'npm test', true)
    jouer(suivi, 'npm test', true)
    jouer(suivi, 'npm test', false)
    expect(jouer(suivi, 'npm test', true)).toBeNull()
    expect(jouer(suivi, 'npm test', true)).toBeNull()
    expect(jouer(suivi, 'npm test', true)).toEqual({ commande: 'npm test', echecs: 3 })
  })

  it('compte chaque commande à part, et les échecs d’autres commandes ne s’y ajoutent pas', () => {
    const suivi = nouveauSuiviBoucle()
    jouer(suivi, 'npm test', true)
    jouer(suivi, 'npm run lint', true)
    jouer(suivi, 'npm test', true)
    jouer(suivi, 'npm run lint', true)
    expect(jouer(suivi, 'npm run build', true)).toBeNull()
    expect(jouer(suivi, 'npm test', true)?.commande).toBe('npm test')
  })

  it('reconnaît la même commande malgré les espaces et les retours à la ligne', () => {
    const suivi = nouveauSuiviBoucle()
    jouer(suivi, 'npm   test', true)
    jouer(suivi, ' npm test\n', true, 'PowerShell')
    expect(jouer(suivi, 'npm\ttest', true)).toEqual({ commande: 'npm test', echecs: 3 })
  })

  it('ignore les autres outils et un résultat sans appel connu', () => {
    const suivi = nouveauSuiviBoucle()
    for (let i = 0; i < 4; i++) expect(jouer(suivi, 'npm test', true, 'Read')).toBeNull()
    expect(noterResultat(suivi, 'inconnu', true)).toBeNull()
    expect(commandeDeLAppel('Bash', { command: '   ' })).toBeNull()
    expect(commandeDeLAppel('Bash', { command: 42 })).toBeNull()
  })

  it('tronque une commande très longue', () => {
    const suivi = nouveauSuiviBoucle()
    const longue = `echo ${'x'.repeat(1000)}`
    jouer(suivi, longue, true)
    jouer(suivi, longue, true)
    const alerte = jouer(suivi, longue, true)
    expect(alerte?.commande.length).toBe(300)
    expect(alerte?.commande.endsWith('…')).toBe(true)
  })

  it('cite la commande dans le fil sans casser la mise en forme', () => {
    expect(texteAlerteBoucle('Léa', { commande: 'npm test', echecs: 3 })).toContain('`npm test`')
    const texte = texteAlerteBoucle('Léa', { commande: 'echo `date`', echecs: 3 })
    expect(texte).toContain('« echo `date` »')
    expect(texte).toContain("Rien n'est arrêté")
  })
})
