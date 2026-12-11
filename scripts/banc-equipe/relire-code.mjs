// Fait relire à l'aveugle le code que plusieurs variantes ont livré pour une même tâche : un
// agent Opus lit leurs écarts sous des noms neutres (version-1.patch, version-2.patch…), à côté
// du code de départ, et rend un avis de maintenabilité comparé. L'avis va dans
// out-banc/relectures-code/<tâche>-p<passe>.md ; la correspondance des versions, dans un fichier
// à part que le relecteur ne voit pas. Appelle Claude : consomme l'abonnement.
//   node scripts/banc-equipe/relire-code.mjs <tâche> <variante> <variante> [...] [--passe 1]

import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DOSSIER_DES_APPLICATIONS, lancer } from './outils.mjs'
import { lireResultats } from './resultats.mjs'
import { RACINE, tacheParId } from './taches.mjs'

// Options : --passe <n> (1 par défaut), --relecteur <modèle>:<effort> (opus:high par défaut).
const options = process.argv.slice(2)
const option = (nom, parDefaut) => {
  const rang = options.indexOf(nom)
  return rang === -1 ? parDefaut : options[rang + 1]
}
const passe = Number(option('--passe', '1'))
const [modeleRelecteur, effortRelecteur] = option('--relecteur', 'opus:high').split(':')
const [idTache, ...variantes] = options.filter(
  (valeur, i) => !valeur.startsWith('--') && !options[i - 1]?.startsWith('--')
)
if (!idTache || variantes.length < 2 || !effortRelecteur)
  throw new Error(
    'Usage : node scripts/banc-equipe/relire-code.mjs <tâche> <variante> <variante> [...] [--passe 1] [--relecteur opus:high]'
  )
// La relecture par défaut garde son nom ; une autre porte celui de son relecteur.
const suffixe =
  modeleRelecteur === 'opus' && effortRelecteur === 'high'
    ? ''
    : `-${modeleRelecteur}-${effortRelecteur}`
const tache = tacheParId(idTache)

// Un résultat coupé au plafond de minutes se relit s'il passe les juges : son code est ce que
// la variante a livré. La coupure est notée dans la correspondance.
const resultats = lireResultats()
const retenus = new Map()
for (const variante of variantes) {
  const retenu = resultats.findLast(
    (r) =>
      r.tache === idTache &&
      r.variante === variante &&
      r.passe === passe &&
      !r.erreur &&
      (r.reussie || !r.plafonnee)
  )
  if (!retenu)
    throw new Error(`Aucun résultat relisible de ${variante} (passe ${passe}) sur ${idTache}.`)
  retenus.set(variante, retenu)
}

// L'ordre des versions vient d'une empreinte : ni l'ordre donné ni le nom ne trahissent le modèle.
const empreinte = (variante) =>
  createHash('sha256').update(`code:${idTache}:${passe}:${variante}`).digest('hex')
const ordre = [...variantes].sort((a, b) => empreinte(a).localeCompare(empreinte(b)))

const dossier = join(tmpdir(), `relecture-code-${empreinte(ordre.join('+')).slice(0, 8)}`)
rmSync(dossier, { recursive: true, force: true })
mkdirSync(dossier, { recursive: true })
writeFileSync(join(dossier, 'demande.md'), tache.demande)

const depart = join(dossier, 'depart')
if (tache.depart.dossier) cpSync(tache.depart.dossier, depart, { recursive: true })
else {
  // Un index à part : le code de départ sort de l'historique sans toucher à l'index du dépôt.
  mkdirSync(depart)
  const env = { ...process.env, GIT_INDEX_FILE: join(dossier, 'index-depart') }
  for (const etape of [
    ['read-tree', tache.depart.commit],
    ['checkout-index', '-a', '-f']
  ]) {
    const { code, sortie } = await lancer(
      'git',
      ['-C', RACINE, `--work-tree=${depart}`, ...etape],
      { env }
    )
    if (code !== 0) throw new Error(`Extraction du départ en échec (git ${etape[0]}) : ${sortie}`)
  }
  rmSync(env.GIT_INDEX_FILE)
}

