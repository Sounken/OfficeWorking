import { ipcMain } from 'electron'
import { APPELS, canalAppel, type Api } from '@shared/contrat'

/** Branche chaque appel du contrat sur le service du moteur qui le réalise. */
export function brancherApi(api: Api): void {
  for (const [domaine, methodes] of Object.entries(APPELS)) {
    const service = api[domaine as keyof Api] as Record<
      string,
      (...args: unknown[]) => Promise<unknown>
    >
    for (const methode of methodes) {
      ipcMain.handle(canalAppel(domaine, methode), (_evenement, ...args) =>
        service[methode](...args)
      )
    }
  }
}
