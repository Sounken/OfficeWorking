import { randomUUID } from 'crypto'
import { readFile } from 'fs/promises'
import {
  BrowserWindow,
  WebContentsView,
  protocol,
  session,
  type NativeImage,
  type Session
} from 'electron'
import { APPAREILS, type EtatVueWeb, type VueWeb, type ZoneVue } from '@shared/contrat'
import { cheminDansLeProjet } from '../fichiers/arborescence'
import { diffuser } from '../noyau/diffusion'
import { REGLES_DE_LA_PAGE, estOuvrable, typeServi } from './adresses'

// Les pages du panneau de droite. Chacune est une vue d'Electron posée sur la fenêtre, pas un
// élément de sa page : elle a son processus, son bac à sable et sa session, sans passerelle ni
// Node. Rien de ce qu'elle charge n'atteint `window.bureau`, et `ipc.ts` refuserait son appel.

const PROTOCOLE = 'projet'
/** Gardée d'un lancement à l'autre : une connexion à un site y reste, à part de celles du poste. */
const PARTITION_WEB = 'persist:navigateur'
const PARTITION_PAGES = 'pages'

/** Avant d'avoir sa place dans la fenêtre, une vue conduite par un agent a déjà un écran. */
const TAILLE_CACHEE = { x: 0, y: 0, width: 1280, height: 800 }
const RAYON_APPAREIL = 28
const ERREURS_CONSOLE_MAX = 20
const DELAI_PHOTO_MS = 5000
/** Plus longue qu'une ouverture de page : au-delà, l'action d'avant est bloquée. */
const ATTENTE_DU_TOUR_MS = 60_000

export interface VueVivante {
  readonly projetId: string
  readonly vue: VueWeb
  readonly view: WebContentsView
  erreur: string | null
  appareilId: string | null
  /** Vrai quand la page a reçu les mesures d'un appareil : il faudra les lui retirer. */
  imitee: boolean
  /** Réduction de l'appareil imité : un point de la page est à `echelle` fois sa place. */
  echelle: number
  /** Dernières erreurs que la page a écrites dans sa console, pour l'agent qui la vérifie. */
  erreursConsole: string[]
  /** L'agent utilisateur de l'ordinateur, rendu quand on quitte un appareil imité. */
  readonly agentUtilisateur: string
  /** Où l'agent qui conduit la page peut aller ; `null` quand c'est l'utilisateur qui navigue. */
  garde: ((adresse: string) => boolean) | null
  /** Les actions d'agent en cours : leurs clics ne sont pas ceux de l'utilisateur. */
  actionsDAgent: number
  /** Ce que la garde a arrêté pendant la dernière action. */
  arrets: { adresse: string; type: 'page' | 'cadre' | 'fichier' }[]
  /** L'agent (`cleDe`) dont la dernière lecture a numéroté les éléments de la page. */
  lecteur: string | null
  /** La fin de la dernière action : deux agents du projet se suivent dans la même page. */
  tour: Promise<void>
}

const vues = new Map<string, VueVivante>()
/** Les dossiers que la vue `page` peut lire : un nom d'hôte tiré au hasard par dossier. */
const racines = new Map<string, string>()

const cle = (projetId: string, vue: VueWeb): string => `${vue}:${projetId}`

export function declarerLesPages(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: PROTOCOLE, privileges: { standard: true, secure: true } }
  ])
}

function laFenetre(): BrowserWindow {
  const fenetre = BrowserWindow.getAllWindows().find((candidate) => !candidate.isDestroyed())
  if (!fenetre) throw new Error("La fenêtre de l'application est fermée.")
  return fenetre
}

async function servir(requete: Request): Promise<Response> {
  const refus = (statut: number): Response => new Response(null, { status: statut })
  const url = new URL(requete.url)
  const racine = racines.get(url.hostname)
  if (!racine) return refus(404)
  try {
    const relatif = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    const reel = await cheminDansLeProjet(racine, relatif)
    // Le chemin réel aussi : un lien nommé « page.html » peut mener à un fichier qui ne se sert pas.
    const type = typeServi(relatif) && typeServi(reel.slice(racine.length))
    if (!type) return refus(403)
    return new Response(new Uint8Array(await readFile(reel)), {
      headers: {
        'content-type': type,
        'content-security-policy': REGLES_DE_LA_PAGE,
        'x-content-type-options': 'nosniff',
        'cache-control': 'no-store'
      }
    })
  } catch {
    // Absent, hors du projet ou illisible : la page n'a pas à savoir lequel.
    return refus(404)
  }
}

const preparees = new Set<Session>()

