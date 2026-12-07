// Point d'entrée Electron : charge une page locale dans une fenêtre cachée de 1440 × 900 et en
// écrit la capture en PNG. Lancé par capture.mjs, jamais à la main.
//   electron capture-electron.mjs <page.html> <capture.png>

import { writeFileSync } from 'node:fs'
import { app, BrowserWindow, session } from 'electron'

const LARGEUR = 1440
const HAUTEUR = 900
/** Les animations d'entrée de la page (cascade, fondu) doivent avoir fini. */
const ATTENTE_APRES_CHARGEMENT_MS = 1500
const DELAI_MAX_MS = 45 * 1000
const PROTOCOLES_LOCAUX = ['file:', 'data:', 'blob:', 'devtools:', 'chrome:', 'about:']

const [page, capture] = process.argv.slice(-2)

function echouer(message) {
  process.stderr.write(`${message}\n`)
  app.exit(1)
}

setTimeout(() => echouer('La page ne s’est pas chargée en 45 secondes.'), DELAI_MAX_MS).unref()

app.whenReady().then(async () => {
  // La page doit être autonome : rien ne part sur le réseau, même si l'agent l'a oublié.
  session.defaultSession.webRequest.onBeforeRequest((requete, rappel) => {
    rappel({ cancel: !PROTOCOLES_LOCAUX.includes(new URL(requete.url).protocol) })
  })
  const fenetre = new BrowserWindow({
    show: false,
    width: LARGEUR,
    height: HAUTEUR,
    useContentSize: true,
    paintWhenInitiallyHidden: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
  })
  try {
    await fenetre.loadFile(page)
  } catch (erreur) {
    echouer(`La page n’a pas pu se charger : ${erreur.message}`)
    return
  }
  await new Promise((resoudre) => setTimeout(resoudre, ATTENTE_APRES_CHARGEMENT_MS))
  // Une cascade d'arrivée plus longue que l'attente laisserait des lignes à moitié apparues.
  await fenetre.webContents.executeJavaScript(
    `for (const animation of document.getAnimations()) {
       if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
     }
     new Promise((resoudre) => requestAnimationFrame(() => requestAnimationFrame(resoudre)))`
  )
  const image = await fenetre.webContents.capturePage()
  // Sur un écran mis à l'échelle, la capture a la taille en pixels physiques.
  const aLaTaille =
    image.getSize().width === LARGEUR ? image : image.resize({ width: LARGEUR, height: HAUTEUR })
  writeFileSync(capture, aLaTaille.toPNG())
  app.exit(0)
})
