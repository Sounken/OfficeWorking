// La page du comparatif : autonome, sans ressource externe, générée depuis les séances.
// Les couleurs sont recopiées de src/renderer/src/styles/jetons.css : la page se lit seule,
// hors de l'application.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { CHEMINS, REGLAGES, TACHES } from './banc.mjs'
import { cleDeSeance, partsDeFenetre } from './fenetre.mjs'
import { lireResultats } from './lecture.mjs'

const MS_PAR_SECONDE = 1000
const SECONDES_PAR_MINUTE = 60
const MILLION = 1_000_000
const MILLE = 1000
/** Part de la largeur, en %, laissée à la colonne des libellés. */
const LARGEUR_LIBELLE_QUART = 22
const LARGEUR_LIBELLE_LECTURE = 16
const NOTE_MAX_PAR_CRITERE = 5

const ISSUES = {
  plafond_etapes: 'arrêtée au plafond d’étapes',
  delai_depasse: 'arrêtée au délai'
}

function echapper(texte) {
  return String(texte)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function nombre(valeur, decimales = 0) {
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales
  }).format(valeur)
}

function jetonsCourts(valeur) {
  if (valeur >= MILLION) return { chiffre: nombre(valeur / MILLION, 2), unite: 'M' }
  if (valeur >= MILLE) return { chiffre: nombre(valeur / MILLE, 0), unite: 'k' }
  return { chiffre: nombre(valeur), unite: '' }
}

function dureeEnClair(ms) {
  const secondes = Math.round(ms / MS_PAR_SECONDE)
  const minutes = Math.floor(secondes / SECONDES_PAR_MINUTE)
  return { minutes, secondes: String(secondes % SECONDES_PAR_MINUTE).padStart(2, '0') }
}

function dureeEnTexte(ms) {
  const { minutes, secondes } = dureeEnClair(ms)
  return `${minutes} min ${secondes} s`
}

function dateEnClair(iso) {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(iso)
  )
}

const valeur = (chiffre, unite = '') =>
  `<span class="valeur">${chiffre}</span>${unite ? `<span class="unite">${unite}</span>` : ''}`
const detail = (texte) => `<div class="detail">${texte}</div>`
const pastille = (texte, sorte) => `<span class="pastille ${sorte}">${texte}</span>`
const NON_MESURE = '<span class="non-mesure">non mesuré</span>'
const VIDE = '<span class="non-mesure">—</span>'

function libelleDe(reglageId) {
  const reglage = REGLAGES.find(({ id }) => id === reglageId)
  return `${reglage.libelle} · ${reglage.effortEnClair}`
}

function celluleTests(seance) {
  const issue = ISSUES[seance.issue] ? `<div>${pastille(ISSUES[seance.issue], 'alerte')}</div>` : ''
  if (!seance.tests || !('total' in seance.tests)) {
    return `${NON_MESURE}${detail(echapper(seance.tests?.erreur ?? 'tests non lancés'))}${issue}`
  }
  const { reussis, total } = seance.tests
  const largeur = total > 0 ? Math.round((reussis / total) * 100) : 0
  return `${valeur(reussis, `/ ${total}`)}<div class="jauge" role="img" aria-label="${reussis} tests réussis sur ${total}"><span style="width:${largeur}%"></span></div>${issue}`
}

function celluleDuree(seance) {
  const { minutes, secondes } = dureeEnClair(seance.dureeMs)
  const api =
    seance.dureeApiMs === null
      ? 'temps d’API non mesuré'
      : `dont ${dureeEnTexte(seance.dureeApiMs)} d’attente du modèle`
  return `${valeur(minutes, 'min')} ${valeur(secondes, 's')}${detail(api)}`
}

function celluleFenetre(part) {
  if (part.mesure !== null) {
    return `${valeur(nombre(part.mesure, 1), 'pts')} ${pastille('mesuré', 'neutre')}`
  }
  const estimation =
    part.estimation === null
      ? ''
      : `<div class="estimation">≈ ${nombre(part.estimation, 1)} pts ${pastille('estimé', 'estime')}</div>`
  return `${NON_MESURE}${detail(echapper(part.raison))}${estimation}`
}

