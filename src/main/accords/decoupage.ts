// Découpe le texte d'une commande shell en commandes simples, pour que les règles d'accord
// regardent la position de commande de chaque maillon et pas un mot pris au hasard dans le
// texte. Ce n'est pas un interpréteur : il ne développe aucune variable et n'exécute rien.
//
// Ce qu'il sait lire : guillemets simples et doubles (et leurs formes typographiques en
// PowerShell), échappements propres à chaque langage,
// commentaires, séparateurs (`;`, `&&`, `||`, `|`, `&`, retours à la ligne), sous-commandes
// (`$(…)`, accents graves en bash, `(…)`, blocs `{…}`), redirections, documents en ligne bash
// (`<<FIN`) et chaînes multilignes PowerShell (`@' … '@`). Le contenu d'une sous-commande est
// rendu comme des commandes à part entière : `echo $(rm x)` donne `echo …` et `rm x`.

/** Langage de la commande : il change les guillemets, les échappements et les séparateurs. */
export type Dialecte = 'bash' | 'powershell' | 'cmd'

export interface Mot {
  /** Le mot tel que le shell le passe : guillemets retirés, échappements appliqués. Une
   *  sous-commande y laisse la marque `$(…)`, une parenthèse `(…)`, un bloc `{…}`. */
  valeur: string
  /** Vrai si une partie du mot était entre guillemets ou échappée. */
  cite: boolean
}

export interface Redirection {
  /** `>`, `>>`, `2>`, `&>`, `<`, `<<` (document en ligne), `<<<`… */
  operateur: string
  /** Fichier visé ; `&1` pour un renvoi vers un autre flux, le délimiteur pour `<<`. */
  cible: string
}

export interface CommandeSimple {
  mots: Mot[]
  redirections: Redirection[]
}

export interface Decoupage {
  commandes: CommandeSimple[]
  /** Faux si le texte s'arrête au milieu d'une chaîne, d'un bloc ou d'une sous-commande. */
  complet: boolean
}

export function decouper(texte: string, dialecte: Dialecte): Decoupage {
  const lu = dialecte === 'powershell' ? guillemetsDroits(texte) : texte
  const decoupeur = new Decoupeur(lu, dialecte)
  decoupeur.lireSuite(null)
  return { commandes: decoupeur.commandes, complet: decoupeur.complet }
}

/** PowerShell lit `‘ ’ ‚ ‛` comme une apostrophe et `“ ” „` comme un guillemet droit :
 *  sans cela, `& ‘Remove-Item’ x` passerait pour un nom inconnu. */
function guillemetsDroits(texte: string): string {
  return texte.replace(/[‘’‚‛]/g, "'").replace(/[“”„]/g, '"')
}

/** Caractère qui termine une suite de commandes imbriquée. */
type Fermeture = ')' | '}' | '`'

const BLANCS = new Set([' ', '\t', '\r', '\f', '\v'])
/** Caractères qui terminent un délimiteur de document en ligne non cité. */
const FIN_DE_DELIMITEUR = new Set([...BLANCS, '\n', ';', '|', '&', '(', ')', '<', '>'])
/** Ce qui peut suivre `\` à l'intérieur de guillemets doubles en bash pour être échappé. */
const ECHAPPABLES_BASH = new Set(['$', '`', '"', '\\', '\n'])

/** Une commande simple en cours de lecture, à un niveau d'imbrication donné. */
class Niveau {
  private commande: CommandeSimple = { mots: [], redirections: [] }
  private mot: Mot | null = null
  private redirection: string | null = null

  constructor(private readonly sortie: CommandeSimple[]) {}

  get motEnCours(): Mot | null {
    return this.mot
  }

  ajouter(texte: string, cite = false): void {
    if (this.mot === null) this.mot = { valeur: '', cite: false }
    this.mot.valeur += texte
    if (cite) this.mot.cite = true
  }

  finirMot(): void {
    const mot = this.mot
    if (mot === null) return
    this.mot = null
    if (this.redirection === null) {
      this.commande.mots.push(mot)
      return
    }
    this.commande.redirections.push({ operateur: this.redirection, cible: mot.valeur })
    this.redirection = null
  }

  finirCommande(): void {
    this.finirMot()
    if (this.redirection !== null) {
      this.commande.redirections.push({ operateur: this.redirection, cible: '' })
      this.redirection = null
    }
    if (this.commande.mots.length > 0 || this.commande.redirections.length > 0) {
      this.sortie.push(this.commande)
    }
    this.commande = { mots: [], redirections: [] }
  }

