// Les services dont l'application sait présenter la clé. Lu par le moteur et par la fenêtre.

export type ServiceApi = 'planka' | 'gitea' | 'ovh' | 'discord' | 'discord_webhook' | 'autre'

export interface DefinitionService {
  libelle: string
  /** Adresse imposée ; `null` : l'utilisateur la saisit. */
  adresse: string | null
  exemple: string
  secrets: readonly { nom: string; libelle: string }[]
  aide: string
  /** Une lecture sans effet, pour essayer la clé ; `null` : aucune n'est connue. */
  essai: string | null
  /** Ce que l'agent doit savoir des chemins. */
  chemins: string
}

export const SERVICES_API: Record<ServiceApi, DefinitionService> = {
  planka: {
    libelle: 'Planka',
    adresse: null,
    exemple: 'https://planka.exemple.fr',
    secrets: [{ nom: 'cle', libelle: 'Clé API' }],
    aide: 'Clé d’un compte Planka, à partir de la version 2.',
    essai: '/api/users/me',
    chemins: 'chemins en /api/…'
  },
  gitea: {
    libelle: 'Gitea',
    adresse: null,
    exemple: 'https://gitea.exemple.fr',
    secrets: [{ nom: 'cle', libelle: 'Jeton' }],
    aide: 'Pour les agents. Le jeton des PR de l’onglet Changes se règle dans Dépôts Git.',
    essai: '/api/v1/user',
    chemins: 'chemins en /api/v1/…'
  },
  ovh: {
    libelle: 'OVH',
    adresse: 'https://eu.api.ovh.com',
    exemple: '',
    secrets: [
      { nom: 'application', libelle: 'Application Key' },
      { nom: 'secret', libelle: 'Application Secret' },
      { nom: 'consommateur', libelle: 'Consumer Key' }
    ],
    aide: 'Les trois clés données ensemble par OVH. Leurs droits se choisissent chez OVH : la lecture seule (GET) suffit souvent.',
    essai: '/v1/auth/currentCredential',
    chemins: 'chemins en /v1/… ou /v2/…'
  },
  discord: {
    libelle: 'Discord (bot)',
    adresse: 'https://discord.com',
    exemple: '',
    secrets: [{ nom: 'cle', libelle: 'Jeton du bot' }],
    aide: 'Le jeton d’un bot, pour lire et écrire là où il est invité.',
    essai: '/api/v10/users/@me',
    chemins: 'chemins en /api/v10/…'
  },
  discord_webhook: {
    libelle: 'Discord (webhook)',
    adresse: 'https://discord.com',
    exemple: '',
    secrets: [{ nom: 'cle', libelle: 'Adresse du webhook' }],
    aide: 'Pour envoyer des messages dans un salon. L’adresse contient la clé : elle est chiffrée en entier.',
    essai: '',
    chemins:
      'chemin vide pour envoyer un message ({ "content": "…" }), l’adresse du webhook est déjà la bonne'
  },
  autre: {
    libelle: 'Autre',
    adresse: null,
    exemple: 'https://api.exemple.fr',
    secrets: [{ nom: 'cle', libelle: 'Clé' }],
    aide: '',
    essai: null,
    chemins: 'chemins selon la documentation du service'
  }
}

export const ENTETE_PAR_DEFAUT = 'Authorization: Bearer'
