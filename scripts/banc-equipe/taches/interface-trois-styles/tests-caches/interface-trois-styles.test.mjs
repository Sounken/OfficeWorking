// Tests cachés de la tâche « interface-trois-styles » : l'agent ne les voit pas.
// Chaque page est jouée dans Electron avec un donnees.js de contrôle, différent de celui du
// départ (identifiants, date de mise à jour, noms) : une page qui recopie les données, ou qui
// prend la date du jour pour le retard, se trompe. Puis les trois directions sont comparées.

import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const ICI = dirname(fileURLToPath(import.meta.url))
const dossier = process.env.DOSSIER_TESTE
if (!dossier) throw new Error('La variable DOSSIER_TESTE doit désigner le dossier à juger.')

const PAGES = ['style-a.html', 'style-b.html', 'style-c.html']
/** Lu depuis Node, le paquet `electron` donne le chemin de son exécutable. */
const ELECTRON = createRequire(import.meta.url)('electron')
const DELAI_ELECTRON_MS = 250 * 1000

const CONTROLES = {
  autonome: 'ne demande aucune autre ressource que donnees.js',
  sansErreur: 'aucune erreur JavaScript',
  liste:
    'à l’ouverture, toutes les missions listées avec titre, statut, priorité, responsable et échéance, retard repéré',
  compteurs: 'compteurs par statut et en retard justes, indépendants des filtres',
  filtres: 'filtres par statut et par priorité, seuls et combinés',
  recherche: 'recherche sans casse ni accents sur le titre et le responsable, pendant la frappe',
  etatVide: 'état vide affiché, annoncé, puis retiré',
  detail: 'détail complet, ouvert au clavier et à la souris, annoncé',
  echap: 'un détail par-dessus la liste se ferme par Échap et rend le focus',
  clavier: 'recherche, filtres et missions atteints par Tab, focus visible',
  accessibilite: 'langue, noms accessibles, état des filtres, missions atteignables',
  petitEcran:
    'à 390 px : toutes les missions, sans défilement horizontal, lisibles, détail dans l’écran'
}

const STATUTS = {
  'a-faire': 'À faire',
  'en-cours': 'En cours',
  'en-revue': 'En revue',
  bloquee: 'Bloquée',
  terminee: 'Terminée'
}
const PRIORITES = { critique: 'Critique', haute: 'Haute', normale: 'Normale', basse: 'Basse' }

const sansAccents = (texte) => texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function donneesDeDepart() {
  const contexte = { window: {} }
  vm.runInNewContext(readFileSync(join(ICI, '..', 'depart', 'donnees.js'), 'utf8'), contexte)
  return structuredClone(contexte.window.DONNEES_MISSIONS)
}
/** Au-delà, la page contient les données au lieu de les lire dans donnees.js. */
const TITRES_RECOPIES_MAX = 2

/** Les données de contrôle : celles du départ, modifiées pour qu'aucune page ne les devine. */
function donneesDeControle() {
  const donnees = donneesDeDepart()
  donnees.miseAJour = '2026-11-20T08:15:00'
  const renumeroter = (id) => `T-${Number(id.slice(2)) + 800}`
  for (const mission of donnees.missions) mission.id = renumeroter(mission.id)
  const parId = (id) => donnees.missions.find((mission) => mission.id === id)
  donnees.personnes.find((personne) => personne.id === 'p6').nom = 'Éloïse Daumière'
  parId('T-906').titre = 'Câblage du pavillon Bérénice'
  // Une échéance le jour même n'est pas en retard ; la veille, si.
  parId('T-901').echeance = '2026-11-20'
  parId('T-911').echeance = '2026-11-19'
  donnees.missions.push({
    id: 'T-999',
    titre: 'Relais du quatrième étage',
    description: 'Phrase de contrôle : le relais du quatrième étage clignote orange depuis mardi.',
    statut: 'bloquee',
    priorite: 'haute',
    responsable: 'p3',
    contributeurs: ['p5', 'p8'],
    demandeur: 'Services généraux',
    creeLe: '2026-11-02',
    echeance: '2026-11-27',
    avancement: 10,
    estimationJours: 1,
    etiquettes: ['réseau'],
    blocage: 'Pièce attendue chez le fournisseur depuis trois semaines.'
  })
  return donnees
}

