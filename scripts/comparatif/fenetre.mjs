// Part de la fenêtre d'usage de 5 heures consommée par chaque séance, d'après les
// `rate_limit_event` relevés pendant les séances.
//
// Duplication délibérée de la lecture de src/main/tableau-de-bord/analyse-quotas.ts : ce script
// tourne sous Node sans compilation TypeScript, et il ne lit qu'une fenêtre. Comme là-bas, tout
// `rate_limit_info` est lu comme inconnu : le SDK n'en garantit pas la forme.

const FENETRE = 'five_hour'
const POINTS_PAR_UNITE = 100
/** Un relevé plus ancien que cela avant la séance a pu voir passer d'autres consommations. */
const ECART_MAX_AVANT_SEANCE_MS = 15 * 60 * 1000
/** Le dernier appel d'une séance, sa réponse finale, précède sa fin de quelques secondes. */
const MARGE_DE_FIN_MS = 60 * 1000

function estObjet(valeur) {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

/** La fenêtre de 5 heures décrite par un `rate_limit_info`, ou `null` s'il n'en dit rien. */
export function lireCinqHeures(info) {
  if (!estObjet(info)) return null
  const fenetre =
    estObjet(info.unifiedWindows) && estObjet(info.unifiedWindows[FENETRE])
      ? info.unifiedWindows[FENETRE]
      : info.rateLimitType === FENETRE
        ? info
        : null
  if (fenetre === null) return null
  const { utilization, resetsAt } = fenetre
  if (typeof utilization !== 'number' || !Number.isFinite(utilization) || utilization < 0) {
    return null
  }
  return {
    part: utilization,
    remiseAZero: typeof resetsAt === 'number' && Number.isFinite(resetsAt) ? resetsAt : null
  }
}

export function cleDeSeance(seance) {
  return `${seance.tache}/${seance.reglage}`
}

function relevesCinqHeures(seance) {
  return seance.releves.flatMap(({ heure, info }) => {
    const fenetre = lireCinqHeures(info)
    return fenetre ? [{ heure: Date.parse(heure), ...fenetre }] : []
  })
}

/**
 * Le dernier relevé d'une séance, s'il date de sa toute fin. Un relevé plus ancien ne dit pas
 * ce que la fin de la séance a consommé : si le SDK ne relevait qu'au premier appel, l'écart
 * entre deux séances mesurerait la précédente.
 */
function releveDeFin(seance) {
  const dernier = relevesCinqHeures(seance).at(-1)
  if (dernier === undefined) return null
  return Date.parse(seance.fin) - dernier.heure <= MARGE_DE_FIN_MS ? dernier : null
}

function mesurer(seance, avant, apres) {
  if (apres === null) return { mesure: null, raison: 'pas de relevé en fin de séance' }
  if (avant === null) return { mesure: null, raison: 'pas de relevé juste avant la séance' }
  if (Date.parse(seance.debut) - avant.heure > ECART_MAX_AVANT_SEANCE_MS) {
    return { mesure: null, raison: 'dernier relevé trop ancien avant la séance' }
  }
  if (avant.remiseAZero === null || avant.remiseAZero !== apres.remiseAZero) {
    return { mesure: null, raison: 'fenêtre remise à zéro ou non identifiable' }
  }
  const ecart = (apres.part - avant.part) * POINTS_PAR_UNITE
  if (ecart <= 0) return { mesure: null, raison: 'relevés inchangés, trop grossiers' }
  return { mesure: ecart, raison: null }
}

/**
 * Pour chaque séance (clé `tâche/réglage`) : `mesure`, l'écart de la fenêtre en points de
 * pourcentage entre le relevé de fin de la séance qui la précède et son propre relevé de fin,
 * ou `null` avec sa `raison` ; et pour celles qui n'ont pas de mesure, une `estimation` : coût
 * de la séance × points mesurés ÷ coût des séances mesurées.
 */
export function partsDeFenetre(seances) {
  const ordre = [...seances].sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut))
  const parts = new Map()
  let avant = null
  for (const seance of ordre) {
    const apres = releveDeFin(seance)
    parts.set(cleDeSeance(seance), { ...mesurer(seance, avant, apres), estimation: null })
    avant = apres
  }

  const mesurees = ordre.filter(
    (seance) => parts.get(cleDeSeance(seance)).mesure !== null && seance.coutUsd > 0
  )
  const coutMesure = mesurees.reduce((somme, seance) => somme + seance.coutUsd, 0)
  const pointsMesures = mesurees.reduce(
    (somme, seance) => somme + parts.get(cleDeSeance(seance)).mesure,
    0
  )
  const pointsParDollar = mesurees.length > 0 ? pointsMesures / coutMesure : null
  for (const seance of ordre) {
    const part = parts.get(cleDeSeance(seance))
    if (part.mesure === null && pointsParDollar !== null && typeof seance.coutUsd === 'number') {
      part.estimation = seance.coutUsd * pointsParDollar
    }
  }
  return { parts, pointsParDollar }
}
