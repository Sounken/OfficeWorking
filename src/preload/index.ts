import { contextBridge, ipcRenderer } from 'electron'
import {
  APPELS,
  CANAL_EVENEMENT,
  canalAppel,
  type Evenement,
  type Passerelle
} from '@shared/contrat'

// La fenêtre ne reçoit que les appels du contrat : ni `ipcRenderer`, ni Node.
function construireDomaine(domaine: string, methodes: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(
    methodes.map((methode) => [
      methode,
      (...args: unknown[]) => ipcRenderer.invoke(canalAppel(domaine, methode), ...args)
    ])
  )
}

const passerelle = {
  ...Object.fromEntries(
    Object.entries(APPELS).map(([domaine, methodes]) => [
      domaine,
      construireDomaine(domaine, methodes)
    ])
  ),
  surEvenement(ecouteur: (evenement: Evenement) => void): () => void {
    const relais = (_: unknown, evenement: Evenement): void => ecouteur(evenement)
    ipcRenderer.on(CANAL_EVENEMENT, relais)
    return () => ipcRenderer.removeListener(CANAL_EVENEMENT, relais)
  }
} as unknown as Passerelle

contextBridge.exposeInMainWorld('bureau', passerelle)