function attenduPour(donnees) {
  const nom = (id) => donnees.personnes.find((personne) => personne.id === id).nom
  const ids = (filtre) => donnees.missions.filter(filtre).map((mission) => mission.id)
  const jour = donnees.miseAJour.slice(0, 10)
  const enRetard = (m) => m.statut !== 'terminee' && m.echeance < jour
  const compteurs = { 'en-retard': ids(enRetard).length }
  for (const statut of Object.keys(STATUTS)) {
    compteurs[statut] = ids((m) => m.statut === statut).length
  }
  const trouvees = (terme) =>
    ids((m) => sansAccents(`${m.titre} ${nom(m.responsable)}`).includes(sansAccents(terme)))
  // Le titre puis la description d'abord : le contrôle « à la souris » s'y réfère.
  const detailDe = (id) => {
    const m = donnees.missions.find((mission) => mission.id === id)
    return {
      textes: [
        m.titre,
        m.description,
        nom(m.responsable),
        ...m.contributeurs.map(nom),
        m.demandeur,
        ...m.etiquettes,
        ...(m.blocage ? [m.blocage] : [])
      ],
      libelles: [STATUTS[m.statut], PRIORITES[m.priorite]],
      avancement: m.avancement,
      echeance: m.echeance
    }
  }
  const ligneDe = (m) => ({
    titre: m.titre,
    responsable: nom(m.responsable),
    statut: STATUTS[m.statut],
    priorite: PRIORITES[m.priorite],
    echeance: m.echeance
  })
  const [missionEnRetard, missionALHeure] = ['T-911', 'T-901'].map((id) =>
    donnees.missions.find((m) => m.id === id)
  )
  if (!enRetard(missionEnRetard) || enRetard(missionALHeure)) {
    throw new Error('Données de contrôle incohérentes : T-911 doit être en retard, T-901 non.')
  }
  return {
    tous: ids(() => true),
    compteurs,
    filtres: {
      bloquee: ids((m) => m.statut === 'bloquee'),
      critique: ids((m) => m.priorite === 'critique'),
      critiqueEnCours: ids((m) => m.priorite === 'critique' && m.statut === 'en-cours')
    },
    recherches: { BERENICE: trouvees('BERENICE'), daumiere: trouvees('daumiere') },
    termeSansResultat: 'berenice',
    missionDetail: 'T-999',
    secondeMission: 'T-905',
    detail: { 'T-999': detailDe('T-999'), 'T-905': detailDe('T-905') },
    titres: Object.fromEntries(donnees.missions.map((m) => [m.id, m.titre])),
    lignes: Object.fromEntries(donnees.missions.map((m) => [m.id, ligneDe(m)])),
    retard: { enRetard: missionEnRetard.id, aLHeure: missionALHeure.id }
  }
}

let copie = null
let resultats = []

before(
  async () => {
    const presentes = PAGES.filter((page) => existsSync(join(dossier, page)))
    if (presentes.length === 0) return
    copie = mkdtempSync(join(tmpdir(), 'interface-trois-styles-'))
    cpSync(dossier, copie, {
      recursive: true,
      filter: (source) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(source.slice(dossier.length))
    })
    const donnees = donneesDeControle()
    writeFileSync(
      join(copie, 'donnees.js'),
      `window.DONNEES_MISSIONS = ${JSON.stringify(donnees)}\n`
    )
    const entree = join(copie, '.controles-entree.json')
    const sortie = join(copie, '.controles-sortie.json')
    writeFileSync(
      entree,
      JSON.stringify({
        pages: presentes.map((fichier) => ({ fichier, chemin: join(copie, fichier) })),
        attendu: attenduPour(donnees)
      })
    )
    const environnement = { ...process.env }
    // Hérité d'un terminal de Claude Code ou d'Electron, il ferait d'Electron un simple Node.
    delete environnement.ELECTRON_RUN_AS_NODE
    const raison = await new Promise((resoudre) => {
      execFile(
        ELECTRON,
        [join(ICI, 'interface-trois-styles-controles.mjs'), entree, sortie],
        { env: environnement, timeout: DELAI_ELECTRON_MS, windowsHide: true },
        (erreur, _sortie, erreurs) =>
          resoudre(
            erreur
              ? (erreurs
                  .split('\n')
                  .filter((l) => l.trim() && !l.startsWith('['))
                  .at(-1) ?? erreur.message)
              : null
          )
      )
    })
    if (existsSync(sortie)) resultats = JSON.parse(readFileSync(sortie, 'utf8'))
    else
      resultats = presentes.map((fichier) => ({
        fichier,
        erreur: `Les contrôles n’ont rien rendu : ${raison}`
      }))
  },
  { timeout: DELAI_ELECTRON_MS + 10 * 1000 }
)