function totalDesJetons(jetons) {
  const total = { entree: 0, sortie: 0, lectureCache: 0, ecritureCache: 0 }
  for (const usage of Object.values(jetons)) {
    for (const cle of Object.keys(total)) total[cle] += usage[cle]
  }
  return total
}

function celluleJetons(seance) {
  if (seance.jetons === null) return NON_MESURE
  const t = totalDesJetons(seance.jetons)
  const total = jetonsCourts(t.entree + t.sortie + t.lectureCache + t.ecritureCache)
  const court = (nombreDeJetons) => {
    const { chiffre, unite } = jetonsCourts(nombreDeJetons)
    return `${chiffre}${unite ? `\u00a0${unite}` : ''}`
  }
  const parCategorie = `entrée ${court(t.entree)} · sortie ${court(t.sortie)}<br>cache lu ${court(t.lectureCache)} · écrit ${court(t.ecritureCache)}`
  const parModele = Object.entries(seance.jetons)
    .map(([modele, usage]) => {
      const somme = usage.entree + usage.sortie + usage.lectureCache + usage.ecritureCache
      return `<code>${echapper(modele)}</code> ${court(somme)}`
    })
    .join('<br>')
  return `${valeur(total.chiffre, total.unite)}${detail(parCategorie)}${detail(parModele)}`
}

function celluleCout(seance) {
  return seance.coutUsd === null ? NON_MESURE : valeur(nombre(seance.coutUsd, 2), '$')
}

function celluleEtapes(seance) {
  return seance.etapes === null ? NON_MESURE : valeur(seance.etapes)
}

const LIGNES = [
  { libelle: 'Tests réussis', cellule: celluleTests },
  { libelle: 'Durée', cellule: celluleDuree },
  {
    libelle: 'Fenêtre de 5 h',
    precision: 'points de pourcentage',
    cellule: (_seance, part) => celluleFenetre(part)
  },
  { libelle: 'Jetons', cellule: celluleJetons },
  { libelle: 'Coût', precision: 'équivalent tarif API', cellule: celluleCout },
  { libelle: 'Étapes', cellule: celluleEtapes }
]

/** Largeurs fixées : sans elles, la colonne la plus bavarde écrase sa voisine. */
function colonnes(largeurLibelle, nombre) {
  const largeur = (100 - largeurLibelle) / nombre
  return `<colgroup><col style="width:${largeurLibelle}%">${`<col style="width:${largeur}%">`.repeat(nombre)}</colgroup>`
}

function quart(reglage, seances, parts) {
  const parTache = TACHES.map((tache) =>
    seances.find((seance) => seance.tache === tache.id && seance.reglage === reglage.id)
  )
  const lignes = LIGNES.map(({ libelle, precision, cellule }, rang) => {
    const cellules = parTache.map((seance) => {
      if (!seance)
        return `<td>${rang === 0 ? '<span class="non-mesure">pas encore mesurée</span>' : VIDE}</td>`
      return `<td>${cellule(seance, parts.get(cleDeSeance(seance)))}</td>`
    })
    const sousTitre = precision ? `<span class="precision">${precision}</span>` : ''
    return `<tr><th scope="row">${libelle}${sousTitre}</th>${cellules.join('')}</tr>`
  })
  return `<section class="quart" aria-labelledby="quart-${reglage.id}">
  <h2 id="quart-${reglage.id}">${reglage.libelle} <span>${reglage.effortEnClair}</span></h2>
  <p class="reglage">modèle <code>${reglage.modele}</code>, effort <code>${reglage.effort}</code></p>
  <table>
    ${colonnes(LARGEUR_LIBELLE_QUART, TACHES.length)}
    <thead><tr><td></td>${TACHES.map((tache) => `<th scope="col">${tache.titre}</th>`).join('')}</tr></thead>
    <tbody>${lignes.join('\n')}</tbody>
  </table>
</section>`
}

function nomsDe(constat) {
  return constat.bilans.map((bilan) => libelleDe(bilan.reglage)).join(' et ')
}

