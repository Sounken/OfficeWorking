import type {
  Action,
  Agent,
  AlerteBoucle,
  DemandeAccord,
  Espace,
  EtatAgent,
  Evenement,
  Fil,
  FileDAttente,
  LancementEnCours,
  Message,
  Mission,
  Projet,
  Reglages,
  SituationMiseAJour
} from '@shared/contrat'

/** Ce que l'interface sait du moteur. Tenu à jour par les événements, sans aucune requête. */
export interface EtatMoteur {
  chargement: 'en_cours' | 'pret' | 'erreur'
  /** Échec du chargement initial, en une phrase. */
  erreurChargement: string | null
  equipe: Agent[]
  etats: Record<string, EtatAgent>
  projets: Projet[]
  fils: Fil[]
  espaces: Espace[]
  /** Messages des fils déjà ouverts. Un fil absent n'est pas chargé : ses événements sont
   *  ignorés, puisque `fils.messages` les rendra à son ouverture. */
  messages: Record<string, Message[]>
  /** Échec du chargement des messages d'un fil, en une phrase. */
  erreursMessages: Record<string, string>
  /** Messages envoyés pendant un tour, par fil : seuls les fils qui en ont une y figurent. */
  files: Record<string, FileDAttente>
  missions: Mission[]
  /** Demandes d'accord qui attendent la réponse de l'utilisateur. */
  accords: DemandeAccord[]
  reglages: Reglages
  miseAJour: SituationMiseAJour
  /** Augmente à chaque tour compté : ce qui affiche la consommation la relit quand il change. */
  versionConsommation: number
  /** Augmente à chaque tour ou mission mesuré : la synthèse d'efficacité se relit. */
  versionDurees: number
  /** Augmente quand une automatisation ou un passage change : la page Automatisations relit. */
  versionAutomatisations: number
  /** Dernière alerte de boucle de chaque fil, tant que l'utilisateur ne l'a pas écartée. Gardée
   *  en mémoire seulement : le message de l'application dans le fil reste, lui. */
  alertesBoucle: Record<string, AlerteBoucle>
  /** Ce que « Run » fait tourner, par projet, depuis l'ouverture de la fenêtre. */
  lancements: Record<string, LancementEnCours[]>
}

export const ETAT_INITIAL: EtatMoteur = {
  chargement: 'en_cours',
  erreurChargement: null,
  equipe: [],
  etats: {},
  projets: [],
  fils: [],
  espaces: [],
  messages: {},
  erreursMessages: {},
  files: {},
  missions: [],
  accords: [],
  // Remplacés par les réglages du moteur avant le premier affichage d'un écran.
  reglages: {
    theme: 'systeme',
    nomUtilisateur: '',
    modeAccord: 'automatique',
    budgetToursParDefaut: 0,
    plafondLignesLecture: 0,
    alerteConsommationActive: false,
    alerteConsommationSeuil: 0,
    notificationsActives: false
  },
  miseAJour: { versionActuelle: '', etat: { type: 'inactive' } },
  versionConsommation: 0,
  versionDurees: 0,
  versionAutomatisations: 0,
  alertesBoucle: {},
  lancements: {}
}

export type ActionMoteur =
  | {
      type: 'charge'
      equipe: Agent[]
      etats: Record<string, EtatAgent>
      projets: Projet[]
      fils: Fil[]
      espaces: Espace[]
      files: Record<string, FileDAttente>
      missions: Mission[]
      accords: DemandeAccord[]
      reglages: Reglages
      miseAJour: SituationMiseAJour
    }
  | { type: 'chargement_echoue'; message: string }
  | { type: 'chargement_relance' }
  | { type: 'evenement'; evenement: Evenement }
  | { type: 'projet_ajoute'; projet: Projet }
  | { type: 'projet_retire'; projetId: string }
  | { type: 'fil_enregistre'; fil: Fil }
  | { type: 'fil_retire'; filId: string }
  | { type: 'messages_charges'; filId: string; messages: Message[] }
  | { type: 'messages_en_echec'; filId: string; message: string }
  | { type: 'reglages_enregistres'; reglages: Reglages }
  | { type: 'alerte_boucle_vue'; filId: string }

