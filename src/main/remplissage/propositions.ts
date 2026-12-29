import { isAbsolute, relative, resolve } from 'path'
import type {
  Agent,
  CommandeLancement,
  ContenuProposition,
  HoraireAutomatisation
} from '@shared/contrat'
import { validerSaisie } from '../automatisations/saisie'
import { analyserAdresseServeur } from '../connexions/adresse'
import { designerAgent } from '../equipe/prenoms'
import { cleDeDossier } from '../projets/registre'
import { verifierAdresse, verifierCommande } from '../serveurs/saisie'

// Contrôle de ce qu'un agent propose, avant que l'utilisateur le voie : il corrige aussitôt ce que
// le formulaire refuserait. Chaque refus est une erreur en une phrase, pour l'agent.

function texteRequis(valeur: string, quoi: string): string {
  const propre = valeur.replace(/\s+/g, ' ').trim()
  if (propre === '') throw new Error(`${quoi} manque.`)
  return propre
}

function refuserNomPris(nom: string, pris: readonly string[], quoi: string): void {
  if (pris.some((autre) => autre.toLowerCase() === nom.toLowerCase())) {
    throw new Error(
      `${quoi} porte déjà le nom « ${nom} » : l'utilisateur modifie lui-même ce qui est enregistré.`
    )
  }
}

/** `dossierPersonnel` : le profil Windows. Un projet qui le contient ouvrirait tout le poste à
 *  l'agent des sessions. */
export function proposerProjet(chemin: string, dossierPersonnel: string): ContenuProposition {
  if (!isAbsolute(chemin)) throw new Error('Donne le chemin complet du dossier.')
  const dossier = resolve(chemin)
  const ecart = relative(cleDeDossier(dossier), cleDeDossier(dossierPersonnel))
  if (!ecart.startsWith('..') && !isAbsolute(ecart)) {
    throw new Error(`« ${dossier} » est trop large pour un projet : choisis le dossier du projet.`)
  }
  return { type: 'projet', chemin: dossier }
}

/** `commandes` : déjà contrôlées par le lancement. L'utilisateur les lit avant de les garder. */
export function proposerLancement(
  projetId: string,
  commandes: CommandeLancement[]
): ContenuProposition {
  if (commandes.length === 0) throw new Error('Propose au moins une commande.')
  for (const { nom, dossier, commande } of commandes) {
    verifierCommande(`${nom} ${dossier} ${commande}`)
  }
  return { type: 'lancement', projetId, commandes }
}

export function proposerConnexion(
  recu: { nom: string; serveur: string; base?: string; utilisateur?: string },
  nomsPris: readonly string[]
): ContenuProposition {
  const nom = texteRequis(recu.nom, 'Le nom de la connexion')
  refuserNomPris(nom, nomsPris, 'Une connexion')
  const serveur = recu.serveur.trim()
  if (analyserAdresseServeur(serveur) === null) {
    throw new Error("L'adresse du serveur s'écrit hote, hote\\instance ou hote,port.")
  }
  return {
    type: 'connexion',
    champs: {
      nom,
      serveur,
      base: recu.base?.trim() || null,
      utilisateur: recu.utilisateur?.trim() ?? ''
    }
  }
}

export function proposerServeur(
  recu: { nom: string; hote: string; port?: number; utilisateurs?: string[] },
  nomsPris: readonly string[]
): ContenuProposition {
  const nom = texteRequis(recu.nom, 'Le nom du serveur')
  refuserNomPris(nom, nomsPris, 'Un serveur')
  const hote = recu.hote.trim()
  const port = recu.port ?? 22
  verifierAdresse(hote, port)
  const utilisateurs = (recu.utilisateurs ?? []).map((compte) => compte.trim()).filter(Boolean)
  return { type: 'serveur', champs: { nom, hote, port, utilisateurs: [...new Set(utilisateurs)] } }
}

export function proposerAutomatisation(
  recu: { nom: string; agent: string; consigne: string; horaire: HoraireAutomatisation },
  projetId: string,
  /** L'équipe sans l'agent des sessions, qui ne travaille sur aucun projet. */
  equipe: Agent[]
): ContenuProposition {
  const designe = designerAgent(recu.agent, equipe)
  if (!designe.agent) throw new Error(designe.erreur)
  const valide = validerSaisie({ ...recu, projetId, agentId: designe.agent.id })
  if (!valide.valide) throw new Error(valide.erreur)
  // Les droits (modifier, aller sur le web) ne se proposent pas : l'utilisateur les coche.
  const { nom, agentId, consigne, horaire } = valide.saisie
  return { type: 'automatisation', champs: { nom, projetId, agentId, consigne, horaire } }
}