function exAequo(constat) {
  return constat.bilans.length > 1 ? 'ex æquo, ' : ''
}

function texteDeCout(critere, valeurCout, bilans) {
  if (critere === 'cout') return `${nombre(valeurCout, 2)} $ au tarif de l’API`
  const estime = bilans.some((bilan) => bilan.fenetre.estime)
  return `${nombre(valeurCout, 1)} pts de fenêtre${estime ? ' (estimé)' : ''}`
}

function constatsEnClair(constats) {
  if (constats === null) return null
  const { critereDeCout, meilleurResultat, plusRapide, moinsCouteux, meilleurRapport } = constats
  const ligne = (constat, texte) =>
    constat === null
      ? '<span class="non-mesure">pas de donnée</span>'
      : `<strong>${nomsDe(constat)}</strong>${detail(exAequo(constat) + texte(constat))}`
  return [
    ligne(meilleurResultat, ({ bilans }) => `${bilans[0].reussis} / ${bilans[0].total} tests`),
    ligne(plusRapide, ({ valeur: ms }) => dureeEnTexte(ms)),
    ligne(moinsCouteux, ({ valeur: cout, bilans }) => texteDeCout(critereDeCout, cout, bilans)),
    ligne(meilleurRapport, ({ valeur: rapport }) =>
      critereDeCout === 'fenetre'
        ? `${nombre(rapport, 1)} tests réussis par point de fenêtre`
        : `${nombre(rapport, 1)} tests réussis par dollar`
    )
  ]
}

function lecture(seances, parts) {
  const { parTache, ensemble } = lireResultats(seances, parts)
  const portees = [
    ...TACHES.map((tache) => ({ titre: tache.titre, constats: parTache[tache.id] })),
    { titre: 'Les deux tâches', constats: ensemble }
  ]
  const textes = portees.map(({ constats }) => constatsEnClair(constats))
  const criteres = ['Meilleur résultat', 'Plus rapide', 'Moins coûteux', 'Meilleur rapport']
  const lignes = criteres.map(
    (critere, rang) =>
      `<tr><th scope="row">${critere}</th>${textes
        .map((texte) => `<td>${texte === null ? VIDE : texte[rang]}</td>`)
        .join('')}</tr>`
  )
  return `<table>
    ${colonnes(LARGEUR_LIBELLE_LECTURE, portees.length)}
    <thead><tr><td></td>${portees.map(({ titre }) => `<th scope="col">${titre}</th>`).join('')}</tr></thead>
    <tbody>${lignes.join('\n')}</tbody>
  </table>`
}

const TACHE_INTERFACE = 'interface'

function lireRelecture(chemin) {
  return existsSync(chemin) ? JSON.parse(readFileSync(chemin, 'utf8')) : null
}

/** La relecture d'une page, seulement si c'est bien cette page qui a été relue. */
function relectureDe(relecture, seance) {
  const relue = relecture?.pages[seance.reglage]
  return relue && relue.lignes === seance.interface.lignes ? relue : null
}

const totalDesNotes = (relue) => Object.values(relue.notes).reduce((somme, note) => somme + note, 0)

function controlesEnClair(seance) {
  return 'total' in seance.tests ? `${seance.tests.reussis} / ${seance.tests.total}` : 'non mesurés'
}

function ligneDeClassement({ reglage, seance, relue }, noteMax) {
  const note = relue ? `<strong>${totalDesNotes(relue)}</strong> / ${noteMax}` : 'non relue'
  return `<tr><th scope="row">${reglage.libelle} · ${reglage.effortEnClair}</th><td>${note}</td><td>${controlesEnClair(seance)}</td><td>${dureeEnTexte(seance.dureeMs)}</td><td>${nombre(seance.coutUsd, 2)} $</td><td>${seance.interface.lignes}</td></tr>`
}