export function reduireMoteur(etat: EtatMoteur, action: ActionMoteur): EtatMoteur {
  switch (action.type) {
    case 'charge':
      return {
        ...etat,
        chargement: 'pret',
        erreurChargement: null,
        equipe: action.equipe,
        etats: action.etats,
        projets: action.projets,
        fils: action.fils,
        espaces: action.espaces,
        files: action.files,
        missions: action.missions,
        accords: action.accords,
        reglages: action.reglages,
        miseAJour: action.miseAJour
      }
    case 'chargement_echoue':
      return { ...etat, chargement: 'erreur', erreurChargement: action.message }
    case 'chargement_relance':
      return { ...etat, chargement: 'en_cours', erreurChargement: null }
    case 'evenement':
      return appliquerEvenement(etat, action.evenement)
    case 'projet_ajoute':
      return { ...etat, projets: remplacerOuAjouter(etat.projets, action.projet) }
    case 'projet_retire':
      return retirerProjet(etat, action.projetId)
    case 'fil_enregistre':
      return { ...etat, fils: remplacerOuAjouter(etat.fils, action.fil) }
    case 'fil_retire':
      return retirerFil(etat, action.filId)
    case 'messages_charges':
      return {
        ...etat,
        messages: { ...etat.messages, [action.filId]: action.messages },
        erreursMessages: sans(etat.erreursMessages, action.filId)
      }
    case 'messages_en_echec':
      return {
        ...etat,
        erreursMessages: { ...etat.erreursMessages, [action.filId]: action.message }
      }
    case 'reglages_enregistres':
      return { ...etat, reglages: action.reglages }
    case 'alerte_boucle_vue':
      return { ...etat, alertesBoucle: sans(etat.alertesBoucle, action.filId) }
  }
}

