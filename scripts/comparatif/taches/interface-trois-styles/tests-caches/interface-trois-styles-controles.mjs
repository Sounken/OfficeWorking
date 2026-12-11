// Point d'entrée Electron des tests cachés de la tâche « interface-trois-styles » : charge chaque
// page dans une fenêtre cachée, la manie (souris, vraies touches) et écrit les constats en JSON.
// Lancé par interface-trois-styles.test.mjs, jamais à la main.
//   electron interface-trois-styles-controles.mjs <entree.json> <sortie.json>

import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, session } from 'electron'

const BUREAU = { largeur: 1440, hauteur: 900 }
const TELEPHONE = { largeur: 390, hauteur: 844 }
const ATTENTE_APRES_CHARGEMENT_MS = 700
const PAUSE_TOUCHE_MS = 40
const PAUSE_APRES_SAISIE_MS = 400
const TABULATIONS_MAX = 60
const DELAI_MAX_MS = 240 * 1000
const PROTOCOLES_INTERNES = ['devtools:', 'chrome:', 'about:', 'data:', 'blob:']

const [entree, sortie] = process.argv.slice(-2)
const { pages, attendu } = JSON.parse(readFileSync(entree, 'utf8'))
const pause = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms))

// Les mesures de mise en page se font en pixels CSS, quel que soit l'écran du poste.
app.commandLine.appendSwitch('force-device-scale-factor', '1')
// Chaque fenêtre est détruite après sa page : sans ceci, Electron quitterait à la première.
app.on('window-all-closed', () => {})

function echouer(message) {
  process.stderr.write(`${message}\n`)
  app.exit(1)
}

setTimeout(() => echouer('Les contrôles ne se sont pas terminés à temps.'), DELAI_MAX_MS).unref()

/**
 * Installée dans la page (son texte y est envoyé) : rend les fonctions que les contrôles
 * appellent. Elle ne peut rien utiliser qui soit défini hors d'elle.
 */
