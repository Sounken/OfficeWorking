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
import { defautDeLecture, verifierAdresse, verifierCommande } from '../serveurs/saisie'

// Contrôle de ce qu'un agent propose, avant que l'utilisateur le voie : il corrige aussitôt ce que
// le formulaire refuserait. Chaque refus est une erreur en une phrase, pour l'agent.
// Un agent peut suivre une page piégée : ce que l'utilisateur valide est ce qu'il lit.

type Propose<T extends ContenuProposition['type']> = Extract<ContenuProposition, { type: T }>

const NOM_COMMANDE_MAX = 40

/** Les espaces insécables du français deviennent des espaces ; le reste de ce qui ne se voit pas est
 *  refusé. */
function lisible(valeur: string, quoi: string): string {
  const texte = valeur.replace(/[\u00a0\u202f]/g, ' ').trim()
  const defaut = defautDeLecture(texte)
  if (defaut) throw new Error(`${quoi} ${defaut}`)
  return texte
}

/** Une lettre d'un autre alphabet ressemble à la nôtre : l'adresse mènerait ailleurs que là où
 *  l'utilisateur la lit, avec son mot de passe. */
function adresseLisible(valeur: string): string {
  const adresse = valeur.trim()
  if (!/^[\x21-\x7e]+$/.test(adresse)) {
    throw new Error("L'adresse du serveur s'écrit sans espace, accent ni autre alphabet.")
  }
  return adresse
}

function texteRequis(valeur: string, quoi: string): string {
  const propre = lisible(valeur.replace(/\s+/g, ' '), quoi)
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

/** Se décide sur le texte seul : consulter un chemin réseau suffirait à y envoyer l'identité
 *  Windows. */
export function verifierCheminLocal(chemin: string): void {
  if (/^\s*[\\/]{2}/.test(chemin)) {
    throw new Error("Un dossier du réseau ne se propose pas : l'utilisateur l'importe lui-même.")
  }
  if (!isAbsolute(chemin)) throw new Error('Donne le chemin complet du dossier.')
}

/** `chemin` et `dossierPersonnel` : résolus, un lien ou un nom court cacherait le vrai dossier.
 *  `dossierPersonnel` : le profil Windows. Un projet qui le contient ouvrirait tout le poste à
 *  l'agent des sessions. */
export function proposerProjet(chemin: string, dossierPersonnel: string): Propose<'projet'> {
  verifierCheminLocal(chemin)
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
): Propose<'lancement'> {
  if (commandes.length === 0) throw new Error('Propose au moins une commande.')
  for (const { nom, dossier, commande } of commandes) {
    if (nom.length > NOM_COMMANDE_MAX) {
      throw new Error(`Le nom d'une commande tient en ${NOM_COMMANDE_MAX} caractères.`)
    }
    verifierCommande(`${nom} ${dossier} ${commande}`)
  }
  return { type: 'lancement', projetId, commandes }
}

export function proposerConnexion(
  recu: { nom: string; serveur: string; base?: string; utilisateur?: string },
  nomsPris: readonly string[]
): Propose<'connexion'> {
  const nom = texteRequis(recu.nom, 'Le nom de la connexion')
  refuserNomPris(nom, nomsPris, 'Une connexion')
  const serveur = adresseLisible(recu.serveur)
  if (analyserAdresseServeur(serveur) === null) {
    throw new Error("L'adresse du serveur s'écrit hote, hote\\instance ou hote,port.")
  }
  return {
    type: 'connexion',
    champs: {
      nom,
      serveur,
      base: lisible(recu.base ?? '', 'Le nom de la base') || null,
      utilisateur: lisible(recu.utilisateur ?? '', 'Le compte')
    }
  }
}

export function proposerServeur(
  recu: { nom: string; hote: string; port?: number; utilisateurs?: string[] },
  nomsPris: readonly string[]
): Propose<'serveur'> {
  const nom = texteRequis(recu.nom, 'Le nom du serveur')
  refuserNomPris(nom, nomsPris, 'Un serveur')
  const hote = adresseLisible(recu.hote)
  const port = recu.port ?? 22
  verifierAdresse(hote, port)
  const utilisateurs = (recu.utilisateurs ?? [])
    .map((compte) => lisible(compte, 'Un compte'))
    .filter(Boolean)
  return { type: 'serveur', champs: { nom, hote, port, utilisateurs: [...new Set(utilisateurs)] } }
}

export function proposerAutomatisation(
  recu: { nom: string; agent: string; consigne: string; horaire: HoraireAutomatisation },
  projetId: string,
  /** L'équipe sans l'agent des sessions, qui ne travaille sur aucun projet. */
  equipe: Agent[]
): Propose<'automatisation'> {
  const designe = designerAgent(recu.agent, equipe)
  if (!designe.agent) throw new Error(designe.erreur)
  const valide = validerSaisie({
    ...recu,
    nom: texteRequis(recu.nom, "Le nom de l'automatisation"),
    consigne: lisible(recu.consigne, 'La demande'),
    projetId,
    agentId: designe.agent.id
  })
  if (!valide.valide) throw new Error(valide.erreur)
  // Les droits (modifier, aller sur le web) ne se proposent pas : l'utilisateur les coche.
  const { nom, agentId, consigne, horaire } = valide.saisie
  return { type: 'automatisation', champs: { nom, projetId, agentId, consigne, horaire } }
}
