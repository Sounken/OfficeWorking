import type { EtatPassage, HoraireAutomatisation, PassageAutomatisation } from '@shared/contrat'
import type { TonStatut } from '@renderer/components/statuts'
import { formaterCout, formaterDuree } from '@renderer/lib/format'

/** Les jours dans l'ordre d'une semaine française, avec leur numéro dans le contrat. */
export const JOURS_SEMAINE = [
  { numero: 1, nom: 'lundi' },
  { numero: 2, nom: 'mardi' },
  { numero: 3, nom: 'mercredi' },
  { numero: 4, nom: 'jeudi' },
  { numero: 5, nom: 'vendredi' },
  { numero: 6, nom: 'samedi' },
  { numero: 0, nom: 'dimanche' }
]

const enumeration = new Intl.ListFormat('fr-FR', { type: 'conjunction' })

/** « 08:00 » s'écrit « 8 h », « 14:30 » s'écrit « 14 h 30 ». */
function heureEcrite(heure: string): string {
  const [heures, minutes] = heure.split(':')
  return minutes === '00' ? `${Number(heures)} h` : `${Number(heures)} h ${minutes}`
}

/** L'horaire en français : « Du lundi au vendredi à 8 h ». */
export function phraseHoraire(horaire: HoraireAutomatisation): string {
  switch (horaire.type) {
    case 'quotidien':
      return `Chaque jour à ${heureEcrite(horaire.heure)}`
    case 'jours_ouvres':
      return `Du lundi au vendredi à ${heureEcrite(horaire.heure)}`
    case 'jours': {
      const noms = JOURS_SEMAINE.filter(({ numero }) => horaire.jours.includes(numero)).map(
        ({ nom }) => nom
      )
      return `Chaque ${enumeration.format(noms)} à ${heureEcrite(horaire.heure)}`
    }
    case 'intervalle':
      return horaire.heures === 1 ? 'Toutes les heures' : `Toutes les ${horaire.heures} heures`
  }
}

export const STATUT_PASSAGE: Record<EtatPassage, { libelle: string; ton: TonStatut }> = {
  en_attente: { libelle: 'En attente', ton: 'neutre' },
  en_cours: { libelle: 'En cours', ton: 'information' },
  reussi: { libelle: 'Réussi', ton: 'succes' },
  erreur: { libelle: 'En erreur', ton: 'danger' },
  interrompu: { libelle: 'Interrompu', ton: 'neutre' },
  manque: { libelle: 'Manqué', ton: 'attention' }
}

/** « 2 min · 0,42 $ » ; vide tant que le passage n'est pas fini. */
export function mesuresDe({ debut, fin, coutUsd }: PassageAutomatisation): string {
  return [
    debut && fin ? formaterDuree(Date.parse(fin) - Date.parse(debut)) : null,
    fin && coutUsd !== null ? formaterCout(coutUsd) : null
  ]
    .filter((mesure) => mesure !== null)
    .join(' · ')
}

export interface LigneHistorique {
  passage: PassageAutomatisation
  /** Combien de passages manqués de suite, pour la même raison, tiennent sur cette ligne. */
  nombre: number
  /** Le plus ancien d'entre eux. */
  depuis: string
}

/** Une nuit d'application fermée peut manquer dix passages : ils tiennent sur une ligne. Les
 *  passages arrivent du plus récent au plus ancien. */
export function lignesHistorique(passages: readonly PassageAutomatisation[]): LigneHistorique[] {
  const lignes: LigneHistorique[] = []
  for (const passage of passages) {
    const derniere = lignes.at(-1)
    if (
      passage.etat === 'manque' &&
      derniere?.passage.etat === 'manque' &&
      derniere.passage.raison === passage.raison
    ) {
      derniere.nombre += 1
      derniere.depuis = passage.prevuLe
    } else lignes.push({ passage, nombre: 1, depuis: passage.prevuLe })
  }
  return lignes
}
