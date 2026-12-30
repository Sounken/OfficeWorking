// Copie sur le Gitea une version déjà publiée sur GitHub, à l'identique : mêmes fichiers, mêmes
// empreintes. À lancer après chaque publication par étiquette, car GitHub ne joint pas le Gitea.
//
//   npm run copier-sur-gitea                    la version de package.json
//   npm run copier-sur-gitea -- 1.0.0 1.1.0     ces versions
//
// Ne construit rien et n'écrit rien sur le disque : l'antivirus du poste a déjà pris l'installeur,
// non signé, pour une menace. Lit `local.env` : OFFICEWORKING_MAJ_DEPOT, OFFICEWORKING_MAJ_GITEA et
// GITEA_JETON. Une version que le Gitea a déjà est passée.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { depotGitea, depotGitHub, envoyer, lireAdresse, lireOuEchouer } from './depots.mjs'

if (existsSync('local.env')) process.loadEnvFile('local.env')

async function telecharger({ name, digest, browser_download_url }) {
  console.log(`GitHub : lecture de ${name}…`)
  const reponse = await fetch(browser_download_url, { signal: AbortSignal.timeout(30 * 60_000) })
  if (!reponse.ok) throw new Error(`Lecture de ${name} : GitHub a répondu ${reponse.status}.`)
  const octets = Buffer.from(await reponse.arrayBuffer())
  const empreinte = `sha256:${createHash('sha256').update(octets).digest('hex')}`
  if (empreinte !== digest) {
    throw new Error(`${name} ne correspond pas à l'empreinte annoncée par GitHub.`)
  }
  return { nom: name, contenu: new Blob([octets]) }
}

async function copier(version, github, gitea) {
  const etiquette = `v${version}`
  const existante = await gitea.appeler(`/releases/tags/${etiquette}`)
  if (existante.ok) {
    console.log(`Le Gitea a déjà la version ${etiquette} : passé.`)
    return
  }
  if (existante.status !== 404) {
    throw new Error(`Recherche de ${etiquette} : le Gitea a répondu ${existante.status}.`)
  }
  const source = await lireOuEchouer(
    github,
    await github.appeler(`/releases/tags/${etiquette}`),
    `Recherche de ${etiquette}`
  )
  const sha = execFileSync('git', ['rev-parse', `${etiquette}^{commit}`], {
    encoding: 'utf8'
  }).trim()
  const fichiers = []
  for (const piece of source.assets) fichiers.push(await telecharger(piece))
  console.log(`Version ${etiquette} copiée : ${await envoyer(gitea, version, fichiers, sha)}`)
}

try {
  const adresseGithub = lireAdresse(process.env.OFFICEWORKING_MAJ_DEPOT)
  const adresseGitea = lireAdresse(process.env.OFFICEWORKING_MAJ_GITEA)
  if (!adresseGithub || !adresseGitea || !process.env.GITEA_JETON) {
    throw new Error(
      'OFFICEWORKING_MAJ_DEPOT, OFFICEWORKING_MAJ_GITEA ou GITEA_JETON manque dans local.env. ' +
        'Voir local.env.exemple.'
    )
  }
  const github = depotGitHub(adresseGithub)
  const gitea = depotGitea(adresseGitea, process.env.GITEA_JETON)
  const demandees = process.argv.slice(2)
  const versions =
    demandees.length > 0 ? demandees : [JSON.parse(readFileSync('package.json', 'utf8')).version]
  for (const version of versions) await copier(version, github, gitea)
} catch (erreur) {
  console.error(`\nCopie arrêtée : ${erreur instanceof Error ? erreur.message : String(erreur)}`)
  process.exit(1)
}