function cartePage({ reglage, seance, relue }, criteres) {
  const { page, capture, erreurCapture } = seance.interface
  const image = capture
    ? `<a href="${page}"><img src="${capture}" alt="Capture de la page produite par ${reglage.libelle} en ${reglage.effortEnClair}" loading="lazy"></a>`
    : `<p class="non-mesure">${echapper(erreurCapture ?? 'Pas de capture.')}</p>`
  const echecs = (seance.tests.echecs ?? []).map(
    ({ libelle, detail: raison }) =>
      `<li class="moins">${echapper(libelle)} : ${echapper(raison)}</li>`
  )
  const controles =
    'total' in seance.tests
      ? `${controlesEnClair(seance)} contrôles réussis`
      : `Contrôles non joués : ${echapper(seance.tests.erreur)}`
  const notes = relue
    ? `<ul class="notes">${Object.entries(criteres)
        .map(([cle, libelle]) => `<li>${libelle} <strong>${relue.notes[cle]}</strong></li>`)
        .join('')}</ul>
  <ul class="avis">${relue.pointsForts.map((texte) => `<li class="plus">${echapper(texte)}</li>`).join('')}${relue.defauts.map((texte) => `<li class="moins">${echapper(texte)}</li>`).join('')}</ul>`
    : '<p class="non-mesure">Cette page n’a pas été relue.</p>'
  return `<article class="quart">
  <h3>${reglage.libelle} <span>${reglage.effortEnClair}</span></h3>
  ${image}
  <p class="reglage">${controles} · ${dureeEnTexte(seance.dureeMs)} · ${nombre(seance.coutUsd, 2)} $ · <a href="${page}">ouvrir la page</a></p>
  ${echecs.length > 0 ? `<ul class="avis">${echecs.join('')}</ul>` : ''}
  ${notes}
</article>`
}

/** La tâche qu'on juge de ses yeux : les pages produites côte à côte, leurs contrôles et la
 *  relecture de leur code. */
function vitrine(seances, relecture) {
  const produites = REGLAGES.flatMap((reglage) => {
    const seance = seances.find(
      (candidate) => candidate.tache === TACHE_INTERFACE && candidate.reglage === reglage.id
    )
    return seance?.interface?.page
      ? [{ reglage, seance, relue: relectureDe(relecture, seance) }]
      : []
  })
  if (produites.length === 0) return ''
  const criteres = relecture?.criteres ?? {}
  const noteMax = Object.keys(criteres).length * NOTE_MAX_PAR_CRITERE
  const classees = [...produites].sort(
    (a, b) => (b.relue ? totalDesNotes(b.relue) : -1) - (a.relue ? totalDesNotes(a.relue) : -1)
  )
  const relues = produites.some(({ relue }) => relue !== null)
  return `<section class="vitrine" aria-labelledby="titre-interface">
  <div class="pied">
    <h2 id="titre-interface">Interface HTML : la même consigne, quatre pages</h2>
    <p class="note">Consigne : la page d’un tableau de bord des lits d’un service (compteurs, liste, filtre, recherche, affectation d’un patient dans une modale, maniable au clavier), en un seul fichier, d’après 30 lits fictifs et le cahier de design de la clinique.</p>
    <table>
      <thead><tr><td></td><th scope="col">Relecture du code</th><th scope="col">Contrôles</th><th scope="col">Durée</th><th scope="col">Coût</th><th scope="col">Lignes</th></tr></thead>
      <tbody>${classees.map((produite) => ligneDeClassement(produite, noteMax)).join('\n')}</tbody>
    </table>
    ${relues ? `<p class="note"><strong>Ce qui sépare les pages.</strong> ${echapper(relecture.enUnePhrase)}</p><p class="note">Relecture : ${echapper(relecture.relecteur)} Cinq critères notés de 1 à 5. Une seule relecture : un écart d’un ou deux points ne départage pas.</p>` : ''}
    <p class="note">Contrôles : joués dans chaque page par le banc (compteurs, filtre, recherche, validation de la saisie et ses limites, clavier, lecteur d’écran, injection HTML).</p>
  </div>
  <div class="grille">
${produites.map((produite) => cartePage(produite, criteres)).join('\n')}
  </div>
</section>`
}

