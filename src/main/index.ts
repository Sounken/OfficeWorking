import { app, shell, BrowserWindow } from 'electron'
import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { api } from './api'
import { brancherApi } from './ipc'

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

async function capturer(fenetre: BrowserWindow, fichier: string): Promise<void> {
  const image = await fenetre.webContents.capturePage()
  writeFileSync(fichier, image.toPNG())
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
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  fenetre.on('ready-to-show', () => fenetre.show())

  // Un lien d'une réponse s'ouvre dans le navigateur du poste, jamais dans l'application.
  fenetre.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  fenetre.webContents.on('will-navigate', (evenement) => evenement.preventDefault())

  if (fichierScenario) jouerScenario(fenetre, fichierScenario)
  else if (fichierCapture) capturerPuisQuitter(fenetre, fichierCapture)

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    const ancre = routeInitiale ? '#' + routeInitiale : ''
    fenetre.loadURL(process.env['ELECTRON_RENDERER_URL'] + ancre)
  } else {
    fenetre.loadFile(join(__dirname, '../renderer/index.html'), { hash: routeInitiale })
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('fr.officeworking')
  app.on('browser-window-created', (_, fenetre) => optimizer.watchWindowShortcuts(fenetre))
  brancherApi(api)
  ouvrirFenetre()
})

app.on('window-all-closed', () => app.quit())