function appliquerEvenement(etat: EtatMoteur, evenement: Evenement): EtatMoteur {
  switch (evenement.type) {
    case 'equipe_modifiee':
      return { ...etat, equipe: evenement.equipe }
    case 'etat_agent':
      return { ...etat, etats: { ...etat.etats, [evenement.agentId]: evenement.etat } }
    case 'fil_modifie':
      return { ...etat, fils: remplacerOuAjouter(etat.fils, evenement.fil) }
    case 'espaces_modifies':
      return { ...etat, espaces: evenement.espaces }
    case 'fil_supprime':
      return retirerFil(etat, evenement.filId)
    case 'file_modifiee':
      return {
        ...etat,
        files:
          evenement.file.messages.length === 0
            ? sans(etat.files, evenement.filId)
            : { ...etat.files, [evenement.filId]: evenement.file }
      }
    case 'message_ajoute':
      return modifierMessages(etat, evenement.message.filId, (messages) =>
        remplacerOuAjouter(messages, evenement.message)
      )
    case 'message_texte':
      return modifierMessage(etat, evenement.filId, evenement.messageId, (message) => ({
        ...message,
        texte: message.texte + evenement.ajout
      }))
    case 'message_action':
      return modifierMessage(etat, evenement.filId, evenement.messageId, (message) => ({
        ...message,
        actions: remplacerOuAjouter<Action>(message.actions, evenement.action)
      }))
    case 'message_retire':
      return modifierMessages(etat, evenement.filId, (messages) =>
        messages.filter((message) => message.id !== evenement.messageId)
      )
    case 'message_questionnaire':
      return modifierMessage(etat, evenement.filId, evenement.messageId, (message) => ({
        ...message,
        questionnaire: evenement.questionnaire
      }))
    case 'message_propositions':
      return modifierMessage(etat, evenement.filId, evenement.messageId, (message) => ({
        ...message,
        propositions: evenement.propositions
      }))
    case 'message_termine':
      // Le texte final fait foi : il remplace ce que les ajouts successifs ont construit.
      return modifierMessage(etat, evenement.filId, evenement.messageId, (message) => ({
        ...message,
        etat: evenement.etat,
        texte: evenement.texte,
        coutUsd: evenement.coutUsd,
        ...(evenement.duree ? { duree: evenement.duree } : {})
      }))
    case 'mission_modifiee':
      return { ...etat, missions: remplacerOuAjouter(etat.missions, evenement.mission) }
    case 'boucle_detectee': {
      // Sans fil, rien où la montrer. Une nouvelle alerte du même fil remplace la précédente.
      const { filId } = evenement.alerte
      if (!filId) return etat
      return { ...etat, alertesBoucle: { ...etat.alertesBoucle, [filId]: evenement.alerte } }
    }
    case 'accord_demande':
      return { ...etat, accords: remplacerOuAjouter(etat.accords, evenement.demande) }
    case 'accord_resolu':
      return { ...etat, accords: etat.accords.filter((d) => d.id !== evenement.demandeId) }
    case 'consommation_modifiee':
      return { ...etat, versionConsommation: etat.versionConsommation + 1 }
    case 'durees_modifiees':
      return { ...etat, versionDurees: etat.versionDurees + 1 }
    case 'automatisations_modifiees':
      return { ...etat, versionAutomatisations: etat.versionAutomatisations + 1 }
    case 'mise_a_jour_modifiee':
      return { ...etat, miseAJour: evenement.situation }
    case 'lancement_modifie': {
      const { projetId, enCours } = evenement.etat
      return { ...etat, lancements: { ...etat.lancements, [projetId]: enCours } }
    }
    // Lus par les composants concernés ; l'état rendu tel quel ne fait rien redessiner.
    case 'terminal_sortie':
    case 'terminal_termine':
    case 'terminaux_distants_modifies':
    case 'vue_web_modifiee':
    case 'vue_web_a_montrer':
      return etat
  }
}

function remplacerOuAjouter<T extends { id: string }>(liste: T[], element: T): T[] {
  const index = liste.findIndex((existant) => existant.id === element.id)
  if (index === -1) return [...liste, element]
  return liste.map((existant, i) => (i === index ? element : existant))
}

function modifierMessages(
  etat: EtatMoteur,
  filId: string,
  modifier: (messages: Message[]) => Message[]
): EtatMoteur {
  const messages = etat.messages[filId]
  if (!messages) return etat
  return { ...etat, messages: { ...etat.messages, [filId]: modifier(messages) } }
}

function modifierMessage(
  etat: EtatMoteur,
  filId: string,
  messageId: string,
  modifier: (message: Message) => Message
): EtatMoteur {
  const messages = etat.messages[filId]
  if (!messages?.some((message) => message.id === messageId)) return etat
  return modifierMessages(etat, filId, (liste) =>
    liste.map((message) => (message.id === messageId ? modifier(message) : message))
  )
}

function retirerFil(etat: EtatMoteur, filId: string): EtatMoteur {
  return {
    ...etat,
    fils: etat.fils.filter((fil) => fil.id !== filId),
    messages: sans(etat.messages, filId),
    files: sans(etat.files, filId),
    alertesBoucle: sans(etat.alertesBoucle, filId)
  }
}

function sans<T>(dictionnaire: Record<string, T>, cle: string): Record<string, T> {
  const copie = { ...dictionnaire }
  delete copie[cle]
  return copie
}

function retirerProjet(etat: EtatMoteur, projetId: string): EtatMoteur {
  const filsRetires = etat.fils.filter((fil) => fil.projetId === projetId).map((fil) => fil.id)
  return filsRetires.reduce(retirerFil, {
    ...etat,
    projets: etat.projets.filter((projet) => projet.id !== projetId)
  })
}
