const LONGUEUR_MAX = 90

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur : ''
}

function abreger(valeur: string): string {
  const surUneLigne = valeur.replace(/\s+/g, ' ').trim()
  return surUneLigne.length > LONGUEUR_MAX
    ? `${surUneLigne.slice(0, LONGUEUR_MAX - 1)}…`
    : surUneLigne
}

/** Chemin tel qu'on le lit dans le projet : relatif à son dossier quand il s'y trouve. */
function cheminCourt(chemin: string, dossierProjet: string): string {
  const normaliser = (c: string): string => c.replaceAll('\\', '/')
  const fichier = normaliser(chemin)
  const racine = `${normaliser(dossierProjet).replace(/\/$/, '')}/`
  return fichier.toLowerCase().startsWith(racine.toLowerCase())
    ? fichier.slice(racine.length)
    : fichier
}

/** Dit en une ligne ce qu'un appel d'outil fait, pour le journal d'un message. */
export function resumerAction(
  outil: string,
  entree: Record<string, unknown>,
  dossierProjet: string
): string {
  const chemin = cheminCourt(
    texte(entree['file_path']) || texte(entree['notebook_path']) || texte(entree['path']),
    dossierProjet
  )
  switch (outil) {
    case 'Read':
      return `Lit ${chemin}`
    case 'Write':
      return `Écrit ${chemin}`
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      return `Modifie ${chemin}`
    case 'Bash':
    case 'PowerShell':
      return `Exécute : ${abreger(texte(entree['description']) || texte(entree['command']))}`
    case 'Grep':
      return `Cherche « ${abreger(texte(entree['pattern']))} »`
    case 'Glob':
      return `Liste ${abreger(texte(entree['pattern']))}`
    case 'WebSearch':
      return `Cherche sur le web : ${abreger(texte(entree['query']))}`
    case 'WebFetch':
      return `Lit ${abreger(texte(entree['url']))}`
    case 'TodoWrite':
      return 'Met à jour sa liste de tâches'
    case 'Agent':
    case 'Task':
      return `Délègue : ${abreger(texte(entree['description']))}`
    case 'Skill':
      return `Suit la procédure ${abreger(texte(entree['skill']))}`
    case 'mcp__api__lire':
      return `Lit ${abreger(`${texte(entree['cle'])} : ${texte(entree['chemin'])}`)}`
    case 'mcp__api__envoyer':
      return `Envoie à ${abreger(`${texte(entree['cle'])} : ${texte(entree['methode'])} ${texte(entree['chemin'])}`)}`
    default: {
      // Outil d'un serveur : « mcp__bases__lire » se lit « bases : lire ».
      const [, serveur, nom] = /^mcp__(.+?)__(.+)$/.exec(outil) ?? []
      return serveur && nom
        ? `Utilise ${serveur} : ${nom.replaceAll('_', ' ')}`
        : `Utilise ${outil}`
    }
  }
}

/** Ce que l'agent veut faire, quand il faut le demander à l'utilisateur. */
export function detaillerAction(entree: Record<string, unknown>): string {
  return (
    texte(entree['command']) ||
    texte(entree['file_path']) ||
    texte(entree['notebook_path']) ||
    JSON.stringify(entree)
  )
}
