// Publie la version de `package.json` sur les deux dépôts du projet, GitHub et le Gitea :
// construit l'installeur, crée sur chacun la version `v<version>` et y joint l'installeur, son
// `.blockmap` et `latest.yml`. Les applications installées lisent GitHub et se mettent à jour
// seules ; le Gitea en garde une copie.
//
//   npm run publier              publie
//   npm run publier -- --essai   fait tout sauf l'envoi, et liste ce qui partirait
//
// Lit `local.env` : OFFICEWORKING_MAJ_DEPOT et GITHUB_JETON (GitHub), OFFICEWORKING_MAJ_GITEA et
// GITEA_JETON (Gitea). Un dépôt qui a déjà la version est passé : relancer après un échec
// termine la publication là où elle manque.
import { spawnSync, execFileSync } from 'node:child_process'
import { existsSync, openAsBlob, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { depotGitea, depotGitHub, envoyer, lireAdresse } from './depots.mjs'

const essai = process.argv.includes('--essai')
if (existsSync('local.env')) process.loadEnvFile('local.env')

const paquet = JSON.parse(readFileSync('package.json', 'utf8'))
const etiquette = `v${paquet.version}`

function arreter(message) {
  console.error(`\nPublication arrêtée : ${message}`)
  process.exit(1)
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function lesDepots() {
  const github = lireAdresse(process.env.OFFICEWORKING_MAJ_DEPOT)
  const gitea = lireAdresse(process.env.OFFICEWORKING_MAJ_GITEA)
  const absentes = []
  if (!github)
    absentes.push('OFFICEWORKING_MAJ_DEPOT=https://github.com/proprietaire/depot (GitHub)')
  if (!gitea) absentes.push('OFFICEWORKING_MAJ_GITEA=http://hote:port/proprietaire/depot (Gitea)')
  if (absentes.length > 0) {
    arreter(
      `adresse de dépôt absente ou mal formée. Dans local.env : ${absentes.join(' ; ')}. ` +
        'Voir local.env.exemple.'
    )
  }
  return [depotGitHub(github, process.env.GITHUB_JETON), depotGitea(gitea, process.env.GITEA_JETON)]
}

// ---------- Ce qui empêcherait de publier ----------

function refusDuDossier() {
  const raisons = []
  if (git('status', '--porcelain') !== '') {
    raisons.push('le dossier de travail n’est pas propre (fichiers modifiés ou non suivis).')
  }
  const branche = git('rev-parse', '--abbrev-ref', 'HEAD')
  if (branche !== 'main') raisons.push(`la branche courante est « ${branche} », pas « main ».`)
  return raisons
}

/** Rend `{ dejaPubliee, raisons }` pour un dépôt. */
async function examiner(depot) {
  const raisons = []
  const reponseBranche = await depot.appeler('/branches/main')
  if (!reponseBranche.ok) {
    raisons.push(`ne répond pas sur la branche main (code ${reponseBranche.status}).`)
  } else if (depot.commitDeLaBranche(await reponseBranche.json()) !== git('rev-parse', 'HEAD')) {
    raisons.push('son « main » n’est pas le dernier commit local : poussez d’abord.')
  }

  const reponseVersion = await depot.appeler(`/releases/tags/${etiquette}`)
  const dejaPubliee = reponseVersion.ok
  if (!dejaPubliee && reponseVersion.status !== 404) {
    raisons.push(
      `la recherche de la version ${etiquette} a échoué (code ${reponseVersion.status}).`
    )
  }
  if (!depot.jeton) raisons.push(`jeton absent. ${depot.aideJeton}`)
  return { dejaPubliee, raisons: raisons.map((raison) => `${depot.nom} : ${raison}`) }
}

// ---------- Construction ----------

function construire() {
  const resultat = spawnSync('npm', ['run', 'build:win'], { stdio: 'inherit', shell: true })
  if (resultat.status !== 0) arreter('la construction a échoué.')
}

function fichiersAEnvoyer() {
  const installeur = `${paquet.name}-${paquet.version}-setup.exe`
  const fichiers = [installeur, `${installeur}.blockmap`, 'latest.yml'].map((nom) => ({
    nom,
    chemin: join('dist', nom)
  }))
  const absents = fichiers.filter(({ chemin }) => !existsSync(chemin)).map(({ nom }) => nom)
  if (absents.length > 0) arreter(`la construction n'a pas produit : ${absents.join(', ')}.`)
  const versionDuFichier = /^version:\s*(\S+)/m.exec(
    readFileSync(join('dist', 'latest.yml'), 'utf8')
  )?.[1]
  if (versionDuFichier !== paquet.version) {
    arreter(`latest.yml annonce la version ${versionDuFichier}, pas ${paquet.version}.`)
  }
  return fichiers
}

// ---------- Déroulé ----------

try {
  const depots = lesDepots()
  const examens = await Promise.all(depots.map(examiner))
  const aPublier = depots.filter((_, rang) => !examens[rang].dejaPubliee)
  const raisons = [...refusDuDossier(), ...examens.flatMap(({ raisons }) => raisons)]
  if (aPublier.length === 0) {
    raisons.push(
      `la version ${etiquette} est déjà publiée partout : changez la version de package.json.`
    )
  }
  for (const depot of depots.filter((depot) => !aPublier.includes(depot))) {
    console.log(`${depot.nom} a déjà la version ${etiquette} : passé.`)
  }
  if (raisons.length > 0 && !essai) arreter(`\n- ${raisons.join('\n- ')}`)
  for (const raison of raisons) console.log(`(essai) Refuserait la publication : ${raison}`)

  construire()
  const fichiers = fichiersAEnvoyer()

  if (essai) {
    const noms = aPublier.map((depot) => depot.nom).join(' et ') || 'aucun dépôt'
    console.log(
      `\nEssai terminé : rien n'a été envoyé. Version ${etiquette} pour ${noms}, fichiers qui partiraient :`
    )
    for (const { nom, chemin } of fichiers) {
      console.log(`  ${nom}  (${(statSync(chemin).size / 1024 / 1024).toFixed(1)} Mo)`)
    }
  } else {
    const sha = git('rev-parse', 'HEAD')
    const contenus = await Promise.all(
      fichiers.map(async ({ nom, chemin }) => ({ nom, contenu: await openAsBlob(chemin) }))
    )
    for (const depot of aPublier) {
      const adresse = await envoyer(depot, paquet.version, contenus, sha)
      console.log(`\n${depot.nom} : version ${etiquette} publiée : ${adresse}`)
    }
  }
} catch (erreur) {
  arreter(
    `${erreur instanceof Error ? erreur.message : String(erreur)} ` +
      'Un dépôt déjà servi le reste : relancez la publication pour terminer les autres.'
  )
}
