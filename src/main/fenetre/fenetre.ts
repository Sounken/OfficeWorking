import { BrowserWindow } from 'electron'
import type { Api } from '@shared/contrat'

/** La fenêtre de l'application : il n'y en a jamais qu'une. */
function laFenetre(): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find((fenetre) => !fenetre.isDestroyed())
}

export const serviceFenetre: Api['fenetre'] = {
  async reduire() {
    laFenetre()?.minimize()
  },
  async basculerAgrandie() {
    const fenetre = laFenetre()
    if (fenetre?.isMaximized()) fenetre.unmaximize()
    else fenetre?.maximize()
  },
  async fermer() {
    // `close`, pas `destroy` : la confirmation quand un agent travaille (`fermeture.ts`) suit.
    laFenetre()?.close()
  }
}
