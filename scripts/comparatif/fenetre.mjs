// Part de la fenêtre d'usage de 5 heures consommée par chaque séance, d'après les
// `rate_limit_event` relevés pendant les séances.
//
// Duplication délibérée de la lecture de src/main/tableau-de-bord/analyse-quotas.ts : ce script
// tourne sous Node sans compilation TypeScript, et il ne lit qu'une fenêtre. Comme là-bas, tout
// `rate_limit_info` est lu comme inconnu : le SDK n'en garantit pas la forme.

const FENETRE = 'five_hour'
const POINTS_PAR_UNITE = 100
/** Au-delà de cet écart entre deux séances, d'autres consommations ont pu passer. */
const ECART_MAX_ENTRE_SEANCES_MS = 15 * 60 * 1000
/** Le dernier appel d'une séance, sa réponse finale, précède sa fin de quelques secondes. */
const MARGE_DE_FIN_MS = 60 * 1000
/** Les relevés sont donnés au point près : un écart plus petit que cela est du bruit. */
const ECART_MIN_MESURABLE_POINTS = 3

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

/** Le niveau de la fenêtre au départ d'une séance : Claude Code le relève à son premier appel
 *  (observé sur les vraies séances : un relevé au départ, rarement un second). */
function niveauDeDepart(seance) {
  return relevesCinqHeures(seance)[0] ?? null
}

/** Le niveau après une séance : le départ de la suivante si elle s'enchaîne, sinon le dernier
 *  relevé de la séance s'il date de sa toute fin. */
function niveauApres(seance, suivante) {
  if (suivante) {
    const enchainee =
      Date.parse(suivante.debut) - Date.parse(seance.fin) <= ECART_MAX_ENTRE_SEANCES_MS
    return enchainee ? niveauDeDepart(suivante) : null
  }
  const dernier = relevesCinqHeures(seance).at(-1)
  if (dernier === undefined) return null
  return Date.parse(seance.fin) - dernier.heure <= MARGE_DE_FIN_MS ? dernier : null
}

function mesurer(depart, apres) {
  if (depart === null) return { mesure: null, raison: 'pas de relevé au départ de la séance' }
  if (apres === null) return { mesure: null, raison: 'pas de relevé après la séance' }
  if (depart.remiseAZero === null || depart.remiseAZero !== apres.remiseAZero) {
    return { mesure: null, raison: 'fenêtre remise à zéro ou non identifiable' }
  }
  const ecart = (apres.part - depart.part) * POINTS_PAR_UNITE
  if (ecart < ECART_MIN_MESURABLE_POINTS) {
    return { mesure: null, raison: 'moins de 3 points : sous la précision des relevés' }
  }
  return { mesure: ecart, raison: null }
}

/**
 * Points de fenêtre par dollar sur l'ensemble du banc : la montée du niveau de départ entre la
 * deuxième séance et la dernière, divisée par le coût des séances menées entre les deux. Un
 * rapport pris sur les seules séances où le relevé a bougé serait faussé : au point près, il ne
 * garderait que celles où le changement de point est tombé. La première séance est écartée :
 * à son départ, le compteur finit encore d'absorber ce qui a été consommé juste avant le banc.
 */
function pointsParDollarDuBanc(ordre) {
  const suivies = ordre.slice(1).filter((seance) => niveauDeDepart(seance) !== null)
  const premiere = suivies[0]
  const derniere = suivies.at(-1)
  if (!premiere || premiere === derniere) return null
  const depart = niveauDeDepart(premiere)
  const arrivee = niveauDeDepart(derniere)
  if (depart.remiseAZero === null || depart.remiseAZero !== arrivee.remiseAZero) return null
  const points = (arrivee.part - depart.part) * POINTS_PAR_UNITE
  const cout = ordre
    .slice(ordre.indexOf(premiere), ordre.indexOf(derniere))
    .reduce((somme, seance) => somme + (seance.coutUsd ?? 0), 0)
  return points > 0 && cout > 0 ? points / cout : null
}

/**
 * Pour chaque séance (clé `tâche/réglage`) : `mesure`, la montée de la fenêtre en points de
 * pourcentage entre son départ et le départ de la séance suivante, ou `null` avec sa `raison` ;
 * et pour celles qui n'ont pas de mesure, une `estimation` : coût de la séance × points par
 * dollar du banc.
 */
export function partsDeFenetre(seances) {
  const ordre = [...seances].sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut))
  const pointsParDollar = pointsParDollarDuBanc(ordre)
  const parts = new Map()
  ordre.forEach((seance, rang) => {
    // Même raison que pour le rapport : la montée vue pendant la première séance compte aussi
    // ce qui a été consommé juste avant le banc.
    const part =
      rang === 0 && ordre.length > 1
        ? {
            mesure: null,
            raison: 'première séance : le relevé compte aussi l’usage d’avant le banc'
          }
        : mesurer(niveauDeDepart(seance), niveauApres(seance, ordre[rang + 1]))
    const estimable =
      part.mesure === null && pointsParDollar !== null && typeof seance.coutUsd === 'number'
    parts.set(cleDeSeance(seance), {
      ...part,
      estimation: estimable ? seance.coutUsd * pointsParDollar : null
    })
  })
  return { parts, pointsParDollar }
}