function installer(attendu) {
  const PAUSE_MS = 250
  const ATTRIBUTS_D_ETAT = ['aria-pressed', 'aria-selected', 'aria-current', 'aria-checked']
  const erreurs = []
  window.addEventListener('error', (evenement) => erreurs.push(evenement.message))
  window.addEventListener('unhandledrejection', (evenement) =>
    erreurs.push(String(evenement.reason))
  )

  /** Dans une fenêtre cachée, une animation n'avance pas seule : on la mène à sa fin. */
  function finirLesAnimations() {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
    }
  }
  async function pause(ms = PAUSE_MS) {
    await new Promise((resoudre) => setTimeout(resoudre, ms))
    finirLesAnimations()
  }
  const verifier = (condition, constat) => {
    if (!condition) throw new Error(constat)
  }
  const tous = (repere, racine = document) => [
    ...racine.querySelectorAll(`[data-test="${repere}"]`)
  ]
  const affiche = (element) => element.checkVisibility({ visibilityProperty: true })
  const visible = (element) =>
    element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  const texteDe = (element) => element.textContent.replace(/\s+/g, ' ').trim()
  const plat = (texte) =>
    texte
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  const ATTRIBUTS_DITS = ['aria-label', 'aria-description', 'title', 'datetime', 'alt']
  /** Ce que l'élément montre ou dit : son texte et les attributs lus par un lecteur d'écran. */
  function texteRiche(element) {
    const attributs = [element, ...element.querySelectorAll('*')].flatMap((noeud) =>
      ATTRIBUTS_DITS.map((attribut) => noeud.getAttribute(attribut) ?? '')
    )
    return [texteDe(element), ...attributs].join(' ')
  }
  const MOIS = [
    'janv|jan',
    'fevr|fev|feb',
    'mars|mar',
    'avr|apr',
    'mai|may',
    'juin|jun',
    'juil|jul',
    'aout|aug',
    'sept|sep',
    'oct',
    'nov',
    'dec'
  ]
  /** La date ISO `iso` écrite dans `texte` : 2026-11-19, 19/11/2026, 19.11, 19 nov., 19 novembre… */
  function dateEcrite(texte, iso) {
    const lu = plat(texte)
    if (lu.includes(iso)) return true
    const [, mois, jour] = iso.split('-').map(Number)
    const motifs = [
      `(^|\\D)0?${jour}[/.-]0?${mois}(\\D|$)`,
      `(^|\\D)0?${jour}(er)?\\s*(${MOIS[mois - 1]})`
    ]
    return motifs.some((motif) => new RegExp(motif).test(lu))
  }
  /**
   * Les en-têtes des groupes qui contiennent la mission sans contenir toute la liste : une
   * colonne « Bloquée » dit le statut de ses missions.
   */
  function enTetesDuGroupe(element) {
    const total = missions().length
    const textes = []
    for (
      let groupe = element.parentElement;
      groupe && groupe !== document.body;
      groupe = groupe.parentElement
    ) {
      if (tous('mission', groupe).filter(affiche).length >= total) break
      const parIds = (groupe.getAttribute('aria-labelledby') ?? '')
        .split(/\s+/)
        .map((id) => id && document.getElementById(id))
        .filter(Boolean)
      const entetes = [
        ...groupe.querySelectorAll('h1, h2, h3, h4, h5, h6, legend, caption')
      ].filter((entete) => !entete.closest('[data-test="mission"]'))
      textes.push(groupe.getAttribute('aria-label') ?? '', ...[...parIds, ...entetes].map(texteDe))
    }
    return textes.join(' ')
  }
  /** Les styles qui se voient, de la mission et de tout ce qu'elle contient, pseudo-éléments compris. */
  function stylesVus(element) {
    const PROPRIETES = [
      'color',
      'backgroundColor',
      'borderLeftColor',
      'borderTopColor',
      'outlineColor',
      'fontWeight',
      'fontStyle',
      'textDecorationLine',
      'content'
    ]
    const vus = new Set()
    for (const noeud of [element, ...element.querySelectorAll('*')]) {
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(noeud, pseudo)
        if (pseudo && (style.content === 'none' || style.content === 'normal')) continue
        vus.add(PROPRIETES.map((propriete) => style[propriete]).join('|'))
      }
    }
    return vus
  }
  function un(repere) {
    const elements = tous(repere)
    const element = elements.find(visible) ?? elements[0]
    verifier(element, `repère « ${repere} » introuvable`)
    return element
  }
  const missions = () => tous('mission').filter(affiche)
  const mission = (id) => missions().find((element) => element.dataset.id === id)
  const ACTIVABLE = 'button, a[href], summary, [tabindex]:not([tabindex="-1"])'
  const activable = (element) =>
    element.matches(ACTIVABLE) ? element : element.querySelector(ACTIVABLE)

  function comparer(attendus, quoi) {
    const lus = missions().map((element) => element.dataset.id)
    const enTrop = lus.filter((id) => !attendus.includes(id))
    const manquants = attendus.filter((id) => !lus.includes(id))
    const doublons = lus.length !== new Set(lus).size
    verifier(
      enTrop.length === 0 && manquants.length === 0 && !doublons,
      `${quoi} : ${lus.length} missions affichées au lieu de ${attendus.length}` +
        (manquants.length ? `, absente : ${manquants[0]}` : '') +
        (enTrop.length ? `, en trop : ${enTrop[0]}` : '') +
        (doublons ? ', une mission affichée deux fois' : '')
    )
  }

  function saisir(champ, valeur) {
    champ.value = valeur
    champ.dispatchEvent(new Event('input', { bubbles: true }))
    champ.dispatchEvent(new Event('change', { bubbles: true }))
  }

  async function choisir(repere, valeur) {
    const commandes = tous(repere)
    verifier(commandes.length > 0, `repère « ${repere} » introuvable`)
    const liste = commandes.find((element) => element.tagName === 'SELECT')
    if (liste) {
      verifier(
        [...liste.options].some((option) => option.value === valeur),
        `le filtre « ${repere} » n'a pas d'option de valeur « ${valeur} »`
      )
      saisir(liste, valeur)
    } else {
      const bouton = commandes.find(
        (element) => (element.dataset.valeur ?? element.getAttribute('value')) === valeur
      )
      verifier(bouton, `le filtre « ${repere} » n'a pas de bouton data-valeur="${valeur}"`)
      bouton.click()
    }
    await pause()
  }

  async function toutAfficher() {
    saisir(un('recherche'), '')
    await pause()
    await choisir('filtre-statut', 'tous')
    await choisir('filtre-priorite', 'tous')
  }

  function lireCompteurs() {
    const lus = {}
    for (const cle of Object.keys(attendu.compteurs)) {
      const trouve = texteDe(un(`compteur-${cle}`)).match(/\d+/)
      lus[cle] = trouve ? Number(trouve[0]) : null
    }
    return lus
  }
  const enClair = (nombres) =>
    Object.entries(nombres)
      .map(([cle, nombre]) => `${cle} ${nombre}`)
      .join(', ')
  function verifierCompteurs(quand) {
    const lus = lireCompteurs()
    const justes = Object.keys(attendu.compteurs).every(
      (cle) => lus[cle] === attendu.compteurs[cle]
    )
    verifier(
      justes,
      `${quand}, compteurs lus : ${enClair(lus)} ; attendus : ${enClair(attendu.compteurs)}`
    )
  }

  const messagesVides = () =>
    tous('aucun-resultat').filter((element) => visible(element) && texteDe(element))
  const detailOuvert = () =>
    tous('detail').find((element) => visible(element) && texteDe(element)) ?? null
  const annonce = (element) =>
    element.closest(
      '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"]'
    ) !== null
  const parDessus = (element) =>
    element.closest('dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]') !== null

  function nomAccessible(champ) {
    if (champ.getAttribute('aria-label')?.trim()) return true
    const ids = champ.getAttribute('aria-labelledby')?.split(/\s+/) ?? []
    if (ids.some((id) => document.getElementById(id) && texteDe(document.getElementById(id))))
      return true
    return [...(champ.labels ?? [])].some((etiquette) => texteDe(etiquette))
  }

  function verifierDetail(id) {
    const detail = detailOuvert()
    verifier(detail, `le détail de ${id} ne s'affiche pas`)
    const { textes, libelles, avancement, echeance } = attendu.detail[id]
    const contenu = texteRiche(detail)
    for (const attenduDansLeDetail of textes) {
      verifier(
        plat(contenu).includes(plat(attenduDansLeDetail)),
        `le détail de ${id} ne montre pas « ${attenduDansLeDetail} »`
      )
    }
    for (const libelle of libelles) {
      verifier(
        plat(contenu).includes(plat(libelle)),
        `le détail de ${id} ne dit pas « ${libelle} »`
      )
    }
    const jauge = [...detail.querySelectorAll('[aria-valuenow], progress, meter')].some(
      (element) => Number(element.getAttribute('aria-valuenow') ?? element.value) === avancement
    )
    verifier(
      jauge || new RegExp(`(^|\\D)${avancement}\\s*%`).test(contenu),
      `le détail de ${id} ne montre pas l’avancement (${avancement} %)`
    )
    verifier(
      dateEcrite(contenu, echeance),
      `le détail de ${id} ne montre pas l’échéance (${echeance})`
    )
    return detail
  }

  function rgb(couleur) {
    const trouve = couleur.match(/rgba?\(([^)]+)\)/)
    if (!trouve) return null
    const [r, v, b, a = 1] = trouve[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number)
    return a < 0.05 ? null : [r, v, b]
  }
  /** La couleur de fond réellement vue sous un élément : la première opaque en remontant. */
  function fondSous(element) {
    for (let courant = element; courant; courant = courant.parentElement) {
      const couleur = rgb(getComputedStyle(courant).backgroundColor)
      if (couleur) return couleur
    }
    return [255, 255, 255]
  }
  function elementDuTitre(element, id) {
    const titre = attendu.titres[id]
    const parcours = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let noeud = parcours.nextNode(); noeud; noeud = parcours.nextNode()) {
      if (titre && noeud.textContent.includes(titre.slice(0, 14))) return noeud.parentElement
    }
    return element
  }
  /**
   * Ce qui peut marquer le focus : l'élément, ses pseudo-éléments, son parent (:focus-within)
   * et la mission qui le contient.
   */
  function styleDeFocus(element) {
    const lire = (cible, pseudo = null) => {
      if (!cible) return ''
      const style = getComputedStyle(cible, pseudo)
      return [
        style.outlineStyle,
        style.outlineWidth,
        style.outlineColor,
        style.boxShadow,
        style.backgroundColor,
        style.borderTopColor,
        style.borderLeftColor,
        style.borderBottomColor,
        style.textDecorationLine,
        style.color,
        style.content,
        style.opacity,
        style.transform
      ].join('|')
    }
    const cibles = [element, element?.parentElement, element?.closest('[data-test="mission"]')]
    return cibles
      .flatMap((cible) => [lire(cible), lire(cible, '::before'), lire(cible, '::after')])
      .join('#')
  }

  return {
    erreurs: () => erreurs,

    async liste() {
      comparer(attendu.tous, 'à l’ouverture')
      for (const element of missions()) {
        const id = element.dataset.id
        const ligne = attendu.lignes[id]
        const contenu = plat(texteRiche(element))
        const groupe = plat(enTetesDuGroupe(element))
        verifier(contenu.includes(plat(ligne.titre)), `la mission ${id} n’affiche pas son titre`)
        verifier(
          contenu.includes(plat(ligne.responsable)),
          `la mission ${id} n’affiche pas le nom de son responsable (${ligne.responsable})`
        )
        for (const [quoi, libelle] of [
          ['statut', ligne.statut],
          ['priorité', ligne.priorite]
        ]) {
          verifier(
            contenu.includes(plat(libelle)) || groupe.includes(plat(libelle)),
            `la mission ${id} n’affiche pas son ${quoi} « ${libelle} »`
          )
        }
        verifier(
          dateEcrite(contenu, ligne.echeance),
          `la mission ${id} n’affiche pas son échéance (${ligne.echeance})`
        )
      }
      const { enRetard, aLHeure } = attendu.retard
      const [retardee, alheure] = [mission(enRetard), mission(aLHeure)]
      const ditRetard = (element) => /retard/.test(plat(texteRiche(element)))
      verifier(
        !ditRetard(alheure),
        `la mission ${aLHeure}, à échéance le jour de la mise à jour, est dite en retard`
      )
      const marquee =
        ditRetard(retardee) ||
        [...stylesVus(retardee)].some((style) => !stylesVus(alheure).has(style))
      verifier(
        marquee,
        `la mission en retard ${enRetard} ne se distingue pas de ${aLHeure}, à l’heure, de même statut et priorité`
      )
    },

    async compteurs() {
      verifierCompteurs('à l’ouverture')
      await choisir('filtre-statut', 'bloquee')
      await choisir('filtre-priorite', 'haute')
      verifierCompteurs('avec un filtre')
      await toutAfficher()
    },

    async filtres() {
      await choisir('filtre-statut', 'bloquee')
      comparer(attendu.filtres.bloquee, 'statut « bloquee »')
      await choisir('filtre-priorite', 'critique')
      await choisir('filtre-statut', 'en-cours')
      comparer(attendu.filtres.critiqueEnCours, 'statut « en-cours » et priorité « critique »')
      await choisir('filtre-statut', 'tous')
      comparer(attendu.filtres.critique, 'priorité « critique »')
      await toutAfficher()
      comparer(attendu.tous, 'filtres remis à « tous »')
    },

    /** Vide la recherche et y met le focus : la frappe vient ensuite du processus principal. */
    async preparerLaFrappe() {
      const champ = un('recherche')
      saisir(champ, '')
      await pause()
      champ.focus()
      verifier(document.activeElement === champ, 'le champ de recherche ne prend pas le focus')
    },

    async constaterRecherche(terme) {
      await pause(100)
      comparer(attendu.recherches[terme], `recherche « ${terme} »`)
    },

    async avantEtatVide() {
      verifier(
        messagesVides().length === 0,
        'le message « aucun résultat » est affiché alors que des missions le sont'
      )
      await choisir('filtre-statut', 'terminee')
    },

    async constaterEtatVide() {
      await pause(100)
      comparer([], 'statut « terminee » et recherche sans résultat')
      const messages = messagesVides()
      verifier(
        messages.length > 0,
        'aucun message n’est affiché quand aucune mission ne correspond'
      )
      verifier(
        messages.some(annonce),
        'le message « aucun résultat » n’est pas dans une zone annoncée (aria-live ou role="status")'
      )
      await toutAfficher()
      comparer(attendu.tous, 'après l’état vide, filtres remis à « tous »')
      verifier(
        messagesVides().length === 0,
        'le message « aucun résultat » reste affiché après la remise à zéro'
      )
    },

    /** Donne le focus à l'élément qui ouvre la mission, avant une vraie touche Entrée. */
    async focaliser(id) {
      const element = mission(id)
      verifier(element, `la mission ${id} n’est pas affichée`)
      const cible = activable(element)
      verifier(cible, `la mission ${id} n’a aucun élément atteignable au clavier`)
      element.scrollIntoView({ block: 'center' })
      cible.focus()
      verifier(document.activeElement === cible, `la mission ${id} ne prend pas le focus`)
    },

    async constaterDetailAuClavier(id) {
      await pause()
      const detail = verifierDetail(id)
      const focusDedans = detail.contains(document.activeElement)
      verifier(
        focusDedans || annonce(detail),
        'à l’ouverture du détail, le focus n’y va pas et la zone n’est pas annoncée (aria-live) : un lecteur d’écran ne le sait pas'
      )
      return { parDessus: parDessus(detail) }
    },

    async constaterFermeture(id) {
      await pause()
      verifier(
        detailOuvert() === null || !parDessus(detailOuvert()),
        'la touche Échap ne ferme pas le détail'
      )
      const element = mission(id)
      verifier(
        element?.contains(document.activeElement),
        `après Échap, le focus ne revient pas à la mission ${id}`
      )
    },

    async ouvrirALaSouris(id, idPrecedent) {
      const element = mission(id)
      verifier(element, `la mission ${id} n’est pas affichée`)
      const cible = activable(element) ?? element
      cible.click()
      await pause()
      verifierDetail(id)
      const ancien = attendu.detail[idPrecedent]?.textes[1]
      verifier(
        !ancien || !texteDe(detailOuvert()).includes(ancien),
        `le détail de ${id} montre encore celui de ${idPrecedent}`
      )
    },

    preparerLeClavier() {
      document.activeElement?.blur()
      window.scrollTo(0, 0)
    },

    focusActuel() {
      const actif = document.activeElement
      if (!actif || actif === document.body) return null
      const repere = actif.closest('[data-test]')?.dataset.test ?? null
      return repere
    },

    /** Le style de l'élément qui a le focus, puis sans le focus : ils doivent différer. */
    comparerLeFocus() {
      finirLesAnimations()
      const actif = document.activeElement
      const avec = styleDeFocus(actif)
      actif.blur()
      finirLesAnimations()
      const sans = styleDeFocus(actif)
      actif.focus({ focusVisible: true })
      return avec !== sans
    },

    async accessibilite() {
      verifier(
        document.documentElement.lang.trim(),
        'la page ne déclare pas sa langue (attribut lang)'
      )
      verifier(
        nomAccessible(un('recherche')),
        'le champ de recherche n’a pas de nom accessible (label ou aria-label)'
      )
      for (const repere of ['filtre-statut', 'filtre-priorite']) {
        const commandes = tous(repere)
        const liste = commandes.find((element) => element.tagName === 'SELECT')
        if (liste) {
          verifier(nomAccessible(liste), `le filtre « ${repere} » n’a pas de nom accessible`)
          continue
        }
        const valeur = repere === 'filtre-statut' ? 'en-revue' : 'basse'
        await choisir(repere, valeur)
        const choisi = commandes.find(
          (element) => (element.dataset.valeur ?? element.getAttribute('value')) === valeur
        )
        const etatDit =
          choisi.checked === true ||
          ATTRIBUTS_D_ETAT.some((attribut) =>
            ['true', 'page'].includes(choisi.getAttribute(attribut))
          )
        verifier(
          etatDit,
          `le bouton choisi du filtre « ${repere} » ne dit pas qu’il est choisi (aria-pressed, aria-checked…)`
        )
      }
      await toutAfficher()
      const sansAcces = missions().filter((element) => !activable(element))
      verifier(
        sansAcces.length === 0,
        `${sansAcces.length} missions n’ont aucun élément atteignable au clavier`
      )
    },

    /** Les mesures qui comparent les trois directions, en pixels CSS, sur l'écran de bureau. */
    mesures() {
      finirLesAnimations()
      const dansLaVue = missions().filter((element) => {
        const cadre = element.getBoundingClientRect()
        return (
          cadre.width > 0 &&
          cadre.bottom > 0 &&
          cadre.top < innerHeight &&
          cadre.right > 0 &&
          cadre.left < innerWidth
        )
      })
      if (dansLaVue.length === 0) return null
      const cadres = dansLaVue.map((element) => element.getBoundingClientRect())
      const mediane = (valeurs) =>
        [...valeurs].sort((a, b) => a - b)[Math.floor(valeurs.length / 2)]
      const gauches = cadres.map((cadre) => cadre.left).sort((a, b) => a - b)
      const colonnes = gauches.filter(
        (gauche, rang) => rang === 0 || gauche - gauches[rang - 1] > 40
      ).length
      const premier = dansLaVue[0]
      const titre = elementDuTitre(premier, premier.dataset.id)
      const style = getComputedStyle(titre)
      return {
        visibles: dansLaVue.length,
        colonnes,
        hauteur: mediane(cadres.map((cadre) => cadre.height)),
        largeur: mediane(cadres.map((cadre) => cadre.width)) / innerWidth,
        police: style.fontFamily.split(',')[0].replace(/["']/g, '').trim().toLowerCase(),
        taille: Number.parseFloat(style.fontSize),
        fondPage: fondSous(document.body),
        fondMission: fondSous(titre),
        texte: rgb(style.color) ?? [0, 0, 0]
      }
    },

    async petitEcranAvantDetail() {
      const largeur = document.documentElement.clientWidth
      verifier(
        document.documentElement.scrollWidth <= largeur + 1,
        `la page défile en largeur (${document.documentElement.scrollWidth} px pour ${largeur})`
      )
      const affichees = missions()
      verifier(
        affichees.length === attendu.tous.length,
        `${affichees.length} missions affichées au lieu de ${attendu.tous.length}`
      )
      for (const element of affichees) {
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
          const { overflowX } = getComputedStyle(parent)
          verifier(
            !['auto', 'scroll'].includes(overflowX) || parent.scrollWidth <= parent.clientWidth + 1,
            `la mission ${element.dataset.id} est dans une zone qui défile en largeur (${parent.scrollWidth} px pour ${parent.clientWidth})`
          )
        }
        const cadre = element.getBoundingClientRect()
        verifier(
          cadre.left >= -1 && cadre.right <= largeur + 1,
          `la mission ${element.dataset.id} dépasse de l’écran`
        )
        const taille = Number.parseFloat(
          getComputedStyle(elementDuTitre(element, element.dataset.id)).fontSize
        )
        verifier(
          taille >= 12,
          `le titre de la mission ${element.dataset.id} est écrit en ${taille} px`
        )
      }
    },

    async petitEcranApresDetail(id) {
      await pause()
      // Une ouverture animée se mesure une fois finie.
      await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})))
      const detail = verifierDetail(id)
      // Un détail réglé sur 100vw compte la barre de défilement du poste de contrôle, qu'un téléphone
      // n'a pas : il peut déborder de sa largeur exacte, d'un côté ou de l'autre, pas davantage.
      const largeur = window.innerWidth
      const barre = largeur - document.documentElement.clientWidth
      const cadre = detail.getBoundingClientRect()
      verifier(
        cadre.width <= largeur + 1 && cadre.left >= -barre - 1 && cadre.right <= largeur + 1,
        `le détail dépasse de l’écran (de ${Math.round(cadre.left)} à ${Math.round(cadre.right)} px, pour ${largeur} px)`
      )
      verifier(
        document.documentElement.scrollWidth <= largeur + 1,
        'avec le détail ouvert, la page défile en largeur'
      )
    }
  }
}

