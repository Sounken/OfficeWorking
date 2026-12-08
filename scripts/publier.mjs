// Publie la version de `package.json` sur le dépôt GitHub du projet : construit l'installeur,
// crée la version `v<version>` et y joint l'installeur, son `.blockmap` et `latest.yml`. Les
// applications installées la trouvent et se mettent à jour seules.
//
//   npm run publier              publie
//   npm run publier -- --essai   fait tout sauf l'envoi, et liste ce qui partirait
//
// Lit `local.env` : OFFICEWORKING_MAJ_DEPOT (adresse du dépôt) et GITHUB_JETON (envoi).
import { spawnSync, execFileSync } from 'node:child_process'
import { existsSync, openAsBlob, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const essai = process.argv.includes('--essai')
if (existsSync('local.env')) process.loadEnvFile('local.env')

const paquet = JSON.parse(readFileSync('package.json', 'utf8'))
const etiquette = `v${paquet.version}`
const depot = process.env.OFFICEWORKING_MAJ_DEPOT
const jeton = process.env.GITHUB_JETON

function arreter(message) {
  console.error(`\nPublication arrêtée : ${message}`)
  process.exit(1)
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

if (!depot) {
  arreter(
    'OFFICEWORKING_MAJ_DEPOT est absente. Ajoutez dans local.env la ligne ' +
      'OFFICEWORKING_MAJ_DEPOT=https://github.com/proprietaire/depot (voir local.env.exemple).'
  )
}
const adresseDepot = URL.parse(depot)
if (!adresseDepot || !/^\/[^/]+\/[^/]+\/?$/.test(adresseDepot.pathname)) {
  arreter(
    "OFFICEWORKING_MAJ_DEPOT n'est pas une adresse de dépôt (https://github.com/proprietaire/depot)."
  )
}
const cheminDepot = adresseDepot.pathname.replace(/\/$/, '')
// github.com a son API et son serveur d'envoi à part ; GitHub Enterprise les sert sous /api.
const surGithubCom = adresseDepot.origin === 'https://github.com'
const api = `${surGithubCom ? 'https://api.github.com' : `${adresseDepot.origin}/api/v3`}/repos${cheminDepot}`
const apiEnvoi = `${surGithubCom ? 'https://uploads.github.com' : `${adresseDepot.origin}/api/uploads`}/repos${cheminDepot}`

async function appeler(chemin, options = {}) {
  const { racine = api, delaiMs = 30_000, ...reste } = options
  const reponse = await fetch(`${racine}${chemin}`, {
    ...reste,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'officeworking-publier',
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
      ...reste.headers
    },
    signal: AbortSignal.timeout(delaiMs)
  })
  return reponse
}

// ---------- Ce qui empêcherait de publier ----------

async function refus() {
  const raisons = []
  if (git('status', '--porcelain') !== '') {
    raisons.push('le dossier de travail n’est pas propre (fichiers modifiés ou non suivis).')
  }
  const branche = git('rev-parse', '--abbrev-ref', 'HEAD')
  if (branche !== 'main') raisons.push(`la branche courante est « ${branche} », pas « main ».`)

  const reponseBranche = await appeler('/branches/main')
  if (!reponseBranche.ok) {
    raisons.push(`le dépôt ne répond pas sur la branche main (code ${reponseBranche.status}).`)
  } else if ((await reponseBranche.json()).commit?.sha !== git('rev-parse', 'HEAD')) {
    raisons.push(
      'le dernier commit local n’est pas celui de « main » sur GitHub : poussez d’abord.'
    )
  }

  const reponseVersion = await appeler(`/releases/tags/${etiquette}`)
  if (reponseVersion.ok)
    raisons.push(`la version ${etiquette} est déjà publiée : changez la version de package.json.`)
  else if (reponseVersion.status !== 404) {
    raisons.push(
      `la recherche de la version ${etiquette} a échoué (code ${reponseVersion.status}).`
    )
  }

  if (!jeton) {
    raisons.push(
      'GITHUB_JETON est absent. Dans GitHub : Settings > Developer settings > Fine-grained tokens, ' +
        'limité à ce dépôt avec le droit « Contents » en lecture et écriture, puis ajoutez ' +
        'GITHUB_JETON=<le jeton> dans local.env.'
    )
  }
  return raisons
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

// ---------- Envoi ----------

async function lireOuArreter(reponse, action) {
  if (reponse.ok) return reponse.json()
  throw new Error(`${action} : GitHub a répondu ${reponse.status} (${await reponse.text()}).`)
}

/** Crée la version en brouillon, y joint les fichiers, puis la publie : une application ne la
 *  voit qu'une fois complète. Si l'envoi échoue, le brouillon créé ici est supprimé. */
async function envoyer(fichiers, sha) {
  const brouillon = await lireOuArreter(
    await appeler('/releases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag_name: etiquette,
        target_commitish: sha,
        name: `Version ${paquet.version}`,
        draft: true
      })
    }),
    'Création de la version'
  )
  try {
    for (const { nom, chemin } of fichiers) {
      console.log(`Envoi de ${nom}…`)
      await lireOuArreter(
        await appeler(`/releases/${brouillon.id}/assets?name=${encodeURIComponent(nom)}`, {
          racine: apiEnvoi,
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: await openAsBlob(chemin),
          delaiMs: 30 * 60_000
        }),
        `Envoi de ${nom}`
      )
    }
    // L'adresse d'un brouillon est provisoire : celle de la version publiée vient de cette réponse.
    const publiee = await lireOuArreter(
      await appeler(`/releases/${brouillon.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: false })
      }),
      'Publication de la version'
    )
    return publiee.html_url
  } catch (erreur) {
    await appeler(`/releases/${brouillon.id}`, { method: 'DELETE' })
    throw erreur
  }
}

// ---------- Déroulé ----------

try {
  const raisons = await refus()
  if (raisons.length > 0 && !essai) {
    arreter(`\n- ${raisons.join('\n- ')}`)
  }
  for (const raison of raisons) console.log(`(essai) Refuserait la publication : ${raison}`)

  construire()
  const fichiers = fichiersAEnvoyer()

  if (essai) {
    console.log(
      `\nEssai terminé : rien n'a été envoyé. Version ${etiquette}, fichiers qui partiraient :`
    )
    for (const { nom, chemin } of fichiers) {
      console.log(`  ${nom}  (${(statSync(chemin).size / 1024 / 1024).toFixed(1)} Mo)`)
    }
  } else {
    const adresse = await envoyer(fichiers, git('rev-parse', 'HEAD'))
    console.log(`\nVersion ${etiquette} publiée : ${adresse}`)
  }
} catch (erreur) {
  arreter(erreur instanceof Error ? erreur.message : String(erreur))
}