function sessionDe(vue: VueWeb): Session {
  const laSession = session.fromPartition(vue === 'page' ? PARTITION_PAGES : PARTITION_WEB)
  if (preparees.has(laSession)) return laSession
  preparees.add(laSession)
  // Ni caméra, ni micro, ni position, ni notification : une page du panneau se regarde.
  laSession.setPermissionRequestHandler((_, permission, repondre) =>
    repondre(permission === 'clipboard-sanitized-write')
  )
  laSession.setPermissionCheckHandler((_, permission) => permission === 'clipboard-sanitized-write')
  if (vue === 'page') {
    laSession.protocol.handle(PROTOCOLE, servir)
    laSession.on('will-download', (evenement) => evenement.preventDefault())
  } else {
    laSession.on('will-download', (evenement, fichier, webContents) => {
      const vivante = [...vues.values()].find(({ view }) => view.webContents === webContents)
      // La boîte « Enregistrer sous » ne s'ouvre que pour un clic de l'utilisateur.
      if (!vivante?.garde) return
      evenement.preventDefault()
      vivante.arrets.push({ adresse: fichier.getURL(), type: 'fichier' })
    })
  }
  // Le nom de l'application n'a pas à partir vers chaque site visité.
  laSession.setUserAgent(
    laSession.getUserAgent().replace(/\s(?!Mozilla|AppleWebKit|Chrome|Safari)[\w.-]+\/[\d.]+/g, '')
  )
  return laSession
}

function permise(vue: VueWeb, adresse: string): boolean {
  if (vue === 'navigateur') return estOuvrable(adresse) || adresse === 'about:blank'
  return URL.canParse(adresse) && new URL(adresse).protocol === `${PROTOCOLE}:`
}

export function etatDe({ projetId, vue, view, erreur, appareilId }: VueVivante): EtatVueWeb {
  const { webContents } = view
  const { navigationHistory } = webContents
  return {
    projetId,
    vue,
    adresse: webContents.getURL(),
    titre: webContents.getTitle(),
    chargement: webContents.isLoadingMainFrame(),
    peutReculer: navigationHistory.canGoBack(),
    peutAvancer: navigationHistory.canGoForward(),
    erreur,
    appareilId
  }
}

export function annoncer(vivante: VueVivante): void {
  if (!vivante.view.webContents.isDestroyed()) {
    diffuser({ type: 'vue_web_modifiee', etat: etatDe(vivante) })
  }
}

export function vueOuverte(projetId: string, vue: VueWeb): VueVivante | undefined {
  return vues.get(cle(projetId, vue))
}

/** La vue du projet, créée cachée au premier usage. */
export function ouvrirVue(projetId: string, vue: VueWeb): VueVivante {
  const existante = vueOuverte(projetId, vue)
  if (existante) return existante

  const laSession = sessionDe(vue)
  const view = new WebContentsView({
    webPreferences: {
      session: laSession,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false
    }
  })
  const vivante: VueVivante = {
    projetId,
    vue,
    view,
    erreur: null,
    appareilId: null,
    imitee: false,
    echelle: 1,
    erreursConsole: [],
    agentUtilisateur: laSession.getUserAgent(),
    garde: null,
    actionsDAgent: 0,
    arrets: [],
    lecteur: null,
    tour: Promise.resolve()
  }
  vues.set(cle(projetId, vue), vivante)
  view.setBounds(TAILLE_CACHEE)
  view.setVisible(false)
  laFenetre().contentView.addChildView(view)

  const { webContents } = view
  // Une maquette n'a pas le réseau par script : les règles de la page ne couvrent pas WebRTC.
  if (vue === 'page') webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
  const garder = (evenement: {
    preventDefault(): void
    url: string
    isMainFrame: boolean
  }): void => {
    const { url, isMainFrame } = evenement
    if (
      (isMainFrame && !permise(vue, url)) ||
      arreter(vivante, url, isMainFrame ? 'page' : 'cadre')
    ) {
      evenement.preventDefault()
    }
  }
  // Tous les cadres : un site affiché dans la page d'un autre reçoit lui aussi la visite.
  webContents.on('will-frame-navigate', garder)
  webContents.on('will-redirect', garder)
  // Une nouvelle fenêtre s'ouvre à la place de la page : le panneau n'en montre qu'une.
  webContents.setWindowOpenHandler(({ url }) => {
    if (permise(vue, url) && !arreter(vivante, url, 'page')) void charger(vivante, url)
    return { action: 'deny' }
  })
  webContents.on('input-event', (_, { type }) => {
    const geste = type === 'mouseDown' || type === 'rawKeyDown' || type === 'keyDown'
    if (geste && vivante.actionsDAgent === 0) rendreLaMain(vivante)
  })
  webContents.on('did-start-navigation', (evenement) => {
    if (!evenement.isMainFrame || evenement.isSameDocument) return
    vivante.erreur = null
    vivante.erreursConsole = []
  })
  webContents.on('console-message', ({ level, message }) => {
    if (level !== 'error') return
    vivante.erreursConsole = [
      ...vivante.erreursConsole.slice(1 - ERREURS_CONSOLE_MAX),
      message.slice(0, 500)
    ]
  })
  webContents.on('did-fail-load', (_, code, description, _adresse, cadrePrincipal) => {
    // -3 : navigation remplacée par une autre, ce n'est pas un échec.
    if (!cadrePrincipal || code === -3) return
    vivante.erreur = raisonDeLEchec(code, description)
    annoncer(vivante)
  })
  webContents.on('render-process-gone', () => {
    vivante.erreur = "La page s'est arrêtée. Rechargez-la."
    annoncer(vivante)
  })
  webContents.on('did-start-loading', () => annoncer(vivante))
  webContents.on('did-stop-loading', () => annoncer(vivante))
  webContents.on('did-navigate', () => annoncer(vivante))
  webContents.on('did-navigate-in-page', () => annoncer(vivante))
  webContents.on('page-title-updated', () => annoncer(vivante))
  return vivante
}

