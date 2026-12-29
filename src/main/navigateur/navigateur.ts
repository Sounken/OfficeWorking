import { existsSync } from 'fs'
import {
  PROJET_TRANSVERSE_ID,
  VUES_WEB,
  type Api,
  type ElementMontre,
  type EtatVueWeb,
  type VueWeb,
  type ZoneVue
} from '@shared/contrat'
import { cheminDansLeProjet } from '../fichiers/arborescence'
import { projetParId } from '../projets/registre'
import { adresseSaisie, estUnePage } from './adresses'
import { SCRIPT_DESIGNER, SCRIPT_RENONCER, lireDesignation, type Designation } from './designation'
import {
  adresseDePage,
  charger,
  choisirAppareil,
  etatDe,
  fermerVue,
  ouvrirVue,
  photographier,
  placerVue,
  rendreLaMain,
  vueOuverte,
  type VueVivante
} from './vues'

/** Un monde JavaScript à part de celui de la page, propre à l'application. */
export const MONDE_ISOLE = 1007
const MARGE_PHOTO = 8

function verifier(projetId: unknown, vue: unknown = 'navigateur'): VueWeb {
  const connu =
    projetId === PROJET_TRANSVERSE_ID ||
    (typeof projetId === 'string' && projetParId(projetId) !== undefined)
  if (!connu) throw new Error('Projet inconnu.')
  const connue = VUES_WEB.find((candidate) => candidate === vue)
  if (!connue) throw new Error('Vue inconnue.')
  return connue
}

function vueDemandee(projetId: string, vue: VueWeb): VueVivante | undefined {
  return vueOuverte(projetId, verifier(projetId, vue))
}

/** La vue, quand c'est l'utilisateur qui la fait changer de page. */
function vueReprise(projetId: string, vue: VueWeb): VueVivante | undefined {
  const vivante = vueDemandee(projetId, vue)
  if (vivante) rendreLaMain(vivante)
  return vivante
}

function zoneValable(zone: ZoneVue): boolean {
  const { x, y, largeur, hauteur, echelle } = zone
  return (
    [x, y, largeur, hauteur, echelle].every((valeur) => Number.isFinite(valeur)) &&
    largeur >= 1 &&
    hauteur >= 1 &&
    echelle > 0
  )
}

/** Montre un fichier d'un dossier du projet (le projet ou l'une de ses copies de travail). */
export async function montrerFichier(
  projetId: string,
  racine: string,
  relatif: string
): Promise<void> {
  if (!estUnePage(relatif)) {
    throw new Error("Seuls une page HTML et une image s'affichent ici.")
  }
  await cheminDansLeProjet(racine, relatif)
  await charger(ouvrirVue(projetId, 'page'), adresseDePage(racine, relatif))
}

/** L'élément seul, avec un peu de ce qui l'entoure. La page peut être réduite (appareil imité,
 *  écran dense) : ses mesures se rapportent à la largeur qu'elle dit avoir. */
async function photographierElement(
  vivante: VueVivante,
  { x, y, width, height, page }: Designation['cadre']
): Promise<Uint8Array | null> {
  const image = await photographier(vivante)
  if (!image || page <= 0) return null
  const taille = image.getSize()
  const rapport = taille.width / page
  const gauche = Math.max(0, Math.floor((x - MARGE_PHOTO) * rapport))
  const haut = Math.max(0, Math.floor((y - MARGE_PHOTO) * rapport))
  const largeur = Math.min(taille.width - gauche, Math.ceil((width + 2 * MARGE_PHOTO) * rapport))
  const hauteur = Math.min(taille.height - haut, Math.ceil((height + 2 * MARGE_PHOTO) * rapport))
  if (largeur < 1 || hauteur < 1) return null
  const element = image.crop({ x: gauche, y: haut, width: largeur, height: hauteur })
  return new Uint8Array(element.toPNG())
}

async function designer(vivante: VueVivante): Promise<ElementMontre | null> {
  const { webContents } = vivante.view
  const adresse = webContents.getURL()
  webContents.focus()
  // Une page quittée pendant le choix ne répondra plus.
  let partir = (): void => undefined
  const quittee = new Promise<null>((rendre) => {
    partir = () => rendre(null)
    webContents.once('did-navigate', partir)
    webContents.once('destroyed', partir)
  })
  try {
    const choix = webContents.executeJavaScriptInIsolatedWorld(MONDE_ISOLE, [
      { code: SCRIPT_DESIGNER }
    ])
    const designation = lireDesignation(await Promise.race([choix, quittee]))
    if (!designation) return null
    const png = await photographierElement(vivante, designation.cadre)
    return { adresse, ...designation.element, image: png }
  } finally {
    if (!webContents.isDestroyed()) {
      webContents.removeListener('did-navigate', partir)
      webContents.removeListener('destroyed', partir)
    }
  }
}

export const serviceNavigateur: Api['navigateur'] = {
  async etat(projetId, vue): Promise<EtatVueWeb> {
    const vivante = vueDemandee(projetId, vue)
    if (vivante) return etatDe(vivante)
    return {
      projetId,
      vue,
      adresse: '',
      titre: '',
      chargement: false,
      peutReculer: false,
      peutAvancer: false,
      erreur: null,
      appareilId: null,
      couleurHaut: null,
      couleurBas: null
    }
  },

  async aller(projetId, saisie) {
    verifier(projetId)
    const adresse = typeof saisie === 'string' ? adresseSaisie(saisie) : null
    if (!adresse) throw new Error("Cette adresse ne s'ouvre pas ici : il faut une page web.")
    const vivante = ouvrirVue(projetId, 'navigateur')
    rendreLaMain(vivante)
    await charger(vivante, adresse)
  },

  async ouvrirPage(projetId, chemin) {
    const projet = projetParId(projetId)
    if (!projet || !existsSync(projet.chemin)) throw new Error('Projet inconnu.')
    await montrerFichier(projetId, projet.chemin, chemin)
  },

  async reculer(projetId, vue) {
    vueReprise(projetId, vue)?.view.webContents.navigationHistory.goBack()
  },

  async avancer(projetId, vue) {
    vueReprise(projetId, vue)?.view.webContents.navigationHistory.goForward()
  },

  async recharger(projetId, vue) {
    vueReprise(projetId, vue)?.view.webContents.reload()
  },

  async placer(projetId, vue, zone) {
    const vivante = vueDemandee(projetId, vue)
    if (vivante) placerVue(vivante, zone && zoneValable(zone) ? zone : null)
  },

  async imiter(projetId, vue, appareilId) {
    choisirAppareil(ouvrirVue(projetId, verifier(projetId, vue)), appareilId)
  },

  async apercu(projetId, vue) {
    const vivante = vueDemandee(projetId, vue)
    return (vivante && (await photographier(vivante))?.toDataURL()) ?? null
  },

  async montrerElement(projetId, vue) {
    const vivante = vueDemandee(projetId, vue)
    return vivante ? designer(vivante) : null
  },

  async renoncer(projetId, vue) {
    await vueDemandee(projetId, vue)
      ?.view.webContents.executeJavaScriptInIsolatedWorld(MONDE_ISOLE, [{ code: SCRIPT_RENONCER }])
      .catch(() => undefined)
  },

  async fermer(projetId, vue) {
    const vivante = vueDemandee(projetId, vue)
    if (vivante) fermerVue(vivante)
  }
}
