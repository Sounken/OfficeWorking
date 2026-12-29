import {
  AUTOMATISATION_JOURS_SUIVIS,
  type Automatisation,
  type EtatPassage,
  type HoraireAutomatisation,
  type PassageAutomatisation,
  type SituationAutomatisations
} from '@shared/contrat'

// Règles des automatisations, sans horloge ni disque : l'heure est toujours fournie.

const MINUTE_MS = 60_000
const HEURE_MS = 60 * MINUTE_MS
const JOURS_SUIVIS_MS = AUTOMATISATION_JOURS_SUIVIS * 24 * HEURE_MS

/** Retard au-delà duquel un passage est manqué plutôt que lancé : assez pour une horloge en
 *  retard d'un relevé, trop peu pour une mise en veille. */
export const TOLERANCE_MS = 2 * MINUTE_MS

/** Un passage par heure pendant plus de `AUTOMATISATION_JOURS_SUIVIS` jours. */
const PASSAGES_GARDES = 200

export const RAISON_ABSENCE = "L'application était fermée ou le poste en veille."
export const RAISON_CHEVAUCHEMENT = "Le passage précédent n'était pas terminé."
export const RAISON_FERMETURE = "L'application a été fermée pendant le passage."

export interface DonneesAutomatisations {
  automatisations: Automatisation[]
  passages: PassageAutomatisation[]
}

const JOURS_OUVRES = [1, 2, 3, 4, 5]

function joursDe(horaire: Exclude<HoraireAutomatisation, { type: 'intervalle' }>): number[] {
  switch (horaire.type) {
    case 'quotidien':
      return [0, 1, 2, 3, 4, 5, 6]
    case 'jours_ouvres':
      return JOURS_OUVRES
    case 'jours':
      return horaire.jours
  }
}

/** Le premier passage après `apres`, jamais à cet instant même. À heure fixe, un jour n'a qu'un
 *  candidat : quand l'heure change, une heure qui existe deux fois ne sert qu'une fois, et une
 *  heure qui n'existe pas est décalée par `Date` à l'heure suivante. Un intervalle compte des
 *  heures écoulées depuis `reference`, un passage prévu ou le moment du réglage. */
export function prochainPassage(
  horaire: HoraireAutomatisation,
  apres: Date,
  reference: Date = apres
): Date {
  if (horaire.type === 'intervalle') {
    const pas = horaire.heures * HEURE_MS
    const ecoules = Math.floor((apres.getTime() - reference.getTime()) / pas)
    return new Date(reference.getTime() + Math.max(0, ecoules + 1) * pas)
  }
  const [heures, minutes] = horaire.heure.split(':').map(Number)
  const jours = joursDe(horaire)
  // Sept jours plus loin, le même jour de la semaine revient : un candidat existe toujours.
  for (let decalage = 0; decalage <= 7; decalage++) {
    const candidat = new Date(
      apres.getFullYear(),
      apres.getMonth(),
      apres.getDate() + decalage,
      heures,
      minutes
    )
    if (candidat > apres && jours.includes(candidat.getDay())) return candidat
  }
  throw new Error(`Aucun passage possible pour l'horaire ${JSON.stringify(horaire)}.`)
}

export interface Echeances {
  /** Heures tombées sans que rien ne puisse partir, de la plus ancienne à la plus récente. */
  manquees: Date[]
  /** L'heure qui vient de tomber, s'il y en a une. */
  due: Date | null
  prochain: Date
}

/** Ce qui est tombé depuis `prevu` : un retard ne se rattrape pas. */
export function releverEcheances(
  horaire: HoraireAutomatisation,
  prevu: Date,
  maintenant: Date,
  toleranceMs: number
): Echeances {
  const manquees: Date[] = []
  let due: Date | null = null
  let prochain = prevu
  while (prochain <= maintenant) {
    const retard = maintenant.getTime() - prochain.getTime()
    if (retard <= toleranceMs) due = prochain
    // Plus vieux que ce que la page montre : une longue absence ne remplit pas l'historique.
    else if (retard <= JOURS_SUIVIS_MS) manquees.push(prochain)
    prochain = prochainPassage(horaire, prochain)
  }
  return { manquees, due, prochain }
}

export function nouveauPassage(
  automatisationId: string,
  prevuLe: Date,
  etat: 'en_attente' | 'manque',
  raison: string | null = null
): Omit<PassageAutomatisation, 'id'> {
  return {
    automatisationId,
    etat,
    prevuLe: prevuLe.toISOString(),
    debut: null,
    fin: null,
    coutUsd: null,
    filId: null,
    raison
  }
}

const enRoute = (etat: EtatPassage): boolean => etat === 'en_attente' || etat === 'en_cours'

/** Vrai si l'automatisation tourne ou attend déjà son tour : elle ne se double pas. */
export function estEnRoute(
  passages: readonly PassageAutomatisation[],
  automatisationId: string
): boolean {
  return passages.some((p) => p.automatisationId === automatisationId && enRoute(p.etat))
}

/** Le passage à faire partir : le plus ancien en attente, si aucun ne tourne. `occupees` : les
 *  automatisations dont le fil sert en ce moment. */