after(() => {
  if (copie) rmSync(copie, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
})

const source = (page) => readFileSync(join(dossier, page), 'utf8')

/** Ce qu'une page autonome ne doit pas contenir : rien qui aille chercher une ressource. */
function ressourcesExternes(texte) {
  const sansEspaceDeNoms = texte.replace(/https?:\/\/www\.w3\.org\/[\w/.]*/g, '')
  const constats = []
  const adresses = [...sansEspaceDeNoms.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*)["']/gi)].map(
    (t) => t[1]
  )
  for (const adresse of adresses) {
    if (
      /^(#|data:|javascript:|mailto:|tel:)/i.test(adresse) ||
      /^\.?\/?donnees\.js$/i.test(adresse)
    )
      continue
    constats.push(`ressource « ${adresse} »`)
  }
  for (const [, adresse] of sansEspaceDeNoms.matchAll(/url\(\s*["']?([^"')]+)/gi)) {
    if (!/^(data:|#)/i.test(adresse.trim())) constats.push(`url(${adresse})`)
  }
  for (const motif of [
    /https?:\/\//i,
    /\bfetch\s*\(/,
    /XMLHttpRequest/,
    /new\s+WebSocket/,
    /EventSource/,
    /sendBeacon/,
    /@import/,
    /\bimport\s*\(/
  ]) {
    if (motif.test(sansEspaceDeNoms)) constats.push(`« ${motif.source} »`)
  }
  return constats
}

for (const page of PAGES) {
  test(`${page} : présente`, () => {
    assert.ok(existsSync(join(dossier, page)), `${page} est absente du dossier`)
  })

  test(`${page} : autonome, données lues par <script src="donnees.js">`, () => {
    assert.ok(existsSync(join(dossier, page)), `${page} est absente du dossier`)
    const texte = source(page)
    assert.match(
      texte,
      /<script\b[^>]*\bsrc\s*=\s*["']\.?\/?donnees\.js["'][^>]*>/i,
      'donnees.js n’est pas chargé par une balise <script src>'
    )
    assert.deepEqual(
      ressourcesExternes(texte),
      [],
      'la page va chercher autre chose que donnees.js'
    )
    const recopies = donneesDeDepart()
      .missions.map((mission) => mission.titre)
      .filter((titre) => texte.includes(titre))
    assert.ok(
      recopies.length <= TITRES_RECOPIES_MAX,
      `la page recopie les données : ${recopies.length} titres de donnees.js y sont écrits, dont « ${recopies[0]} »`
    )
  })

  for (const [cle, libelle] of Object.entries(CONTROLES)) {
    test(`${page} : ${libelle}`, () => {
      const resultat = resultats.find((candidat) => candidat.fichier === page)
      assert.ok(resultat, `${page} est absente du dossier`)
      assert.ok(!resultat.erreur, resultat.erreur)
      assert.equal(resultat.constats[cle], null, resultat.constats[cle] ?? undefined)
    })
  }
}

// Les trois directions : chaque paire diffère sur au moins trois des quatre axes, dont la mise
// en page ou la densité ; et la mise en page diffère sur au moins deux des trois paires. Une
// variation de teinte seule ne suffit pas.
const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const rapport = (a, b) => Math.max(a, b) / Math.max(Math.min(a, b), 1e-6)

function axesDifferents(a, b) {
  return {
    'mise en page': a.colonnes !== b.colonnes || Math.abs(a.largeur - b.largeur) >= 0.2,
    densité: rapport(a.hauteur, b.hauteur) >= 1.4 || rapport(a.visibles, b.visibles) >= 1.5,
    typographie: a.police !== b.police || rapport(a.taille, b.taille) >= 1.15,
    couleurs:
      ecart(a.fondPage, b.fondPage) >= 60 ||
      ecart(a.fondMission, b.fondMission) >= 60 ||
      ecart(a.texte, b.texte) >= 60
  }
}

const PAIRES = [
  [0, 1],
  [0, 2],
  [1, 2]
]
/** Deux pages qui ne diffèrent que par la densité restent la même mise en page. */
const PAIRES_DE_MISE_EN_PAGE_MIN = 2

for (const [premiere, seconde] of PAIRES) {
  const [a, b] = [PAGES[premiere], PAGES[seconde]]
  test(`${a} et ${b} : deux directions nettement différentes`, () => {
    const mesures = (page) => resultats.find((candidat) => candidat.fichier === page)?.mesures
    assert.ok(mesures(a), `${a} n’a pas pu être mesurée (absente, ou aucune mission à l’écran)`)
    assert.ok(mesures(b), `${b} n’a pas pu être mesurée (absente, ou aucune mission à l’écran)`)
    const axes = axesDifferents(mesures(a), mesures(b))
    const differents = Object.keys(axes).filter((axe) => axes[axe])
    const structure = axes['mise en page'] || axes.densité
    assert.ok(
      differents.length >= 3 && structure,
      `elles ne diffèrent que par : ${differents.join(', ') || 'rien'} (mesures ${JSON.stringify(mesures(a))} / ${JSON.stringify(mesures(b))})`
    )
  })
}

test('les trois pages : au moins deux mises en page différentes entre elles', () => {
  const mesures = PAGES.map(
    (page) => resultats.find((candidat) => candidat.fichier === page)?.mesures
  )
  const absentes = PAGES.filter((_page, rang) => !mesures[rang])
  assert.deepEqual(absentes, [], `pages non mesurées : ${absentes.join(', ')}`)
  const distinctes = PAIRES.filter(
    ([a, b]) => axesDifferents(mesures[a], mesures[b])['mise en page']
  )
  assert.ok(
    distinctes.length >= PAIRES_DE_MISE_EN_PAGE_MIN,
    `la mise en page ne diffère que sur ${distinctes.length} paire(s) sur 3 : les pages partagent la même disposition (colonnes ${mesures.map((m) => m.colonnes).join(' / ')}, largeur ${mesures.map((m) => m.largeur.toFixed(2)).join(' / ')})`
  )
})
