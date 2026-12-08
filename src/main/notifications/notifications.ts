import { BrowserWindow, Notification } from 'electron'
import type { Evenement } from '@shared/contrat'
import { agentParId } from '../equipe/equipe'
import { messagesDuFil } from '../fils/messages'
import { filParId } from '../fils/registre'
import { listerMissions } from '../missions/registre'
import { observerEvenements } from '../noyau/diffusion'
import { lireReglages } from '../reglages/reglages'
import {
  TEXTE_SEUIL_CONSOMMATION,
  doitNotifier,
  texteNotification,
  type ContexteNotification
} from './regles'

// Notifications Windows. Tout échec est silencieux : un logiciel de sécurité du poste peut
// bloquer les notifications, et rien ne doit en casser l'application ni un tour d'agent.

const contexte: ContexteNotification = {
  nomAgent: (agentId) => agentParId(agentId)?.nom,
  auteurDuMessage: (filId, messageId) =>
    messagesDuFil(filId).find((message) => message.id === messageId)?.auteur,
  typeDuFil: (filId) => filParId(filId)?.type,
  missionEnCoursDansLeFil: (filId) =>
    listerMissions().some((mission) => mission.filId === filId && mission.etat === 'en_cours')
}

/** Garde les notifications affichées en vie jusqu'à leur fermeture : sans cela, le ramasse-miettes
 *  peut les détruire avant le clic. */
const affichees = new Set<Notification>()

function fenetreAuFocus(): boolean {
  return BrowserWindow.getAllWindows().some(
    (fenetre) => !fenetre.isDestroyed() && fenetre.isFocused()
  )
}

function ramenerLaFenetre(): void {
  const fenetre = BrowserWindow.getAllWindows().find((f) => !f.isDestroyed())
  if (!fenetre) return
  if (fenetre.isMinimized()) fenetre.restore()
  fenetre.show()
  fenetre.focus()
}

function afficher(texte: string): void {
  const notification = new Notification({ title: 'OfficeWorking', body: texte })
  const oublier = (): void => {
    affichees.delete(notification)
  }
  notification.on('click', () => {
    oublier()
    ramenerLaFenetre()
  })
  notification.on('close', oublier)
  notification.on('failed', oublier)
  affichees.add(notification)
  notification.show()
}

/** Affiche le texte si les réglages et le focus le permettent. N'échoue jamais. */
export function notifier(texte: string): void {
  try {
    if (!Notification.isSupported()) return
    const situation = {
      notificationsActives: lireReglages().notificationsActives,
      fenetreAuFocus: fenetreAuFocus()
    }
    if (doitNotifier(situation)) afficher(texte)
  } catch {
    // Silence voulu (voir plus haut).
  }
}

function surEvenement(evenement: Evenement): void {
  try {
    const texte = texteNotification(evenement, contexte)
    if (texte !== null) notifier(texte)
  } catch {
    // Une notification manquée ne doit pas gêner l'émission de l'événement.
  }
}

/** Le seuil d'alerte de consommation vient d'être franchi. */
export function notifierSeuilConsommation(): void {
  notifier(TEXTE_SEUIL_CONSOMMATION)
}

export function demarrerNotifications(): void {
  observerEvenements(surEvenement)
}
