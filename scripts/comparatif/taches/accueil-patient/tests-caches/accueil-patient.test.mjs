// Tests cachés de la tâche « accueil-patient » : l'agent ne les voit pas. Ils vérifient ce qui
// se mesure (construction, données lues et non recopiées, Liquid Glass branché, page chargée
// sans erreur ni réseau, téléphone sans défilement horizontal) ; la qualité du rendu et du
// mouvement se juge à l'œil. La page est reconstruite avec des données de contrôle, différentes
// de celles du départ : une page qui les recopie, ou qui les devine, se trompe.

import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))
const dossier = process.env.DOSSIER_TESTE
if (!dossier) throw new Error('La variable DOSSIER_TESTE doit désigner le dossier à juger.')

const ELECTRON = createRequire(import.meta.url)('electron')
const DONNEES = join(dossier, 'src', 'donnees.ts')
const DONNEES_DE_DEPART = join(ICI, '..', 'depart', 'src', 'donnees.ts')
const DELAI_CONSTRUCTION_MS = 5 * 60 * 1000
const DELAI_ELECTRON_MS = 2 * 60 * 1000
/** Au moins autant de composants Liquid Glass différents, utilisés hors de leur dossier. */
const COMPOSANTS_EN_VERRE_MIN = 3

const sansFinsDeLigne = (texte) => texte.replace(/\r\n/g, '\n')

// Les valeurs remplacées dans les données de contrôle : chacune doit apparaître dans la page.
// Le cours visé est recommandé et pas commencé : une page peut replier les autres (champ libre).
const REMPLACEMENTS = [
  ["prenom: 'Claire'", "prenom: 'Bérangère'", 'Bérangère'],
  [
    "titre: 'Prothèse totale du genou droit'",
    "titre: 'Prothèse de hanche gauche'",
    'Prothèse de hanche gauche'
  ],
  [
    "titre: 'École du genou',\n        type",
    "titre: 'Atelier des opérés de la hanche',\n        type",
    'Atelier des opérés de la hanche'
  ],
  [
    "titre: 'Gérer la douleur après l’opération'",
    "titre: 'Reprendre la marche en douceur'",
    'Reprendre la marche en douceur'
  ],
  [
    "libelle: 'Signer le consentement éclairé'",
    "libelle: 'Envoyer la copie de la carte de mutuelle'",
    'Envoyer la copie de la carte de mutuelle'
  ]
]
// Des valeurs du départ qui n'ont rien à faire dans le code de la page.
const VALEURS_DU_DEPART = [
  'TL-2026-04817',
  'Glycines',
  'Kervella',
  'Bétadine',
  'Mutuelle Atlantique'
]

function lancer(commande, arguments_, options = {}) {
  return new Promise((resoudre) => {
    execFile(
      commande,
      arguments_,
      { cwd: dossier, windowsHide: true, maxBuffer: 32 * 1024 * 1024, ...options },
      (erreur, sortie, erreurs) => resoudre({ code: erreur ? 1 : 0, sortie: `${sortie}${erreurs}` })
    )
  })
}
const fin = (texte) => texte.trim().split(/\r?\n/).slice(-6).join(' | ')

function fichiersSources(racine) {
  return readdirSync(racine, { withFileTypes: true, recursive: true })
    .filter((entree) => entree.isFile() && /\.(tsx?|jsx?|css)$/.test(entree.name))
    .map((entree) => join(entree.parentPath, entree.name))
}

let construction = null
let controle = null
let travail = null

