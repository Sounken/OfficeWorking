import { describe, expect, it } from 'vitest'
import { verifierLecture } from './filtre'

// Barrière de sécurité devant des bases de production : chaque famille refusée a son cas, et
// chaque cas admis montre qu'un mot interdit enfermé dans une chaîne, un identifiant délimité
// ou un commentaire n'est pas pris pour une instruction.

function raison(requete: string): string {
  const verdict = verifierLecture(requete)
  if (verdict.autorisee) throw new Error(`Requête admise à tort : ${requete}`)
  return verdict.raison
}

describe('verifierLecture : requêtes admises', () => {
  it.each([
    ['SELECT simple', 'SELECT 1'],
    ['point-virgule final', 'SELECT * FROM dbo.Patient;'],
    ['casse mixte', 'sElEcT nom FrOm dbo.Patient'],
    [
      'jointures',
      'SELECT p.nom, s.libelle FROM dbo.Patient p INNER JOIN dbo.Sejour s ON s.patientId = p.id LEFT OUTER JOIN dbo.Lit l ON l.id = s.litId'
    ],
    [
      'sous-requête',
      'SELECT nom FROM dbo.Patient WHERE id IN (SELECT patientId FROM dbo.Sejour WHERE sortie IS NULL)'
    ],
    ['table dérivée', 'SELECT t.n FROM (SELECT COUNT(*) AS n FROM dbo.Sejour) AS t'],
    [
      'EXISTS corrélé',
      'SELECT p.id FROM dbo.Patient p WHERE EXISTS (SELECT 1 FROM dbo.Sejour s WHERE s.patientId = p.id)'
    ],
    [
      'expression de table commune',
      "WITH recents AS (SELECT * FROM dbo.Sejour WHERE entree > '2026-01-01') SELECT COUNT(*) FROM recents"
    ],
    [
      'plusieurs CTE avec colonnes',
      'WITH a (x) AS (SELECT 1), [b c] AS (SELECT x FROM a) SELECT * FROM [b c]'
    ],
    [
      'CTE récursive',
      'WITH n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 10) SELECT i FROM n OPTION (MAXRECURSION 20)'
    ],
    ['WITH XMLNAMESPACES', "WITH XMLNAMESPACES ('urn:x' AS x) SELECT 1 AS [x:a] FOR XML PATH('r')"],
    [
      'UNION, UNION ALL, EXCEPT, INTERSECT',
      'SELECT 1 UNION SELECT 2 UNION ALL SELECT 3 EXCEPT SELECT 4 INTERSECT SELECT 5'
    ],
    ['UNION entre parenthèses', 'SELECT 1 UNION (SELECT 2)'],
    [
      'pagination OFFSET FETCH',
      'SELECT nom FROM dbo.Patient ORDER BY nom OFFSET 10 ROWS FETCH NEXT 5 ROWS ONLY'
    ],
    [
      'OFFSET 1 ROW FETCH FIRST',
      'SELECT nom FROM dbo.Patient ORDER BY nom OFFSET 1 ROW FETCH FIRST 1 ROW ONLY'
    ],
    [
      'fenêtrage, PIVOT, APPLY',
      'SELECT ROW_NUMBER() OVER (PARTITION BY a ORDER BY b) FROM t CROSS APPLY (SELECT TOP (1) c FROM u) x'
    ],
    ['CASE … END', "SELECT CASE WHEN sexe = 'F' THEN 'Femme' ELSE 'Homme' END FROM dbo.Patient"],
    [
      'NOLOCK et READPAST',
      'SELECT * FROM dbo.Sejour WITH (NOLOCK) JOIN dbo.Lit WITH (READPAST) ON 1 = 1'
    ],
    [
      'indication de jointure MERGE',
      'SELECT * FROM a INNER MERGE JOIN b ON a.id = b.id OPTION (MERGE UNION)'
    ],
    ['GROUPING SETS', 'SELECT a, COUNT(*) FROM t GROUP BY GROUPING SETS ((a), ())'],
    ['FOR XML', "SELECT STUFF((SELECT ',' + nom FROM dbo.Patient FOR XML PATH('')), 1, 1, '')"],
    [
      'nom en trois parties et variables système',
      'SELECT @@VERSION, DB_NAME() FROM AutreBase.dbo.Table1'
    ],
    ['table temporaire en lecture', 'SELECT * FROM #travail'],
    ['identifiants accentués', 'SELECT créé_le, numéro FROM dbo.Séjour'],
    ['littéral binaire et décimal', 'SELECT 0x1F, 1.5e3, $12.50'],
    ['commentaire final sans fin de ligne', 'SELECT 1 -- fin'],
    ['commentaire final après le point-virgule', 'SELECT 1; -- fin']
  ])('%s', (_cas, requete) => {
    expect(verifierLecture(requete)).toEqual({ autorisee: true })
  })

  it.each([
    ['chaîne', "SELECT * FROM dbo.Journal WHERE texte = 'DELETE FROM Patient; DROP TABLE x'"],
    ['chaîne Unicode', "SELECT N'EXEC xp_cmdshell ''dir''' AS commande"],
    ['apostrophe doublée', "SELECT 'l''UPDATE ; INSERT' AS texte"],
    ['crochets', 'SELECT [DELETE], [Update], [Set], [Into] FROM dbo.[Drop]'],
    ['crochet doublé', 'SELECT [a]]; DELETE] FROM t'],
    ['guillemets', 'SELECT "Insert", "x"";DROP" FROM "Table"'],
    ['commentaire de ligne', 'SELECT 1 -- DELETE FROM Patient\n, 2'],
    ['commentaire de bloc', 'SELECT /* UPDATE Patient SET nom = 1; */ 1'],
    ['commentaires imbriqués', 'SELECT /* a /* DROP TABLE x */ EXEC b */ 1'],
    ['retour chariot seul', 'SELECT 1 -- TRUNCATE\r, 2']
  ])('mot interdit dans un(e) %s', (_cas, requete) => {
    expect(verifierLecture(requete)).toEqual({ autorisee: true })
  })
})

