import { BrowserWindow } from 'electron'
import { CANAL_EVENEMENT, type Evenement } from '@shared/contrat'

const observateurs: ((evenement: Evenement) => void)[] = []

/** Un observateur reçoit chaque événement diffusé, dans le moteur (notifications…). Ce qu'il
 *  lève n'arrête ni la diffusion ni l'appelant. */
export function observerEvenements(observateur: (evenement: Evenement) => void): void {
  observateurs.push(observateur)
}

/** Envoie un événement du moteur à toutes les fenêtres ouvertes. */
export function diffuser(evenement: Evenement): void {
  for (const fenetre of BrowserWindow.getAllWindows()) {
    if (!fenetre.isDestroyed()) fenetre.webContents.send(CANAL_EVENEMENT, evenement)
  }
  for (const observateur of observateurs) {
    try {
      observateur(evenement)
    } catch (erreur) {
      console.error("Observateur d'événement en échec", erreur)
    }
  }
}