  /** Le mot qui suit sera la cible de la redirection. */
  redirigerVers(operateur: string): void {
    this.finirMot()
    this.redirection = operateur
  }

  ajouterRedirection(redirection: Redirection): void {
    this.finirMot()
    this.commande.redirections.push(redirection)
  }

  /** `2>` : le mot en cours n'est qu'un numéro de flux, il appartient à la redirection. */
  prendreNumeroDeFlux(): string {
    const mot = this.mot
    if (mot === null || mot.cite || !/^(?:\d+|\*)$/.test(mot.valeur)) return ''
    this.mot = null
    return mot.valeur
  }
}

class Decoupeur {
  readonly commandes: CommandeSimple[] = []
  complet = true
  private pos = 0
  private documentsEnAttente: { delimiteur: string; sansTabulations: boolean }[] = []

  constructor(
    private readonly texte: string,
    private readonly dialecte: Dialecte
  ) {}

  private get bash(): boolean {
    return this.dialecte === 'bash'
  }

  private get powershell(): boolean {
    return this.dialecte === 'powershell'
  }

  private car(decalage = 0): string {
    return this.texte[this.pos + decalage] ?? ''
  }

  /** Lit des commandes jusqu'à `fin` (consommée) ou jusqu'au bout du texte. */
  lireSuite(fin: Fermeture | null): void {
    const niveau = new Niveau(this.commandes)
    while (this.pos < this.texte.length) {
      const c = this.car()
      const suivant = this.car(1)

      if (fin !== null && c === fin && (fin !== '}' || this.fermeUnBloc(niveau))) {
        this.pos++
        niveau.finirCommande()
        return
      }
      if (c === '\n') {
        niveau.finirCommande()
        this.pos++
        this.lireDocumentsEnAttente()
        continue
      }
      if (BLANCS.has(c)) {
        niveau.finirMot()
        this.pos++
        continue
      }
      if (this.lireCommentaire(c, suivant, niveau)) continue
      if (this.lireSeparateur(c, suivant, niveau)) continue
      if (c === '>' || (c === '<' && !this.powershell)) {
        this.lireRedirection(niveau)
        continue
      }
      this.lireDansUnMot(c, suivant, niveau)
    }
    niveau.finirCommande()
    if (fin !== null) this.complet = false
  }

  /** En PowerShell, `}` ferme toujours un bloc. En bash, seulement en début de mot :
   *  ailleurs il appartient à une expansion comme `fichier{1,2}`. */
  private fermeUnBloc(niveau: Niveau): boolean {
    return !this.bash || niveau.motEnCours === null
  }

  /** En bash, `{` n'ouvre un groupe de commandes que seul, suivi d'un blanc : `{}` (find) et
   *  `{a,b}` sont des mots. En PowerShell, il ouvre toujours un bloc ou une table. */
  private ouvreUnBloc(niveau: Niveau, suivant: string): boolean {
    if (this.dialecte === 'cmd') return false
    if (this.powershell) return true
    return niveau.motEnCours === null && (suivant === '' || BLANCS.has(suivant) || suivant === '\n')
  }

  private lireCommentaire(c: string, suivant: string, niveau: Niveau): boolean {
    if (this.dialecte === 'cmd') return false
    if (this.powershell && c === '<' && suivant === '#') {
      const fin = this.texte.indexOf('#>', this.pos + 2)
      if (fin === -1) this.complet = false
      this.pos = fin === -1 ? this.texte.length : fin + 2
      return true
    }
    // `#` ne commence un commentaire qu'en début de mot : `a#b` et `$#` sont des mots.
    if (c !== '#' || niveau.motEnCours !== null) return false
    const fin = this.texte.indexOf('\n', this.pos)
    this.pos = fin === -1 ? this.texte.length : fin
    return true
  }

