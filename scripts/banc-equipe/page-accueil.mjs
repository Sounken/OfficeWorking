// Met côte à côte les pages d'accueil patient rendues par chaque variante et chaque passe, sous
// un nom anonyme, pour un jugement à l'œil et à la main (le mouvement ne se voit qu'en ouvrant la
// page). Les variantes ne sont révélées qu'en bas de page, sur demande.
//   node scripts/banc-equipe/page-accueil.mjs
// Écrit out-banc/accueil/index.html (local, non suivi par Git) et une copie de chaque page
// construite, ouvrable d'un double-clic.

import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { DOSSIER_DES_APPLICATIONS, DOSSIER_DU_BANC } from './outils.mjs'
import { lireResultats } from './resultats.mjs'

const TACHE = 'accueil-patient'
const LARGEURS = [1440, 390]
const SORTIE = join(DOSSIER_DES_APPLICATIONS, 'accueil')

const echapper = (texte) =>
  String(texte).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  )
const versLien = (chemin) => relative(SORTIE, chemin).replaceAll('\\', '/')

// Le dernier résultat de chaque variante et passe, s'il a rendu une page.
const parCle = new Map()
for (const resultat of lireResultats()) {
  if (resultat.tache !== TACHE || resultat.erreur) continue
  parCle.set(`${resultat.variante}-p${resultat.passe}`, resultat)
}
const pages = [...parCle.entries()]
  .map(([cle, resultat]) => ({
    cle,
    resultat,
    page: join(DOSSIER_DU_BANC, resultat.dossier, 'projet', 'dist', 'index.html'),
    ordre: createHash('sha256').update(`accueil:${cle}`).digest('hex')
  }))
  .filter(({ page }) => existsSync(page))
  .sort((a, b) => a.ordre.localeCompare(b.ordre))

rmSync(SORTIE, { recursive: true, force: true })
mkdirSync(SORTIE, { recursive: true })

const sections = pages.map(({ cle }, rang) => {
  const nom = `Page ${rang + 1}`
  const copie = join(SORTIE, `page-${rang + 1}.html`)
  copyFileSync(pages[rang].page, copie)
  const captures = LARGEURS.map((largeur) =>
    join(DOSSIER_DES_APPLICATIONS, 'captures', `${cle}-${TACHE}-index-${largeur}.png`)
  )
    .filter((capture) => existsSync(capture))
    .map((capture) => `<img src="${echapper(versLien(capture))}" alt="${nom}" loading="lazy">`)
    .join('')
  return `<section><h2>${nom} — <a href="${echapper(versLien(copie))}" target="_blank">ouvrir la page</a></h2><div class="captures">${captures}</div></section>`
})

const correspondance = pages
  .map(
    ({ cle, resultat }, rang) =>
      `<li>Page ${rang + 1} : ${echapper(cle)} — ${resultat.coutUsd.toFixed(2)} $, ${Math.round(resultat.dureeMs / 60_000)} min, ${resultat.reussie ? 'contrôles passés' : 'contrôles en échec'}</li>`
  )
  .join('')

writeFileSync(
  join(SORTIE, 'index.html'),
  `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Accueil patient : comparaison à l'aveugle</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 24px; background: #f4f4f2; color: #222 }
  section { background: #fff; border: 1px solid #ddd; border-radius: 12px; padding: 16px; margin-bottom: 24px }
  h2 { margin: 0 0 12px; font-size: 18px }
  .captures { display: flex; gap: 16px; align-items: flex-start; overflow-x: auto }
  .captures img { border: 1px solid #ccc; border-radius: 8px; max-height: 720px }
</style></head><body>
<h1>Accueil patient : comparaison à l'aveugle</h1>
<p>Chaque page est la même demande, rendue par un modèle et une passe. « Ouvrir la page » montre le mouvement : survol, clics, onglets.</p>
${sections.join('\n')}
<details><summary>Révéler les modèles</summary><ul>${correspondance}</ul></details>
</body></html>
`
)
console.log(join(SORTIE, 'index.html'))
