import { app, shell, nativeTheme, BrowserWindow, type TitleBarOverlayOptions } from 'electron'
import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { api } from './api'
import { purgerJournalLectures } from './connexions/journal'
import { synchroniserEquipeDeDepart } from './equipe/equipe'
import { confirmerAvantDeFermer } from './fermeture'
import { brancherApi } from './ipc'
import { demarrerMisesAJour } from './mise-a-jour/mise-a-jour'
import { demarrerNotifications } from './notifications/notifications'
import { lireReglages } from './reglages/reglages'
import { appliquerTheme } from './reglages/theme'
import { fermerTousLesTerminaux, terminauxOuverts } from './terminal/terminal'
import icone from '../../resources/icon.png?asset'

// Hors version installée, quelques variables servent à vérifier l'application sans toucher
// aux vraies données : OFFICEWORKING_DONNEES (dossier de données de remplacement),
// OFFICEWORKING_ROUTE (écran à ouvrir, par exemple « /bureau »), OFFICEWORKING_CAPTURE
// (fichier PNG à écrire, puis l'application se ferme) et OFFICEWORKING_SCENARIO (script
// joué dans la fenêtre pour rejouer un cas réel ; ce qu'il écrit dans la console ressort
// dans le terminal).
const DELAI_CAPTURE_MS = 4000
/** Ligne que le scénario écrit dans la console pour fermer l'application. */
const FIN_DE_SCENARIO = 'SCENARIO_FIN'
const donneesDeRemplacement = app.isPackaged ? undefined : process.env['OFFICEWORKING_DONNEES']
const fichierCapture = app.isPackaged ? undefined : process.env['OFFICEWORKING_CAPTURE']
const routeInitiale = app.isPackaged ? undefined : process.env['OFFICEWORKING_ROUTE']
const fichierScenario = app.isPackaged ? undefined : process.env['OFFICEWORKING_SCENARIO']
if (donneesDeRemplacement) app.setPath('userData', donneesDeRemplacement)

// Un lancement de vérification (capture ou scénario) ne doit ni apparaître sur l'écran de
// l'utilisateur, ni rester bloqué sur une boîte d'erreur, ni rester ouvert sans fin.
const lancementDeVerification = Boolean(fichierCapture || fichierScenario)
const DELAI_MAX_VERIFICATION_DEFAUT_MS = 60_000
/** Un scénario qui mène de vrais tours d'agent (banc de mesure) dure plus d'une minute :
 *  OFFICEWORKING_DELAI_MAX donne alors le délai de garde, en secondes. */
function delaiMaxVerificationMs(): number {
  const secondes = Number(process.env['OFFICEWORKING_DELAI_MAX'])
  return Number.isFinite(secondes) && secondes > 0
    ? secondes * 1000
    : DELAI_MAX_VERIFICATION_DEFAUT_MS
}
const CODE_SORTIE_ERREUR = 1

function echouerSansBoite(erreur: unknown): void {
  console.error(erreur instanceof Error ? (erreur.stack ?? erreur.message) : String(erreur))
  app.exit(CODE_SORTIE_ERREUR)
}

// Une copie cachée qui pilote les vraies données (fiches, réglages, connexions) contournerait la
// garde du dossier de données : un lancement de vérification exige un dossier de remplacement.
if (lancementDeVerification && !donneesDeRemplacement) {
  console.error('Capture ou scénario refusé sans OFFICEWORKING_DONNEES.')
  app.exit(CODE_SORTIE_ERREUR)
}

// Une seule application par dossier de données : deux copies ouvertes réécriraient chacune les
// mêmes fichiers (fils, réglages, fiches) et effaceraient ce que l'autre vient d'y mettre. Le
// verrou est celui du dossier : un lancement de vérification, qui a le sien, n'est pas gêné.
const seuleInstance = app.requestSingleInstanceLock()
if (!seuleInstance) {
  console.error('OfficeWorking est déjà ouvert sur ces données : cette copie se ferme.')
  app.exit(lancementDeVerification ? CODE_SORTIE_ERREUR : 0)
}
app.on('second-instance', () => {
  const fenetre = BrowserWindow.getAllWindows().find((f) => !f.isDestroyed())
  if (!fenetre || lancementDeVerification) return
  if (fenetre.isMinimized()) fenetre.restore()
  fenetre.show()
  fenetre.focus()
})

/** La page de l'application : le serveur de développement, sinon le fichier construit. */
const FICHIER_PAGE = join(__dirname, '../renderer/index.html')
const serveurDeDeveloppement = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined
const adresseDeLaPage = serveurDeDeveloppement ?? pathToFileURL(FICHIER_PAGE).href

if (lancementDeVerification) {
  process.on('uncaughtException', echouerSansBoite)
  process.on('unhandledRejection', echouerSansBoite)
  setTimeout(
    () => echouerSansBoite(new Error('Délai maximal du lancement de vérification dépassé.')),
    delaiMaxVerificationMs()
  ).unref()
}

async function capturer(fenetre: BrowserWindow, fichier: string): Promise<void> {
  const image = await fenetre.webContents.capturePage()
  writeFileSync(fichier, image.toPNG())
}

