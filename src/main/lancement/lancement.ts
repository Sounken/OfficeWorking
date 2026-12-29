import { existsSync, readFileSync, readdirSync } from 'fs'
import { isAbsolute, join, relative, resolve } from 'path'
import {
  COMMANDES_LANCEMENT_MAX,
  COMMANDE_LANCEMENT_MAX,
  type Api,
  type CommandeLancement,
  type EtatLancement,
  type LancementEnCours,
  type LancementTermine,
  type Projet
} from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { projetParId } from '../projets/registre'
import { COLONNES_PAR_DEFAUT, LIGNES_PAR_DEFAUT } from '../terminal/regles'
import { lancerTerminal, oublierTerminal, serviceTerminal } from '../terminal/terminal'
import { adresseAnnoncee, commandesTrouvees, type DossierLu } from './detection'

// Le bouton « Run » : lance le projet sur ce poste, chaque commande dans son terminal. Même
// confiance que le terminal de l'utilisateur (`terminal.ts`) : c'est lui qui clique et qui garde
// les commandes. Un agent en propose, il ne les enregistre ni ne les lance.

/** Jusqu'où chercher : `src/Api`, `apps/web`. Plus loin, l'utilisateur écrit la commande. */
const PROFONDEUR_MAX = 2
const DOSSIERS_IGNORES = new Set(['node_modules', 'bin', 'obj', 'dist', 'out', 'build', 'coverage'])
/** L'adresse est dite au début : inutile de garder toute la sortie d'un serveur. */
const SORTIE_ECOUTEE_MAX = 64 * 1024

type Choix = Record<string, CommandeLancement[]>

/** Ce qui tourne, par projet. Rien n'en est gardé : les terminaux meurent avec l'application. */
const enCours = new Map<string, LancementEnCours[]>()
/** Les commandes qui se sont arrêtées seules, par projet : leur onglet dit pourquoi. */
const terminees = new Map<string, LancementTermine[]>()

function fichierChoix(): string {
  return cheminDonnees('lancements.json')
}

function projetExistant(projetId: unknown): Projet {
  const projet = typeof projetId === 'string' ? projetParId(projetId) : undefined
  if (!projet) throw new Error('Projet inconnu.')
  return projet
}

function lireDossier(racine: string, dossier: string, noms: readonly string[]): DossierLu {
  const lire = (nom: string): string => readFileSync(join(dossier, nom), 'utf8')
  return {
    dossier: relative(racine, dossier).replace(/\\/g, '/'),
    paquet: noms.includes('package.json') ? lire('package.json') : null,
    projetsDotnet: noms
      .filter((nom) => /\.csproj$/i.test(nom))
      .map((nom) => ({ nom, contenu: lire(nom) })),
    gestionnaire: noms.includes('pnpm-lock.yaml')
      ? 'pnpm'
      : noms.includes('yarn.lock')
        ? 'yarn'
        : 'npm'
  }
}

function lireDossiers(racine: string, dossier = racine, profondeur = 0): DossierLu[] {
  try {
    const entrees = readdirSync(dossier, { withFileTypes: true })
    const aVisiter =
      profondeur === PROFONDEUR_MAX
        ? []
        : entrees.filter(
            (entree) =>
              entree.isDirectory() &&
              !entree.name.startsWith('.') &&
              !DOSSIERS_IGNORES.has(entree.name.toLowerCase())
          )
    const noms = entrees.filter((entree) => entree.isFile()).map(({ name }) => name)
    return [
      lireDossier(racine, dossier, noms),
      ...aVisiter.flatMap(({ name }) => lireDossiers(racine, join(dossier, name), profondeur + 1))
    ]
  } catch (erreur) {
    // Un dossier interdit ou disparu n'empêche pas de lancer le reste.
    console.error('Dossier illisible pour le lancement', erreur)
    return []
  }
}

/** Un lancement à la racine vaut pour tout le projet : ses sous-dossiers en sont des parties. */
function trouver(projet: Projet): CommandeLancement[] {
  const commandes = commandesTrouvees(projet.nom, lireDossiers(projet.chemin))
  const racine = commandes.filter(({ dossier }) => dossier === '')
  return (racine.length > 0 ? racine : commandes).slice(0, COMMANDES_LANCEMENT_MAX)
}

function etatDe(projet: Projet): EtatLancement {
  const choix = lireJson<Choix>(fichierChoix(), {})[projet.id]
  return {
    projetId: projet.id,
    commandes: choix ?? trouver(projet),
    choisies: choix !== undefined,
    enCours: enCours.get(projet.id) ?? [],
    terminees: terminees.get(projet.id) ?? []
  }
}

function oublierLesTerminees(projetId: string): void {
  for (const { terminalId } of terminees.get(projetId) ?? []) oublierTerminal(terminalId)
  terminees.delete(projetId)
}

function changerEnCours(projet: Projet, suivants: LancementEnCours[]): void {
  if (suivants.length > 0) enCours.set(projet.id, suivants)
  else enCours.delete(projet.id)
  diffuser({ type: 'lancement_modifie', etat: etatDe(projet) })
}

function dossierDuProjet(projet: Projet, dossier: string): string {
  const absolu = resolve(projet.chemin, dossier)
  const ecart = relative(projet.chemin, absolu)
  if (ecart.startsWith('..') || isAbsolute(ecart)) {
    throw new Error(`Le dossier « ${dossier} » n'est pas dans le projet.`)
  }
  return absolu
}

