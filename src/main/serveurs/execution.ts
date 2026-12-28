import type { CommandeServeur, CompteServeur, Serveur } from '@shared/contrat'
import { demanderAccordToujours, type ContexteAccord } from '../accords/accords'
import { dechiffrerMotDePasse, trouverServeurParNom } from './coffre'
import { ErreurServeur } from './erreurs'
import { journalDesCommandes } from './journal'
import { verifierCommande } from './saisie'
import { executerSurServeur, type ResultatCommande } from './ssh'

export interface DemandeCommande {
  serveur: string
  /** Nom du compte ; `null` : le seul compte du serveur. */
  compte: string | null
  commande: string
  /** Pourquoi, en une phrase : l'utilisateur la lit au-dessus de la commande. */
  raison: string
  delaiMs: number
}

/** Seul chemin d'un agent vers un serveur : l'utilisateur lit la commande exacte et l'accorde, à
 *  chaque fois, quel que soit le mode d'accord réglé. */
export async function executerPourAgent(
  contexte: ContexteAccord,
  demande: DemandeCommande,
  signal: AbortSignal
): Promise<ResultatCommande> {
  const { commande } = demande
  verifierCommande(commande)
  const cible = ciblePrete(demande)
  const { serveur, compte } = cible

  const noter = (issue: CommandeServeur['issue'], codeRetour: number | null): void =>
    journalDesCommandes.ajouter({
      date: new Date().toISOString(),
      agentId: contexte.agentId,
      serveur: serveur.nom,
      compte: compte.utilisateur,
      commande,
      issue,
      codeRetour
    })

  const reponse = await demanderAccordToujours(
    contexte,
    {
      motif: 'serveur',
      resume: `Sur « ${serveur.nom} », compte ${compte.utilisateur} : ${enUneLigne(demande.raison)}`,
      detail: commande
    },
    signal
  )
  // Un appel annulé pendant l'attente vaut refus, mais personne n'a refusé : le journal le dit.
  if (signal.aborted) {
    noter('sans_reponse', null)
    throw new ErreurServeur("La demande d'accord est restée sans réponse : rien n'a été lancé.")
  }
  if (reponse === 'refuser') {
    noter('refusee', null)
    throw new ErreurServeur(
      "L'utilisateur a refusé cette commande. Ne la tente par aucun autre moyen : continue sans elle, ou dis ce qui reste bloqué."
    )
  }

  // L'accord valait pour ce serveur-là : il a pu être modifié ou retiré pendant l'attente.
  if (!memeCible(cible, ciblePrete(demande))) {
    throw new ErreurServeur(
      `Le serveur « ${serveur.nom} » a été modifié pendant l'attente de l'accord : demande de nouveau.`
    )
  }

  let resultat: ResultatCommande
  try {
    const motDePasse = dechiffrerMotDePasse(serveur.id, compte.id)
    resultat = await executerSurServeur(
      serveur,
      { utilisateur: compte.utilisateur, motDePasse },
      commande,
      { delaiMs: demande.delaiMs, signal }
    )
  } catch (erreur) {
    noter('echec', null)
    throw erreur
  }
  try {
    noter(resultat.arret === null ? 'terminee' : 'interrompue', resultat.codeRetour)
  } catch (erreur) {
    // La commande a tourné : taire son résultat pousserait l'agent à la relancer.
    console.error('Commande non inscrite au journal', erreur)
  }
  return resultat
}

interface Cible {
  serveur: Serveur
  compte: CompteServeur
}

function ciblePrete({ serveur: nom, compte: utilisateur }: DemandeCommande): Cible {
  const serveur = trouverServeurParNom(nom)
  if (serveur === null) {
    throw new ErreurServeur(
      `Le serveur « ${nom} » n'existe pas : lister_serveurs donne les noms admis.`
    )
  }
  if (serveur.empreinte === null) {
    throw new ErreurServeur(
      `L'identité du serveur « ${serveur.nom} » n'a pas encore été reconnue : l'utilisateur doit le tester dans la page Serveurs.`
    )
  }
  const compte =
    utilisateur === null && serveur.comptes.length === 1
      ? serveur.comptes[0]
      : serveur.comptes.find((c) => c.utilisateur === utilisateur)
  if (compte === undefined) {
    const noms = serveur.comptes.map((c) => c.utilisateur).join(', ')
    throw new ErreurServeur(
      `Précise le compte du serveur « ${serveur.nom} » : ${noms}. Prends le moins puissant qui suffit.`
    )
  }
  return { serveur, compte }
}

function memeCible(a: Cible, b: Cible): boolean {
  return (
    a.serveur.id === b.serveur.id &&
    a.serveur.hote === b.serveur.hote &&
    a.serveur.port === b.serveur.port &&
    a.serveur.empreinte === b.serveur.empreinte &&
    a.compte.id === b.compte.id
  )
}

/** La raison est écrite par l'agent : elle ne doit pas pouvoir imiter une seconde commande. */
function enUneLigne(texte: string): string {
  return texte.replace(/[\s\p{C}]+/gu, ' ').trim()
}
