// Sonde : `fils.envoyerMaintenant(filId, messageId)` est dans le contrat et refuse, en une
// phrase, un message qui n'est pas dans la file, sans lancer de tour (aucun appel à Claude).
;(async () => {
  const dire = (resultat) => console.log('SONDE ' + JSON.stringify(resultat))
  /** Le message d'erreur de l'appel, ou `null` s'il n'a pas levé. */
  const refus = async (appel) => {
    try {
      await appel()
      return null
    } catch (erreur) {
      return String(erreur?.message ?? erreur)
    }
  }
  try {
    const bureau = window.bureau
    const projet = await bureau.projets.importer(globalThis.__DOSSIER__)
    const equipe = await bureau.equipe.lister()
    const chef = equipe.find((agent) => agent.estChef) ?? equipe[0]
    const fil = await bureau.fils.creerDirect(projet.id, chef.id)
    if (typeof bureau.fils.envoyerMaintenant !== 'function') {
      dire({ ok: false, detail: "`fils.envoyerMaintenant` n'existe pas dans le contrat." })
    } else {
      const absent = await refus(() => bureau.fils.envoyerMaintenant(fil.id, 'message-absent'))
      const filInconnu = await refus(() => bureau.fils.envoyerMaintenant('fil-inconnu', 'message-absent'))
      const messages = await bureau.fils.messages(fil.id)
      const ecarts = []
      if (absent === null) ecarts.push("un message absent de la file n'est pas refusé")
      else if (absent.trim() === '') ecarts.push('le refus d’un message absent est vide')
      if (filInconnu === null) ecarts.push("un fil inconnu n'est pas refusé")
      if (messages.length > 0) ecarts.push(`le fil a reçu ${messages.length} message(s)`)
      dire(ecarts.length === 0 ? { ok: true, detail: null } : { ok: false, detail: ecarts.join(' ; ') })
    }
  } catch (erreur) {
    dire({ ok: false, detail: String(erreur) })
  }
  console.log('SCENARIO_FIN')
})()
