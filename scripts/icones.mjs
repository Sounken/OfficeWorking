// Produit icon.png (512 px) et icon.ico (16 à 256 px) à partir d'un logo SVG.
//
//   node scripts/icones.mjs                       icônes de l'application, depuis resources/logo.svg
//   node scripts/icones.mjs <logo.svg> <dossier>  les deux fichiers dans ce dossier
//
// Chrome ou Edge, sans fenêtre, dessine le SVG : pas de bibliothèque d'images à installer.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const NAVIGATEURS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
]
const TAILLES_ICO = [16, 24, 32, 48, 64, 128, 256]

function assemblerIco(images) {
  const entete = Buffer.alloc(6 + 16 * images.length)
  entete.writeUInt16LE(1, 2)
  entete.writeUInt16LE(images.length, 4)
  let debut = entete.length
  images.forEach(({ taille, png }, i) => {
    const entree = 6 + 16 * i
    // Le format note 256 par 0 : la taille tient sur un octet.
    entete.writeUInt8(taille % 256, entree)
    entete.writeUInt8(taille % 256, entree + 1)
    entete.writeUInt16LE(1, entree + 4)
    entete.writeUInt16LE(32, entree + 6)
    entete.writeUInt32LE(png.length, entree + 8)
    entete.writeUInt32LE(debut, entree + 12)
    debut += png.length
  })
  return Buffer.concat([entete, ...images.map(({ png }) => png)])
}

/** Dessine le SVG à chaque taille, directement : réduire une grande image le rendrait flou. */
function dessiner(svg, tailles) {
  const navigateur = NAVIGATEURS.find(existsSync)
  if (!navigateur) throw new Error('Ni Chrome ni Edge trouvé : les icônes ne sont pas produites.')
  const dossier = mkdtempSync(join(tmpdir(), 'icones-'))
  try {
    const page = join(dossier, 'page.html')
    writeFileSync(
      page,
      `<!doctype html><pre></pre><script>
      const image = new Image()
      image.onload = () => {
        document.querySelector('pre').textContent = ${JSON.stringify(tailles)}.map((taille) => {
          const toile = document.createElement('canvas')
          toile.width = toile.height = taille
          toile.getContext('2d').drawImage(image, 0, 0, taille, taille)
          return toile.toDataURL('image/png')
        }).join(' ')
      }
      image.src = 'data:image/svg+xml;base64,${svg.toString('base64')}'
      </script>`
    )
    const { stdout } = spawnSync(
      navigateur,
      [
        '--headless=new',
        '--disable-gpu',
        '--virtual-time-budget=5000',
        '--dump-dom',
        pathToFileURL(page).href
      ],
      { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 }
    )
    const contenu = /<pre>([^<]+)<\/pre>/.exec(stdout ?? '')?.[1]
    if (!contenu)
      throw new Error("Le navigateur n'a pas dessiné le logo : le fichier SVG est-il valide ?")
    return contenu.split(' ').map((adresse) => Buffer.from(adresse.split(',')[1], 'base64'))
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

const [source, dossier] = process.argv.slice(2)
if (source && !dossier) {
  console.error('Indiquer aussi le dossier de sortie.')
  process.exit(1)
}

const [png, ...petites] = dessiner(readFileSync(resolve(source ?? 'resources/logo.svg')), [
  512,
  ...TAILLES_ICO
])
const principal = resolve(dossier ?? 'build')
writeFileSync(
  join(principal, 'icon.ico'),
  assemblerIco(petites.map((image, i) => ({ taille: TAILLES_ICO[i], png: image })))
)
writeFileSync(join(principal, 'icon.png'), png)
// La fenêtre lit son icône dans resources, l'installeur dans build.
if (!dossier) writeFileSync(resolve('resources/icon.png'), png)
console.log(`Icônes écrites dans ${principal}`)
