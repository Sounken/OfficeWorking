// Séance fabriquée, sans aucun appel au SDK, pour éprouver le lanceur et la page.
// Le travail de l'agent est remplacé par une copie de la solution de référence ou laissé à
// l'état de départ : les tests cachés, eux, tournent pour de vrai. Les relevés de quota
// prennent tour à tour les deux formes connues, et manquent pour une séance, pour faire passer
// la page par la mesure, l'estimation et le « non mesuré ».

import { cpSync } from 'node:fs'
import { dossierDeTache } from './banc.mjs'

const MS_PAR_MINUTE = 60 * 1000
const MS_PAR_SECONDE = 1000
/** Pas des relevés simulés : un relevé réel pourrait n'avoir que deux décimales. */
const PRECISION_DES_RELEVES = 100
/** Hypothèse de simulation, rien de mesuré : 0,6 point de fenêtre par dollar. */
const PART_PAR_DOLLAR = 0.006

const PROFILS = {
  'opus-eleve': {
    minutes: 7.4,
    etapes: 46,
    sortie: 41000,
    lecture: 2100000,
    ecriture: 96000,
    cout: 4.1,
    travail: 'solution'
  },
  'opus-leger': {
    minutes: 3.1,
    etapes: 21,
    sortie: 12500,
    lecture: 820000,
    ecriture: 61000,
    cout: 1.6,
    travail: 'depart'
  },
  'sonnet-eleve': {
    minutes: 6.2,
    etapes: 39,
    sortie: 33000,
    lecture: 1700000,
    ecriture: 88000,
    cout: 1.9,
    travail: 'solution'
  },
  'sonnet-moyen': {
    minutes: 4.0,
    etapes: 27,
    sortie: 17000,
    lecture: 990000,
    ecriture: 70000,
    cout: 1.1,
    travail: 'depart'
  }
}

/** La correction, plus courte, coûte un peu moins ; l'interface, plus longue, davantage. */
const FACTEUR_DE_TACHE = { interface: 1.3, 'regle-metier': 1, 'corriger-defauts': 0.8 }

const SANS_RELEVE = 'regle-metier/sonnet-moyen'
const FORME_PREMIER_NIVEAU = 'corriger-defauts/opus-leger'
const ARRETEE_AU_PLAFOND = 'corriger-defauts/sonnet-moyen'

/** L'état de la fenêtre simulée, partagé par les séances d'un même lancement. */
export function nouvelleFenetreSimulee() {
  const maintenant = Date.now()
  return {
    horloge: maintenant,
    part: 0.12,
    remiseAZero: Math.round((maintenant + 4 * 60 * MS_PAR_MINUTE) / MS_PAR_SECONDE)
  }
}

function arrondirPart(part) {
  return Math.round(part * PRECISION_DES_RELEVES) / PRECISION_DES_RELEVES
}

function infoSimulee(cle, part, remiseAZero) {
  if (cle === FORME_PREMIER_NIVEAU) {
    return {
      status: 'allowed',
      rateLimitType: 'five_hour',
      utilization: part,
      resetsAt: remiseAZero
    }
  }
  return {
    status: 'allowed',
    unifiedWindows: {
      five_hour: { utilization: part, resetsAt: remiseAZero },
      seven_day: { utilization: 0.31, resetsAt: remiseAZero + 3 * 24 * 3600 }
    }
  }
}

export function simulerSeance({ tache, reglage, dossier, fenetre }) {
  const profil = PROFILS[reglage.id]
  const facteur = FACTEUR_DE_TACHE[tache]
  const cle = `${tache}/${reglage.id}`
  if (profil.travail === 'solution') {
    cpSync(dossierDeTache(tache, 'solution'), dossier, { recursive: true })
  }

  const dureeMs = Math.round(profil.minutes * facteur * MS_PAR_MINUTE)
  const debut = fenetre.horloge + MS_PAR_MINUTE
  const coutUsd = Math.round(profil.cout * facteur * 100) / 100
  const consommation = coutUsd * PART_PAR_DOLLAR
  const parts = [0.2, 0.6, 1].map((avancement) =>
    arrondirPart(fenetre.part + consommation * avancement)
  )
  const releves =
    cle === SANS_RELEVE
      ? []
      : parts.map((part, rang) => ({
          heure: new Date(debut + (dureeMs * (rang + 1)) / parts.length).toISOString(),
          info: infoSimulee(cle, part, fenetre.remiseAZero)
        }))
  fenetre.part += consommation
  fenetre.horloge = debut + dureeMs

  const modelePrincipal = reglage.modele === 'opus' ? 'claude-opus-5-5' : 'claude-sonnet-5-5'
  return {
    debut: new Date(debut).toISOString(),
    fin: new Date(debut + dureeMs).toISOString(),
    dureeMs,
    dureeApiMs: Math.round(dureeMs * 0.82),
    etapes: Math.round(profil.etapes * facteur),
    coutUsd,
    jetons: {
      [modelePrincipal]: {
        entree: Math.round(1800 * facteur),
        sortie: Math.round(profil.sortie * facteur),
        lectureCache: Math.round(profil.lecture * facteur),
        ecritureCache: Math.round(profil.ecriture * facteur),
        coutUsd: Math.round(coutUsd * 0.97 * 100) / 100
      },
      'claude-haiku-simule': {
        entree: 2400,
        sortie: 310,
        lectureCache: 0,
        ecritureCache: 0,
        coutUsd: Math.round(coutUsd * 0.03 * 100) / 100
      }
    },
    issue: cle === ARRETEE_AU_PLAFOND ? 'plafond_etapes' : 'terminee',
    erreur: null,
    releves
  }
}