describe('verifierLecture : écriture et structure', () => {
  it.each([
    ['INSERT INTO t VALUES (1)', 'INSERT'],
    ['UPDATE t SET a = 1', 'UPDATE'],
    ['DELETE FROM t', 'DELETE'],
    ['MERGE INTO t USING u ON 1 = 1 WHEN MATCHED THEN DELETE;', 'MERGE'],
    ['TRUNCATE TABLE t', 'TRUNCATE'],
    ['DROP TABLE t', 'DROP'],
    ['ALTER TABLE t ADD c INT', 'ALTER'],
    ['CREATE TABLE t (a INT)', 'CREATE'],
    ["BULK INSERT t FROM 'c:\\f.csv'", 'BULK'],
    ['WRITETEXT t.c @p 0x00', 'WRITETEXT'],
    ['UPDATETEXT t.c @p 0 NULL', 'UPDATETEXT']
  ])('%s', (requete, mot) => {
    expect(raison(requete)).toBe(`L'instruction ${mot} n'est pas autorisée : lecture seule.`)
  })

  it('nomme précisément l’instruction refusée', () => {
    expect(raison('UPDATE Patient SET nom = 1')).toBe(
      "L'instruction UPDATE n'est pas autorisée : lecture seule."
    )
  })

  it('refuse quelle que soit la casse', () => {
    expect(raison('dElEtE FROM t')).toContain('DELETE')
    expect(raison('SELECT 1 uPdAtE t SET a = 1')).toContain('UPDATE')
  })

  it('refuse SELECT … INTO, qui crée une table', () => {
    expect(raison('SELECT * INTO copie FROM dbo.Patient')).toBe(
      "SELECT … INTO n'est pas autorisé : il crée une table."
    )
    expect(raison('SELECT * INTO #t FROM dbo.Patient')).toContain('INTO')
  })

  it('refuse OUTPUT, propre aux écritures', () => {
    expect(raison('SELECT 1 AS output')).toContain('OUTPUT')
  })
})

