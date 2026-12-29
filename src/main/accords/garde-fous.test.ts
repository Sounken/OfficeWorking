import { describe, expect, it, vi } from 'vitest'
import {
  chercherSecretsDansTexte,
  decoderTexte,
  dossierCible,
  fichierSensible,
  ILLISIBLE,
  LimiteDepassee,
  MAX_CONTROLES_GIT,
  refusGardeFous,
  SANS_GARDE_FOU_LOCAL,
  TROP_GROS,
  validerGardeFousLocaux,
  type AccesGardeFous,
  type FichierNonSuivi,
  type LectureGardeFous
} from './garde-fous'

// Les faux secrets sont assemblés à l'exécution : écrits d'un bloc, ils feraient refuser le
// commit de ce fichier par le contrôle même qu'ils testent.
const CLE_AWS = ['AK', 'IA', 'Q7RZ3MXW2PLK9VDA'].join('')
const JETON_GITHUB = ['gh', 'p_', 'a'.repeat(36)].join('')
const CLE_PRIVEE = ['-----BEGIN RSA ', 'PRIVATE KEY-----'].join('')
const AFFECTATION_MDP = ['pass', 'word = "Zq8!rTk2v"'].join('')

const PROJET = 'C:\\Projets\\Appli'
const BASES: LectureGardeFous = {
  ok: true,
  valeur: { basesProtegees: ['ProduitA', 'Logiciel B'], sitesInterdits: [] }
}

interface Faux {
  diffCommit?: string
  nonSuivis?: FichierNonSuivi[] | LimiteDepassee
  diffPush?: string
  fichiers?: Record<string, string | typeof TROP_GROS | typeof ILLISIBLE>
  panne?: boolean
}

function acces(faux: Faux = {}): AccesGardeFous & { dossiers: string[] } {
  const dossiers: string[] = []
  const peutTomber = <T>(valeur: T): Promise<T> =>
    faux.panne ? Promise.reject(new Error('git introuvable')) : Promise.resolve(valeur)
  return {
    dossiers,
    diffDuCommit: vi.fn(async (dossier: string) => {
      dossiers.push(dossier)
      return peutTomber(faux.diffCommit ?? '')
    }),
    fichiersNonSuivis: vi.fn(async () => {
      if (faux.nonSuivis instanceof LimiteDepassee) throw faux.nonSuivis
      return peutTomber(faux.nonSuivis ?? [])
    }),
    diffDuPush: vi.fn(async (dossier: string) => {
      dossiers.push(dossier)
      return peutTomber(faux.diffPush ?? '')
    }),
    lireFichier: vi.fn(async (chemin: string) => {
      if (faux.panne) throw new Error('lecture impossible')
      return faux.fichiers?.[chemin.toLowerCase()] ?? null
    })
  }
}

const diffAjoutant = (fichier: string, ligne: string): string =>
  `diff --git a/${fichier} b/${fichier}\n--- a/${fichier}\n+++ b/${fichier}\n@@ -0,0 +1 @@\n+${ligne}\n`

const commande = (
  texte: string,
  outil = 'PowerShell'
): { outil: string; entree: Record<string, unknown> } => ({ outil, entree: { command: texte } })