function periode(seances) {
  if (seances.length === 0) return 'Aucune séance menée pour l’instant.'
  const debuts = seances.map((seance) => seance.debut).sort()
  const fins = seances.map((seance) => seance.fin).sort()
  return `${seances.length} séance${seances.length > 1 ? 's' : ''} sur ${REGLAGES.length * TACHES.length}, du ${dateEnClair(debuts[0])} au ${dateEnClair(fins.at(-1))}.`
}

function bandeau(seances) {
  if (!seances.some((seance) => seance.simulation)) return ''
  return `<p class="bandeau" role="note"><strong>Données simulées.</strong> Aucune séance réelle n’a tourné : durées, jetons, coûts et relevés de quota sont fabriqués pour vérifier la page. Seuls les tests réussis sont réels, joués sur la solution de référence ou sur l’état de départ.</p>`
}

function noteFenetre(pointsParDollar) {
  const rapport =
    pointsParDollar === null
      ? 'Les relevés n’ont pas bougé pendant le banc : il n’y a pas d’estimation possible.'
      : `Rapport mesuré sur le banc : ${nombre(pointsParDollar, 2)} point par dollar.`
  return `Fenêtre de 5 h : montée du quota d’usage entre le départ de la séance et celui de la suivante, en points de pourcentage. Les relevés sont au point près : une séance qui pèse moins de 3 points n’est pas mesurée. L’estimation applique à son coût le rapport points / dollars de l’ensemble du banc (première séance écartée). ${rapport}`
}

const STYLE = `
:root {
  color-scheme: light;
  --fond-page: #f5f6f4; --surface: #ffffff; --bordure: #e3e6e0; --bordure-ligne: #f0f2ee;
  --texte: #1c1f1a; --texte-doux: #6b7066; --texte-pale: #73786e;
  --anis: #72ae2d;
  --neutre-fond: #f0f2ee; --neutre-point: #b4bab0; --neutre-texte: #5f645a;
  --attention-fond: #fbf2e2; --attention-point: #e0a43b; --attention-texte: #8a5a12;
  --danger-fond: #fbeaea; --danger-point: #d9706b; --danger-texte: #8e3b37;
  --rayon: 12px; --rayon-petit: 8px;
  --police: 'Inter Variable', 'Inter', system-ui, 'Segoe UI', sans-serif;
  --police-code: 'Cascadia Mono', 'Cascadia Code', Consolas, ui-monospace, monospace;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--fond-page); color: var(--texte); font: 14px/1.5 var(--police); }
main { max-width: 1280px; margin: 0 auto; padding: 32px 24px 48px; }
h1 { font-size: 22px; font-weight: 600; margin: 0 0 10px; }
.contexte p { margin: 0 0 2px; color: var(--texte-doux); max-width: 110ch; }
.contexte .periode { margin-top: 8px; font-size: 12.5px; }
.bandeau { margin: 16px 0 0; padding: 10px 14px; border-radius: var(--rayon-petit); background: var(--attention-fond); color: var(--attention-texte); }
.grille { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 24px; }
@media (max-width: 960px) { .grille { grid-template-columns: 1fr; } }
.quart, .pied { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 20px 22px; }
h2 { font-size: 17px; font-weight: 600; margin: 0; }
h2 span { color: var(--texte-doux); font-weight: 500; }
.reglage { margin: 2px 0 0; font-size: 12.5px; color: var(--texte-pale); }
code { font-family: var(--police-code); font-size: 12.5px; }
table { width: 100%; table-layout: fixed; border-collapse: collapse; margin-top: 14px; font-variant-numeric: tabular-nums; }
thead th { font-size: 11px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-pale); text-align: left; padding: 0 12px 8px 0; }
tbody th { font-size: 13px; font-weight: 400; color: var(--texte-doux); text-align: left; vertical-align: top; padding: 12px 12px 12px 0; border-top: 1px solid var(--bordure-ligne); }
.precision { display: block; font-size: 11px; color: var(--texte-pale); }
td { vertical-align: top; padding: 10px 12px 10px 0; border-top: 1px solid var(--bordure-ligne); }
thead td { border-top: 0; }
.valeur { font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
.unite { font-size: 13px; font-weight: 500; color: var(--texte-doux); margin-left: 3px; }
.detail { font-size: 12.5px; color: var(--texte-pale); margin-top: 2px; }
.non-mesure { font-size: 14px; font-weight: 500; color: var(--texte-pale); }
.estimation { margin-top: 4px; font-size: 13px; color: var(--texte-doux); }
.jauge { height: 4px; border-radius: 2px; margin-top: 6px; background: var(--bordure-ligne); overflow: hidden; max-width: 160px; }
.jauge span { display: block; height: 100%; background: var(--anis); }
.pastille { display: inline-flex; align-items: center; gap: 6px; padding: 1px 8px; margin-top: 4px; border-radius: 999px; font-size: 12px; font-weight: 500; vertical-align: 2px; }
.pastille::before { content: ''; width: 6px; height: 6px; border-radius: 50%; }
.pastille.neutre { background: var(--neutre-fond); color: var(--neutre-texte); }
.pastille.neutre::before { background: var(--neutre-point); }
.pastille.estime { background: var(--attention-fond); color: var(--attention-texte); }
.pastille.estime::before { background: var(--attention-point); }
.pastille.alerte { background: var(--danger-fond); color: var(--danger-texte); }
.pastille.alerte::before { background: var(--danger-point); }
.pied { margin-top: 16px; }
.vitrine .pied { margin-top: 24px; }
.vitrine .grille { margin-top: 16px; }
.vitrine td, .vitrine tbody th { padding-top: 8px; padding-bottom: 8px; }
h3 { font-size: 15px; font-weight: 600; margin: 0 0 12px; }
h3 span { color: var(--texte-doux); font-weight: 500; }
.quart img { display: block; width: 100%; height: auto; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.quart a { color: inherit; }
.notes { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 12px 0 0; padding: 0; font-size: 12.5px; color: var(--texte-doux); }
.notes li { padding: 2px 9px; border-radius: 999px; background: var(--neutre-fond); }
.notes strong { color: var(--texte); font-weight: 600; margin-left: 2px; }
.avis { list-style: none; margin: 10px 0 0; padding: 0; font-size: 13px; }
.avis li { position: relative; padding: 2px 0 2px 16px; }
.avis li::before { position: absolute; left: 0; font-weight: 600; }
.avis .plus::before { content: '+'; color: var(--anis); }
.avis .moins::before { content: '−'; color: var(--danger-point); }
.note { margin: 14px 0 0; font-size: 12.5px; color: var(--texte-doux); max-width: 120ch; }
`

