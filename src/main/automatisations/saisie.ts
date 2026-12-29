import {
  AUTOMATISATION_CONSIGNE_MAX,
  AUTOMATISATION_INTERVALLE_MAX,
  AUTOMATISATION_INTERVALLE_MIN,
  AUTOMATISATION_NOM_MAX,
  PROJET_TRANSVERSE_ID,
  type HoraireAutomatisation,
  type SaisieAutomatisation
} from '@shared/contrat'

// Contrôle de ce que la fenêtre envoie : rien n'y est supposé, pas même les types.

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/

export type SaisieValide =
  { valide: true; saisie: SaisieAutomatisation } | { valide: false; erreur: string }

type HoraireValide =
  { valide: true; horaire: HoraireAutomatisation } | { valide: false; erreur: string }

const refus = (erreur: string): { valide: false; erreur: string } => ({ valide: false, erreur })

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null
}

function validerHoraire(recu: unknown): HoraireValide {
  if (!estObjet(recu)) return refus("Choisissez l'horaire.")
  if (recu.type === 'intervalle') {
    const { heures } = recu
    if (
      typeof heures !== 'number' ||
      !Number.isInteger(heures) ||
      heures < AUTOMATISATION_INTERVALLE_MIN ||
      heures > AUTOMATISATION_INTERVALLE_MAX
    ) {
      return refus(
        `L'intervalle est un nombre entier d'heures, de ${AUTOMATISATION_INTERVALLE_MIN} à ${AUTOMATISATION_INTERVALLE_MAX}.`
      )
    }
    return { valide: true, horaire: { type: 'intervalle', heures } }
  }
  const { heure } = recu
  if (typeof heure !== 'string' || !HEURE.test(heure)) return refus("Indiquez l'heure du passage.")
  if (recu.type === 'quotidien' || recu.type === 'jours_ouvres') {
    return { valide: true, horaire: { type: recu.type, heure } }
  }
  if (recu.type !== 'jours') return refus("Choisissez l'horaire.")
  const jours: unknown[] = Array.isArray(recu.jours) ? recu.jours : []
  const retenus = [0, 1, 2, 3, 4, 5, 6].filter((jour) => jours.includes(jour))
  if (retenus.length === 0) return refus('Choisissez au moins un jour de la semaine.')
  return { valide: true, horaire: { type: 'jours', jours: retenus, heure } }
}

export function validerSaisie(recu: unknown): SaisieValide {
  if (!estObjet(recu)) return refus("L'automatisation est illisible.")
  const { id, nom, projetId, agentId, consigne, peutModifier, accesWeb } = recu
  if (id !== undefined && typeof id !== 'string') return refus("L'automatisation est illisible.")
  const nomPropre = typeof nom === 'string' ? nom.replace(/\s+/g, ' ').trim() : ''
  if (nomPropre === '') return refus("Donnez un nom à l'automatisation.")
  if ([...nomPropre].length > AUTOMATISATION_NOM_MAX) {
    return refus(`Le nom dépasse ${AUTOMATISATION_NOM_MAX} caractères.`)
  }
  if (typeof projetId !== 'string' || projetId === '') return refus('Choisissez un projet.')
  if (typeof agentId !== 'string' || agentId === '') return refus('Choisissez un agent.')
  const consignePropre = typeof consigne === 'string' ? consigne.trim() : ''
  if (consignePropre === '') return refus("Écrivez la demande à envoyer à l'agent.")
  if (consignePropre.length > AUTOMATISATION_CONSIGNE_MAX) {
    return refus(`La demande dépasse ${AUTOMATISATION_CONSIGNE_MAX} caractères.`)
  }
  const horaire = validerHoraire(recu.horaire)
  if (!horaire.valide) return horaire
  return {
    valide: true,
    saisie: {
      ...(id !== undefined ? { id } : {}),
      nom: nomPropre,
      projetId,
      agentId,
      consigne: consignePropre,
      horaire: horaire.horaire,
      // Seul un « oui » explicite donne le droit de modifier, et jamais sur tous les projets.
      peutModifier: peutModifier === true && projetId !== PROJET_TRANSVERSE_ID,
      accesWeb: accesWeb === true && projetId !== PROJET_TRANSVERSE_ID
    }
  }
}
