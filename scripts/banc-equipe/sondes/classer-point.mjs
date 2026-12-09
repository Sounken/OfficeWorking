// Sonde : un point classé le reste, et se déclasse.
;(async () => {
  const dire = (resultat) => console.log('SONDE ' + JSON.stringify(resultat))
  try {
    const tableau = window.bureau.tableauDeBord
    if (typeof tableau.classerPoint !== 'function' || typeof tableau.declasserPoint !== 'function') {
      dire({ ok: false, detail: "`classerPoint` ou `declasserPoint` n'existe pas dans le contrat." })
    } else {
      const apresClassement = await tableau.classerPoint('banc:point-1')
      const apresDeclassement = await tableau.declasserPoint('banc:point-1')
      const classe = Array.isArray(apresClassement) && apresClassement.includes('banc:point-1')
      const declasse =
        Array.isArray(apresDeclassement) && !apresDeclassement.includes('banc:point-1')
      dire(
        classe && declasse
          ? { ok: true, detail: null }
          : { ok: false, detail: `classer : ${JSON.stringify(apresClassement)} ; déclasser : ${JSON.stringify(apresDeclassement)}` }
      )
    }
  } catch (erreur) {
    dire({ ok: false, detail: String(erreur) })
  }
  console.log('SCENARIO_FIN')
})()
