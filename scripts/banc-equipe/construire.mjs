// Construit l'application telle qu'elle est dans le dépôt (modifications en cours comprises) et
// la range comme une variante du banc : `out-banc/<variante>/`.
//   node scripts/banc-equipe/construire.mjs <variante>

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RACINE } from './taches.mjs'
import { DOSSIER_DES_APPLICATIONS, git, npx } from './outils.mjs'

const variante = process.argv[2]
if (!variante || !/^[a-z0-9-]+$/.test(variante)) {
  console.error('Usage : node scripts/banc-equipe/construire.mjs <variante> (minuscules, chiffres, tirets)')
  process.exit(1)
}
const construction = await npx(RACINE, ['--no-install', 'electron-vite', 'build'])
if (construction.code !== 0) {
  console.error(construction.sortie.slice(-2000))
  process.exit(1)
}
const destination = join(DOSSIER_DES_APPLICATIONS, variante)
rmSync(destination, { recursive: true, force: true })
mkdirSync(destination, { recursive: true })
cpSync(join(RACINE, 'out'), join(destination, 'out'), { recursive: true })
const paquet = JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8'))
writeFileSync(
  join(destination, 'package.json'),
  JSON.stringify({ name: paquet.name, version: paquet.version, main: paquet.main }, null, 2)
)
// Ce qui distingue la variante : le commit et les fichiers modifiés par rapport à lui.
const tete = (await git(RACINE, 'rev-parse', '--short', 'HEAD')).sortie.trim()
const ecart = (await git(RACINE, 'diff', 'HEAD', '--', 'src', 'equipe')).sortie
writeFileSync(join(destination, 'variante.json'), JSON.stringify({ variante, commit: tete, construiteLe: new Date().toISOString() }, null, 2))
writeFileSync(join(destination, 'ecart.patch'), ecart)
console.log(`Variante « ${variante} » construite depuis ${tete} (${ecart.split('\n').length} lignes d'écart sur src et equipe).`)
