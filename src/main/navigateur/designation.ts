import type { ElementMontre } from '@shared/contrat'

// Le script qui laisse l'utilisateur désigner un élément d'une page. Il tourne dans un monde
// isolé : la page ne voit ni ses fonctions ni son résultat. Ce qu'il rend vient quand même de la
// page : `lireDesignation` le relit comme une donnée étrangère.

const TEXTE_MAX = 600
const HTML_MAX = 3000

export interface Designation {
  element: Omit<ElementMontre, 'adresse' | 'image'>
  /** Cadre de l'élément dans la page visible, et la largeur que la page dit avoir. */
  cadre: { x: number; y: number; width: number; height: number; page: number }
}

export const SCRIPT_RENONCER = 'globalThis.__renoncer?.()'

export const SCRIPT_DESIGNER = `new Promise((rendre) => {
  globalThis.__renoncer?.()
  const cadre = document.createElement('div')
  cadre.style.cssText = 'all:initial;position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #2f7dd1;background:rgba(47,125,209,.15);border-radius:3px;display:none'
  document.documentElement.append(cadre)
  let vise = null
  const suivre = (e) => {
    vise = e.composedPath()[0]
    if (!(vise instanceof Element)) vise = null
    if (!vise) return
    const r = vise.getBoundingClientRect()
    Object.assign(cadre.style, { display: 'block', left: r.left - 2 + 'px', top: r.top - 2 + 'px', width: r.width + 'px', height: r.height + 'px' })
  }
  const retenir = (e) => { e.preventDefault(); e.stopImmediatePropagation() }
  const finir = (resultat) => {
    cadre.remove()
    for (const [nom, f] of ecoutes) window.removeEventListener(nom, f, true)
    delete globalThis.__renoncer
    // La page se redessine sans le cadre avant la photo.
    requestAnimationFrame(() => requestAnimationFrame(() => rendre(resultat)))
  }
  const selecteurDe = (element) => {
    const etapes = []
    for (let e = element; e && e !== document.documentElement; e = e.parentElement) {
      if (e.id) { etapes.unshift('#' + CSS.escape(e.id)); break }
      const freres = e.parentElement ? [...e.parentElement.children].filter((f) => f.localName === e.localName) : []
      etapes.unshift(e.localName + (freres.length > 1 ? ':nth-of-type(' + (freres.indexOf(e) + 1) + ')' : ''))
    }
    return etapes.join(' > ')
  }
  const choisir = (e) => {
    retenir(e)
    suivre(e)
    if (!vise) return
    const r = vise.getBoundingClientRect()
    const s = getComputedStyle(vise)
    const styles = {}
    for (const nom of ['display', 'color', 'background-color', 'font-family', 'font-size', 'font-weight', 'padding', 'margin', 'border', 'border-radius', 'width', 'height']) styles[nom] = s.getPropertyValue(nom)
    // Ce que l'utilisateur a tapé (mot de passe, donnée) n'est pas dans le HTML ; les valeurs
    // écrites par la page dans un champ sont retirées.
    const copie = vise.cloneNode(true)
    for (const champ of [copie, ...copie.querySelectorAll('input,textarea')]) if (champ.matches?.('input,textarea')) champ.removeAttribute('value')
    finir({
      element: { selecteur: selecteurDe(vise), texte: (vise.innerText ?? vise.textContent ?? '').trim().slice(0, ${TEXTE_MAX}), html: copie.outerHTML.slice(0, ${HTML_MAX}), styles },
      cadre: { x: r.x, y: r.y, width: r.width, height: r.height, page: innerWidth }
    })
  }
  const clavier = (e) => { if (e.key === 'Escape') { retenir(e); finir(null) } }
  const ecoutes = [['pointermove', suivre], ['click', choisir], ['keydown', clavier], ...['pointerdown', 'mousedown', 'pointerup', 'mouseup'].map((nom) => [nom, retenir])]
  for (const [nom, f] of ecoutes) window.addEventListener(nom, f, true)
  globalThis.__renoncer = () => finir(null)
})`

function texteBorne(valeur: unknown, max: number): string {
  return typeof valeur === 'string' ? valeur.slice(0, max) : ''
}

function nombre(valeur: unknown): number {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : 0
}

/** Relit ce que la page a rendu : tout y est borné, rien n'y est cru sur parole. */
export function lireDesignation(brut: unknown): Designation | null {
  if (typeof brut !== 'object' || brut === null) return null
  const { element, cadre } = brut as Record<string, Record<string, unknown> | undefined>
  if (!element || typeof element !== 'object') return null
  const styles = Object.entries(
    typeof element.styles === 'object' && element.styles !== null ? element.styles : {}
  )
    .slice(0, 20)
    .map(([nom, valeur]) => [nom.slice(0, 40), texteBorne(valeur, 200)])
  return {
    element: {
      selecteur: texteBorne(element.selecteur, 500),
      texte: texteBorne(element.texte, TEXTE_MAX),
      html: texteBorne(element.html, HTML_MAX),
      styles: Object.fromEntries(styles)
    },
    cadre: {
      x: nombre(cadre?.x),
      y: nombre(cadre?.y),
      width: nombre(cadre?.width),
      height: nombre(cadre?.height),
      page: nombre(cadre?.page)
    }
  }
}
