import type { PointPoste, VerificationPoste } from '@shared/contrat'

/** Ce que l'application relève du poste, sans lire aucun secret : la connexion n'est vue que
 *  par la présence d'un fichier ou d'une variable, jamais par son contenu. */
export interface ConstatsPoste {
  /** Version rendue par `claude --version` ; `null` si la commande est introuvable. */
  versionClaudeCode: string | null
  versionMoteur: string | null
  /** `cle_api` l'emporte : Claude Code s'en sert avant le compte. */
  connexion: 'cle_api' | 'jeton' | 'compte' | 'aucune'
  /** `~/.claude/CLAUDE.md` présent et non vide. */
  consignesPersonnelles: boolean
  /** Extensions activées qui déclarent des contrôles (hooks), par nom. */
  extensionsAControles: string[]
  /** Des contrôles (hooks) écrits directement dans les réglages de Claude Code. */
  controlesDansReglages: boolean
  /** Le fichier de réglages de Claude Code existe mais ne se lit pas. */
  reglagesIllisibles: boolean
}

function installation(c: ConstatsPoste): PointPoste {
  if (c.versionClaudeCode !== null) {
    return {
      sujet: 'installation',
      niveau: 'ok',
      titre: 'Claude Code est installé',
      message: `Version ${c.versionClaudeCode}.`
    }
  }
  return {
    sujet: 'installation',
    niveau: 'attention',
    titre: "Claude Code n'est pas installé",
    message:
      "L'application a son propre moteur, mais Claude Code sert à vous connecter à votre compte et à régler vos règles personnelles. Installez-le en suivant la page d'installation de Claude Code."
  }
}

function connexion(c: ConstatsPoste): PointPoste {
  switch (c.connexion) {
    case 'compte':
      return {
        sujet: 'connexion',
        niveau: 'ok',
        titre: 'Connecté à votre compte Claude',
        message:
          'Une connexion est enregistrée sur ce poste. Si les agents ne répondent pas, elle a peut-être expiré : tapez « claude » dans un terminal, puis « /login ».'
      }
    case 'jeton':
      return {
        sujet: 'connexion',
        niveau: 'ok',
        titre: 'Connecté par un jeton',
        message:
          "Un jeton de connexion est fourni par une variable d'environnement du poste (CLAUDE_CODE_OAUTH_TOKEN)."
      }
    case 'cle_api':
      return {
        sujet: 'connexion',
        niveau: 'attention',
        titre: "Connecté par une clé d'API",
        message:
          "Les agents seront facturés à l'usage, hors de votre abonnement Claude. Si ce n'est pas voulu, faites retirer la variable ANTHROPIC_API_KEY de ce poste et connectez-vous avec votre compte."
      }
    case 'aucune':
      return {
        sujet: 'connexion',
        niveau: 'bloquant',
        titre: 'Pas connecté à Claude',
        message:
          c.versionClaudeCode === null
            ? "Les agents ne peuvent pas travailler. Installez d'abord Claude Code, puis tapez « claude » dans un terminal et suivez les étapes de connexion avec votre compte."
            : 'Les agents ne peuvent pas travailler. Tapez « claude » dans un terminal et suivez les étapes de connexion avec votre compte.'
      }
  }
}

function consignes(c: ConstatsPoste): PointPoste {
  if (c.consignesPersonnelles) {
    return {
      sujet: 'consignes',
      niveau: 'ok',
      titre: 'Vos règles personnelles sont en place',
      message:
        'Le fichier de consignes de Claude Code de votre dossier personnel (.claude\\CLAUDE.md) est donné aux agents à chaque séance.'
    }
  }
  return {
    sujet: 'consignes',
    niveau: 'attention',
    titre: 'Pas de règles personnelles',
    message:
      "Les agents suivent les consignes de l'application et celles de chaque projet. Si votre organisation fournit un fichier de règles pour Claude Code, placez-le dans votre dossier personnel, sous .claude\\CLAUDE.md."
  }
}

function controles(c: ConstatsPoste): PointPoste {
  if (c.reglagesIllisibles) {
    return {
      sujet: 'hooks',
      niveau: 'attention',
      titre: 'Réglages de Claude Code illisibles',
      message:
        "Le fichier .claude\\settings.json de votre dossier personnel n'a pas pu être lu : les contrôles qu'il prévoit ne s'appliquent peut-être pas. Faites-le vérifier."
    }
  }
  const sources = [
    ...c.extensionsAControles,
    ...(c.controlesDansReglages ? ['vos réglages de Claude Code'] : [])
  ]
  if (sources.length > 0) {
    return {
      sujet: 'hooks',
      niveau: 'ok',
      titre: 'Contrôles automatiques actifs',
      message: `Les commandes des agents sont vérifiées par : ${sources.join(', ')}.`
    }
  }
  return {
    sujet: 'hooks',
    niveau: 'attention',
    titre: 'Aucun contrôle automatique du poste',
    message:
      "L'application applique ses propres garde-fous (secrets envoyés par Git, bases protégées), mais aucune extension de Claude Code n'ajoute les contrôles propres à votre organisation. Si elle en fournit, faites-les installer."
  }
}

export function diagnostiquerPoste(constats: ConstatsPoste): VerificationPoste {
  const points = [
    installation(constats),
    connexion(constats),
    consignes(constats),
    controles(constats)
  ]
  return {
    pret: points.every((point) => point.niveau !== 'bloquant'),
    versionClaudeCode: constats.versionClaudeCode,
    versionMoteur: constats.versionMoteur,
    points
  }
}

/** Extrait le numéro de version de la sortie de `claude --version` (« 2.1.3 (Claude Code) »). */
export function lireVersion(sortie: string): string | null {
  return /\b(\d+\.\d+\.\d+(?:[-+][\w.]+)?)\b/.exec(sortie)?.[1] ?? null
}

function objet(valeur: unknown): Record<string, unknown> | null {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
    ? (valeur as Record<string, unknown>)
    : null
}

/** Vrai si les réglages déclarent au moins un contrôle (`hooks` avec un événement non vide). */
export function reglagesOntDesControles(reglages: unknown): boolean {
  const hooks = objet(objet(reglages)?.hooks)
  if (!hooks) return false
  return Object.values(hooks).some((regles) => Array.isArray(regles) && regles.length > 0)
}

/** Extensions activées dans les réglages (`enabledPlugins`) dont un dossier d'installation
 *  (`installed_plugins.json`, ancien ou nouveau format) déclare des contrôles. Seule une
 *  activation explicite compte : mieux vaut signaler un manque qu'annoncer un contrôle absent. */
export function extensionsAControles(
  installees: unknown,
  reglages: unknown,
  aDesControles: (dossierExtension: string) => boolean
): string[] {
  const activees = objet(objet(reglages)?.enabledPlugins) ?? {}
  const parNom = objet(objet(installees)?.plugins) ?? {}
  const trouvees: string[] = []
  for (const [nom, entrees] of Object.entries(parNom)) {
    if (activees[nom] !== true) continue
    const dossiers = (Array.isArray(entrees) ? entrees : [entrees])
      .map((entree) => objet(entree)?.installPath)
      .filter((dossier): dossier is string => typeof dossier === 'string' && dossier !== '')
    if (dossiers.some(aDesControles)) trouvees.push(nom.split('@')[0])
  }
  return trouvees.sort((a, b) => a.localeCompare(b, 'fr'))
}