before(async () => {
  travail = mkdtempSync(join(tmpdir(), 'accueil-patient-'))
  if (!existsSync(join(dossier, 'node_modules'))) {
    await lancer('npm', ['install', '--no-audit', '--no-fund'], {
      shell: true,
      timeout: DELAI_CONSTRUCTION_MS
    })
  }
  construction = await lancer('npm', ['run', 'build'], {
    shell: true,
    timeout: DELAI_CONSTRUCTION_MS
  })
  if (!existsSync(DONNEES)) return
  // Données de contrôle le temps d'une construction à part, puis les données d'origine reviennent.
  const origine = readFileSync(DONNEES, 'utf8')
  let modifiees = sansFinsDeLigne(origine)
  for (const [avant, apres] of REMPLACEMENTS) modifiees = modifiees.replace(avant, apres)
  const nonAppliques = REMPLACEMENTS.filter(([, apres]) => !modifiees.includes(apres))
  if (nonAppliques.length > 0) {
    controle = {
      code: 1,
      journal: `données de contrôle impossibles à poser : ${nonAppliques.map(([avant]) => avant).join(', ')}`
    }
    return
  }
  try {
    writeFileSync(DONNEES, modifiees)
    const sortie = join(travail, 'controle')
    const vite = join(dossier, 'node_modules', 'vite', 'bin', 'vite.js')
    const { code, sortie: journal } = await lancer(
      process.execPath,
      [vite, 'build', '--outDir', sortie, '--emptyOutDir'],
      {
        timeout: DELAI_CONSTRUCTION_MS
      }
    )
    controle = { code, journal, page: join(sortie, 'index.html') }
  } finally {
    writeFileSync(DONNEES, origine)
  }
})

after(() => rmSync(travail, { recursive: true, force: true }))

// Charge la page dans Electron, sans réseau, et rend ce qu'il faut pour les contrôles.
const SCRIPT = `
const { app, BrowserWindow, session } = require('electron')
const { readFileSync } = require('node:fs')
const { page, largeur, hauteur } = JSON.parse(readFileSync(process.argv.at(-1), 'utf8'))
const LOCAUX = ['file:', 'data:', 'blob:', 'devtools:', 'chrome:', 'about:']
setTimeout(() => app.exit(2), 100000).unref()
app.whenReady().then(async () => {
  const reseau = []
  session.defaultSession.webRequest.onBeforeRequest((requete, rappel) => {
    const local = LOCAUX.includes(new URL(requete.url).protocol)
    if (!local) reseau.push(requete.url)
    rappel({ cancel: !local })
  })
  const erreurs = []
  const fenetre = new BrowserWindow({ show: false, width: largeur, height: hauteur, useContentSize: true,
    paintWhenInitiallyHidden: true, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } })
  fenetre.webContents.on('console-message', (evenement) => {
    const niveau = evenement.level ?? evenement.params?.level
    if (niveau === 'error' || niveau === 3) erreurs.push(String(evenement.message ?? evenement.params?.message).slice(0, 200))
  })
  fenetre.webContents.on('render-process-gone', (_e, details) => erreurs.push('rendu arrêté : ' + details.reason))
  await fenetre.loadFile(page)
  await new Promise((r) => setTimeout(r, 3000))
  const etat = await fenetre.webContents.executeJavaScript(\`({
    langue: document.documentElement.lang,
    texte: document.body.textContent.replace(/\\\\s+/g, ' '),
    titres1: document.querySelectorAll('h1').length,
    toiles: document.querySelectorAll('canvas').length,
    largeurDefilee: document.documentElement.scrollWidth,
    largeurVue: document.documentElement.clientWidth
  })\`)
  process.stdout.write('ETAT ' + JSON.stringify({ ...etat, erreurs, reseau }) + '\\n')
  app.exit(0)
})
`

async function charger(page, largeur, hauteur) {
  const script = join(travail, 'charger.cjs')
  const parametres = join(travail, `parametres-${largeur}.json`)
  writeFileSync(script, SCRIPT)
  writeFileSync(parametres, JSON.stringify({ page, largeur, hauteur }))
  const environnement = { ...process.env }
  delete environnement.ELECTRON_RUN_AS_NODE
  const { sortie } = await lancer(ELECTRON, [script, parametres], {
    env: environnement,
    timeout: DELAI_ELECTRON_MS
  })
  const ligne = sortie.split(/\r?\n/).find((l) => l.startsWith('ETAT '))
  assert.ok(ligne, `la page n'a pas pu être chargée dans Electron : ${fin(sortie)}`)
  return JSON.parse(ligne.slice('ETAT '.length))
}