export function rendrePage(seances, relecture = null) {
  const { parts, pointsParDollar } = partsDeFenetre(seances)
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Comparatif des réglages d’agent</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<header class="contexte">
  <h1>Comparatif des réglages d’agent</h1>
  <p>Quatre réglages comparés sur trois tâches : créer une interface HTML d’après une consigne et un cahier de design, écrire une règle métier depuis une spécification (créneaux libres d’une salle), corriger trois défauts décrits par leurs symptômes (facturation des séjours).</p>
  <p>Conditions d’un agent de l’application au travail : règles du poste chargées, outils de Claude Code sans connecteur, tout autorisé dans un dossier jetable ; le travail est jugé par des tests ou des contrôles que l’agent ne voit pas, et l’interface par une relecture de son code.</p>
  <p>Limite : une seule séance par cas, sur l’abonnement du poste. Les écarts sont indicatifs ; une autre séance du même réglage peut donner un autre résultat.</p>
  <p class="periode">${periode(seances)}</p>
  ${bandeau(seances)}
</header>
${vitrine(seances, relecture)}
<div class="grille">
${REGLAGES.map((reglage) => quart(reglage, seances, parts)).join('\n')}
</div>
<footer class="pied">
  <h2>Lecture</h2>
  ${lecture(seances, parts)}
  <p class="note">${noteFenetre(pointsParDollar)}</p>
</footer>
</main>
</body>
</html>
`
}

export function ecrirePage(seances, chemin = CHEMINS.page, cheminRelecture = CHEMINS.relecture) {
  mkdirSync(dirname(chemin), { recursive: true })
  writeFileSync(chemin, rendrePage(seances, lireRelecture(cheminRelecture)))
}