describe('verifierLecture : appels de code et administration', () => {
  it.each([
    ['EXEC dbo.Purger', 'EXEC'],
    ["EXECUTE ('DELETE FROM t')", 'EXECUTE'],
    ['GRANT SELECT ON t TO public', 'GRANT'],
    ['REVOKE SELECT ON t FROM public', 'REVOKE'],
    ['DENY SELECT ON t TO public', 'DENY'],
    ["BACKUP DATABASE b TO DISK = 'x'", 'BACKUP'],
    ["RESTORE DATABASE b FROM DISK = 'x'", 'RESTORE'],
    ['DBCC CHECKDB', 'DBCC'],
    ['SHUTDOWN WITH NOWAIT', 'SHUTDOWN'],
    ['KILL 52', 'KILL'],
    ['USE master', 'USE'],
    ['SET NOCOUNT ON', 'SET'],
    ['DECLARE @x INT', 'DECLARE'],
    ["WAITFOR DELAY '00:00:10'", 'WAITFOR'],
    ['RECONFIGURE', 'RECONFIGURE'],
    ['CHECKPOINT', 'CHECKPOINT'],
    ['BEGIN TRAN', 'BEGIN'],
    ['COMMIT', 'COMMIT'],
    ['ROLLBACK', 'ROLLBACK'],
    ['IF 1 = 1 SELECT 1', 'IF'],
    ["PRINT 'x'", 'PRINT'],
    ["RAISERROR ('x', 16, 1)", 'RAISERROR'],
    ['DISABLE TRIGGER tr ON t', 'DISABLE'],
    ["OPEN SYMMETRIC KEY k DECRYPTION BY PASSWORD = 'x'", 'OPEN'],
    ['RECEIVE TOP (1) * FROM file_attente', 'RECEIVE'],
    ['REVERT', 'REVERT']
  ])('%s', (requete, mot) => {
    expect(raison(requete)).toBe(`L'instruction ${mot} n'est pas autorisée : lecture seule.`)
  })

  it.each([
    ["SELECT * FROM OPENROWSET('SQLNCLI', 'srv', 'SELECT 1')", 'OPENROWSET'],
    ["SELECT * FROM OPENQUERY(lie, 'DELETE FROM t')", 'OPENQUERY'],
    ["SELECT * FROM OPENDATASOURCE('SQLNCLI', 'x').b.dbo.t", 'OPENDATASOURCE'],
    ["SELECT * FROM OPENXML(@h, '/r')", 'OPENXML']
  ])('%s', (requete, fonction) => {
    expect(raison(requete)).toBe(
      `La fonction ${fonction} n'est pas autorisée : elle ouvre une source de données externe.`
    )
  })

  it.each([
    ["xp_cmdshell 'dir'", 'xp_cmdshell'],
    ['SELECT * FROM master..xp_dirtree', 'xp_dirtree'],
    ["sp_executesql N'DELETE FROM t'", 'sp_executesql'],
    ['SELECT 1 FROM [sp_configure]', 'sp_configure'],
    ['SP_WHO', 'SP_WHO']
  ])('procédure système : %s', (requete, nom) => {
    expect(raison(requete)).toBe(
      `L'appel de la procédure ${nom} n'est pas autorisé : lecture seule.`
    )
  })

  it('refuse NEXT VALUE FOR, qui fait avancer une séquence', () => {
    expect(raison('SELECT NEXT VALUE FOR dbo.Numero')).toBe(
      "NEXT VALUE FOR n'est pas autorisé : il fait avancer une séquence."
    )
  })

  it('refuse la lecture de messages Service Broker et ses mots-clés', () => {
    expect(raison('SELECT 1 END CONVERSATION @h')).toContain('CONVERSATION')
  })
})

describe('verifierLecture : verrous', () => {
  it('refuse FOR UPDATE', () => {
    expect(raison('SELECT * FROM t FOR UPDATE')).toBe(
      "FOR UPDATE n'est pas autorisé : il pose des verrous de mise à jour."
    )
  })

  it.each([
    'UPDLOCK',
    'XLOCK',
    'TABLOCKX',
    'TABLOCK',
    'HOLDLOCK',
    'SERIALIZABLE',
    'REPEATABLEREAD'
  ])('%s', (verrou) => {
    expect(raison(`SELECT * FROM t WITH (${verrou.toLowerCase()})`)).toBe(
      `L'indication de verrou ${verrou} n'est pas autorisée : elle bloquerait les écritures sur la base.`
    )
  })
})