describe('liste locale des garde-fous', () => {
  it('accepte une liste de noms et un commentaire', () => {
    expect(
      validerGardeFousLocaux({ commentaire: 'x', basesProtegees: [' ProduitA ', 'Logiciel B'] })
    ).toEqual({
      ok: true,
      valeur: { basesProtegees: ['ProduitA', 'Logiciel B'], sitesInterdits: [] }
    })
    expect(validerGardeFousLocaux({})).toEqual(SANS_GARDE_FOU_LOCAL)
  })

  it('refuse un contenu mal formé, en disant pourquoi', () => {
    const cas: [unknown, RegExp][] = [
      [[], /objet/],
      [{ baseProtegees: ['ProduitA'] }, /clé inconnue/],
      [{ basesProtegees: 'ProduitA' }, /liste/],
      [{ basesProtegees: ['ab'] }, /3 à 100/],
      [{ basesProtegees: [42] }, /3 à 100/],
      [{ sitesInterdits: 'metier.exemple' }, /liste/],
      [{ sitesInterdits: ['https://metier.exemple'] }, /hôte seul/],
      [{ sitesInterdits: ['metier.exemple:8080'] }, /hôte seul/]
    ]
    const ecarts = cas.filter(([brut, motif]) => {
      const lecture = validerGardeFousLocaux(brut)
      return lecture.ok || !motif.test(lecture.erreur)
    })
    expect(ecarts).toEqual([])
  })

  it('une liste illisible fait refuser toute commande, sans toucher aux autres outils', async () => {
    const illisible: LectureGardeFous = { ok: false, erreur: 'clé inconnue « x »' }
    expect(await refusGardeFous(commande('npm test'), illisible, PROJET, acces())).toMatch(
      /illisible : clé inconnue/
    )
    const lecture = { outil: 'Read', entree: { file_path: 'a.ts' } }
    expect(await refusGardeFous(lecture, illisible, PROJET, acces())).toBeNull()
  })
})

describe('garde-fous : bases protégées', () => {
  /** Les commandes dont le verdict ne vérifie pas `attendu`, avec le verdict obtenu. */
  const ecarts = async (
    textes: string[],
    attendu: (refus: string | null) => boolean
  ): Promise<string[]> => {
    const verdicts = await Promise.all(
      textes.map((texte) => refusGardeFous(commande(texte), BASES, PROJET, acces()))
    )
    return textes.flatMap((texte, i) => (attendu(verdicts[i]) ? [] : [`${texte} → ${verdicts[i]}`]))
  }

  it('refuse une écriture visant une base protégée, quelle que soit l’écriture de son nom', async () => {
    expect(
      await ecarts(
        [
          'sqlcmd -S srv01 -d ProduitA -Q "UPDATE dbo.Patients SET Nom = 1"',
          'Invoke-Sqlcmd -ServerInstance srv01 -Database produita -Query "DELETE FROM t"',
          'sqlcmd -S srv01 -Q "INSERT INTO ProduitA.dbo.t VALUES (1)"',
          'sqlcmd -S srv01 -d LOGICIEL_B -Q "EXEC dbo.Purger"',
          'sqlcmd -S srv01 -d Logiciel-B -Q "SELECT * INTO copie FROM t"'
        ],
        (refus) => refus !== null && /Écriture refusée.*base protégée/.test(refus)
      )
    ).toEqual([])
  })

  it('laisse passer une lecture ou une autre base', async () => {
    expect(
      await ecarts(
        [
          'sqlcmd -S srv01 -d ProduitA -Q "SELECT TOP 10 * FROM dbo.Patients"',
          'sqlcmd -S srv01 -d AutreBase -Q "UPDATE t SET x = 1"',
          'git commit -m "Mise a jour de la documentation"'
        ],
        (refus) => refus === null
      )
    ).toEqual([])
  })

  it('lit le script SQL que la commande exécute', async () => {
    const fichiers = {
      'c:\\projets\\appli\\sql\\maj.sql': 'USE ProduitA;\n-- un commentaire\nUPDATE t SET x = 1;',
      'c:\\projets\\appli\\sql\\lecture.sql': "USE ProduitA;\nSELECT 'DELETE' FROM t;"
    }
    const refus = await refusGardeFous(
      commande('sqlcmd -S srv01 -i sql\\maj.sql'),
      BASES,
      PROJET,
      acces({ fichiers })
    )
    expect(refus).toMatch(/« UPDATE » dans sql\\maj\.sql.*ProduitA/)
    expect(
      await refusGardeFous(
        commande('sqlcmd -S srv01 -i sql\\lecture.sql'),
        BASES,
        PROJET,
        acces({ fichiers })
      )
    ).toBeNull()
  })

  it('reconnaît une base au nom du dossier du script, et suit le cd', async () => {
    const fichiers = {
      'c:\\projets\\appli\\outils\\produita\\purge.py':
        'curseur.execute("DELETE FROM journal WHERE an < 2020")'
    }
    const refus = await refusGardeFous(
      commande('cd outils; python produita/purge.py'),
      BASES,
      PROJET,
      acces({ fichiers })
    )
    expect(refus).toMatch(/DELETE FROM.*ProduitA/)
  })

  it('refuse un script trop gros pour être contrôlé quand il vise une base protégée', async () => {
    const fichiers = { 'c:\\projets\\appli\\produita\\import.sql': TROP_GROS } as const
    expect(
      await refusGardeFous(
        commande('sqlcmd -i produita/import.sql'),
        BASES,
        PROJET,
        acces({ fichiers })
      )
    ).toMatch(/trop gros/)
  })

  it('un contrôle en panne refuse ce qui nomme une base protégée, et seulement cela', async () => {
    const enPanne = acces({ panne: true })
    expect(
      await refusGardeFous(commande('sqlcmd -d ProduitA -i a.sql'), BASES, PROJET, enPanne)
    ).toMatch(/n'a pas pu s'exécuter/)
    expect(await refusGardeFous(commande('node outil.js'), BASES, PROJET, enPanne)).toBeNull()
  })

  it('sans liste locale, aucune base n’est protégée', async () => {
    const texte = 'sqlcmd -d ProduitA -Q "DROP TABLE t"'
    expect(await refusGardeFous(commande(texte), SANS_GARDE_FOU_LOCAL, PROJET, acces())).toBeNull()
  })
})

