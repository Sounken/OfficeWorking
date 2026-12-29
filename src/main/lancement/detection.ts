import type { CommandeLancement } from '@shared/contrat'

// Ce qui lance un projet, d'après ses fichiers. Fonctions pures ; la lecture du disque est dans
// `lancement.ts`.

/** Un dossier du projet et ce qu'il contient d'utile ici. */
export interface DossierLu {
  /** Relatif au projet, avec des `/` ; vide : le projet lui-même. */
  dossier: string
  /** Le contenu de `package.json`, s'il y en a un. */
  paquet: string | null
  /** Les fichiers `.csproj` du dossier : leur nom et leur contenu. */
  projetsDotnet: { nom: string; contenu: string }[]
  /** Le gestionnaire de paquets que dit le fichier de verrou. */
  gestionnaire: 'npm' | 'pnpm' | 'yarn'
}

/** Par ordre de préférence : le script qui lance en développement, avec rechargement. */
const SCRIPTS = ['dev', 'start:dev', 'start', 'serve']

function scriptDeLancement(paquet: string): string | null {
  try {
    const lu = JSON.parse(paquet) as { scripts?: unknown }
    if (typeof lu.scripts !== 'object' || lu.scripts === null) return null
    const scripts = lu.scripts as Record<string, unknown>
    return SCRIPTS.find((nom) => typeof scripts[nom] === 'string') ?? null
  } catch {
    // Un `package.json` abîmé n'empêche pas de lancer le reste du projet.
    return null
  }
}

/** Seul un projet web .NET se lance pour être vu : une bibliothèque ou des tests n'ont rien à servir. */
const SDK_WEB = /<Project\s[^>]*Sdk\s*=\s*"Microsoft\.NET\.Sdk\.Web"/i

export function commandesTrouvees(
  nomDuProjet: string,
  dossiers: readonly DossierLu[]
): CommandeLancement[] {
  const trouvees = dossiers.flatMap(({ dossier, paquet, projetsDotnet, gestionnaire }) => {
    const nom = dossier.split('/').at(-1) || nomDuProjet
    const script = paquet === null ? null : scriptDeLancement(paquet)
    const dotnet = projetsDotnet.filter(({ contenu }) => SDK_WEB.test(contenu))
    return [
      // `dotnet watch` recharge l'API après une modification, comme le script `dev` d'une interface.
      ...dotnet.map((projet) => ({
        nom: projet.nom.replace(/\.csproj$/i, ''),
        dossier,
        commande: `dotnet watch run --project "${projet.nom}"`
      })),
      ...(script ? [{ nom, dossier, commande: `${gestionnaire} run ${script}` }] : [])
    ]
  })
  return nomsUniques(trouvees)
}

/** Run reconnaît une commande à son nom : `apps/web` et `packages/web` ne s'appellent pas
 *  « web » toutes les deux. */
function nomsUniques(commandes: readonly CommandeLancement[]): CommandeLancement[] {
  const seuls = commandes.map((commande) => {
    const partage = commandes.filter(({ nom }) => nom === commande.nom).length > 1
    return partage && commande.dossier ? { ...commande, nom: commande.dossier } : commande
  })
  const pris = new Set<string>()
  return seuls.map((commande) => {
    let { nom } = commande
    for (let rang = 2; pris.has(nom); rang++) nom = `${commande.nom} (${rang})`
    pris.add(nom)
    return { ...commande, nom }
  })
}

// Une séquence de contrôle peut couper l'adresse : Vite met le port en gras.
// eslint-disable-next-line no-control-regex
const SEQUENCES = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\))/g
/** Le terminal de Windows passe à la ligne en déplaçant le curseur, sans écrire de fin de ligne. */
// eslint-disable-next-line no-control-regex
const DEPLACEMENTS = /\u001b\[\d*(?:;\d*)?H/g
const ADRESSE =
  /\bhttps?:\/\/(?:localhost|127\.0\.0\.1|\[::1?\]|0\.0\.0\.0)(?::\d{1,5})?(?![\w.:-])(?:\/[^\s"'<>)\]]*)?/i

/** La première adresse locale qu'annonce une sortie de terminal, prête à ouvrir ; `null` sinon.
 *  Seules les lignes finies sont lues : le port peut arriver après le reste de l'adresse. */
export function adresseAnnoncee(sortie: string): string | null {
  const texte = sortie.replace(DEPLACEMENTS, '\n').replace(SEQUENCES, '')
  const lignes = texte.slice(0, texte.lastIndexOf('\n') + 1)
  const trouvee = ADRESSE.exec(lignes.replace(/[.,;]+(?=\s)/g, ''))?.[0]
  // « Toutes les interfaces » se visite par localhost.
  return trouvee?.replace(/\/\/(?:0\.0\.0\.0|\[::\])/, '//localhost') ?? null
}
