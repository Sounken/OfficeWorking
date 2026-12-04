import { BrowserWindow } from 'electron'
import { CANAL_EVENEMENT, type Evenement } from '@shared/contrat'

/** Envoie un événement du moteur à toutes les fenêtres ouvertes. */
export function diffuser(evenement: Evenement): void {
  for (const fenetre of BrowserWindow.getAllWindows()) {
    if (!fenetre.isDestroyed()) fenetre.webContents.send(CANAL_EVENEMENT, evenement)
  }
}