  private lireSeparateur(c: string, suivant: string, niveau: Niveau): boolean {
    if (c === ';' && this.dialecte !== 'cmd') {
      niveau.finirCommande()
      this.pos++
      return true
    }
    if (c === '|') {
      niveau.finirCommande()
      this.pos += suivant === '|' || suivant === '&' ? 2 : 1
      return true
    }
    if (c === '&') {
      if (suivant === '&') {
        niveau.finirCommande()
        this.pos += 2
        return true
      }
      if (this.bash && suivant === '>') {
        niveau.finirMot()
        this.pos++
        this.lireRedirection(niveau, '&')
        return true
      }
      if (this.powershell) {
        // Opérateur d'appel (`& "outil.exe"`) : un mot à part, que les règles savent lire.
        niveau.finirMot()
        niveau.ajouter('&')
        niveau.finirMot()
        this.pos++
        return true
      }
      niveau.finirCommande()
      this.pos++
      return true
    }
    // Une fermeture inattendue (motif de `case`, texte mal formé) sépare les commandes.
    if (c === ')' || (c === '}' && this.dialecte !== 'cmd' && this.fermeUnBloc(niveau))) {
      niveau.finirCommande()
      this.pos++
      return true
    }
    return false
  }

  private lireRedirection(niveau: Niveau, flux = niveau.prendreNumeroDeFlux()): void {
    const c = this.car()
    if (c === '<') {
      if (this.car(1) === '(' && this.bash) {
        this.pos += 2
        niveau.finirMot()
        this.lireSuite(')')
        return
      }
      if (this.car(1) === '<' && this.car(2) === '<') {
        this.pos += 3
        niveau.redirigerVers(flux + '<<<')
        return
      }
      if (this.car(1) === '<' && this.bash) {
        this.pos += 2
        this.lireDebutDeDocument(niveau)
        return
      }
      this.pos++
      niveau.redirigerVers(flux + '<')
      return
    }

    this.pos++
    let operateur = flux + '>'
    if (this.car() === '>') {
      operateur += '>'
      this.pos++
    } else if (this.car() === '|') {
      this.pos++
    }
    if (this.car() === '&' && /[\d-]/.test(this.car(1))) {
      this.pos++
      let cible = '&'
      while (/[\d-]/.test(this.car())) cible += this.texte[this.pos++]
      niveau.ajouterRedirection({ operateur, cible })
      return
    }
    if (this.bash && this.car() === '(') {
      this.pos++
      niveau.finirMot()
      this.lireSuite(')')
      return
    }
    niveau.redirigerVers(operateur)
  }

  /** `<<FIN` ou `<<-'FIN'` : le corps commence à la ligne suivante, lu par
   *  `lireDocumentsEnAttente`. Ce sont des données, pas des commandes. */
  private lireDebutDeDocument(niveau: Niveau): void {
    const sansTabulations = this.car() === '-'
    if (sansTabulations) this.pos++
    while (this.car() === ' ' || this.car() === '\t') this.pos++
    let delimiteur = ''
    while (this.pos < this.texte.length && !FIN_DE_DELIMITEUR.has(this.car())) {
      const c = this.texte[this.pos++]
      if (c === "'" || c === '"') {
        const fin = this.texte.indexOf(c, this.pos)
        const bout = fin === -1 ? this.texte.length : fin
        delimiteur += this.texte.slice(this.pos, bout)
        this.pos = fin === -1 ? bout : fin + 1
      } else if (c === '\\') {
        delimiteur += this.texte[this.pos++] ?? ''
      } else {
        delimiteur += c
      }
    }
    niveau.ajouterRedirection({ operateur: '<<', cible: delimiteur })
    this.documentsEnAttente.push({ delimiteur, sansTabulations })
  }

  private lireDocumentsEnAttente(): void {
    for (const { delimiteur, sansTabulations } of this.documentsEnAttente) {
      while (this.pos < this.texte.length) {
        const finDeLigne = this.texte.indexOf('\n', this.pos)
        const bout = finDeLigne === -1 ? this.texte.length : finDeLigne
        let ligne = this.texte.slice(this.pos, bout).replace(/\r$/, '')
        if (sansTabulations) ligne = ligne.replace(/^\t+/, '')
        this.pos = finDeLigne === -1 ? bout : finDeLigne + 1
        if (ligne === delimiteur) break
      }
    }
    this.documentsEnAttente = []
  }