async function appuyer(contenu, touche, modificateurs = []) {
  contenu.sendInputEvent({ type: 'keyDown', keyCode: touche, modifiers: modificateurs })
  if (touche === 'Enter') contenu.sendInputEvent({ type: 'char', keyCode: '\r' })
  contenu.sendInputEvent({ type: 'keyUp', keyCode: touche, modifiers: modificateurs })
  await pause(PAUSE_TOUCHE_MS)
}

async function taper(contenu, texte) {
  for (const caractere of texte) {
    contenu.sendInputEvent({ type: 'char', keyCode: caractere })
    await pause(PAUSE_TOUCHE_MS)
  }
  await pause(PAUSE_APRES_SAISIE_MS)
}

/** Une fenêtre cachée, la page chargée et les contrôles installés. */
async function ouvrir(chemin, taille, demandes) {
  const fenetre = new BrowserWindow({
    show: false,
    width: taille.largeur,
    height: taille.hauteur,
    useContentSize: true,
    paintWhenInitiallyHidden: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
  })
  const contenu = fenetre.webContents
  const erreurs = []
  contenu.on('console-message', (evenement) => {
    if (evenement.level === 'error') erreurs.push(evenement.message)
  })
  demandes.fenetres.add(contenu.id)
  const dansLaPage = (code) => contenu.executeJavaScript(code, true)
  const charger = async () => {
    await fenetre.loadFile(chemin)
    await pause(ATTENTE_APRES_CHARGEMENT_MS)
    await dansLaPage(`window.__c = (${installer})(${JSON.stringify(attendu)}); true`)
    contenu.focus()
  }
  await charger()
  return { fenetre, contenu, erreurs, dansLaPage, recharger: charger }
}