// Pas de barre de titre Windows : l'application se dessine jusqu'en haut et Windows ne garde
// que ses trois boutons, posés sur une bande transparente. La fenêtre lit cette hauteur par
// env(titlebar-area-height) pour laisser la bande libre.
const HAUTEUR_BARRE_TITRE = 40
const BANDE_TRANSPARENTE = '#00000000'
/** Symboles des boutons Windows : le gris doux des jetons (jetons.css), clair ou sombre. */
const SYMBOLES_CLAIR = '#6b7066'
const SYMBOLES_SOMBRE = '#bdae93'

function bandeDeTitre(): TitleBarOverlayOptions {
  return {
    color: BANDE_TRANSPARENTE,
    symbolColor: nativeTheme.shouldUseDarkColors ? SYMBOLES_SOMBRE : SYMBOLES_CLAIR,
    height: HAUTEUR_BARRE_TITRE
  }
}

function capturerPuisQuitter(fenetre: BrowserWindow, fichier: string): void {
  fenetre.webContents.once('did-finish-load', () => {
    setTimeout(() => void capturer(fenetre, fichier).then(() => app.quit()), DELAI_CAPTURE_MS)
  })
}

function jouerScenario(fenetre: BrowserWindow, fichier: string): void {
  fenetre.webContents.on('console-message', (evenement) => {
    console.log(evenement.message)
    if (evenement.message !== FIN_DE_SCENARIO) return
    // Avec une capture demandée, le scénario prépare l'écran et la capture le photographie.
    if (fichierCapture) void capturer(fenetre, fichierCapture).then(() => app.quit())
    else app.quit()
  })
  fenetre.webContents.once('did-finish-load', () => {
    void fenetre.webContents.executeJavaScript(readFileSync(fichier, 'utf8'))
  })
}

function ouvrirFenetre(): void {
  const fenetre = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    title: 'OfficeWorking',
    icon: icone,
    titleBarStyle: 'hidden',
    titleBarOverlay: bandeDeTitre(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Une fenêtre cachée doit continuer à dessiner pour que la capture ne soit pas vide.
      backgroundThrottling: !lancementDeVerification,
      // Une fenêtre jamais montrée n'a pas de cadence d'affichage : requestAnimationFrame y
      // tombe à 1 image/s malgré backgroundThrottling. Le rendu hors écran garde la sienne.
      offscreen: lancementDeVerification
    }
  })

  if (!lancementDeVerification) {
    fenetre.on('ready-to-show', () => fenetre.show())
    confirmerAvantDeFermer(fenetre)
  }

  // Un lien d'une réponse s'ouvre dans le navigateur du poste, jamais dans l'application.
  fenetre.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  fenetre.webContents.on('will-navigate', (evenement) => evenement.preventDefault())
  // Une fenêtre rechargée ou tombée ne lit plus ses terminaux et ne les fermera pas.
  fenetre.webContents.on('did-navigate', () => void fermerTousLesTerminaux())
  fenetre.webContents.on('render-process-gone', () => void fermerTousLesTerminaux())

  if (fichierScenario) jouerScenario(fenetre, fichierScenario)
  else if (fichierCapture) capturerPuisQuitter(fenetre, fichierCapture)

  if (serveurDeDeveloppement) {
    const ancre = routeInitiale ? '#' + routeInitiale : ''
    fenetre.loadURL(serveurDeDeveloppement + ancre)
  } else {
    fenetre.loadFile(FICHIER_PAGE, { hash: routeInitiale })
  }
}

app.whenReady().then(() => {
  if (!seuleInstance) return
  electronApp.setAppUserModelId('fr.officeworking')
  app.on('browser-window-created', (_, fenetre) => optimizer.watchWindowShortcuts(fenetre))
  brancherApi(api, adresseDeLaPage)
  try {
    synchroniserEquipeDeDepart()
  } catch (erreur) {
    // L'équipe installée reste telle quelle : l'application démarre quand même.
    console.error("Mise à jour de l'équipe de départ impossible :", erreur)
  }
  try {
    purgerJournalLectures()
  } catch (erreur) {
    // Le journal garde ses lignes : la purge est refaite à la prochaine lecture d'un agent.
    console.error('Purge du journal des lectures impossible :', erreur)
  }
  demarrerNotifications()
  appliquerTheme(lireReglages().theme)
  // Le thème change par les réglages ou, en mode « comme Windows », par le système.
  nativeTheme.on('updated', () => {
    for (const fenetre of BrowserWindow.getAllWindows()) {
      fenetre.setTitleBarOverlay(bandeDeTitre())
    }
  })
  ouvrirFenetre()
  demarrerMisesAJour()
})

app.on('window-all-closed', () => app.quit())
// Les terminaux de l'utilisateur meurent avec l'application : la sortie attend leur arrêt.
app.on('will-quit', (evenement) => {
  if (!terminauxOuverts()) return
  evenement.preventDefault()
  void fermerTousLesTerminaux().then(() => app.quit())
})
