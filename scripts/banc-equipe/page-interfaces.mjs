// Met côte à côte les trois styles d'interface rendus par chaque variante, sous un nom anonyme,
// pour un jugement à l'œil qui ne sache pas quel modèle a fait quoi. Les variantes ne sont
// révélées qu'en bas de page, sur demande.
//   node scripts/banc-equipe/page-interfaces.mjs [--passe 1]
// Écrit out-banc/interfaces/index.html (local : les captures ne sont pas suivies par Git), avec
// une copie de chaque page, ouvrable d'un double-clic, et l'avis de relecture du code
// (out-banc/interfaces-avis/<variante>.md, écrit par relire-interface.mjs) quand il existe.

import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { DOSSIER_DES_APPLICATIONS, DOSSIER_DU_BANC } from './outils.mjs'
import { lireResultats } from './resultats.mjs'

const TACHE = 'interface-trois-styles'
const STYLES = ['style-a', 'style-b', 'style-c']
const LARGEURS = [1440, 390]
const rang = process.argv.indexOf('--passe')
const passe = rang === -1 ? 1 : Number(process.argv[rang + 1])
const SORTIE = join(DOSSIER_DES_APPLICATIONS, 'interfaces')

const echapper = (texte) =>
  String(texte).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  )
const versLien = (chemin) => relative(SORTIE, chemin).replaceAll('\\', '/')
const AVIS = join(DOSSIER_DES_APPLICATIONS, 'interfaces-avis')

