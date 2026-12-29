import { randomUUID } from 'crypto'
import { statSync } from 'fs'
import {
  TERMINAUX_OUVERTS_MAX,
  type Api,
  type TerminalOuvert,
  type TerminalRejoint
} from '@shared/contrat'
import { copiesDeTravailDu } from '../missions/fichiers-touches-acces'
import { diffuser } from '../noyau/diffusion'
import { projetParId } from '../projets/registre'
import {
  ARGUMENTS_POWERSHELL,
  dossierDeDepart,
  environnementDuTerminal,
  executablePowerShell,
  tailleDuTerminal,
  verifierEcriture
} from './regles'

// Les terminaux de l'utilisateur, dans la fenêtre : PowerShell, bouton « Run », et sessions sur un
// serveur (`serveurs/terminal-distant.ts`). Ils ne sont jamais offerts aux agents : rien dans `seance/` (outils, serveurs MCP) n'y mène, et cela doit rester ainsi.
//
// Risque accepté : la fenêtre écrit ce qu'elle veut dans le terminal. Une fenêtre compromise
// (script injecté dans l'interface) pourrait donc lancer des commandes avec les droits de
// l'utilisateur, ce qu'elle ne pouvait pas faire avant ce domaine. La surface reste minimale :
// exécutable et arguments figés ici, dossier de départ choisi par le moteur (projet ou copie de
// travail connue de Git), identifiants tirés au hasard (on ne vise pas un terminal qu'on n'a
// pas ouvert), nombre de terminaux borné. La vraie frontière reste la fenêtre elle-même :
// isolation du contexte, bac à sable, aucun contenu distant, Markdown des agents sans HTML brut.

/** Ce qui tourne derrière un terminal : un programme de ce poste, ou une session sur un serveur
 *  (`serveurs/terminal-distant.ts`). */
export interface Processus {
  surSortie(ecouteur: (donnees: string) => void): void
  /** Plusieurs écouteurs possibles : chacun est prévenu une fois. */
  surFin(ecouteur: (code: number) => void): void
  ecrire(donnees: string): void
  redimensionner(colonnes: number, lignes: number): void
  arreter(): void
}

interface TerminalVivant {
  processus: Processus
  dossier: string
  /** Les derniers caractères affichés, pour qui rejoint le terminal en route (`rejoindre`). */
  memoire: string
  /** Sortie pas encore envoyée : regroupée sur quelques millisecondes pour ne pas envoyer un
   *  message par caractère. */
  tampon: string
  minuteur: NodeJS.Timeout | null
  /** L'utilisateur l'a fermé : sa fin n'est pas un échec à montrer. */
  ferme: boolean
}

/** Comment un terminal a fini ; `demandee` : fermé par l'utilisateur ou avec la fenêtre. */
export interface FinTerminal {
  code: number
  demandee: boolean
}

const DELAI_REGROUPEMENT_MS = 8
const TAMPON_MAX = 64 * 1024
const MEMOIRE_MAX = 200 * 1024

const terminaux = new Map<string, TerminalVivant>()
/** Ceux qui se sont arrêtés seuls et dont l'affichage se lit encore (`garderSiFini`). */
const termines = new Map<string, TerminalRejoint>()

function envoyerSortie(id: string, terminal: TerminalVivant): void {
  if (terminal.minuteur) clearTimeout(terminal.minuteur)
  terminal.minuteur = null
  if (!terminal.tampon) return
  const donnees = terminal.tampon
  terminal.tampon = ''
  terminal.memoire = (terminal.memoire + donnees).slice(-MEMOIRE_MAX)
  diffuser({ type: 'terminal_sortie', terminalId: id, donnees })
}

function dossierExistant(dossier: string): void {
  let estDossier = false
  try {
    estDossier = statSync(dossier).isDirectory()
  } catch {
    // Introuvable : même message qu'un fichier.
  }
  if (!estDossier) throw new Error('Le dossier de départ du terminal est introuvable.')
}

interface Suivi {
  dossier: string
  surSortie?: (donnees: string) => void
  /** Garde ce qu'il a affiché s'il s'arrête seul, jusqu'à `oublierTerminal`. */
  garderSiFini?: boolean
  surFin?: (fin: FinTerminal) => void
}

interface DemandeTerminal extends Suivi {
  executable: string
  /** Une chaîne est passée telle quelle, sans que node-pty ne remette de guillemets. */
  args: string[] | string
  colonnes: number
  lignes: number
}

export function verifierPlacePourUnTerminal(): void {
  if (terminaux.size < TERMINAUX_OUVERTS_MAX) return
  throw new Error("Trop de terminaux ouverts : fermez-en un avant d'en ouvrir un autre.")
}

/** Lance un terminal. Réservé au moteur : la fenêtre ne choisit ni l'exécutable ni ses arguments,
 *  sauf par les commandes que l'utilisateur règle pour le bouton « Run » (`lancement/`). */