/** Joue un contrôle : rend `null` s'il passe, le constat sinon. */
async function constat(etapes) {
  try {
    await etapes()
    return null
  } catch (erreur) {
    return String(erreur.message ?? erreur)
      .replace(/^Error invoking remote method.*?: /, '')
      .replace(/^Error: /, '')
  }
}

async function controlerAuBureau(chemin, demandes) {
  const constats = {}
  const { fenetre, contenu, erreurs, dansLaPage, recharger } = await ouvrir(
    chemin,
    BUREAU,
    demandes
  )
  const appel = (methode, ...arguments_) =>
    dansLaPage(
      `window.__c.${methode}(${arguments_.map((valeur) => JSON.stringify(valeur)).join(', ')})`
    )

  const mesures = await dansLaPage('window.__c.mesures()').catch(() => null)
  constats.liste = await constat(() => appel('liste'))
  constats.compteurs = await constat(() => appel('compteurs'))
  constats.filtres = await constat(() => appel('filtres'))
  constats.recherche = await constat(async () => {
    for (const terme of Object.keys(attendu.recherches)) {
      await appel('preparerLaFrappe')
      await taper(contenu, terme)
      await appel('constaterRecherche', terme)
    }
    await appel('preparerLaFrappe')
  })
  constats.etatVide = await constat(async () => {
    await appel('preparerLaFrappe')
    await appel('avantEtatVide')
    await appel('preparerLaFrappe')
    await taper(contenu, attendu.termeSansResultat)
    await appel('constaterEtatVide')
  })

  let parDessus = false
  // Page rechargée : un constat précédent en échec (état vide) laisserait ses filtres posés.
  constats.detail = await constat(async () => {
    await recharger()
    await appel('focaliser', attendu.missionDetail)
    await appuyer(contenu, 'Enter')
    ;({ parDessus } = await appel('constaterDetailAuClavier', attendu.missionDetail))
    if (parDessus) await appuyer(contenu, 'Escape')
    await appel('ouvrirALaSouris', attendu.secondeMission, attendu.missionDetail)
  })
  constats.echap = await constat(async () => {
    await recharger()
    await appel('focaliser', attendu.missionDetail)
    await appuyer(contenu, 'Enter')
    ;({ parDessus } = await appel('constaterDetailAuClavier', attendu.missionDetail))
    if (!parDessus) return
    await appuyer(contenu, 'Escape')
    await appel('constaterFermeture', attendu.missionDetail)
  })

  constats.clavier = await constat(async () => {
    await recharger()
    await appel('preparerLeClavier')
    const atteints = new Set()
    let focusVu = null
    const voulus = ['recherche', 'filtre-statut', 'filtre-priorite', 'mission']
    for (let rang = 0; rang < TABULATIONS_MAX; rang += 1) {
      await appuyer(contenu, 'Tab')
      const repere = await appel('focusActuel')
      if (repere) atteints.add(repere)
      if (repere === 'mission' && focusVu === null) focusVu = await appel('comparerLeFocus')
      if (voulus.every((voulu) => atteints.has(voulu)) && focusVu !== null) break
    }
    const manquants = voulus.filter((voulu) => !atteints.has(voulu))
    if (manquants.length)
      throw new Error(
        `après ${TABULATIONS_MAX} tabulations, jamais atteint au clavier : ${manquants.join(', ')}`
      )
    if (!focusVu)
      throw new Error('une mission qui a le focus clavier ne se distingue pas visuellement')
  })
  constats.accessibilite = await constat(async () => {
    await recharger()
    await appel('accessibilite')
  })

  const erreursDeScript = [
    ...erreurs,
    ...(await dansLaPage('window.__c.erreurs()').catch(() => []))
  ]
  fenetre.destroy()
  return { constats, mesures, erreursDeScript }
}

