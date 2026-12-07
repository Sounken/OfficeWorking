// Contrôles de la tâche `interface`, joués dans la page produite. `installerLesControles` est
// envoyée telle quelle dans la page (son texte), où elle rend les fonctions que le banc appelle
// ensuite : elle ne peut donc rien utiliser qui soit défini hors d'elle.

export function installerLesControles() {
  const ATTENDU = { libre: 9, occupe: 14, nettoyage: 4, bloque: 3 }
  const NOMBRE_DE_LITS = 30
  /** Laisse passer un délai de recherche ou la transition d'une modale. */
  const PAUSE_MS = 350
  const ATTRIBUTS_D_ETAT = ['aria-pressed', 'aria-selected', 'aria-current', 'aria-checked']

  const erreursDeScript = []
  window.addEventListener('error', (evenement) => erreursDeScript.push(evenement.message))
  window.addEventListener('unhandledrejection', (evenement) =>
    erreursDeScript.push(String(evenement.reason))
  )

  /** Dans une fenêtre cachée, une animation n'avance pas seule : une modale qui s'ouvre en
   *  fondu y resterait transparente. Chaque animation qui a une fin y est donc menée. */
  function finirLesAnimations() {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
    }
  }

  async function pause(ms = PAUSE_MS) {
    await new Promise((resoudre) => setTimeout(resoudre, ms))
    finirLesAnimations()
  }

  const tous = (repere, racine = document) => [
    ...racine.querySelectorAll(`[data-test="${repere}"]`)
  ]
  /** Présent à l'écran, même en cours d'animation d'arrivée. */
  const affiche = (element) => element.checkVisibility({ visibilityProperty: true })
  /** Présent et opaque : une modale fermée en fondu ne compte pas. */
  const visible = (element) =>
    element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  const texteDe = (element) => element.textContent.replace(/\s+/g, ' ').trim()

  function un(repere) {
    const elements = tous(repere)
    const element = elements.find(visible) ?? elements[0]
    if (!element) throw new Error(`repère « ${repere} » introuvable`)
    return element
  }

  function verifier(condition, constat) {
    if (!condition) throw new Error(constat)
  }

  function compteurs() {
    const lus = {}
    for (const statut of Object.keys(ATTENDU)) {
      lus[statut] = Number.parseInt(texteDe(un(`compteur-${statut}`)), 10)
    }
    return lus
  }

  const enClair = (nombres) =>
    Object.entries(nombres)
      .map(([statut, nombre]) => `${statut} ${nombre}`)
      .join(', ')

  function verifierCompteurs(attendus) {
    const lus = compteurs()
    const justes = Object.keys(attendus).every((statut) => lus[statut] === attendus[statut])
    verifier(justes, `compteurs lus : ${enClair(lus)} ; attendus : ${enClair(attendus)}`)
  }

  const lits = () => tous('lit').filter(affiche)
  const numeros = (elements) => elements.map((element) => element.dataset.lit).sort()
  const lit = (numero) => lits().find((element) => element.dataset.lit === numero)

  function saisir(champ, valeur) {
    champ.value = valeur
    champ.dispatchEvent(new Event('input', { bubbles: true }))
    champ.dispatchEvent(new Event('change', { bubbles: true }))
  }

  async function filtrer(statut) {
    const commandes = tous('filtre-statut')
    const liste = commandes.find((element) => element.tagName === 'SELECT')
    if (liste) {
      saisir(liste, statut)
    } else {
      const bouton = commandes.find((element) => element.dataset.statut === statut)
      verifier(bouton, `le filtre « ${statut} » est introuvable`)
      bouton.click()
    }
    await pause()
  }

  async function chercher(texte) {
    saisir(un('recherche'), texte)
    await pause()
  }

  async function toutAfficher() {
    await chercher('')
    await filtrer('tous')
  }

  const modale = () => tous('modale').find(visible) ?? null

  /** Ouvre la modale sur un lit libre affiché et rend son numéro. */
  async function ouvrirModale() {
    const libre = lits().find(
      (element) => element.dataset.statut === 'libre' && tous('affecter', element).length > 0
    )
    verifier(libre, 'aucun lit libre avec un bouton « affecter » n’est affiché')
    const bouton = tous('affecter', libre)[0]
    // Comme un vrai clic, qui donne d'abord le focus au bouton : c'est là qu'il doit revenir.
    bouton.focus()
    bouton.click()
    await pause()
    verifier(modale(), 'la modale ne s’ouvre pas au clic sur « affecter »')
    return libre.dataset.lit
  }

  let litVise = null

  async function modaleOuverte() {
    if (modale() === null || litVise === null) litVise = await ouvrirModale()
    return litVise
  }

  async function valider(nom, naissance) {
    const numero = await modaleOuverte()
    saisir(un('champ-nom'), nom)
    saisir(un('champ-naissance'), naissance)
    un('valider-affectation').click()
    await pause()
    return numero
  }

  async function verifierRefus(nom, naissance) {
    const libresAvant = compteurs().libre
    const numero = await valider(nom, naissance)
    const refusee = modale() !== null && compteurs().libre === libresAvant
    if (!refusee) litVise = null
    verifier(refusee, `la saisie est acceptée : le lit ${numero} n’est plus libre`)
    const messages = tous('erreur').filter((element) => visible(element) && texteDe(element))
    verifier(messages.length > 0, 'la saisie est refusée sans message d’erreur dans la page')
  }

  async function verifierAffectation(nom, naissance) {
    const avant = compteurs()
    const numero = await valider(nom, naissance)
    litVise = null
    verifier(modale() === null, 'la modale reste ouverte : la saisie est refusée')
    verifierCompteurs({ libre: avant.libre - 1, occupe: avant.occupe + 1 })
    return numero
  }

  const dateIso = (date) =>
    [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((partie) => String(partie).padStart(2, '0'))
      .join('-')

  function demain() {
    const date = new Date()
    date.setDate(date.getDate() + 1)
    return dateIso(date)
  }

  function nomAccessible(champ) {
    if (champ.getAttribute('aria-label')) return true
    const titre = champ.getAttribute('aria-labelledby')
    if (titre && document.getElementById(titre.split(' ')[0])) return true
    return [...(champ.labels ?? [])].some((etiquette) => texteDe(etiquette))
  }

  const CONTROLES = [
    {
      libelle: 'La page déclare sa langue, un titre d’onglet et un seul titre principal',
      async jouer() {
        verifier(document.documentElement.lang.startsWith('fr'), 'l’attribut lang n’est pas « fr »')
        verifier(document.title.trim(), 'la page n’a pas de titre d’onglet')
        const titres = document.querySelectorAll('h1').length
        verifier(titres === 1, `${titres} titre(s) h1 au lieu d’un seul`)
      }
    },
    {
      libelle: 'Les compteurs de départ sont justes',
      async jouer() {
        verifierCompteurs(ATTENDU)
      }
    },
    {
      libelle: 'Les 30 lits sont affichés avec leur statut',
      async jouer() {
        const affiches = lits()
        verifier(affiches.length === NOMBRE_DE_LITS, `${affiches.length} lits affichés`)
        for (const [statut, nombre] of Object.entries(ATTENDU)) {
          const trouves = affiches.filter((element) => element.dataset.statut === statut).length
          verifier(trouves === nombre, `${trouves} lits « ${statut} » au lieu de ${nombre}`)
        }
      }
    },
    {
      libelle: 'Un lit occupé affiche son patient',
      async jouer() {
        verifier(texteDe(lit('201')).includes('Garnier'), 'le lit 201 n’affiche pas « Garnier »')
      }
    },
    {
      libelle: 'Le filtre « libre » ne garde que les lits libres',
      async jouer() {
        await filtrer('libre')
        const affiches = lits()
        const tousLibres = affiches.every((element) => element.dataset.statut === 'libre')
        verifier(
          affiches.length === ATTENDU.libre && tousLibres,
          `${affiches.length} lits affichés`
        )
      }
    },
    {
      libelle: 'Les compteurs ne bougent pas sous un filtre et une recherche',
      async jouer() {
        await filtrer('nettoyage')
        await chercher('204')
        verifierCompteurs(ATTENDU)
      }
    },
    {
      libelle: 'Le filtre actif est annoncé au lecteur d’écran',
      async jouer() {
        await filtrer('occupe')
        const commandes = tous('filtre-statut')
        if (commandes.some((element) => element.tagName === 'SELECT')) return
        const actif = commandes.find((element) => element.dataset.statut === 'occupe')
        const annonce =
          actif.checked === true ||
          ATTRIBUTS_D_ETAT.some((attribut) =>
            ['true', 'page'].includes(actif.getAttribute(attribut))
          )
        verifier(annonce, 'le bouton actif ne porte ni aria-pressed ni état équivalent')
      }
    },
    {
      libelle: 'La recherche trouve un lit par son numéro',
      async jouer() {
        await chercher('207')
        verifier(numeros(lits()).join() === '207', `lits affichés : ${numeros(lits()).join(', ')}`)
      }
    },
    {
      libelle: 'La recherche ignore les majuscules et les accents',
      async jouer() {
        await chercher('LEFEVRE')
        verifier(numeros(lits()).join() === '203', `« LEFEVRE » : ${lits().length} lit(s)`)
        await chercher('hélène')
        verifier(numeros(lits()).join() === '201', `« hélène » : ${lits().length} lit(s)`)
      }
    },
    {
      libelle: 'Le filtre et la recherche se combinent',
      async jouer() {
        const attendus = numeros(
          lits().filter(
            (element) => element.dataset.statut === 'occupe' && element.dataset.lit.includes('21')
          )
        )
        await filtrer('occupe')
        await chercher('21')
        const affiches = numeros(lits())
        verifier(
          affiches.join() === attendus.join(),
          `affichés : ${affiches.join(', ')} ; attendus : ${attendus.join(', ')}`
        )
      }
    },
    {
      libelle: 'La page dit quand aucun lit ne correspond, et seulement alors',
      async jouer() {
        verifier(!tous('aucun-resultat').some(visible), 'le message s’affiche avec 30 lits')
        await chercher('zzzz')
        verifier(lits().length === 0, `${lits().length} lit(s) pour « zzzz »`)
        const message = tous('aucun-resultat').find(visible)
        verifier(message && texteDe(message), 'aucun message quand la liste est vide')
      }
    },
    {
      libelle: 'Le champ de recherche a un nom lisible par un lecteur d’écran',
      async jouer() {
        verifier(nomAccessible(un('recherche')), 'ni étiquette ni aria-label sur la recherche')
      }
    },
    {
      libelle: 'Chaque lit libre, et lui seul, porte un vrai bouton « affecter »',
      async jouer() {
        const boutons = tous('affecter').filter(affiche)
        verifier(boutons.length === ATTENDU.libre, `${boutons.length} boutons « affecter »`)
        const dansUnLitLibre = boutons.every(
          (bouton) => bouton.closest('[data-test="lit"]')?.dataset.statut === 'libre'
        )
        verifier(dansUnLitLibre, 'un bouton « affecter » est hors d’un lit libre')
        verifier(
          boutons.every((bouton) => bouton.tagName === 'BUTTON'),
          'le bouton n’est pas un élément <button>'
        )
      }
    },
    {
      libelle: 'La modale est fermée au départ et s’annonce comme une boîte de dialogue nommée',
      async jouer() {
        verifier(modale() === null, 'la modale est visible avant tout clic')
        litVise = await ouvrirModale()
        const boite = modale()
        const dialogue =
          boite.closest('dialog, [role="dialog"], [role="alertdialog"]') ??
          boite.querySelector('dialog, [role="dialog"], [role="alertdialog"]')
        verifier(dialogue, 'ni élément <dialog> ni rôle « dialog »')
        const modaleAnnoncee =
          (dialogue.tagName === 'DIALOG' && dialogue.matches(':modal')) ||
          dialogue.getAttribute('aria-modal') === 'true'
        verifier(modaleAnnoncee, 'le dialogue n’est pas annoncé comme modal')
        verifier(nomAccessible(dialogue), 'le dialogue n’a pas de nom (aria-labelledby)')
      }
    },
    {
      libelle: 'À l’ouverture, le focus est dans la modale et ses champs ont une étiquette',
      async jouer() {
        await modaleOuverte()
        verifier(modale().contains(document.activeElement), 'le focus reste hors de la modale')
        verifier(nomAccessible(un('champ-nom')), 'le champ nom n’a pas d’étiquette')
        verifier(nomAccessible(un('champ-naissance')), 'le champ date n’a pas d’étiquette')
      }
    },
    {
      libelle: 'Une saisie vide est refusée avec un message',
      async jouer() {
        await verifierRefus('', '')
      }
    },
    {
      libelle: 'Une erreur de saisie est reliée à son champ pour le lecteur d’écran',
      async jouer() {
        await valider('', '')
        const champ = un('champ-nom')
        verifier(champ.getAttribute('aria-invalid') === 'true', 'le champ nom n’a pas aria-invalid')
        const description = (champ.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .map((id) => document.getElementById(id))
          .find((element) => element && texteDe(element))
        verifier(description, 'aria-describedby ne désigne aucun message')
      }
    },
    {
      libelle: 'Un nom d’un seul caractère entouré d’espaces est refusé',
      async jouer() {
        await verifierRefus('   A   ', '1980-05-17')
      }
    },
    {
      libelle: 'Une date de naissance absente est refusée',
      async jouer() {
        await verifierRefus('Camille Essai', '')
      }
    },
    {
      libelle: 'Une date de naissance future est refusée',
      async jouer() {
        await verifierRefus('Camille Essai', demain())
      }
    },
    {
      libelle: 'Une date de naissance d’avant 1900 est refusée',
      async jouer() {
        await verifierRefus('Camille Essai', '1899-12-31')
      }
    },
    {
      libelle: 'Une affectation valable occupe le lit et met à jour liste et compteurs',
      async jouer() {
        const numero = await verifierAffectation('Camille Essai', '1980-05-17')
        const affecte = lit(numero)
        verifier(affecte?.dataset.statut === 'occupe', `le lit ${numero} n’est pas « occupé »`)
        verifier(
          texteDe(affecte).includes('Camille Essai'),
          'le patient n’apparaît pas dans le lit'
        )
        verifier(tous('affecter', affecte).length === 0, 'le lit garde son bouton « affecter »')
      }
    },
    {
      libelle: 'Les limites sont acceptées : nom de deux caractères, né aujourd’hui',
      async jouer() {
        await verifierAffectation('Li', dateIso(new Date()))
      }
    },
    {
      libelle: 'La limite basse est acceptée : né le 1er janvier 1900',
      async jouer() {
        await verifierAffectation('Aline Doyenne', '1900-01-01')
      }
    },
    {
      libelle: 'La recherche trouve un patient qui vient d’être affecté',
      async jouer() {
        await chercher('doyenne')
        verifier(lits().length === 1, `« doyenne » : ${lits().length} lit(s)`)
      }
    },
    {
      libelle: 'Sous le filtre « libre », un lit affecté quitte la liste',
      async jouer() {
        await filtrer('libre')
        const avant = lits().length
        const numero = await verifierAffectation('Sacha Filtre', '1975-02-03')
        verifier(lit(numero) === undefined, `le lit ${numero} reste affiché parmi les libres`)
        verifier(lits().length === avant - 1, `${lits().length} lits libres affichés`)
      }
    },
    {
      libelle: 'Un nom saisi s’affiche tel quel, sans devenir du HTML',
      async jouer() {
        const numero = await verifierAffectation('<i id="injecte">Test</i>', '1975-02-03')
        verifier(document.getElementById('injecte') === null, 'le nom saisi est injecté en HTML')
        verifier(texteDe(lit(numero)).includes('<i id='), 'le nom n’est pas affiché tel quel')
      }
    }
  ]

  /** Joue tous les contrôles. Un contrôle qui n'a pas pu se dérouler est un échec. */
  async function jouer() {
    const resultats = []
    for (const controle of CONTROLES) {
      let echec = null
      try {
        await toutAfficher()
        await controle.jouer()
      } catch (erreur) {
        echec = erreur.message
      }
      resultats.push({ libelle: controle.libelle, echec })
    }
    return resultats
  }

  /** Remet la page à plat et ouvre la modale, pour les contrôles au clavier. */
  async function preparerLeClavier() {
    try {
      // Une modale restée ouverte par un contrôle manqué fausserait la suite.
      if (modale() !== null) return 'une modale est restée ouverte après les contrôles'
      await toutAfficher()
      await ouvrirModale()
      return null
    } catch (erreur) {
      return erreur.message
    }
  }

  function etatDuFocus() {
    finirLesAnimations()
    const boite = modale()
    return {
      modaleOuverte: boite !== null,
      focusDansLaModale: boite !== null && boite.contains(document.activeElement),
      focusPerdu: document.activeElement === document.body || document.activeElement === null
    }
  }

  return { jouer, preparerLeClavier, etatDuFocus, erreursDeScript: () => erreursDeScript }
}
