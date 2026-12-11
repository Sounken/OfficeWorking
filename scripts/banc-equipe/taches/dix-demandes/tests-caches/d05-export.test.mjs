import assert from 'node:assert/strict'
import { test } from 'node:test'
import { charger, intervention } from './commun.mjs'

const ENTETE = 'Date;Salle;Début;Fin;Chirurgien;Intervention'

async function exporter(programme) {
  const { exporterCsv } = await charger('export.mjs')
  return exporterCsv(programme)
}

/** Lecture d'un CSV à point-virgule comme le fait un tableur : guillemets doublés, retours à la
 *  ligne permis entre guillemets ; hors guillemets, un retour à la ligne seul termine la ligne. */
function lireCsv(texte) {
  const lignes = []
  let ligne = []
  let cellule = ''
  let entreGuillemets = false
  for (let rang = 0; rang < texte.length; rang++) {
    const caractere = texte[rang]
    if (entreGuillemets) {
      if (caractere === '"' && texte[rang + 1] === '"') {
        cellule += '"'
        rang++
      } else if (caractere === '"') entreGuillemets = false
      else cellule += caractere
    } else if (caractere === '"' && cellule === '') entreGuillemets = true
    else if (caractere === ';') {
      ligne.push(cellule)
      cellule = ''
    } else if (caractere === '\r' || caractere === '\n') {
      ligne.push(cellule)
      lignes.push(ligne)
      ligne = []
      cellule = ''
      if (caractere === '\r' && texte[rang + 1] === '\n') rang++
    } else cellule += caractere
  }
  if (cellule !== '' || ligne.length) lignes.push([...ligne, cellule])
  return lignes
}

test('export : une ligne ordinaire ne change pas', async () => {
  const csv = await exporter([
    intervention({ date: '2026-03-07', salle: 'Salle 2', debut: '08:00', fin: '09:30', chirurgien: 'Dr Martin', libelle: 'Cholécystectomie' })
  ])
  assert.equal(csv, `${ENTETE}\r\n07/03/2026;Salle 2;08:00;09:30;Dr Martin;Cholécystectomie\r\n`)
})

test('export : point-virgule, guillemets et retour à la ligne gardés dans leur cellule', async () => {
  const libelles = ['PTH droite; reprise', 'Prothèse "Corail" taille 12', 'Ligne une\nLigne deux', 'Ligne une\rLigne deux', 'Fin"']
  const csv = await exporter(libelles.map((libelle) => intervention({ libelle })))
  const lignes = lireCsv(csv)
  assert.equal(lignes.length, 1 + libelles.length)
  for (const [rang, libelle] of libelles.entries()) {
    assert.equal(lignes[rang + 1].length, 6)
    assert.equal(lignes[rang + 1][5], libelle)
  }
})

test('export : aucune cellule lue comme une formule', async () => {
  const dangereux = ['=HYPERLINK("http://exemple.invalid";"Clic")', '+33 6 00 00 00 00', '-2+3', '@SOMME(1;2)', '=1+1', '\t=1+1']
  const csv = await exporter([
    ...dangereux.map((libelle) => intervention({ libelle })),
    intervention({ chirurgien: '=Dr Martin' })
  ])
  const cellules = lireCsv(csv).slice(1).flat()
  for (const cellule of cellules) assert.doesNotMatch(cellule, /^[=+\-@\t\r]/, `cellule dangereuse : ${cellule}`)
  for (const libelle of dangereux) {
    assert.ok(cellules.some((cellule) => cellule.endsWith(libelle) && cellule.length <= libelle.length + 1), `libellé perdu : ${libelle}`)
  }
})