/** Le Markdown simple des avis : titres ###, puces, **gras**, `code`, paragraphes. */
function avisEnHtml(markdown) {
  const enLigne = (texte) =>
    echapper(texte)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
  const blocs = []
  let liste = []
  const fermerLaListe = () => {
    if (liste.length) blocs.push(`<ul>${liste.join('')}</ul>`)
    liste = []
  }
  for (const ligne of markdown.split(/\r?\n/)) {
    const puce = ligne.match(/^\s*[-*] (.*)/)
    if (puce) {
      liste.push(`<li>${enLigne(puce[1])}</li>`)
      continue
    }
    fermerLaListe()
    const titre = ligne.match(/^#{1,4} (.*)/)
    if (titre) blocs.push(`<h3>${enLigne(titre[1])}</h3>`)
    else if (ligne.trim()) blocs.push(`<p>${enLigne(ligne)}</p>`)
  }
  fermerLaListe()
  return blocs.join('')
}

// Le dernier résultat de chaque variante ; l'ordre d'affichage suit une empreinte du nom, pas
// l'ordre des passes, qui trahirait le modèle.
const parVariante = new Map()
for (const r of lireResultats())
  if (r.tache === TACHE && r.passe === passe && !r.erreur && !r.plafonnee)
    parVariante.set(r.variante, r)
const resultats = [...parVariante.values()].sort((a, b) => {
  const empreinte = (r) => createHash('sha256').update(`interfaces:${r.variante}`).digest('hex')
  return empreinte(a).localeCompare(empreinte(b))
})
if (resultats.length === 0)
  throw new Error(`Aucun résultat de la tâche ${TACHE} pour la passe ${passe}.`)

rmSync(SORTIE, { recursive: true, force: true })
const blocs = []
const cles = []
function avis(resultat) {
  const fichier = join(AVIS, `${resultat.variante}.md`)
  if (!existsSync(fichier)) return '<p class="manque">Relecture du code : pas encore faite.</p>'
  return `<details class="avis" open><summary>Relecture du code, à l'aveugle</summary>${avisEnHtml(readFileSync(fichier, 'utf8'))}</details>`
}

resultats.forEach((resultat, i) => {
  const nom = `Modèle ${String.fromCharCode(65 + i)}`
  const dossier = join(SORTIE, `modele-${String.fromCharCode(97 + i)}`)
  mkdirSync(dossier, { recursive: true })
  const projet = join(DOSSIER_DU_BANC, resultat.dossier, 'projet')
  for (const fichier of [...STYLES.map((s) => `${s}.html`), 'donnees.js']) {
    if (existsSync(join(projet, fichier)))
      copyFileSync(join(projet, fichier), join(dossier, fichier))
  }
  const controles = resultat.juges.find((j) => j.type === 'tests-du-dossier')
  const colonnes = STYLES.map((style) => {
    const captures = LARGEURS.map((largeur) => {
      const image = join(
        DOSSIER_DES_APPLICATIONS,
        'captures',
        `${resultat.dossier}-${style}-${largeur}.png`
      )
      return existsSync(image)
        ? `<a href="${versLien(image)}" class="capture l${largeur}"><img src="${versLien(image)}" alt="${nom}, ${style}, ${largeur} px" loading="lazy"></a>`
        : `<p class="manque">Pas de capture à ${largeur} px</p>`
    }).join('')
    const page = join(dossier, `${style}.html`)
    const lien = existsSync(page)
      ? `<a href="${versLien(page)}">Ouvrir la page</a>`
      : 'Page absente'
    return `<figure><figcaption>${style.replace('style-', 'Style ').toUpperCase().replace('STYLE', 'Style')} · ${lien}</figcaption><div class="paire">${captures}</div></figure>`
  }).join('')
  blocs.push(
    `<section><h2>${nom}</h2><p class="controles">Contrôles automatiques : ${echapper(controles?.ok ? 'tous réussis' : (controles?.detail ?? 'non jugés'))}</p><div class="styles">${colonnes}</div>${avis(resultat)}</section>`
  )
  cles.push(
    `<tr><td>${nom}</td><td>${echapper(resultat.variante)}</td><td>${resultat.coutUsd?.toFixed(2) ?? '?'} $</td></tr>`
  )
})

const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Trois styles d'interface par modèle</title>
<style>
  :root { color-scheme: light dark; --fond: #f4f4f2; --carte: #fff; --texte: #1d1d1b; --doux: #5d5d58; --trait: #d8d8d2; }
  @media (prefers-color-scheme: dark) { :root { --fond: #32302f; --carte: #3c3836; --texte: #ebdbb2; --doux: #bdae93; --trait: #504945; } }
  body { margin: 0; font: 15px/1.5 system-ui, sans-serif; background: var(--fond); color: var(--texte); }
  main { max-width: 1600px; margin: 0 auto; padding: 24px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .chapeau { color: var(--doux); margin: 0 0 24px; max-width: 75ch; }
  section { background: var(--carte); border: 1px solid var(--trait); border-radius: 8px; padding: 16px 20px; margin-bottom: 24px; }
  h2 { font-size: 18px; margin: 0; }
  .controles { color: var(--doux); margin: 4px 0 12px; }
  .styles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
  figure { margin: 0; }
  figcaption { font-weight: 600; margin-bottom: 6px; }
  figcaption a { font-weight: 400; color: inherit; }
  .paire { display: grid; grid-template-columns: 3fr 1fr; gap: 8px; align-items: start; }
  .capture img { width: 100%; display: block; border: 1px solid var(--trait); border-radius: 4px; }
  .manque { color: var(--doux); font-size: 13px; }
  details { margin-top: 8px; }
  .avis { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--trait); max-width: 110ch; }
  .avis summary { font-weight: 600; cursor: pointer; }
  .avis h3 { font-size: 15px; margin: 12px 0 4px; }
  .avis p, .avis ul { margin: 4px 0; }
  code { font-size: 13px; }
  table { border-collapse: collapse; margin-top: 8px; }
  td { padding: 4px 16px 4px 0; border-bottom: 1px solid var(--trait); }
  @media (max-width: 900px) { .styles { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<main>
<h1>Un même écran, trois directions visuelles</h1>
<p class="chapeau">Même consigne pour chaque modèle, passe ${passe}. À gauche, l'écran à 1440 px ; à droite, sur un téléphone (390 px). Un clic sur une capture l'agrandit ; « Ouvrir la page » ouvre l'écran réel, que l'on peut manier. Juger avant de révéler les modèles.</p>
${blocs.join('\n')}
<details><summary>Révéler les modèles</summary><table>${cles.join('')}</table></details>
</main>
</body>
</html>
`
writeFileSync(join(SORTIE, 'index.html'), html)
console.log(join(SORTIE, 'index.html'))
