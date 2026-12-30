import { dialog, type BrowserWindow } from 'electron'
import { nombreDeBrouillons } from './fichiers/fichiers'
import { travauxEnCours } from './fils/conduite'
import { phraseDeFermeture } from './fermeture-regles'
import { terminauxDistants } from './serveurs/terminaux'

// Fermer l'application coupe les tours des agents et les terminaux ouverts sur un serveur, et perd
// les messages en file et les fichiers modifiés, gardés en mémoire : l'utilisateur confirme quand il y en a.

function ceQuiSeraitPerdu(): string | null {
  const ouverts = terminauxDistants().filter(({ termine }) => !termine)
  return phraseDeFermeture({
    ...travauxEnCours(),
    terminauxDistants: ouverts.length,
    brouillons: nombreDeBrouillons()
  })
}

/** L'utilisateur a déjà dit oui : la fermeture en cours ne redemande rien. */
let confirmee = false

/** Demande s'il faut vraiment fermer. Rend vrai aussitôt si rien ne serait perdu. */
export async function fermetureAcceptee(
  fenetre: BrowserWindow | null,
  action: 'Fermer' | 'Redémarrer'
): Promise<boolean> {
  const detail = ceQuiSeraitPerdu()
  if (confirmee || detail === null) return true
  const options = {
    type: 'warning' as const,
    title: 'OfficeWorking',
    message: `${action} OfficeWorking maintenant ?`,
    detail,
    buttons: [`${action} quand même`, 'Annuler'],
    defaultId: 1,
    cancelId: 1,
    noLink: true
  }
  const { response } = fenetre
    ? await dialog.showMessageBox(fenetre, options)
    : await dialog.showMessageBox(options)
  confirmee = response === 0
  return confirmee
}

/** Retient la fermeture de la fenêtre tant que l'utilisateur n'a pas confirmé. */
export function confirmerAvantDeFermer(fenetre: BrowserWindow): void {
  let demandeOuverte = false
  fenetre.on('close', (evenement) => {
    if (confirmee || ceQuiSeraitPerdu() === null) return
    evenement.preventDefault()
    if (demandeOuverte) return
    demandeOuverte = true
    void fermetureAcceptee(fenetre, 'Fermer')
      .then((acceptee) => {
        if (acceptee && !fenetre.isDestroyed()) fenetre.close()
      })
      .finally(() => {
        demandeOuverte = false
      })
  })
}