/** Le site web qu'ouvrirait cette adresse ; `null` pour une page vide ou écrite par une autre page. */
function siteWeb(adresse: string): string | null {
  if (!URL.canParse(adresse)) return null
  const { origin } = new URL(adresse)
  return estOuvrable(origin) ? origin : null
}

/** Avant la visite : un lien qui agit par sa seule ouverture ne doit pas être ouvert d'abord. */
function arreter(vivante: VueVivante, adresse: string, type: 'page' | 'cadre'): boolean {
  const site = siteWeb(adresse)
  if (site === null || !vivante.garde || vivante.garde(adresse)) return false
  vivante.arrets.push({ adresse, type })
  return true
}

/** L'utilisateur navigue lui-même : ce qu'un agent n'ouvrirait pas lui reste ouvert. */
export function rendreLaMain(vivante: VueVivante): void {
  vivante.garde = null
}

/** Une action à la fois dans une page : un projet n'en a qu'une pour tous ses agents. */
export async function aSonTour<T>(vivante: VueVivante, action: () => Promise<T>): Promise<T> {
  const precedent = vivante.tour
  let finir = (): void => undefined
  vivante.tour = new Promise((rendre) => {
    finir = rendre
  })
  let minuterie: NodeJS.Timeout | undefined
  const assez = new Promise<void>((rendre) => {
    minuterie = setTimeout(rendre, ATTENTE_DU_TOUR_MS)
  })
  await Promise.race([precedent, assez])
  clearTimeout(minuterie)
  try {
    return await action()
  } finally {
    finir()
  }
}

/** Mène une action d'agent sous sa garde, qui reste ensuite : la page peut réagir plus tard. */
export function conduire<T>(
  vivante: VueVivante,
  garde: (adresse: string) => boolean,
  action: () => Promise<T>
): Promise<T> {
  return aSonTour(vivante, async () => {
    vivante.garde = garde
    vivante.arrets = []
    vivante.actionsDAgent++
    try {
      return await action()
    } finally {
      vivante.actionsDAgent--
    }
  })
}

/** Un cadre de la page que sa garde n'aurait pas laissé charger : l'utilisateur l'a ouvert avant. */
export function cadreHorsGarde({ view, garde }: VueVivante): string | null {
  if (!garde) return null
  const adresses = view.webContents.mainFrame.framesInSubtree.map(({ url }) => url)
  return adresses.find((adresse) => siteWeb(adresse) !== null && !garde(adresse)) ?? null
}

function raisonDeLEchec(code: number, description: string): string {
  if (code === -102) return "Rien ne répond à cette adresse : le serveur n'est pas lancé."
  if (code === -105) return "Ce site est introuvable : vérifiez l'adresse."
  if (code === -106) return "Ce poste n'a pas de connexion à Internet."
  if (code <= -200 && code > -300) return "Le certificat de ce site n'est pas reconnu par ce poste."
  return `La page n'a pas pu s'ouvrir (${description || code}).`
}

export async function charger(vivante: VueVivante, adresse: string): Promise<void> {
  if (!permise(vivante.vue, adresse)) throw new Error("Cette adresse ne s'ouvre pas ici.")
  // L'échec est dit par `did-fail-load`, qui en connaît la raison.
  await vivante.view.webContents.loadURL(adresse).catch(() => undefined)
}

