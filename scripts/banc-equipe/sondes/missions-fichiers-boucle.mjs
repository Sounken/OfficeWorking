// Sonde : `tableauDeBord.pointDuJour()` répond sur un dossier de données neuf, sans appel à
// Claude : rien de fini, aucun questionnaire, rien dépensé hier, depuis minuit la veille.
;(async () => {
  const dire = (resultat) => console.log('SONDE ' + JSON.stringify(resultat))
  try {
    const tableau = window.bureau.tableauDeBord
    if (typeof tableau.pointDuJour !== 'function') {
      dire({ ok: false, detail: "`tableauDeBord.pointDuJour` n'existe pas dans le contrat." })
    } else {
      const point = await tableau.pointDuJour()
      const maintenant = new Date()
      const veille = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() - 1)
      const ecarts = []
      if (point?.depuis !== veille.toISOString()) ecarts.push(`depuis : ${point?.depuis}`)
      if (!Array.isArray(point?.missionsFinies) || point.missionsFinies.length !== 0)
        ecarts.push(`missionsFinies : ${JSON.stringify(point?.missionsFinies)}`)
      if (!Array.isArray(point?.questionnairesSansReponse) || point.questionnairesSansReponse.length !== 0)
        ecarts.push(`questionnairesSansReponse : ${JSON.stringify(point?.questionnairesSansReponse)}`)
      if (point?.coutHierUsd !== 0) ecarts.push(`coutHierUsd : ${point?.coutHierUsd}`)
      dire(ecarts.length === 0 ? { ok: true, detail: null } : { ok: false, detail: ecarts.join(' ; ') })
    }
  } catch (erreur) {
    dire({ ok: false, detail: String(erreur) })
  }
  console.log('SCENARIO_FIN')
})()