export function passageADemarrer(
  passages: readonly PassageAutomatisation[],
  occupees: ReadonlySet<string> = new Set()
): PassageAutomatisation | undefined {
  if (passages.some((passage) => passage.etat === 'en_cours')) return undefined
  return passages
    .filter(
      ({ etat, automatisationId }) => etat === 'en_attente' && !occupees.has(automatisationId)
    )
    .sort((a, b) => a.prevuLe.localeCompare(b.prevuLe))[0]
}

/** Met l'automatisation en pause ; son passage qui attendait ne partira pas. */
export function mettreEnPause(
  donnees: DonneesAutomatisations,
  automatisationId: string,
  raisonPause: string | null
): DonneesAutomatisations {
  return {
    automatisations: donnees.automatisations.map((automatisation) =>
      automatisation.id === automatisationId
        ? { ...automatisation, active: false, raisonPause, prochainLe: null }
        : automatisation
    ),
    passages: donnees.passages.map((passage) =>
      passage.automatisationId === automatisationId && passage.etat === 'en_attente'
        ? {
            ...passage,
            etat: 'interrompu',
            raison: raisonPause ?? 'Automatisation mise en pause avant le départ.'
          }
        : passage
    )
  }
}

/** Relève ce qui est tombé et ce qui ne peut plus tourner. Rend les mêmes données, au sens de
 *  l'identité, quand rien ne change : l'appelant n'a alors rien à écrire. */
export function pointer(
  donnees: DonneesAutomatisations,
  maintenant: Date,
  toleranceMs: number,
  /** Pourquoi l'automatisation ne peut plus tourner (projet ou agent disparu), sinon `null`. */
  raisonDArret: (automatisation: Automatisation) => string | null,
  nouvelId: () => string
): DonneesAutomatisations {
  let suite = donnees
  for (const automatisation of donnees.automatisations) {
    if (!automatisation.active || automatisation.prochainLe === null) continue
    const raison = raisonDArret(automatisation)
    if (raison) {
      suite = mettreEnPause(suite, automatisation.id, raison)
      continue
    }
    const prevu = new Date(automatisation.prochainLe)
    if (prevu > maintenant) continue
    const { id, horaire } = automatisation
    const { manquees, due, prochain } = releverEcheances(horaire, prevu, maintenant, toleranceMs)
    const nouveaux = manquees.map((date) => nouveauPassage(id, date, 'manque', RAISON_ABSENCE))
    if (due) {
      nouveaux.push(
        estEnRoute(suite.passages, id)
          ? nouveauPassage(id, due, 'manque', RAISON_CHEVAUCHEMENT)
          : nouveauPassage(id, due, 'en_attente')
      )
    }
    suite = {
      automatisations: suite.automatisations.map((candidate) =>
        candidate.id === id ? { ...candidate, prochainLe: prochain.toISOString() } : candidate
      ),
      passages: [...suite.passages, ...nouveaux.map((passage) => ({ ...passage, id: nouvelId() }))]
    }
  }
  return suite
}

/** Au démarrage : ce que la séance précédente a laissé en route n'aboutira plus. */
export function passagesApresRedemarrage(
  passages: PassageAutomatisation[],
  maintenant: Date
): PassageAutomatisation[] {
  return passages.map((passage) => {
    if (passage.etat === 'en_attente') {
      return { ...passage, etat: 'manque', raison: RAISON_ABSENCE }
    }
    if (passage.etat === 'en_cours') {
      return {
        ...passage,
        etat: 'interrompu',
        fin: maintenant.toISOString(),
        raison: RAISON_FERMETURE
      }
    }
    return passage
  })
}

export function plusRecentsDAbord(
  passages: readonly PassageAutomatisation[]
): PassageAutomatisation[] {
  return [...passages].sort((a, b) => b.prevuLe.localeCompare(a.prevuLe))
}

/** Garde les derniers passages de chaque automatisation, et tous ceux qui sont en route. */
export function elaguer(passages: readonly PassageAutomatisation[]): PassageAutomatisation[] {
  const gardes = new Map<string, number>()
  const retenus = new Set<string>()
  for (const passage of plusRecentsDAbord(passages)) {
    const rang = gardes.get(passage.automatisationId) ?? 0
    gardes.set(passage.automatisationId, rang + 1)
    if (rang < PASSAGES_GARDES || enRoute(passage.etat)) retenus.add(passage.id)
  }
  return passages.filter((passage) => retenus.has(passage.id))
}

/** Le passage à montrer sur la ligne : celui qui est en route, sinon le plus récent. */
export function dernierPassage(
  passages: readonly PassageAutomatisation[],
  automatisationId: string
): PassageAutomatisation | null {
  const siens = plusRecentsDAbord(passages.filter((p) => p.automatisationId === automatisationId))
  return siens.find((passage) => enRoute(passage.etat)) ?? siens[0] ?? null
}

export function chiffresDe(
  passages: readonly PassageAutomatisation[],
  maintenant: Date
): SituationAutomatisations['chiffres'] {
  const depuis = new Date(maintenant.getTime() - JOURS_SUIVIS_MS).toISOString()
  const recents = passages.filter((passage) => passage.prevuLe >= depuis)
  const combien = (etat: EtatPassage): number => recents.filter((p) => p.etat === etat).length
  return {
    total: recents.length,
    reussis: combien('reussi'),
    enErreur: combien('erreur'),
    manques: combien('manque')
  }
}
