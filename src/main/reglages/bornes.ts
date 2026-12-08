import { SEUIL_ALERTE_MAX, SEUIL_ALERTE_MIN, seuilAlerteValide } from '@shared/alerte-consommation'
import { THEMES, type ModeAccord, type Reglages } from '@shared/contrat'

export const BUDGET_TOURS_MIN = 2
export const BUDGET_TOURS_MAX = 30
export const PLAFOND_LIGNES_MIN = 10
export const PLAFOND_LIGNES_MAX = 5000
const LONGUEUR_NOM_MAX = 30

const MODES_ACCORD: readonly ModeAccord[] = ['automatique', 'tout_sauf_sensible', 'demander']

function estEntierEntre(valeur: number, min: number, max: number): boolean {
  return Number.isInteger(valeur) && valeur >= min && valeur <= max
}

/** Partagé par les réglages et la création d'un salon : les deux bornent le même nombre. */
export function erreurBudgetTours(budgetTours: number): string | null {
  return estEntierEntre(budgetTours, BUDGET_TOURS_MIN, BUDGET_TOURS_MAX)
    ? null
    : `Le nombre de prises de parole d'un salon doit être un entier entre ${BUDGET_TOURS_MIN} et ${BUDGET_TOURS_MAX}.`
}

export function erreurReglages(reglages: Reglages): string | null {
  const nom = reglages.nomUtilisateur.trim()
  if (nom === '' || nom.length > LONGUEUR_NOM_MAX) {
    return `Le nom affiché doit compter entre 1 et ${LONGUEUR_NOM_MAX} caractères.`
  }
  if (!THEMES.includes(reglages.theme)) {
    return `Le thème « ${String(reglages.theme)} » n'existe pas.`
  }
  if (!MODES_ACCORD.includes(reglages.modeAccord)) {
    return `Le mode d'accord « ${String(reglages.modeAccord)} » n'existe pas.`
  }
  const erreurBudget = erreurBudgetTours(reglages.budgetToursParDefaut)
  if (erreurBudget) return erreurBudget
  if (!estEntierEntre(reglages.plafondLignesLecture, PLAFOND_LIGNES_MIN, PLAFOND_LIGNES_MAX)) {
    return `Le plafond de lignes d'une lecture de base doit être un entier entre ${PLAFOND_LIGNES_MIN} et ${PLAFOND_LIGNES_MAX}.`
  }
  if (!seuilAlerteValide(reglages.alerteConsommationSeuil)) {
    return `Le seuil d'alerte de consommation doit être un entier entre ${SEUIL_ALERTE_MIN} et ${SEUIL_ALERTE_MAX} %.`
  }
  if (
    typeof reglages.alerteConsommationActive !== 'boolean' ||
    typeof reglages.notificationsActives !== 'boolean'
  ) {
    return "Les interrupteurs d'alerte et de notification doivent valoir oui ou non."
  }
  return null
}

/** Les réglages lus dans le fichier, clé par clé : une clé inconnue est écartée, une valeur d'un
 *  autre type ou hors bornes prend sa valeur par défaut (le fichier a pu être retouché à la main). */
export function reglagesRetenus(brut: unknown, defaut: Reglages): Reglages {
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return { ...defaut }
  const lus = brut as Record<string, unknown>
  const retenus: Reglages = { ...defaut }
  for (const cle of Object.keys(defaut) as (keyof Reglages)[]) {
    const valeur = lus[cle]
    if (typeof valeur !== typeof defaut[cle]) continue
    const essai = { ...retenus, [cle]: valeur } as Reglages
    if (erreurReglages(essai) === null) Object.assign(retenus, { [cle]: valeur })
  }
  return retenus
}