  private lireDansUnMot(c: string, suivant: string, niveau: Niveau): void {
    if (c === "'" && this.dialecte !== 'cmd') {
      this.lireApostrophes(niveau)
      return
    }
    if (c === '"') {
      this.lireGuillemets(niveau)
      return
    }
    if (c === '@' && this.powershell && (suivant === "'" || suivant === '"')) {
      if (this.lireChaineMultiligne(niveau, suivant)) return
    }
    if (c === '$' && this.dialecte !== 'cmd' && this.lireDollar(suivant, niveau)) return
    if (c === '(') {
      this.pos++
      this.lireSuite(')')
      niveau.ajouter('(…)')
      return
    }
    if (c === '{' && this.ouvreUnBloc(niveau, suivant)) {
      this.pos++
      this.lireSuite('}')
      niveau.ajouter('{…}')
      return
    }
    if (c === '`' && this.bash) {
      this.pos++
      this.lireSuite('`')
      niveau.ajouter('$(…)')
      return
    }
    const echappement = this.bash ? '\\' : this.powershell ? '`' : '^'
    if (c === echappement) {
      // Échappement suivi d'un retour à la ligne : la commande continue à la ligne suivante.
      if (suivant === '\n' || (suivant === '\r' && this.car(2) === '\n')) {
        this.pos += suivant === '\r' ? 3 : 2
        return
      }
      this.pos += 2
      niveau.ajouter(suivant, true)
      return
    }
    niveau.ajouter(c)
    this.pos++
  }

  /** `$(…)`, `${…}`, `$'…'` ; rend faux pour un `$` ordinaire. */
  private lireDollar(suivant: string, niveau: Niveau): boolean {
    if (suivant === '(') {
      this.pos += 2
      this.lireSuite(')')
      niveau.ajouter('$(…)')
      return true
    }
    if (suivant === '{') {
      const fin = this.texte.indexOf('}', this.pos)
      const bout = fin === -1 ? this.texte.length : fin + 1
      niveau.ajouter(this.texte.slice(this.pos, bout))
      this.pos = bout
      if (fin === -1) this.complet = false
      return true
    }
    if (suivant === "'" && this.bash) {
      this.pos++
      this.lireApostrophes(niveau, true)
      return true
    }
    return false
  }

  private lireApostrophes(niveau: Niveau, avecEchappements = false): void {
    this.pos++
    let valeur = ''
    while (this.pos < this.texte.length) {
      const c = this.texte[this.pos]
      if (avecEchappements && c === '\\') {
        valeur += this.car(1)
        this.pos += 2
        continue
      }
      if (c === "'") {
        // En PowerShell, `''` dans une chaîne simple est une apostrophe littérale.
        if (this.powershell && this.car(1) === "'") {
          valeur += "'"
          this.pos += 2
          continue
        }
        this.pos++
        niveau.ajouter(valeur, true)
        return
      }
      valeur += c
      this.pos++
    }
    this.complet = false
    niveau.ajouter(valeur, true)
  }

  private lireGuillemets(niveau: Niveau): void {
    this.pos++
    let valeur = ''
    while (this.pos < this.texte.length) {
      const c = this.texte[this.pos]
      const suivant = this.car(1)
      if (c === '"') {
        if (this.powershell && suivant === '"') {
          valeur += '"'
          this.pos += 2
          continue
        }
        this.pos++
        niveau.ajouter(valeur, true)
        return
      }
      if (this.bash && c === '\\' && ECHAPPABLES_BASH.has(suivant)) {
        if (suivant !== '\n') valeur += suivant
        this.pos += 2
        continue
      }
      if (this.powershell && c === '`' && suivant !== '') {
        valeur += suivant
        this.pos += 2
        continue
      }
      if (this.dialecte !== 'cmd' && c === '$' && suivant === '(') {
        this.pos += 2
        this.lireSuite(')')
        valeur += '$(…)'
        continue
      }
      if (this.bash && c === '`') {
        this.pos++
        this.lireSuite('`')
        valeur += '$(…)'
        continue
      }
      valeur += c
      this.pos++
    }
    this.complet = false
    niveau.ajouter(valeur, true)
  }

  /** `@'` ou `@"` suivi d'un retour à la ligne, jusqu'à `'@` ou `"@` en début de ligne.
   *  Rend faux si ce n'en est pas une : le `@` est alors un caractère ordinaire. */
  private lireChaineMultiligne(niveau: Niveau, guillemet: string): boolean {
    const debut = /^[ \t]*\r?\n/.exec(this.texte.slice(this.pos + 2))
    if (!debut) return false
    const corps = this.pos + 2 + debut[0].length
    const fermeture = new RegExp(`\\r?\\n${guillemet}@`, 'g')
    fermeture.lastIndex = corps - 1
    const fin = fermeture.exec(this.texte)
    if (!fin) {
      this.complet = false
      niveau.ajouter(this.texte.slice(corps), true)
      this.pos = this.texte.length
      return true
    }
    niveau.ajouter(this.texte.slice(corps, fin.index), true)
    this.pos = fin.index + fin[0].length
    return true
  }
}
