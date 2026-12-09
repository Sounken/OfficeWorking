// Joué dans la fenêtre de l'application (elle a `window.bureau`) : compose l'équipe, importe la
// copie du projet, envoie la demande au chef d'équipe et attend que toute l'équipe soit au
// repos. Un questionnaire du chef reçoit les options qu'il recommande ; un accord demandé est
// accordé (la copie est jetable). Chaque ligne « BANC … » est relue par le lanceur.
;(async () => {
  const P = globalThis.__PARAMETRES__
  const bureau = window.bureau
  const attendre = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms))
  const dire = (objet) => console.log('BANC ' + JSON.stringify(objet))
  try {
    if (await bureau.equipe.aComposer()) {
      const depart = await bureau.equipe.depart()
      await bureau.equipe.composer(depart.map((agent) => agent.id))
    }
    const equipe = await bureau.equipe.lister()
    // La demande va au chef d'équipe, sauf si le lanceur nomme un autre agent (`--agent`).
    const destinataire = P.agent ? equipe.find((agent) => agent.id === P.agent) : equipe.find((agent) => agent.estChef)
    if (!destinataire) throw new Error(`Agent « ${P.agent} » absent de l'équipe.`)
    const projet = await bureau.projets.importer(P.projet)
    const fil = await bureau.fils.creerDirect(projet.id, destinataire.id)
    let accords = 0
    let questionnaires = 0
    const repondus = new Set()
    bureau.surEvenement((evenement) => {
      if (evenement.type !== 'accord_demande') return
      accords += 1
      void bureau.accords.repondre(evenement.demande.id, 'autoriser')
    })
    const debut = Date.now()
    await bureau.fils.envoyer(fil.id, P.demande)
    dire({ etape: 'envoyee', destinataire: destinataire.id, equipe: equipe.map((a) => `${a.id}:${a.modele}:${a.effort}`) })

    let calmeDepuis = null
    let finActivite = debut
    let plafonnee = false
    for (;;) {
      await attendre(4000)
      const [etats, missions, files, messages] = await Promise.all([
        bureau.equipe.etats(),
        bureau.missions.lister(),
        bureau.fils.files(),
        bureau.fils.messages(fil.id)
      ])
      for (const message of messages) {
        if (!message.questionnaire || repondus.has(message.id) || message.etat === 'en_cours') continue
        repondus.add(message.id)
        if (messages.some((autre) => autre.reponsesQuestionnaire?.questionnaireId === message.id)) continue
        const reponses = message.questionnaire.questions.map((question) => {
          const recommandees = question.options.flatMap((option, rang) => (option.recommandee ? [rang] : []))
          const choix = recommandees.length === 0 ? [0] : question.choixMultiple ? recommandees : [recommandees[0]]
          return { choix, commentaire: '' }
        })
        questionnaires += 1
        await bureau.fils.repondreQuestionnaire(fil.id, message.id, reponses)
      }
      const occupe =
        Object.values(etats).some((etat) => etat.activite !== 'libre') ||
        missions.some((mission) => mission.etat === 'en_cours') ||
        Object.keys(files).length > 0 ||
        messages.some((message) => message.etat === 'en_cours')
      if (occupe) {
        calmeDepuis = null
        finActivite = Date.now()
      } else {
        calmeDepuis ??= Date.now()
        if (Date.now() - calmeDepuis >= P.calmeMs) break
      }
      if (Date.now() - debut > P.maxMs) {
        plafonnee = true
        for (const mission of missions) {
          if (mission.etat === 'en_cours') await bureau.missions.interrompre(mission.id).catch(() => {})
        }
        await bureau.fils.interrompre(fil.id).catch(() => {})
        await attendre(8000)
        break
      }
    }
    const messages = await bureau.fils.messages(fil.id)
    const reponse = [...messages].reverse().find((m) => m.auteur.type === 'agent' && m.texte.trim())
    dire({
      etape: 'fin',
      dureeMs: finActivite - debut,
      plafonnee,
      accords,
      questionnaires,
      filId: fil.id,
      enErreur: messages.filter((m) => m.etat === 'erreur').map((m) => m.texte.slice(0, 300)),
      reponse: reponse?.texte ?? ''
    })
  } catch (erreur) {
    dire({ etape: 'erreur', message: String(erreur?.message ?? erreur) })
  }
  console.log('SCENARIO_FIN')
})()