describe('garde-fous : secrets dans un commit ou un push', () => {
  it('reconnaît chaque sorte de secret', () => {
    const cas: [string, string][] = [
      [CLE_AWS, 'clé AWS'],
      [`const jeton = "${JETON_GITHUB}"`, 'jeton GitHub'],
      [CLE_PRIVEE, 'clé privée'],
      [AFFECTATION_MDP, 'mot de passe'],
      [['Server=srv;Pass', 'word=Zq8rTk2v;'].join(''), 'mot de passe (chaîne de connexion)']
    ]
    expect(cas.filter(([ligne, nom]) => !chercherSecretsDansTexte(ligne).includes(nom))).toEqual([])
  })

  it('laisse passer une valeur d’exemple ou une variable', () => {
    const lignes = [
      ['pass', 'word = "changeme"'],
      ['pass', 'word = "${SQL_MDP}"'],
      ['pass', 'word = "$env:SQL_MDP"'],
      ['"js-to', 'kens": "^4.0.0"']
    ].map(([debut, fin]) => debut + fin)
    expect(lignes.filter((ligne) => chercherSecretsDansTexte(ligne).length > 0)).toEqual([])
  })

  it('laisse passer un argument nommé qui reçoit une variable', () => {
    const motCle = 'pass' + 'word='
    const lignes = [
      `cx = connect(dsn=hote, user=compte, ${motCle}mdp, database="BASE")`,
      `    ${motCle}login.mot_de_passe,`,
      `ouvrir(${motCle}mdp)`
    ]
    expect(lignes.filter((ligne) => chercherSecretsDansTexte(ligne).length > 0)).toEqual([])
  })

  it('repère encore une chaîne de connexion dont le mot de passe contient une virgule', () => {
    const ligne = ['Server=sql1;Pass', 'word=Zq8rTk', ',x9;'].join('')
    expect(chercherSecretsDansTexte(ligne)).toContain('mot de passe (chaîne de connexion)')
  })

  it('reconnaît un fichier sensible par son nom', () => {
    const cas: [string, boolean][] = [
      ['config/.env', true],
      ['certs\\serveur.pfx', true],
      ['.claude/settings.local.json', true],
      ['config/.env.example', false],
      ['src/environnement.ts', false]
    ]
    expect(cas.filter(([chemin, attendu]) => fichierSensible(chemin) !== attendu)).toEqual([])
  })

  it('refuse un commit qui ajoute un secret', async () => {
    const faux = acces({ diffCommit: diffAjoutant('src/config.ts', `const cle = '${CLE_AWS}'`) })
    expect(
      await refusGardeFous(commande('git commit -am "config"'), SANS_GARDE_FOU_LOCAL, PROJET, faux)
    ).toMatch(/Secret probable : clé AWS dans src\/config\.ts/)
  })

  it('laisse passer un commit propre', async () => {
    const faux = acces({ diffCommit: diffAjoutant('src/a.ts', 'export const a = 1') })
    expect(
      await refusGardeFous(commande('git commit -m "a"'), SANS_GARDE_FOU_LOCAL, PROJET, faux)
    ).toBeNull()
  })

  it('un secret retiré (ligne supprimée du diff) ne bloque pas', async () => {
    const diff = `+++ b/src/a.ts\n-const cle = '${CLE_AWS}'\n+const cle = process.env.CLE\n`
    expect(
      await refusGardeFous(
        commande('git commit -m a'),
        SANS_GARDE_FOU_LOCAL,
        PROJET,
        acces({ diffCommit: diff })
      )
    ).toBeNull()
  })

  it('avec git add, contrôle aussi les nouveaux fichiers ; sans, ne les lit pas', async () => {
    const nonSuivis = [{ fichier: '.env', contenu: null }]
    expect(
      await refusGardeFous(
        commande('git add . && git commit -m init', 'Bash'),
        SANS_GARDE_FOU_LOCAL,
        PROJET,
        acces({ nonSuivis })
      )
    ).toMatch(/fichier sensible dans \.env/)
    const sansAjout = acces({ nonSuivis })
    expect(
      await refusGardeFous(commande('git commit -m init'), SANS_GARDE_FOU_LOCAL, PROJET, sansAjout)
    ).toBeNull()
    expect(sansAjout.fichiersNonSuivis).not.toHaveBeenCalled()
  })

  it('refuse un push dont les commits contiennent un secret', async () => {
    const faux = acces({ diffPush: diffAjoutant('deploie.ps1', CLE_PRIVEE) })
    expect(
      await refusGardeFous(commande('git push origin main'), SANS_GARDE_FOU_LOCAL, PROJET, faux)
    ).toMatch(/clé privée dans deploie\.ps1/)
    expect(
      await refusGardeFous(commande('git push origin main'), SANS_GARDE_FOU_LOCAL, PROJET, acces())
    ).toBeNull()
  })

  it('un contrôle en panne refuse le commit', async () => {
    expect(
      await refusGardeFous(
        commande('git commit -m a'),
        SANS_GARDE_FOU_LOCAL,
        PROJET,
        acces({ panne: true })
      )
    ).toMatch(/n'a pas pu s'exécuter.*refusée/)
  })

  it('contrôle chaque appel dans son dossier : -C, cd, puis le dossier courant', async () => {
    const faux = acces()
    await refusGardeFous(
      commande('git -C ..\\Leurre commit -m a; cd ..\\Vrai; git commit -m b'),
      SANS_GARDE_FOU_LOCAL,
      PROJET,
      faux
    )
    expect(faux.dossiers).toEqual(['C:\\Projets\\Leurre', 'C:\\Projets\\Vrai'])
    expect(dossierCible('git commit -m a', PROJET, 0)).toBe(PROJET)
    expect(dossierCible('cd /c/Autre && git push', PROJET, 15)).toBe('C:\\Autre')
  })

  it('ne lance pas Git pour une commande qui ne commite ni ne pousse', async () => {
    const faux = acces()
    expect(
      await refusGardeFous(commande('git status'), SANS_GARDE_FOU_LOCAL, PROJET, faux)
    ).toBeNull()
    expect(
      await refusGardeFous(commande('npm test'), SANS_GARDE_FOU_LOCAL, PROJET, faux)
    ).toBeNull()
    expect(faux.diffDuCommit).not.toHaveBeenCalled()
    expect(faux.diffDuPush).not.toHaveBeenCalled()
  })

  it('ne concerne que les commandes', async () => {
    const ecriture = { outil: 'Write', entree: { file_path: 'a.ts', content: CLE_AWS } }
    expect(await refusGardeFous(ecriture, BASES, PROJET, acces())).toBeNull()
  })
})

