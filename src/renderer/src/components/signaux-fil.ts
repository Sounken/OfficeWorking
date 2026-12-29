import type { SignalFil } from '@renderer/moteur/fils-lus'

/** Ce que dit un fil dans la colonne : rouge, il attend l'utilisateur ; vert, il a fini et n'est pas
 *  lu ; gris, il est lu et rien n'y court. Un travail en cours est animé (`SigneFil`). */
export const SIGNAUX: Record<SignalFil, { libelle: string; point: string; icone: string }> = {
  attend_accord: {
    libelle: 'Attend votre accord',
    point: 'bg-danger-point',
    icone: 'text-danger-point'
  },
  attend_reponse: {
    libelle: 'Attend votre retour',
    point: 'bg-danger-point',
    icone: 'text-danger-point'
  },
  non_lu: { libelle: 'Terminé, non lu', point: 'bg-succes-point', icone: 'text-succes-point' },
  travaille: { libelle: 'Travail en cours', point: '', icone: '' },
  calme: { libelle: 'Lu', point: 'bg-neutre-point', icone: 'text-texte-pale' }
}
