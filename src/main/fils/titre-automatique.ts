import { filParId, renommerFil } from './registre'
import { messagesDuFil } from './messages'
import { TITRE_NOUVEAU_FIL, titreDepuisTexte } from './regles'
import { proposerTitre } from '../seance/titre'
import { enregistrerTour } from '../tableau-de-bord/consommation'

/** Derniers messages lus en plus du premier : le sujet a pu venir après un bonjour. */
const DERNIERS_LUS = 2

const enCours = new Set<string>()

/** Les messages d'où tirer le titre ; `null` si le fil en a déjà un, choisi ou proposé. */
function messagesANommer(filId: string): string[] | null {
  const titre = filParId(filId)?.titre
  if (titre === undefined) return null
  const textes = messagesDuFil(filId)
    .filter(({ auteur, texte }) => auteur.type === 'utilisateur' && texte.trim() !== '')
    .map(({ texte }) => texte)
  const [premier, ...suivants] = textes
  if (premier === undefined) return null
  if (titre !== TITRE_NOUVEAU_FIL && titre !== titreDepuisTexte(premier)) return null
  return [premier, ...suivants.slice(-DERNIERS_LUS)]
}

/** Donne au fil un titre qui dit son sujet, tant qu'il porte encore le début de son premier
 *  message. Sans réponse, ce début reste : le message suivant fait un nouvel essai. */
export async function nommerLeFil(filId: string): Promise<void> {
  const messages = messagesANommer(filId)
  if (!messages || enCours.has(filId)) return
  enCours.add(filId)
  try {
    const { titre, coutUsd, modeles } = await proposerTitre(messages)
    const fil = filParId(filId)
    if (!fil) return
    enregistrerTour({
      date: new Date().toISOString(),
      agentId: fil.participants[0] ?? '',
      projetId: fil.projetId,
      filId,
      coutUsd,
      modeles
    })
    // L'utilisateur a pu le renommer pendant l'appel.
    if (titre && messagesANommer(filId)) renommerFil(filId, titre)
  } catch (erreur) {
    console.error('Titre du fil non proposé', erreur)
  } finally {
    enCours.delete(filId)
  }
}
