import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { APPELS, canalAppel, type Api } from '@shared/contrat'
import { memePage } from './page-attendue'

/** Seule la page de l'application, dans son cadre principal, appelle le moteur : une autre page
 *  ou un cadre inséré dans la fenêtre atteindrait sinon le terminal et les fichiers. */
function verifierLEmetteur(evenement: IpcMainInvokeEvent, page: string): void {
  const cadre = evenement.senderFrame
  if (!cadre || cadre !== evenement.sender.mainFrame || !memePage(cadre.url, page)) {
    throw new Error("Appel refusé : il ne vient pas de la fenêtre de l'application.")
  }
}

/** Branche chaque appel du contrat sur le service du moteur qui le réalise. `page` : l'adresse
 *  de la page de l'application (`index.ts`). */
export function brancherApi(api: Api, page: string): void {
  for (const [domaine, methodes] of Object.entries(APPELS)) {
    const service = api[domaine as keyof Api] as Record<
      string,
      (...args: unknown[]) => Promise<unknown>
    >
    for (const methode of methodes) {
      ipcMain.handle(canalAppel(domaine, methode), (evenement, ...args) => {
        verifierLEmetteur(evenement, page)
        return service[methode](...args)
      })
    }
  }
}
