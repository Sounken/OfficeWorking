// Sonde jouée dans l'application construite depuis la copie jugée, sur des données neuves :
// le chef est seul, aucun projet. L'accueil ne doit plus écrire « 1 agents ».
;(async () => {
  const attendre = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms))
  const dire = (resultat) => console.log('SONDE ' + JSON.stringify(resultat))
  try {
    await attendre(3000)
    const plusTard = [...document.querySelectorAll('button')].find((bouton) =>
      /plus tard/i.test(bouton.textContent ?? '')
    )
    if (plusTard) {
      plusTard.click()
      await attendre(2000)
    }
    const texte = document.body.innerText
    if (!/Importez un premier projet/i.test(texte)) {
      dire({ ok: false, detail: "L'écran d'accueil sans projet n'est pas affiché." })
    } else if (/\b1\s+agents\b/i.test(texte)) {
      dire({ ok: false, detail: 'L’accueil écrit encore « 1 agents ».' })
    } else {
      dire({ ok: true, detail: null })
    }
  } catch (erreur) {
    dire({ ok: false, detail: String(erreur) })
  }
  console.log('SCENARIO_FIN')
})()