export async function lancerTerminal(demande: DemandeTerminal): Promise<TerminalOuvert> {
  if (process.platform !== 'win32') throw new Error("Le terminal n'existe que sous Windows.")
  verifierPlacePourUnTerminal()
  const { dossier } = demande
  dossierExistant(dossier)
  // Chargé au premier terminal : un module natif absent ou cassé ne casse que le terminal.
  const { spawn } = await import('node-pty')
  const pty = spawn(demande.executable, demande.args, {
    name: 'xterm-256color',
    cols: demande.colonnes,
    rows: demande.lignes,
    cwd: dossier,
    env: environnementDuTerminal(process.env)
  })
  return suivreTerminal(
    {
      surSortie: (ecouteur) => void pty.onData(ecouteur),
      surFin: (ecouteur) => void pty.onExit(({ exitCode }) => ecouteur(exitCode)),
      ecrire: (donnees) => pty.write(donnees),
      redimensionner: (colonnes, lignes) => pty.resize(colonnes, lignes),
      arreter: () => pty.kill()
    },
    demande
  )
}

/** Montre à la fenêtre ce qu'un processus déjà lancé affiche, et le tient jusqu'à sa fin. */
export function suivreTerminal(processus: Processus, suivi: Suivi): TerminalOuvert {
  const { dossier } = suivi
  const id = randomUUID()
  const terminal: TerminalVivant = {
    processus,
    dossier,
    memoire: '',
    tampon: '',
    minuteur: null,
    ferme: false
  }
  terminaux.set(id, terminal)

  processus.surSortie((donnees) => {
    terminal.tampon += donnees
    suivi.surSortie?.(donnees)
    if (terminal.tampon.length >= TAMPON_MAX) envoyerSortie(id, terminal)
    else if (!terminal.minuteur) {
      terminal.minuteur = setTimeout(() => envoyerSortie(id, terminal), DELAI_REGROUPEMENT_MS)
    }
  })
  processus.surFin((code) => {
    envoyerSortie(id, terminal)
    // Déjà retiré : l'application ferme tous ses terminaux.
    const demandee = !terminaux.delete(id) || terminal.ferme
    if (!demandee && suivi.garderSiFini) {
      termines.set(id, { id, dossier, sortie: terminal.memoire, code })
    }
    diffuser({ type: 'terminal_termine', terminalId: id, code })
    suivi.surFin?.({ code, demandee })
  })
  return { id, dossier }
}

export function oublierTerminal(id: string): void {
  termines.delete(id)
}

export const serviceTerminal: Api['terminal'] = {
  async ouvrir(projetId, options) {
    const projet = typeof projetId === 'string' ? projetParId(projetId) : undefined
    if (!projet) throw new Error('Projet inconnu.')
    const copieDemandee = options?.copieDeTravail
    // Git n'est lancé que si une copie de travail est demandée ; hors Git, seul le projet passe.
    const copies = copieDemandee ? await copiesDeTravailDu(projet.chemin).catch(() => []) : []
    const dossier = dossierDeDepart(projet.chemin, copies, copieDemandee)
    return lancerTerminal({
      executable: executablePowerShell(process.env),
      args: [...ARGUMENTS_POWERSHELL],
      dossier,
      ...tailleDuTerminal(options?.colonnes, options?.lignes)
    })
  },

  async ecrire(terminalId, donnees) {
    const texte = verifierEcriture(donnees)
    terminaux.get(terminalId)?.processus.ecrire(texte)
  },

  async redimensionner(terminalId, colonnes, lignes) {
    const terminal = terminaux.get(terminalId)
    if (!terminal) return
    const taille = tailleDuTerminal(colonnes, lignes)
    terminal.processus.redimensionner(taille.colonnes, taille.lignes)
  },

  async fermer(terminalId) {
    const terminal = terminaux.get(terminalId)
    if (!terminal) return
    terminal.ferme = true
    terminal.processus.arreter()
  },

  async rejoindre(terminalId) {
    const terminal = terminaux.get(terminalId)
    if (!terminal) return termines.get(terminalId) ?? null
    // Ce qui attendait part d'abord : la mémoire est complète, et la fenêtre ignore ce qu'elle a
    // reçu avant cette réponse.
    envoyerSortie(terminalId, terminal)
    return { id: terminalId, dossier: terminal.dossier, sortie: terminal.memoire, code: null }
  }
}

/** Laisse aux terminaux le temps de s'arrêter avant que l'application ne sorte : node-pty
 *  arrête ConPTY par un fil et un processus à part, qu'une sortie brutale laisserait en plan. */
const DELAI_FERMETURE_MS = 2000

export function terminauxOuverts(): boolean {
  return terminaux.size > 0
}

/** Tue tous les terminaux, et rend la main quand ils sont arrêtés (ou au bout du délai) : à la
 *  fermeture de l'application, et quand la fenêtre se recharge (ses terminaux n'ont plus personne
 *  pour les lire ni les fermer). */
export function fermerTousLesTerminaux(): Promise<void> {
  const arrets: Promise<void>[] = []
  for (const [id, terminal] of terminaux) {
    if (terminal.minuteur) clearTimeout(terminal.minuteur)
    terminaux.delete(id)
    arrets.push(new Promise((fini) => terminal.processus.surFin(() => fini())))
    try {
      terminal.processus.arreter()
    } catch (erreur) {
      console.error('Terminal impossible à fermer', erreur)
    }
  }
  if (arrets.length === 0) return Promise.resolve()
  return new Promise((fini) => {
    const garde = setTimeout(fini, DELAI_FERMETURE_MS)
    void Promise.all(arrets).then(() => {
      clearTimeout(garde)
      fini()
    })
  })
}
