// Seconde barrière de la lecture seule : la vraie garantie reste les droits du compte SQL saisi.
// Le filtre n'admet qu'une seule instruction SELECT (éventuellement précédée d'un WITH) et refuse
// au moindre doute. Il découpe la requête comme SQL Server : commentaires, chaînes et
// identifiants délimités ne contiennent jamais d'instruction, mais tout ce qui reste est examiné
// mot par mot, car T-SQL enchaîne des instructions sans point-virgule (« SELECT 1 DELETE t »).

export type VerdictLecture = { autorisee: true } | { autorisee: false; raison: string }

type Jeton =
  | { type: 'mot'; texte: string; majuscules: string }
  /** Identifiant entre crochets ou guillemets : son contenu n'est jamais un mot-clé. */
  | { type: 'delimite'; contenu: string }
  | { type: 'chaine' }
  | { type: 'symbole'; texte: string }

type Decoupage = { jetons: Jeton[] } | { erreur: string }

/** Instructions T-SQL autres que SELECT. Une seule présence suffit à refuser, où qu'elle soit :
 *  T-SQL accepte deux instructions juxtaposées sans séparateur. On y trouve l'écriture (INSERT,
 *  UPDATE, DELETE, MERGE, TRUNCATE, BULK, WRITETEXT, UPDATETEXT), la structure (CREATE, ALTER,
 *  DROP), les droits (GRANT, REVOKE, DENY, SETUSER, REVERT), l'exploitation (BACKUP, RESTORE,
 *  DUMP, DBCC, SHUTDOWN, KILL, RECONFIGURE, CHECKPOINT, ENABLE et DISABLE de déclencheurs),
 *  l'appel de code (EXEC, EXECUTE), l'état de la session (USE, SET, DECLARE, OPEN et CLOSE de
 *  curseur ou de clé, DEALLOCATE), les transactions (BEGIN, COMMIT, ROLLBACK, SAVE), le
 *  contrôle de flux (IF, WHILE, BREAK, CONTINUE, GOTO, RETURN, WAITFOR, PRINT, RAISERROR,
 *  THROW, READTEXT) et Service Broker (SEND, RECEIVE, qui retire des messages d'une file). */
const INSTRUCTIONS_INTERDITES = new Set([
  'INSERT',
  'UPDATE',
  'DELETE',
  'MERGE',
  'TRUNCATE',
  'BULK',
  'WRITETEXT',
  'UPDATETEXT',
  'READTEXT',
  'CREATE',
  'ALTER',
  'DROP',
  'GRANT',
  'REVOKE',
  'DENY',
  'SETUSER',
  'REVERT',
  'BACKUP',
  'RESTORE',
  'DUMP',
  'DBCC',
  'SHUTDOWN',
  'KILL',
  'RECONFIGURE',
  'CHECKPOINT',
  'ENABLE',
  'DISABLE',
  'EXEC',
  'EXECUTE',
  'USE',
  'SET',
  'DECLARE',
  'OPEN',
  'CLOSE',
  'DEALLOCATE',
  'FETCH',
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
  'SAVE',
  'IF',
  'WHILE',
  'BREAK',
  'CONTINUE',
  'GOTO',
  'RETURN',
  'WAITFOR',
  'PRINT',
  'RAISERROR',
  'THROW',
  'SEND',
  'RECEIVE'
])

/** Mots qui n'apparaissent dans aucun SELECT de lecture : OUTPUT ne sert qu'aux écritures,
 *  TRAN et TRANSACTION au contrôle des transactions, CONVERSATION et DIALOG à Service Broker
 *  (END CONVERSATION, MOVE CONVERSATION), SIGNATURE à ADD SIGNATURE. */
const MOTS_CLES_INTERDITS = new Set([
  'OUTPUT',
  'TRAN',
  'TRANSACTION',
  'CONVERSATION',
  'DIALOG',
  'SIGNATURE'
])

/** Fonctions qui ouvrent une autre source : fichier, serveur lié, autre instance. Elles
 *  peuvent faire exécuter une instruction quelconque sur un serveur lié. */
const SOURCES_EXTERNES = new Set(['OPENROWSET', 'OPENQUERY', 'OPENDATASOURCE', 'OPENXML'])

/** Indications de verrou interdites. UPDLOCK, XLOCK et TABLOCKX posent des verrous d'écriture ;
 *  TABLOCK, HOLDLOCK, SERIALIZABLE et REPEATABLEREAD gardent des verrous partagés sur toute la
 *  table ou jusqu'à la fin de la lecture : sur une base de production, ils bloqueraient les
 *  écritures du logiciel métier pendant ce temps. NOLOCK et READPAST restent admis. */