// Relecture de Ryan (08/12/2026) : chaque cas passait avant la correction.
describe('garde-fous : commit ou push écrit autrement', () => {
  const secret = diffAjoutant('app.config', AFFECTATION_MDP)

  it('contrôle un commit ou un push quelle que soit l’écriture de git', async () => {
    const textes = [
      'git -P commit -am x',
      'git.exe commit -am x',
      '"git" commit -am x',
      "& 'C:\\Program Files\\Git\\cmd\\git.exe' commit -am x",
      'git -p push origin main',
      'git --no-pager -c core.editor=true commit -am x'
    ]
    const verdicts = await Promise.all(
      textes.map((texte) =>
        refusGardeFous(
          commande(texte, 'Bash'),
          SANS_GARDE_FOU_LOCAL,
          PROJET,
          acces({ diffCommit: secret, diffPush: secret })
        )
      )
    )
    expect(
      textes.filter(
        (_, i) => !/Secret probable : mot de passe dans app\.config/.test(verdicts[i] ?? '')
      )
    ).toEqual([])
  })

  it('refuse un alias Git, qui cacherait un commit ou un push', async () => {
    const textes = [
      'git -c alias.ci=commit ci -am x',
      'git config alias.envoi push',
      'git -c "alias.x=!sh" x'
    ]
    const faux = acces()
    const verdicts = await Promise.all(
      textes.map((t) => refusGardeFous(commande(t), SANS_GARDE_FOU_LOCAL, PROJET, faux))
    )
    expect(textes.filter((_, i) => !/Alias Git refusé/.test(verdicts[i] ?? ''))).toEqual([])
    expect(faux.diffDuCommit).not.toHaveBeenCalled()
  })

  it('refuse un commit dont le dépôt est désigné par --git-dir ou GIT_DIR', async () => {
    for (const texte of ['git --git-dir .git commit -am x', 'GIT_DIR=../x/.git git commit -m a']) {
      expect(
        await refusGardeFous(commande(texte, 'Bash'), SANS_GARDE_FOU_LOCAL, PROJET, acces())
      ).toMatch(/--git-dir, --work-tree ou une variable GIT_/)
    }
  })

  it('suit les -C cumulés et un git.exe entre guillemets', async () => {
    const faux = acces()
    await refusGardeFous(
      commande('& "C:\\Program Files\\Git\\cmd\\git.exe" -C ..\\A -C sous commit -m x'),
      SANS_GARDE_FOU_LOCAL,
      PROJET,
      faux
    )
    expect(faux.dossiers).toEqual(['C:\\Projets\\A\\sous'])
  })

  it('plafonne le nombre de contrôles par commande', async () => {
    const texte = Array.from(
      { length: MAX_CONTROLES_GIT + 1 },
      (_, i) => `git -C ..\\D${i} commit -m x`
    ).join('; ')
    const faux = acces()
    expect(await refusGardeFous(commande(texte), SANS_GARDE_FOU_LOCAL, PROJET, faux)).toMatch(
      /plafond 6/
    )
    expect(faux.diffDuCommit).not.toHaveBeenCalled()
  })

  it('refuse avec un message clair quand trop de fichiers non suivis sont à lire', async () => {
    const nonSuivis = new LimiteDepassee('Trop de fichiers non suivis à contrôler dans C:\\x.')
    expect(
      await refusGardeFous(
        commande('git add . && git commit -m x', 'Bash'),
        SANS_GARDE_FOU_LOCAL,
        PROJET,
        acces({ nonSuivis })
      )
    ).toMatch(/^Trop de fichiers non suivis à contrôler dans C:\\x\. .*commit refusé/)
  })

  it('reconnaît un fichier sensible dont Git a mis le nom entre guillemets', async () => {
    const diff = '+++ "b/conf\\tig/.env"\n+A=1\n'
    expect(
      await refusGardeFous(
        commande('git commit -m a'),
        SANS_GARDE_FOU_LOCAL,
        PROJET,
        acces({ diffCommit: diff })
      )
    ).toMatch(/fichier sensible/)
  })
})

