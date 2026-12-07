// Point d'entrée Electron : charge une page locale dans une fenêtre cachée, y joue les contrôles
// de la tâche `interface` et écrit leurs résultats en JSON. Lancé par controles.mjs.
//   electron controles-electron.mjs <page.html> <resultats.json>

import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, session } from 'electron'
import { installerLesControles } from './controles-page.mjs'

const LARGEUR = 1440
const HAUTEUR = 900
/** Les animations d'entrée de la page doivent avoir fini. */
const ATTENTE_APRES_CHARGEMENT_MS = 1500
const DELAI_MAX_MS = 110 * 1000
const TABULATIONS = 12
const PAUSE_TOUCHE_MS = 60
const PAUSE_FERMETURE_MS = 500

const [page, sortie] = process.argv.slice(-2)
const pause = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms))

function echouer(message) {
  process.stderr.write(`${message}\n`)
  app.exit(1)
}

setTimeout(() => echouer('Les contrôles ne se sont pas terminés à temps.'), DELAI_MAX_MS).unref()

async function appuyer(contenu, touche) {
  contenu.sendInputEvent({ type: 'keyDown', keyCode: touche })
  contenu.sendInputEvent({ type: 'keyUp', keyCode: touche })
  await pause(PAUSE_TOUCHE_MS)
}

/** Les contrôles qui demandent de vraies touches : la page ne peut pas se les envoyer. */
async function controlesAuClavier(contenu, dansLaPage) {
  const libelles = {
    piege: 'La tabulation ne sort pas de la modale',
    echap: 'La touche Échap ferme la modale',
    retour: 'À la fermeture, le focus revient dans la page'
  }
  const empechement = await dansLaPage('window.__controles.preparerLeClavier()')
  if (empechement !== null) {
    return Object.values(libelles).map((libelle) => ({ libelle, echec: empechement }))
  }
  contenu.focus()
  for (let rang = 0; rang < TABULATIONS; rang += 1) await appuyer(contenu, 'Tab')
  const apresTabulations = await dansLaPage('window.__controles.etatDuFocus()')
  await appuyer(contenu, 'Escape')
  await pause(PAUSE_FERMETURE_MS)
  const apresEchap = await dansLaPage('window.__controles.etatDuFocus()')
  return [
    {
      libelle: libelles.piege,
      echec: apresTabulations.focusDansLaModale
        ? null
        : `après ${TABULATIONS} tabulations, le focus est hors de la modale`
    },
    { libelle: libelles.echap, echec: apresEchap.modaleOuverte ? 'la modale reste ouverte' : null },
    {
      libelle: libelles.retour,
      echec:
        !apresEchap.modaleOuverte && !apresEchap.focusPerdu
          ? null
          : 'le focus n’est rendu à aucun élément de la page'
    }
  ]
}

app.whenReady().then(async () => {
  const adresseDeLaPage = pathToFileURL(page).href
  const autresDemandes = []
  session.defaultSession.webRequest.onBeforeRequest((requete, rappel) => {
    const estLaPage = requete.url.split('#')[0] === adresseDeLaPage
    const interne = ['devtools:', 'chrome:', 'about:', 'data:', 'blob:'].some((protocole) =>
      requete.url.startsWith(protocole)
    )
    if (!estLaPage && !interne) autresDemandes.push(requete.url)
    rappel({ cancel: !estLaPage && !interne })
  })
  const fenetre = new BrowserWindow({
    show: false,
    width: LARGEUR,
    height: HAUTEUR,
    useContentSize: true,
    paintWhenInitiallyHidden: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
  })
  const contenu = fenetre.webContents
  const erreursDeConsole = []
  contenu.on('console-message', (evenement) => {
    if (evenement.level === 'error') erreursDeConsole.push(evenement.message)
  })
  const dansLaPage = (code) => contenu.executeJavaScript(code, true)
  try {
    await fenetre.loadFile(page)
    await pause(ATTENTE_APRES_CHARGEMENT_MS)
    await dansLaPage(`window.__controles = (${installerLesControles})(); true`)
    const resultats = await dansLaPage('window.__controles.jouer()')
    // Les demandes sont relevées avant le clavier : aucun contrôle ne doit en provoquer.
    const demandes = [...autresDemandes]
    resultats.push(...(await controlesAuClavier(contenu, dansLaPage)))
    const erreurs = [
      ...erreursDeConsole,
      ...(await dansLaPage('window.__controles.erreursDeScript()'))
    ]
    resultats.push(
      {
        libelle: 'La page est autonome : elle ne demande aucune autre ressource',
        echec: demandes.length === 0 ? null : `ressource demandée : ${demandes[0]}`
      },
      {
        libelle: 'Aucune erreur JavaScript pendant les contrôles',
        echec: erreurs.length === 0 ? null : erreurs[0]
      }
    )
    writeFileSync(sortie, JSON.stringify(resultats))
    app.exit(0)
  } catch (erreur) {
    echouer(`Les contrôles n’ont pas pu se dérouler : ${erreur.message}`)
  }
})