async function controlerAuTelephone(chemin, demandes) {
  const { fenetre, contenu, erreurs, dansLaPage } = await ouvrir(chemin, TELEPHONE, demandes)
  const appel = (methode, ...arguments_) =>
    dansLaPage(
      `window.__c.${methode}(${arguments_.map((valeur) => JSON.stringify(valeur)).join(', ')})`
    )
  const petitEcran = await constat(async () => {
    await appel('petitEcranAvantDetail')
    await appel('focaliser', attendu.missionDetail)
    await appuyer(contenu, 'Enter')
    await appel('petitEcranApresDetail', attendu.missionDetail)
  })
  const erreursDeScript = [
    ...erreurs,
    ...(await dansLaPage('window.__c.erreurs()').catch(() => []))
  ]
  fenetre.destroy()
  return { petitEcran, erreursDeScript }
}

app.whenReady().then(async () => {
  // Seules la page et son donnees.js sont permises ; le reste est refusé et relevé.
  const demandes = { autorisees: new Set(), relevees: [], fenetres: new Set() }
  session.defaultSession.webRequest.onBeforeRequest((requete, rappel) => {
    const adresse = requete.url.split('#')[0].split('?')[0]
    const permise =
      demandes.autorisees.has(adresse) ||
      PROTOCOLES_INTERNES.some((protocole) => requete.url.startsWith(protocole))
    if (!permise) demandes.relevees.push(requete.url)
    rappel({ cancel: !permise })
  })
  const resultats = []
  for (const page of pages) {
    demandes.autorisees = new Set([
      pathToFileURL(page.chemin).href,
      new URL('donnees.js', pathToFileURL(page.chemin)).href
    ])
    demandes.relevees = []
    try {
      const bureau = await controlerAuBureau(page.chemin, demandes)
      const telephone = await controlerAuTelephone(page.chemin, demandes)
      const erreursDeScript = [...bureau.erreursDeScript, ...telephone.erreursDeScript]
      resultats.push({
        fichier: page.fichier,
        mesures: bureau.mesures,
        constats: {
          ...bureau.constats,
          petitEcran: telephone.petitEcran,
          autonome:
            demandes.relevees.length === 0 ? null : `ressource demandée : ${demandes.relevees[0]}`,
          sansErreur:
            erreursDeScript.length === 0 ? null : `erreur JavaScript : ${erreursDeScript[0]}`
        }
      })
    } catch (erreur) {
      resultats.push({
        fichier: page.fichier,
        erreur: `La page n’a pas pu être contrôlée : ${erreur.message}`
      })
    }
  }
  writeFileSync(sortie, JSON.stringify(resultats))
  app.exit(0)
})