/** L'adresse d'un fichier d'un dossier du projet pour la vue `page`. */
export function adresseDePage(racine: string, relatif: string): string {
  let hote = [...racines].find(([, connue]) => connue === racine)?.[0]
  if (!hote) {
    hote = randomUUID()
    racines.set(hote, racine)
  }
  const chemin = relatif.split(/[\\/]/).map(encodeURIComponent).join('/')
  return `${PROTOCOLE}://${hote}/${chemin}`
}

export function placerVue(vivante: VueVivante, zone: ZoneVue | null): void {
  const { view, appareilId } = vivante
  if (!zone) {
    view.setVisible(false)
    return
  }
  // La fenêtre peut être agrandie (Ctrl+molette) : ses pixels ne sont plus ceux de l'écran.
  const zoom = laFenetre().webContents.getZoomFactor()
  const entier = (valeur: number): number => Math.round(valeur * zoom)
  view.setBounds({
    x: entier(zone.x),
    y: entier(zone.y),
    width: entier(zone.largeur),
    height: entier(zone.hauteur)
  })
  view.setBorderRadius(appareilId ? entier(RAYON_APPAREIL * zone.echelle) : 0)
  imiterAppareil(vivante, zone.echelle * zoom)
  view.setVisible(true)
}

const AGENT_MOBILE = {
  apple:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
}

/** Passe un ordre du protocole de Chromium à la page. */
export async function ordonner(
  { view }: VueVivante,
  ordre: string,
  parametres?: object
): Promise<unknown> {
  const { debugger: protocole } = view.webContents
  if (!protocole.isAttached()) protocole.attach('1.3')
  return protocole.sendCommand(ordre, parametres)
}

/** Par le protocole, comme les outils de développement : `enableDeviceEmulation` ignore la largeur
 *  que la page demande (elle se met en page sur 980 px) et se perd au rechargement. */
function imiterAppareil(vivante: VueVivante, echelle: number): void {
  const appareil = APPAREILS.find(({ id }) => id === vivante.appareilId)
  if (!appareil && !vivante.imitee) return
  vivante.imitee = Boolean(appareil)
  vivante.echelle = appareil ? echelle : 1
  const ordre = appareil
    ? ordonner(vivante, 'Emulation.setDeviceMetricsOverride', {
        width: appareil.largeur,
        height: appareil.hauteur,
        screenWidth: appareil.largeur,
        screenHeight: appareil.hauteur,
        // Zéro garde la densité du poste : celle du téléphone, réduite ici, ne se verrait pas.
        deviceScaleFactor: 0,
        mobile: true,
        scale: echelle
      })
    : ordonner(vivante, 'Emulation.clearDeviceMetricsOverride')
  ordre.catch((erreur) => console.error("Imitation de l'appareil en échec", erreur))
}

/** Une photo de la vue, même cachée derrière un menu ou un autre onglet. `null` : rien à montrer. */
export async function photographier({ view }: VueVivante): Promise<NativeImage | null> {
  const tropLong = new Promise<null>((rendre) => setTimeout(() => rendre(null), DELAI_PHOTO_MS))
  const photo = view.webContents.capturePage(undefined, { stayHidden: true }).catch(() => null)
  const image = await Promise.race([photo, tropLong])
  return image && !image.isEmpty() ? image : null
}

/** Change l'appareil imité. Un site choisit sa version d'après l'agent utilisateur : la page se
 *  recharge pour en changer, sauf si une autre va s'ouvrir à sa place. */
export function choisirAppareil(
  vivante: VueVivante,
  appareilId: string | null,
  { recharger = true } = {}
): void {
  const appareil = APPAREILS.find(({ id }) => id === appareilId)
  if (appareilId !== null && !appareil) throw new Error('Appareil inconnu.')
  vivante.appareilId = appareilId
  const { webContents } = vivante.view
  const agent = appareil
    ? AGENT_MOBILE[/^ip/.test(appareil.id) ? 'apple' : 'android']
    : vivante.agentUtilisateur
  if (webContents.getUserAgent() !== agent) {
    webContents.setUserAgent(agent)
    if (recharger && webContents.getURL()) webContents.reload()
  }
  imiterAppareil(vivante, 1)
  annoncer(vivante)
}

export function fermerVue(vivante: VueVivante): void {
  vues.delete(cle(vivante.projetId, vivante.vue))
  laFenetre().contentView.removeChildView(vivante.view)
  vivante.view.webContents.close()
}

export function fermerLesVuesDu(projetId: string): void {
  for (const vivante of [...vues.values()]) {
    if (vivante.projetId === projetId) fermerVue(vivante)
  }
}

/** La fenêtre se recharge : elle reposera les vues qu'elle montre. */
export function cacherLesVues(): void {
  for (const { view } of vues.values()) view.setVisible(false)
}