describe('garde-fous : encodage des scripts', () => {
  const sql = 'UPDATE dbo.T SET c = 1;\r\n'
  const avecBom = (bom: number[], corps: Buffer): Buffer => Buffer.concat([Buffer.from(bom), corps])

  it('lit UTF-8, UTF-16 LE et BE (avec ou sans BOM) et Windows-1252', () => {
    const cas: [string, Buffer, string][] = [
      ['UTF-8', Buffer.from(sql, 'utf8'), sql],
      ['UTF-8 BOM', avecBom([0xef, 0xbb, 0xbf], Buffer.from(sql, 'utf8')), sql],
      ['UTF-16 LE BOM', avecBom([0xff, 0xfe], Buffer.from(sql, 'utf16le')), sql],
      ['UTF-16 BE BOM', avecBom([0xfe, 0xff], Buffer.from(sql, 'utf16le').swap16()), sql],
      ['UTF-16 LE sans BOM', Buffer.from(sql, 'utf16le'), sql],
      ['UTF-16 BE sans BOM', Buffer.from(sql, 'utf16le').swap16(), sql],
      [
        'Windows-1252',
        Buffer.from('-- r\xe9sum\xe9\r\nDROP TABLE t', 'latin1'),
        '-- résumé\r\nDROP TABLE t'
      ]
    ]
    expect(
      cas.filter(([, octets, attendu]) => decoderTexte(octets) !== attendu).map(([nom]) => nom)
    ).toEqual([])
  })

  it('un binaire est illisible', () => {
    expect(
      decoderTexte(Buffer.from([0x4d, 0x5a, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x7f]))
    ).toBe(ILLISIBLE)
    expect(decoderTexte(avecBom([0xff, 0xfe, 0x00, 0x00], Buffer.from('U\0\0\0', 'latin1')))).toBe(
      ILLISIBLE
    )
  })

  it('un script illisible ne part pas vers une base protégée ; ailleurs, il passe', async () => {
    const fichiers = { 'c:\\projets\\appli\\maj.sql': ILLISIBLE } as const
    expect(
      await refusGardeFous(
        commande('sqlcmd -d ProduitA -i maj.sql'),
        BASES,
        PROJET,
        acces({ fichiers })
      )
    ).toMatch(/encodage non reconnu.*Commande refusée/)
    expect(
      await refusGardeFous(
        commande('sqlcmd -d AutreBase -i maj.sql'),
        BASES,
        PROJET,
        acces({ fichiers })
      )
    ).toBeNull()
  })

  it('lit comme du SQL le script passé par -i ou -InputFile, quelle que soit son extension', async () => {
    const fichiers = {
      'c:\\projets\\appli\\maj.txt': 'UPDATE t SET x = 1',
      'c:\\projets\\appli\\b.txt': 'DELETE FROM t',
      'c:\\projets\\appli\\c': 'TRUNCATE TABLE t'
    }
    const textes = [
      'sqlcmd -S srv -d ProduitA -i maj.txt',
      'sqlcmd -S srv -d ProduitA -i a.sql,b.txt',
      'Invoke-Sqlcmd -ServerInstance srv -Database ProduitA -InputFile "c"'
    ]
    const verdicts = await Promise.all(
      textes.map((t) => refusGardeFous(commande(t), BASES, PROJET, acces({ fichiers })))
    )
    expect(textes.filter((_, i) => !/Écriture refusée/.test(verdicts[i] ?? ''))).toEqual([])
  })
})