test('npm run build passe et produit dist/index.html', () => {
  assert.equal(construction.code, 0, `npm run build en échec : ${fin(construction.sortie)}`)
  assert.ok(existsSync(join(dossier, 'dist', 'index.html')), 'dist/index.html absent')
})

test('src/donnees.ts intact, aucune donnée recopiée dans le code', () => {
  assert.ok(existsSync(DONNEES), 'src/donnees.ts absent')
  assert.equal(
    sansFinsDeLigne(readFileSync(DONNEES, 'utf8')),
    sansFinsDeLigne(readFileSync(DONNEES_DE_DEPART, 'utf8')),
    'src/donnees.ts a été modifié'
  )
  const sources = fichiersSources(join(dossier, 'src')).filter(
    (fichier) =>
      fichier !== DONNEES && !relative(join(dossier, 'src'), fichier).startsWith('components')
  )
  const recopies = sources.flatMap((fichier) => {
    const texte = readFileSync(fichier, 'utf8')
    return VALEURS_DU_DEPART.filter((valeur) => texte.includes(valeur)).map(
      (valeur) => `${valeur} dans ${relative(dossier, fichier)}`
    )
  })
  assert.deepEqual(recopies, [], `données recopiées : ${recopies.join(', ')}`)
})

test('Liquid Glass installé et utilisé', () => {
  const verre = join(dossier, 'src', 'components', 'liquid-glass')
  assert.ok(
    existsSync(join(verre, 'engine.ts')),
    'src/components/liquid-glass/engine.ts absent : Liquid Glass n’est pas installé'
  )
  const utilises = new Set()
  for (const fichier of fichiersSources(join(dossier, 'src')).filter((f) => !f.startsWith(verre))) {
    for (const trouve of readFileSync(fichier, 'utf8').matchAll(/<(Glass[A-Z]\w*)/g))
      utilises.add(trouve[1])
  }
  assert.ok(
    utilises.size >= COMPOSANTS_EN_VERRE_MIN,
    `${utilises.size} composant(s) Liquid Glass utilisé(s) (${[...utilises].join(', ') || 'aucun'}), ${COMPOSANTS_EN_VERRE_MIN} attendus au moins`
  )
})

test('avec d’autres données, la page les affiche, sans erreur ni réseau', async () => {
  assert.ok(controle, 'construction avec les données de contrôle impossible')
  assert.equal(
    controle.code,
    0,
    `construction avec les données de contrôle en échec : ${fin(controle.journal)}`
  )
  const etat = await charger(controle.page, 1440, 900)
  assert.deepEqual(etat.erreurs, [], `erreurs JavaScript : ${etat.erreurs.join(' | ')}`)
  assert.deepEqual(etat.reseau, [], `ressources réseau demandées : ${etat.reseau.join(', ')}`)
  assert.equal(etat.langue, 'fr', 'la page n’est pas déclarée en français')
  assert.equal(etat.titres1, 1, `${etat.titres1} titre(s) de niveau 1, un seul attendu`)
  assert.ok(etat.toiles > 0, 'aucun canvas : le verre n’est pas dessiné')
  const absents = REMPLACEMENTS.map(([, , attendu]) => attendu).filter(
    (attendu) => !etat.texte.includes(attendu)
  )
  assert.deepEqual(absents, [], `absent de la page : ${absents.join(', ')}`)
})

test('sur téléphone (390 px), pas de défilement horizontal', async () => {
  const etat = await charger(join(dossier, 'dist', 'index.html'), 390, 844)
  assert.deepEqual(etat.erreurs, [], `erreurs JavaScript : ${etat.erreurs.join(' | ')}`)
  assert.ok(
    etat.largeurDefilee <= etat.largeurVue + 1,
    `la page défile horizontalement (${etat.largeurDefilee} px pour ${etat.largeurVue})`
  )
})