ordre.forEach((variante, i) => {
  const ecart = join(DOSSIER_DES_APPLICATIONS, 'ecarts', `${variante}-p${passe}-${idTache}.patch`)
  if (!existsSync(ecart) || statSync(ecart).size === 0)
    throw new Error(`Écart absent ou vide : ${ecart}`)
  copyFileSync(ecart, join(dossier, `version-${i + 1}.patch`))
})
const versions = ordre.map((_, i) => `version-${i + 1}.patch`).join(', ')

const consigne = `Tu relis ${ordre.length} réponses à la même demande, écrites par des développeurs différents : ${versions}, dans le dossier courant. Chaque fichier est l'écart (git diff) appliqué au code de départ, qui est dans depart/. La demande est dans demande.md. Tu ne sais pas qui les a écrites ; ne cherche pas à le deviner. Ne modifie rien.

Toutes passent déjà les tests automatiques de la demande. Ta question : lequel de ces codes voudrait-on maintenir dans deux ans, et lequel cache des bugs que les tests ne voient pas ? Critères, par ordre d'importance :
1. Bugs réels et risques : scénario concret qui casse (concurrence, état incohérent, cas limite, sécurité). Vérifie dans depart/ ce que le code appelle avant d'affirmer.
2. Structure : responsabilités à la bonne place, une seule source de vérité, dépendances dans un seul sens, pas de duplication accidentelle.
3. Lisibilité : nommage, fonctions à un seul niveau d'abstraction, pas de booléen de mode ni de valeur magique.
4. Périmètre : fait ce qui est demandé, sans déborder ni oublier une partie.
5. Tests : portent-ils sur les règles et les cas limites, ou sur la plomberie ?

Rends en français, en Markdown simple (titres ###, listes à puces, **gras**, \`code\` ; pas de tableau), 45 lignes au plus :
### Verdict
quelle version garder, et si l'écart est net ou mince, en deux phrases.
### version-1.patch — X/10
3 à 5 puces : forces, faiblesses, avec fichier et ligne quand c'est utile.
(idem pour chaque version)
### Bugs probables
par version, chaque bug avec son scénario ; « aucun » s'il n'y en a pas.`

const texte = await new Promise((resoudre, rejeter) => {
  const enfant = spawn(
    'claude',
    [
      '-p',
      '--model',
      modeleRelecteur,
      '--effort',
      effortRelecteur,
      '--allowedTools',
      'Read,Grep,Glob'
    ],
    {
      cwd: dossier,
      shell: true
    }
  )
  let sortie = ''
  let erreurs = ''
  enfant.stdout.on('data', (d) => (sortie += d))
  enfant.stderr.on('data', (d) => (erreurs += d))
  enfant.on('close', (code) =>
    code === 0 && sortie.trim()
      ? resoudre(sortie.trim())
      : rejeter(new Error(`Relecture en échec (code ${code}) : ${erreurs.slice(-500)}`))
  )
  enfant.stdin.end(consigne)
})

const sortie = join(DOSSIER_DES_APPLICATIONS, 'relectures-code')
mkdirSync(sortie, { recursive: true })
writeFileSync(join(sortie, `${idTache}-p${passe}${suffixe}.md`), `${texte}\n`)
writeFileSync(
  join(sortie, `${idTache}-p${passe}${suffixe}.correspondance.md`),
  ordre
    .map((variante, i) => {
      const { coutUsd, dureeMs, plafonnee } = retenus.get(variante)
      const coupure = plafonnee ? ', coupée au plafond de minutes' : ''
      return `- version-${i + 1}.patch : ${variante} (${coutUsd.toFixed(2)} $, ${Math.round(dureeMs / 60_000)} min${coupure})`
    })
    .join('\n') + '\n'
)
rmSync(dossier, { recursive: true, force: true })
console.log(join(sortie, `${idTache}-p${passe}${suffixe}.md`))