/** Contrôle ce qui vient de la fenêtre ou d'un agent. */
export function validerCommandes(projet: Projet, recues: unknown): CommandeLancement[] {
  if (!Array.isArray(recues)) throw new Error('Les commandes sont illisibles.')
  if (recues.length > COMMANDES_LANCEMENT_MAX) {
    throw new Error(`Un projet se lance par ${COMMANDES_LANCEMENT_MAX} commandes au plus.`)
  }
  const texte = (valeur: unknown): string => (typeof valeur === 'string' ? valeur.trim() : '')
  const commandes = recues.map((recue: Partial<Record<keyof CommandeLancement, unknown>>) => {
    const commande = texte(recue?.commande)
    const nom = texte(recue?.nom) || commande
    if (!commande) throw new Error('Une commande est vide.')
    if (/[\r\n]/.test(commande)) throw new Error(`La commande « ${nom} » tient sur une ligne.`)
    if (commande.length > COMMANDE_LANCEMENT_MAX) {
      throw new Error(`La commande « ${nom} » est trop longue.`)
    }
    const dossier = texte(recue?.dossier).replace(/\\/g, '/')
    if (!existsSync(dossierDuProjet(projet, dossier))) {
      throw new Error(`Le dossier « ${dossier} » n'existe pas dans le projet.`)
    }
    return { nom, dossier, commande }
  })
  if (new Set(commandes.map(({ nom }) => nom)).size < commandes.length) {
    throw new Error('Deux commandes portent le même nom.')
  }
  return commandes
}

async function lancer(
  projet: Projet,
  { nom, dossier, commande }: CommandeLancement,
  filId: string
): Promise<void> {
  let ecoute = ''
  let adresse: string | null = null
  let id: string | null = null
  /** Remet à jour la ligne de cette commande ; `null` la retire. */
  const remplacer = (suivant: LancementEnCours | null): void =>
    changerEnCours(
      projet,
      (enCours.get(projet.id) ?? []).flatMap((actuel) =>
        actuel.terminalId === id ? (suivant ?? []) : actuel
      )
    )
  const windows = process.env['SystemRoot'] ?? 'C:\\Windows'
  const terminal = await lancerTerminal({
    // `cmd`, pas PowerShell : `npm` y est `npm.cmd`, que la politique d'exécution de scripts du
    // poste ne bloque pas, et le terminal s'arrête avec la commande.
    executable: join(windows, 'System32', 'cmd.exe'),
    args: `/d /s /c "${commande}"`,
    dossier: dossierDuProjet(projet, dossier),
    colonnes: COLONNES_PAR_DEFAUT,
    lignes: LIGNES_PAR_DEFAUT,
    surSortie(donnees) {
      if (adresse !== null || ecoute.length > SORTIE_ECOUTEE_MAX) return
      ecoute += donnees
      adresse = adresseAnnoncee(ecoute)
      if (adresse !== null && id !== null) remplacer({ nom, terminalId: id, adresse, filId })
    },
    garderSiFini: true,
    surFin({ code, demandee }) {
      if (id === null) return
      if (!demandee) {
        const finies = terminees.get(projet.id) ?? []
        terminees.set(projet.id, [...finies, { nom, terminalId: id, code }])
      }
      remplacer(null)
    }
  })
  id = terminal.id
  changerEnCours(projet, [
    ...(enCours.get(projet.id) ?? []),
    { nom, terminalId: id, adresse, filId }
  ])
}

export const serviceLancement: Api['lancement'] = {
  async etat(projetId) {
    return etatDe(projetExistant(projetId))
  },

  async choisir(projetId, commandes) {
    const projet = projetExistant(projetId)
    const validees = validerCommandes(projet, commandes)
    const choix = lireJson<Choix>(fichierChoix(), {})
    if (validees.length > 0) choix[projet.id] = validees
    else delete choix[projet.id]
    ecrireJson(fichierChoix(), choix)
    const etat = etatDe(projet)
    diffuser({ type: 'lancement_modifie', etat })
    return etat
  },

  async demarrer(projetId, filId) {
    const projet = projetExistant(projetId)
    if (typeof filId !== 'string') throw new Error('Fil inconnu.')
    const { commandes, enCours: dejaLancees } = etatDe(projet)
    if (commandes.length === 0) {
      throw new Error('Aucune commande de lancement trouvée : écrivez celle du projet.')
    }
    oublierLesTerminees(projet.id)
    for (const commande of commandes) {
      if (!dejaLancees.some(({ nom }) => nom === commande.nom))
        await lancer(projet, commande, filId)
    }
    return etatDe(projet)
  },

  async arreter(projetId) {
    const projet = projetExistant(projetId)
    oublierLesTerminees(projet.id)
    // La liste suit l'arrêt réel de chaque terminal (`surFin`).
    for (const { terminalId } of enCours.get(projet.id) ?? []) {
      await serviceTerminal.fermer(terminalId)
    }
  }
}

/** Le projet quitte l'application : ce qu'il a lancé s'arrête, et ses commandes s'oublient. */
export async function oublierLancement(projetId: string): Promise<void> {
  await serviceLancement.arreter(projetId)
  const { [projetId]: oublie, ...choix } = lireJson<Choix>(fichierChoix(), {})
  if (oublie) ecrireJson(fichierChoix(), choix)
}