const VERROUS_BLOQUANTS = new Set([
  'UPDLOCK',
  'XLOCK',
  'TABLOCKX',
  'TABLOCK',
  'HOLDLOCK',
  'SERIALIZABLE',
  'REPEATABLEREAD'
])

/** Opérateurs ensemblistes : seul cas où un second SELECT suit la requête principale. */
const OPERATEURS_ENSEMBLISTES = new Set(['UNION', 'EXCEPT', 'INTERSECT'])

/** Symboles admis hors chaîne et hors commentaire. Les accolades sont exclues : ce sont des
 *  séquences d'échappement ODBC (`{call …}`), et tout autre caractère est refusé plutôt que
 *  deviné, car un caractère que SQL Server lirait autrement que ce filtre suffirait à le tromper. */
const SYMBOLES_ADMIS = new Set('(),.;+-*/%=<>!&|^~:'.split(''))

const CARACTERE_DE_MOT = /[\p{L}\p{N}_@#$]/u
const ESPACE = /\s/u
/** Fin d'un commentaire `--`. Couper trop tôt ne fait qu'examiner plus de texte : c'est sans
 *  risque, alors que couper trop tard masquerait du code. */
const FINS_DE_LIGNE = new Set(['\n', '\r', '\u0085', ' ', ' '])

const REFUS_VIDE = 'La requête est vide.'
const REFUS_DEBUT =
  'La requête doit commencer par SELECT, ou par WITH pour une expression de table commune.'
const REFUS_PLUSIEURS =
  'La requête contient plusieurs instructions : une seule instruction SELECT est autorisée.'
const REFUS_POINT_VIRGULE =
  "Le point-virgule n'est admis qu'en fin de requête : une seule instruction est autorisée."
const REFUS_PARENTHESES = 'Les parenthèses de la requête ne sont pas équilibrées.'
const REFUS_CTE = "L'expression de table commune (WITH) doit être suivie d'un SELECT."

export function verifierLecture(requete: string): VerdictLecture {
  const decoupage = decouper(requete)
  if ('erreur' in decoupage) return refus(decoupage.erreur)

  const jetons = decoupage.jetons
  if (estSymbole(jetons.at(-1), ';')) jetons.pop()
  if (jetons.length === 0) return refus(REFUS_VIDE)
  if (jetons.some((jeton) => estSymbole(jeton, ';'))) return refus(REFUS_POINT_VIRGULE)

  const motInterdit = chercherMotInterdit(jetons)
  if (motInterdit !== null) return refus(motInterdit)

  if (!estMot(jetons[0], 'SELECT') && !estMot(jetons[0], 'WITH')) return refus(REFUS_DEBUT)
  if (!parenthesesEquilibrees(jetons)) return refus(REFUS_PARENTHESES)

  const debutSelect = estMot(jetons[0], 'WITH') ? passerExpressionsDeTable(jetons) : 0
  if (debutSelect < 0) return refus(REFUS_CTE)
  if (contientUnSecondSelect(jetons, debutSelect)) return refus(REFUS_PLUSIEURS)

  return { autorisee: true }
}

function refus(raison: string): VerdictLecture {
  return { autorisee: false, raison }
}

// ---------- Découpage ----------

function decouper(texte: string): Decoupage {
  const jetons: Jeton[] = []
  let i = 0
  while (i < texte.length) {
    const c = texte[i]
    const suivant = texte[i + 1]

    if (ESPACE.test(c)) {
      i++
    } else if (c === '-' && suivant === '-') {
      i += 2
      while (i < texte.length && !FINS_DE_LIGNE.has(texte[i])) i++
    } else if (c === '/' && suivant === '*') {
      // SQL Server imbrique les commentaires : « /* a /* b */ c */ » est un seul commentaire.
      const fin = finDeCommentaire(texte, i)
      if (fin < 0) return { erreur: "Un commentaire /* n'est pas fermé." }
      i = fin
    } else if (c === "'") {
      const fin = finDeDelimite(texte, i, "'")
      if (fin < 0) return { erreur: "Une chaîne entre apostrophes n'est pas fermée." }
      jetons.push({ type: 'chaine' })
      i = fin
    } else if (c === '[') {
      const fin = finDeDelimite(texte, i, ']')
      if (fin < 0) return { erreur: "Un identifiant entre crochets n'est pas fermé." }
      jetons.push({ type: 'delimite', contenu: texte.slice(i + 1, fin - 1).replaceAll(']]', ']') })
      i = fin
    } else if (c === '"') {
      const fin = finDeDelimite(texte, i, '"')
      if (fin < 0) return { erreur: "Un identifiant entre guillemets n'est pas fermé." }
      jetons.push({ type: 'delimite', contenu: texte.slice(i + 1, fin - 1).replaceAll('""', '"') })
      i = fin
    } else if (CARACTERE_DE_MOT.test(c)) {
      // Un mot s'arrête au premier caractère qui n'en fait pas partie : « N'abc' » donne le mot
      // N puis une chaîne, ce qui suffit ici.
      let fin = i + 1
      while (fin < texte.length && CARACTERE_DE_MOT.test(texte[fin])) fin++
      const mot = texte.slice(i, fin)
      jetons.push({ type: 'mot', texte: mot, majuscules: mot.toUpperCase() })
      i = fin
    } else if (SYMBOLES_ADMIS.has(c)) {
      jetons.push({ type: 'symbole', texte: c })
      i++
    } else {
      const code = `U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`
      return { erreur: `Le caractère « ${c} » (${code}) n'est pas admis hors d'une chaîne.` }
    }
  }
  return { jetons }
}

/** Rend l'indice qui suit le `*\/` fermant, ou -1 si le commentaire n'est pas fermé. */
function finDeCommentaire(texte: string, debut: number): number {
  let profondeur = 0
  let i = debut
  while (i < texte.length) {
    if (texte.startsWith('/*', i)) {
      profondeur++
      i += 2
    } else if (texte.startsWith('*/', i)) {
      profondeur--
      i += 2
      if (profondeur === 0) return i
    } else {
      i++
    }
  }
  return -1
}

/** Chaîne ou identifiant délimité : le délimiteur fermant doublé est un caractère du contenu.
 *  Rend l'indice qui suit le délimiteur fermant, ou -1 s'il manque. */
function finDeDelimite(texte: string, debut: number, fermant: string): number {
  let i = debut + 1
  while (i < texte.length) {
    if (texte[i] !== fermant) {
      i++
    } else if (texte[i + 1] === fermant) {
      i += 2
    } else {
      return i + 1
    }
  }
  return -1
}

// ---------- Mots interdits ----------

function chercherMotInterdit(jetons: Jeton[]): string | null {
  for (let i = 0; i < jetons.length; i++) {
    const jeton = jetons[i]
    if (jeton.type === 'delimite' && estProcedureSysteme(jeton.contenu)) {
      return messageProcedure(jeton.contenu)
    }
    if (jeton.type !== 'mot') continue
    if (estProcedureSysteme(jeton.texte)) return messageProcedure(jeton.texte)

    for (const morceau of lecturesPossibles(jeton.majuscules)) {
      // Un SELECT caché dans un mot (« 1SELECT ») ouvrirait une seconde instruction.
      if (morceau === 'SELECT' && morceau !== jeton.majuscules) return REFUS_PLUSIEURS
      const message = motInterdit(morceau, jetons, i)
      if (message !== null) return message
    }
  }
  return null
}

/** Les mots que SQL Server pourrait lire dans ce qui est ici un seul mot. Un nombre collé à un
 *  mot se coupe en deux : « 1DELETE », « 0x1UPDATE » ou « $DELETE » se lisent comme un nombre
 *  suivi d'une instruction, d'où l'examen de chaque fin de mot qui commence par un chiffre ou
 *  par $. Un mot qui mêle lettres accentuées et ASCII est aussi examiné par morceaux ASCII,
 *  au cas où SQL Server le couperait ailleurs que ce filtre. */
function lecturesPossibles(mot: string): Set<string> {
  const lectures = new Set([mot, ...(mot.match(/[A-Z0-9_@#$]+/g) ?? [])])
  if (/^[\p{N}$]/u.test(mot)) {
    for (let debut = 1; debut < mot.length; debut++) lectures.add(mot.slice(debut))
  }
  return lectures
}

function motInterdit(mot: string, jetons: Jeton[], position: number): string | null {
  const precedent = jetons[position - 1]
  const suivant = jetons[position + 1]

  if (estProcedureSysteme(mot)) return messageProcedure(mot)
  if (mot === 'INTO') return "SELECT … INTO n'est pas autorisé : il crée une table."
  if (mot === 'UPDATE' && estMot(precedent, 'FOR')) {
    return "FOR UPDATE n'est pas autorisé : il pose des verrous de mise à jour."
  }
  if (mot === 'NEXT' && estMot(suivant, 'VALUE') && estMot(jetons[position + 2], 'FOR')) {
    return "NEXT VALUE FOR n'est pas autorisé : il fait avancer une séquence."
  }
  // MERGE est aussi une indication de jointure (« INNER MERGE JOIN », « OPTION (MERGE UNION) »).
  if (mot === 'MERGE' && (estMot(suivant, 'JOIN') || estMot(suivant, 'UNION'))) return null
  // FETCH est aussi la pagination « OFFSET 10 ROWS FETCH NEXT 5 ROWS ONLY ».
  if (mot === 'FETCH' && (estMot(precedent, 'ROWS') || estMot(precedent, 'ROW'))) return null

  if (INSTRUCTIONS_INTERDITES.has(mot))
    return `L'instruction ${mot} n'est pas autorisée : lecture seule.`
  if (MOTS_CLES_INTERDITS.has(mot)) return `Le mot-clé ${mot} n'est pas autorisé : lecture seule.`
  if (SOURCES_EXTERNES.has(mot)) {
    return `La fonction ${mot} n'est pas autorisée : elle ouvre une source de données externe.`
  }
  if (VERROUS_BLOQUANTS.has(mot)) {
    return `L'indication de verrou ${mot} n'est pas autorisée : elle bloquerait les écritures sur la base.`
  }
  return null
}

/** Procédures système (`sp_`) et étendues (`xp_`, dont xp_cmdshell) : leur nom suffit à refuser,
 *  même entre crochets. */
function estProcedureSysteme(nom: string): boolean {
  return /^(sp|xp)_/i.test(nom)
}

function messageProcedure(nom: string): string {
  return `L'appel de la procédure ${nom} n'est pas autorisé : lecture seule.`
}

// ---------- Structure ----------

function parenthesesEquilibrees(jetons: Jeton[]): boolean {
  let profondeur = 0
  for (const jeton of jetons) {
    if (estSymbole(jeton, '(')) profondeur++
    if (estSymbole(jeton, ')')) profondeur--
    if (profondeur < 0) return false
  }
  return profondeur === 0
}

/** Passe « WITH nom [(colonnes)] AS (…) [, …] » et rend la position du SELECT principal, ou -1
 *  si ce n'est pas un SELECT qui suit. WITH XMLNAMESPACES (…) est admis à la même place. */
function passerExpressionsDeTable(jetons: Jeton[]): number {
  let i = 1
  for (;;) {
    const nom = jetons[i]
    if (nom === undefined || (nom.type !== 'mot' && nom.type !== 'delimite')) return -1
    i++
    if (estMot(nom, 'XMLNAMESPACES')) {
      i = apresParentheses(jetons, i)
    } else {
      if (estSymbole(jetons[i], '(')) i = apresParentheses(jetons, i)
      if (i < 0 || !estMot(jetons[i], 'AS')) return -1
      i = apresParentheses(jetons, i + 1)
    }
    if (i < 0) return -1
    if (!estSymbole(jetons[i], ',')) break
    i++
  }
  return estMot(jetons[i], 'SELECT') ? i : -1
}

/** `jetons[debut]` doit ouvrir une parenthèse : rend la position qui suit sa fermante, ou -1. */
function apresParentheses(jetons: Jeton[], debut: number): number {
  if (!estSymbole(jetons[debut], '(')) return -1
  let profondeur = 0
  for (let i = debut; i < jetons.length; i++) {
    if (estSymbole(jetons[i], '(')) profondeur++
    if (estSymbole(jetons[i], ')')) profondeur--
    if (profondeur === 0) return i + 1
  }
  return -1
}

/** Un SELECT hors parenthèses après le principal ouvre une autre instruction, sauf derrière
 *  UNION, UNION ALL, EXCEPT ou INTERSECT. */
function contientUnSecondSelect(jetons: Jeton[], debutSelect: number): boolean {
  let profondeur = 0
  for (let i = 0; i < jetons.length; i++) {
    const jeton = jetons[i]
    if (estSymbole(jeton, '(')) profondeur++
    if (estSymbole(jeton, ')')) profondeur--
    if (profondeur !== 0 || i <= debutSelect || !estMot(jeton, 'SELECT')) continue

    const precedent = jetons[i - 1]
    const apresOperateur =
      estUnMotDe(precedent, OPERATEURS_ENSEMBLISTES) ||
      (estMot(precedent, 'ALL') && estMot(jetons[i - 2], 'UNION'))
    if (!apresOperateur) return true
  }
  return false
}

// ---------- Outils ----------

function estMot(jeton: Jeton | undefined, mot: string): boolean {
  return jeton?.type === 'mot' && jeton.majuscules === mot
}

function estUnMotDe(jeton: Jeton | undefined, mots: Set<string>): boolean {
  return jeton?.type === 'mot' && mots.has(jeton.majuscules)
}

function estSymbole(jeton: Jeton | undefined, symbole: string): boolean {
  return jeton?.type === 'symbole' && jeton.texte === symbole
}
