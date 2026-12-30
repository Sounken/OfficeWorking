// Les deux dépôts où vivent les versions, GitHub et le Gitea, et l'envoi d'une version sur l'un
// d'eux. Commun à `publier.mjs` et à `copier-sur-gitea.mjs`.

/** Origine et chemin (« /proprietaire/depot ») d'une adresse de dépôt, ou `null`. */
export function lireAdresse(adresse) {
  const lue = URL.parse(adresse ?? '')
  if (!lue || !/^\/[^/]+\/[^/]+\/?$/.test(lue.pathname)) return null
  return { origine: lue.origin, chemin: lue.pathname.replace(/\/$/, '') }
}

// Même déroulé, API voisines : GitHub et Gitea diffèrent par l'adresse de l'API, l'en-tête du
// jeton, l'envoi des pièces jointes et le nom du champ qui porte le commit d'une branche.

function appelerAvec(racine, entetes) {
  return (chemin, options = {}) => {
    const { racine: autreRacine = racine, delaiMs = 30_000, ...reste } = options
    return fetch(`${autreRacine}${chemin}`, {
      ...reste,
      headers: { 'User-Agent': 'officeworking-publier', ...entetes, ...reste.headers },
      signal: AbortSignal.timeout(delaiMs)
    })
  }
}

export function depotGitHub(adresse, jeton) {
  // github.com a son API et son serveur d'envoi à part ; GitHub Enterprise les sert sous /api.
  const surGithubCom = adresse.origine === 'https://github.com'
  const api = `${surGithubCom ? 'https://api.github.com' : `${adresse.origine}/api/v3`}/repos${adresse.chemin}`
  const apiEnvoi = `${surGithubCom ? 'https://uploads.github.com' : `${adresse.origine}/api/uploads`}/repos${adresse.chemin}`
  const appeler = appelerAvec(api, {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(jeton ? { Authorization: `Bearer ${jeton}` } : {})
  })
  return {
    nom: 'GitHub',
    jeton,
    aideJeton:
      'Dans GitHub : Settings > Developer settings > Fine-grained tokens, limité à ce dépôt avec ' +
      'le droit « Contents » en lecture et écriture, puis GITHUB_JETON=<le jeton> dans local.env.',
    appeler,
    commitDeLaBranche: (branche) => branche.commit?.sha,
    envoyerFichier: (idVersion, nom, contenu) =>
      appeler(`/releases/${idVersion}/assets?name=${encodeURIComponent(nom)}`, {
        racine: apiEnvoi,
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: contenu,
        delaiMs: 30 * 60_000
      })
  }
}

export function depotGitea(adresse, jeton) {
  const appeler = appelerAvec(`${adresse.origine}/api/v1/repos${adresse.chemin}`, {
    ...(jeton ? { Authorization: `token ${jeton}` } : {})
  })
  return {
    nom: 'Gitea',
    jeton,
    aideJeton:
      'Dans Gitea : Paramètres > Applications > Générer un nouveau jeton (droit « repository » ' +
      'en écriture), puis GITEA_JETON=<le jeton> dans local.env.',
    appeler,
    commitDeLaBranche: (branche) => branche.commit?.id,
    envoyerFichier: (idVersion, nom, contenu) => {
      const formulaire = new FormData()
      formulaire.append('attachment', contenu, nom)
      return appeler(`/releases/${idVersion}/assets?name=${encodeURIComponent(nom)}`, {
        method: 'POST',
        body: formulaire,
        delaiMs: 30 * 60_000
      })
    }
  }
}

export async function lireOuEchouer(depot, reponse, action) {
  if (reponse.ok) return reponse.json()
  throw new Error(`${action} : ${depot.nom} a répondu ${reponse.status} (${await reponse.text()}).`)
}

/** Crée la version en brouillon, y joint les `fichiers` (`{ nom, contenu }`, le contenu en `Blob`),
 *  puis la publie : une application ne la voit qu'une fois complète. Si l'envoi échoue, le brouillon
 *  créé ici est supprimé. */
export async function envoyer(depot, version, fichiers, sha) {
  const brouillon = await lireOuEchouer(
    depot,
    await depot.appeler('/releases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag_name: `v${version}`,
        target_commitish: sha,
        name: `Version ${version}`,
        draft: true
      })
    }),
    'Création de la version'
  )
  try {
    for (const { nom, contenu } of fichiers) {
      console.log(`${depot.nom} : envoi de ${nom}…`)
      await lireOuEchouer(
        depot,
        await depot.envoyerFichier(brouillon.id, nom, contenu),
        `Envoi de ${nom}`
      )
    }
    // L'adresse d'un brouillon est provisoire : celle de la version publiée vient de cette réponse.
    const publiee = await lireOuEchouer(
      depot,
      await depot.appeler(`/releases/${brouillon.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: false })
      }),
      'Publication de la version'
    )
    return publiee.html_url
  } catch (erreur) {
    await depot.appeler(`/releases/${brouillon.id}`, { method: 'DELETE' })
    throw erreur
  }
}