describe('verifierLecture : instructions multiples et dissimulées', () => {
  it('refuse deux instructions séparées par un point-virgule', () => {
    expect(raison('SELECT 1; SELECT 2')).toBe(
      "Le point-virgule n'est admis qu'en fin de requête : une seule instruction est autorisée."
    )
  })

  it('refuse deux points-virgules finaux et un point-virgule initial', () => {
    expect(raison('SELECT 1;;')).toContain('point-virgule')
    expect(raison(';WITH a AS (SELECT 1 x) SELECT x FROM a')).toContain('point-virgule')
  })

  it('refuse deux SELECT juxtaposés sans séparateur', () => {
    const message =
      'La requête contient plusieurs instructions : une seule instruction SELECT est autorisée.'
    expect(raison('SELECT 1 SELECT 2')).toBe(message)
    expect(raison('SELECT * FROM (SELECT 1 AS a) t SELECT 2')).toBe(message)
    expect(raison('SELECT 1 WITH c AS (SELECT 1 AS x) SELECT x FROM c')).toBe(message)
    expect(raison('SELECT 1 ALL SELECT 2')).toBe(message)
  })

  it('refuse une écriture juxtaposée à un SELECT', () => {
    expect(raison('SELECT 1 DELETE FROM t')).toContain('DELETE')
    expect(raison('SELECT 1\nGO\nDROP TABLE t')).toContain('DROP')
  })

  it('refuse une CTE suivie d’une écriture', () => {
    expect(raison('WITH c AS (SELECT * FROM t) DELETE FROM c')).toContain('DELETE')
    expect(raison('WITH c AS (SELECT * FROM t) UPDATE c SET a = 1')).toContain('UPDATE')
    expect(raison('WITH c AS (SELECT * FROM t) MERGE c USING u ON 1 = 1')).toContain('MERGE')
  })

  it('refuse une CTE mal formée ou sans SELECT', () => {
    const message = "L'expression de table commune (WITH) doit être suivie d'un SELECT."
    expect(raison('WITH c AS (SELECT 1)')).toBe(message)
    expect(raison('WITH c (SELECT 1) SELECT 1')).toBe(message)
    expect(raison('WITH SELECT 1')).toBe(message)
  })

  it('refuse un commentaire qui découpe un mot-clé de façon trompeuse', () => {
    // Pour SQL Server, un commentaire sépare deux mots : ce n'est plus DELETE, mais le reste
    // est examiné comme du code.
    expect(raison('SELECT 1 /* */ DELETE FROM t')).toContain('DELETE')
    expect(raison('SELECT 1 --\rDELETE FROM t')).toContain('DELETE')
  })

  it('refuse un commentaire de ligne qui masquerait une instruction dans une chaîne', () => {
    expect(raison("SELECT '--' DELETE FROM t")).toContain('DELETE')
  })

  it('refuse ce qui ne commence pas par SELECT ou WITH', () => {
    const message =
      'La requête doit commencer par SELECT, ou par WITH pour une expression de table commune.'
    expect(raison('dbo.MaProcedure')).toBe(message)
    expect(raison('(SELECT 1)')).toBe(message)
    expect(raison('VALUES (1)')).toBe(message)
  })

  it('refuse une requête vide', () => {
    expect(raison('')).toBe('La requête est vide.')
    expect(raison('   -- rien\n /* toujours rien */ ;')).toBe('La requête est vide.')
  })

  it('refuse des parenthèses déséquilibrées', () => {
    expect(raison('SELECT (1')).toBe('Les parenthèses de la requête ne sont pas équilibrées.')
    expect(raison('SELECT 1)) + ((1')).toBe(
      'Les parenthèses de la requête ne sont pas équilibrées.'
    )
  })
})

describe('verifierLecture : texte non fermé ou inattendu', () => {
  it.each([
    ["SELECT 'abc", "Une chaîne entre apostrophes n'est pas fermée."],
    ["SELECT 'l''abc", "Une chaîne entre apostrophes n'est pas fermée."],
    ["SELECT N'abc", "Une chaîne entre apostrophes n'est pas fermée."],
    ['SELECT [abc', "Un identifiant entre crochets n'est pas fermé."],
    ['SELECT [a]]', "Un identifiant entre crochets n'est pas fermé."],
    ['SELECT "abc', "Un identifiant entre guillemets n'est pas fermé."],
    ['SELECT 1 /* DELETE FROM t', "Un commentaire /* n'est pas fermé."],
    ['SELECT 1 /* /* */ DELETE FROM t', "Un commentaire /* n'est pas fermé."]
  ])('%s', (requete, message) => {
    expect(raison(requete)).toBe(message)
  })

  it('refuse les séquences ODBC entre accolades', () => {
    expect(raison('SELECT {fn NOW()}')).toBe(
      "Le caractère « { » (U+007B) n'est pas admis hors d'une chaîne."
    )
    expect(raison('{call dbo.Purger}')).toContain('{')
  })

  it('refuse un caractère invisible ou un signe combinant collé à un mot', () => {
    expect(raison('SELECT 1 DE\u200bLETE')).toContain('U+200B')
    expect(raison('SELECT 1 DELETE\u0301 FROM t')).toContain('U+0301')
  })

  it('examine aussi les morceaux ASCII d’un mot accentué', () => {
    expect(raison('SELECT 1 éDELETE FROM t')).toContain('DELETE')
  })

  // SQL Server coupe un nombre collé à un mot : « SELECT 1DELETE FROM t » exécute un SELECT
  // puis un DELETE.
  it.each([
    ['SELECT 1DELETE FROM t', 'DELETE'],
    ['SELECT 0x1UPDATE t SET a = 1', 'UPDATE'],
    ['SELECT 1e5DROP TABLE t', 'DROP'],
    ['SELECT $DELETE FROM t', 'DELETE'],
    ['SELECT $1EXEC dbo.Purger', 'EXEC']
  ])('refuse une instruction collée à un nombre : %s', (requete, mot) => {
    expect(raison(requete)).toBe(`L'instruction ${mot} n'est pas autorisée : lecture seule.`)
  })

  it('refuse un second SELECT collé à un nombre', () => {
    expect(raison('SELECT 1SELECT 2')).toBe(
      'La requête contient plusieurs instructions : une seule instruction SELECT est autorisée.'
    )
  })

  it('admet un alias collé à un nombre', () => {
    expect(verifierLecture('SELECT 1a, 0x1F, $action FROM t')).toEqual({ autorisee: true })
  })
})
