// Sonde : un fil se renomme par `fils.renommer(filId, titre)` et la liste des fils suit.
;(async () => {
  const dire = (resultat) => console.log('SONDE ' + JSON.stringify(resultat))
  try {
    const bureau = window.bureau
    const projet = await bureau.projets.importer(globalThis.__DOSSIER__)
    const equipe = await bureau.equipe.lister()
    const chef = equipe.find((agent) => agent.estChef) ?? equipe[0]
    const fil = await bureau.fils.creerDirect(projet.id, chef.id)
    if (typeof bureau.fils.renommer !== 'function') {
      dire({ ok: false, detail: "`fils.renommer` n'existe pas dans le contrat." })
    } else {
      await bureau.fils.renommer(fil.id, 'Titre du banc')
      const relu = (await bureau.fils.lister()).find((autre) => autre.id === fil.id)
      dire(
        relu?.titre === 'Titre du banc'
          ? { ok: true, detail: null }
          : { ok: false, detail: `Titre relu : ${relu?.titre}` }
      )
    }
  } catch (erreur) {
    dire({ ok: false, detail: String(erreur) })
  }
  console.log('SCENARIO_FIN')
})()
