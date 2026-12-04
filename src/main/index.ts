import { app, shell, BrowserWindow } from 'electron'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'

// Hors version installée, deux variables servent à vérifier un écran sans toucher aux vraies
// données : OFFICEWORKING_DONNEES (dossier de données de remplacement) et
// OFFICEWORKING_CAPTURE (fichier PNG à écrire, puis l'application se ferme) avec
// OFFICEWORKING_ROUTE (écran à ouvrir, par exemple « /bureau »).
const DELAI_CAPTURE_MS = 4000
const donneesDeRemplacement = app.isPackaged ? undefined : process.env['OFFICEWORKING_DONNEES']
const fichierCapture = app.isPackaged ? undefined : process.env['OFFICEWORKING_CAPTURE']
const routeInitiale = app.isPackaged ? undefined : process.env['OFFICEWORKING_ROUTE']
if (donneesDeRemplacement) app.setPath('userData', donneesDeRemplacement)

function capturerPuisQuitter(fenetre: BrowserWindow, fichier: string): void {
  fenetre.webContents.once('did-finish-load', () => {
    setTimeout(async () => {
      const image = await fenetre.webContents.capturePage()
      writeFileSync(fichier, image.toPNG())
      app.quit()
    }, DELAI_CAPTURE_MS)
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

  if (fichierCapture) capturerPuisQuitter(fenetre, fichierCapture)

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
  ouvrirFenetre()
})

app.on('window-all-closed', () => app.quit())
