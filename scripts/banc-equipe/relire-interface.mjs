// Fait relire à l'aveugle le code des trois pages d'interface qu'une variante a rendues : un agent
// Opus lit les pages sous un nom neutre, sans savoir quel modèle les a écrites, et rend un avis de
// maintenabilité. L'avis va dans out-banc/interfaces-avis/<variante>.md, que la page des
// interfaces affiche sous les captures. Appelle Claude : consomme l'abonnement.
//   node scripts/banc-equipe/relire-interface.mjs <variante> [--passe 1]

import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DOSSIER_DES_APPLICATIONS, DOSSIER_DU_BANC } from './outils.mjs'
import { lireResultats } from './resultats.mjs'
import { RACINE } from './taches.mjs'

const TACHE = 'interface-trois-styles'
const PAGES = ['style-a.html', 'style-b.html', 'style-c.html']
const variante = process.argv[2]
const rang = process.argv.indexOf('--passe')
const passe = rang === -1 ? 1 : Number(process.argv[rang + 1])
if (!variante)
  throw new Error('Usage : node scripts/banc-equipe/relire-interface.mjs <variante> [--passe 1]')

const resultat = lireResultats()
  .filter(
    (r) =>
      r.tache === TACHE && r.variante === variante && r.passe === passe && !r.erreur && !r.plafonnee
  )
  .pop()
if (!resultat)
  throw new Error(`Aucun résultat complet de ${variante} (passe ${passe}) sur ${TACHE}.`)
const projet = join(DOSSIER_DU_BANC, resultat.dossier, 'projet')

// Un nom neutre : ni la variante ni le modèle n'apparaissent dans ce que lit le relecteur.
const neutre = createHash('sha256').update(`${variante}:${passe}`).digest('hex').slice(0, 8)
const dossier = join(tmpdir(), `relecture-interface-${neutre}`)
rmSync(dossier, { recursive: true, force: true })
mkdirSync(dossier, { recursive: true })
const tacheSource = join(RACINE, 'scripts', 'comparatif', 'taches', TACHE)
copyFileSync(join(tacheSource, 'consigne.md'), join(dossier, 'consigne.md'))
copyFileSync(join(tacheSource, 'depart', 'README.md'), join(dossier, 'README.md'))
copyFileSync(join(tacheSource, 'depart', 'donnees.js'), join(dossier, 'donnees.js'))
for (const page of PAGES)
  if (existsSync(join(projet, page))) copyFileSync(join(projet, page), join(dossier, page))

const consigne = `Tu relis le code de trois pages HTML écrites pour la même demande : style-a.html, style-b.html et style-c.html, dans le dossier courant. La demande est dans consigne.md et README.md ; les données dans donnees.js. Tu ne sais pas qui les a écrites ; ne cherche pas à le deviner. Ne modifie rien.

Les pages passent déjà des contrôles automatiques de fonctionnement. Ta question : ce code, le voudrait-on maintenir dans deux ans ? Critères, par ordre d'importance :
1. Structure : état, calcul et affichage séparés ; une seule source de vérité pour les filtres ; pas de code qui contredit un autre.
2. Lisibilité : nommage, fonctions courtes à un seul niveau, CSS organisé (variables, peu de répétition, pas de valeurs magiques partout).
3. Robustesse : un autre donnees.js de même forme, chaînes échappées (pas d'injection par innerHTML), dates et fuseaux, états vides.
4. Accessibilité réellement codée : rôles, focus, annonces, clavier.
5. Taille au regard du besoin, code mort, duplication à l'intérieur d'une page.

Rends en français, en Markdown simple (titres ###, listes à puces, **gras**, \`code\` ; pas de tableau), 35 lignes au plus :
### Note d'ensemble : X/10
une phrase de verdict.
### style-a.html — X/10
2 à 3 puces, avec numéro de ligne quand c'est utile.
(idem pour style-b.html et style-c.html)
### Défauts à corriger
les bugs ou risques réels, avec le scénario ; « aucun » s'il n'y en a pas.`

const texte = await new Promise((resoudre, rejeter) => {
  const enfant = spawn(
    'claude',
    ['-p', '--model', 'opus', '--effort', 'high', '--allowedTools', 'Read,Grep,Glob'],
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
const avis = join(DOSSIER_DES_APPLICATIONS, 'interfaces-avis')
mkdirSync(avis, { recursive: true })
writeFileSync(join(avis, `${variante}.md`), `${texte}\n`)
rmSync(dossier, { recursive: true, force: true })
console.log(join(avis, `${variante}.md`))
