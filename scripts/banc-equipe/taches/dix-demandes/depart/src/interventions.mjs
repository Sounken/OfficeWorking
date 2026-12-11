import { lireDate } from './dates.mjs'
import { lireHeure } from './heures.mjs'
import { sallesConnues } from './salles.mjs'

/** Refuse une intervention mal formée : mieux vaut un programme refusé qu'un programme faux. */
export function verifierIntervention(intervention) {
  lireDate(intervention.date)
  if (lireHeure(intervention.fin) <= lireHeure(intervention.debut)) {
    throw new RangeError(`Intervention ${intervention.id} : la fin doit suivre le début.`)
  }
  if (!sallesConnues().includes(intervention.salle)) {
    throw new RangeError(`Intervention ${intervention.id} : salle inconnue « ${intervention.salle} ».`)
  }
  if (!intervention.chirurgien) {
    throw new RangeError(`Intervention ${intervention.id} : le chirurgien manque.`)
  }
}

/** Durée prévue, en minutes. */
export function dureeDe(intervention) {
  return lireHeure(intervention.fin) - lireHeure(intervention.debut)
}

/** Vrai quand les deux interventions occupent en même temps, le même jour. */
export function seChevauchent(a, b) {
  if (a.date !== b.date) return false
  const [debutA, finA, debutB, finB] = [a.debut, a.fin, b.debut, b.fin].map(lireHeure)
  return (debutA >= debutB && debutA <= finB) || (finA >= debutB && finA <= finB)
}

/**
 * Les paires d'interventions en conflit : même salle, ou même chirurgien, au même moment.
 * Rend `[{ type: 'salle' | 'chirurgien', ids: [id, id] }]`, dans l'ordre du programme.
 */
export function conflits(programme) {
  const actives = programme.filter((intervention) => !intervention.annulee)
  const trouves = []
  for (let i = 0; i < actives.length; i++) {
    for (let j = i + 1; j < actives.length; j++) {
      const [a, b] = [actives[i], actives[j]]
      if (!seChevauchent(a, b)) continue
      if (a.salle === b.salle) trouves.push({ type: 'salle', ids: [a.id, b.id] })
      if (a.chirurgien === b.chirurgien) trouves.push({ type: 'chirurgien', ids: [a.id, b.id] })
    }
  }
  return trouves
}
