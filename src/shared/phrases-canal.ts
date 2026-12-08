import { TEXTE_MAX } from './regles-canal'

// Banque de phrases du canal : ce que les agents « disent » aux événements que le moteur connaît
// déjà. Aucun appel à Claude, donc aucun coût d'usage. Les phrases sont écrites à la main, en
// langage courant, au tutoiement ; une partie seulement porte un emoji. Elles ne s'accordent
// jamais au genre de l'agent (« je bloque », pas « je suis bloqué »).
//
// Le bureau a sa propre banque (`renderer/bureau/repliques.ts`), que le moteur ne peut pas
// importer : celle-ci est à part, partagée par le moteur et les tests.

export type SituationCanal =
  /** Le chef d'équipe confie la mission à l'agent. */
  | 'mission_confiee'
  /** L'agent accuse réception. */
  | 'mission_recue'
  /** L'agent entame vraiment le travail (premier outil utilisé). */
  | 'mission_commencee'
  | 'mission_livree'
  | 'mission_echouee'
  | 'accord_attendu'
  /** L'agent pose une question à un collègue. */
  | 'question_posee'
  /** Le collègue répond. */
  | 'question_repondue'

/** Ce que les phrases peuvent citer. Un emplacement fourni vide vaut absent : la phrase qui en
 *  a besoin n'est pas tirée. `titre` et `resume` sont du texte libre, raccourci à l'insertion. */
export interface VariablesPhrase {
  /** Prénom de l'agent à qui l'on s'adresse (confiée). */
  agent?: string
  /** Prénom du chef d'équipe. */
  chef?: string
  /** Prénom d'un collègue qui peut relire ou répondre. */
  relecteur?: string
  /** Prénom du collègue interrogé. */
  collegue?: string
  /** Prénom de celui qui avait posé la question. */
  demandeur?: string
  /** Titre de la mission, tel que le chef l'a écrit. */
  titre?: string
  /** Résumé d'une question ou d'une réponse. */
  resume?: string
}

type NomVariable = keyof VariablesPhrase

const TITRE_MAX = 80

/** `{nom}` dans un modèle : un emplacement à remplir. `@{nom}` désigne un collègue. */
export const BANQUE_CANAL: Record<SituationCanal, readonly string[]> = {
  mission_confiee: [
    '@{agent}, j’ai une mission pour toi : {titre}',
    '@{agent} tu peux prendre « {titre} » ?',
    '@{agent} c’est pour toi : {titre}',
    '@{agent}, on a besoin de toi sur « {titre} »',
    'Je te confie « {titre} », @{agent}. Dis-moi si ça coince.',
    '@{agent} petite mission : {titre} 🙂',
    '@{agent} tu peux regarder ça ? « {titre} »',
    'Nouvelle mission pour @{agent} : {titre}',
    '@{agent}, à toi de jouer : {titre}',
    '@{agent} tu es la bonne personne pour « {titre} »'
  ],
  mission_recue: [
    'Je m’en occupe après mon café ☕',
    'Bien reçu, je m’y mets.',
    'OK, je regarde ça.',
    'Noté 👍 je m’en occupe.',
    'Ça marche, je prends.',
    'Je m’en charge, je reviens vers toi quand c’est fini.',
    'Reçu ! Je finis un truc et j’y vais.',
    'Pas de souci, je m’y mets tout de suite.',
    'Top, je prends la suite ✌️',
    'Avec plaisir, je m’y colle.',
    'Merci @{chef}, je m’en occupe.',
    'OK @{chef}, c’est noté.'
  ],
  mission_commencee: [
    'Je suis dessus, je reviens quand j’ai du concret.',
    'Premier coup d’œil au code 👀',
    'C’est parti, je suis dessus.',
    'Café bu, je m’y mets ☕',
    'Je démarre, je fais signe dès que c’est fini.',
    'J’y suis, ça avance.',
    'Je commence par comprendre l’existant.',
    'En route !',
    'Je plonge dedans 🤿'
  ],
  mission_livree: [
    'C’est bon de mon côté, @{relecteur} tu peux relire ?',
    'Terminé ! @{relecteur} tu veux bien jeter un œil ?',
    'C’est fini. Le détail est dans le fil.',
    'Livré ✅ le compte rendu est dans le fil.',
    'Voilà, c’est fait. @{chef}, tout est dans le fil.',
    'J’ai fini ! @{relecteur} ça t’embête de vérifier ?',
    'C’est bouclé 🎉 le détail est dans le fil.',
    'Fini pour moi, je te laisse regarder dans le fil @{chef}.',
    'Mission terminée : « {titre} ». Compte rendu dans le fil.',
    'Et voilà, « {titre} » est fait 👍',
    'C’est prêt de mon côté, dites-moi si quelque chose cloche.'
  ],
  mission_echouee: [
    'Aïe, ça coince sur « {titre} ». Je te laisse voir le fil.',
    'Je n’ai pas réussi à finir. Tout est dans le fil, @{chef}.',
    'Ça ne passe pas de mon côté 😕 le détail est dans le fil.',
    'Je bloque sur « {titre} », un coup d’œil dans le fil @{chef} ?',
    'Ça a planté en route. Le fil dit où.',
    'Ça n’a pas abouti, je t’explique dans le fil.',
    'Petit souci sur « {titre} » : regarde le fil quand tu peux.',
    'Ça se complique. @{chef}, on en parle ? Tout est dans le fil.'
  ],
  accord_attendu: [
    'J’ai besoin de ton feu vert pour continuer 🙏',
    'Je suis en attente d’un accord de ta part.',
    'Je ne peux pas avancer sans ton OK.',
    'Un petit OK de ta part et je continue ?',
    'Je patiente, il me faut ton accord.',
    'Quand tu as une minute, j’ai besoin de ton feu vert.',
    'Ton accord est attendu pour que je reprenne.',
    'Un oui de ta part et je repars 👍'
  ],
  question_posee: [
    '@{collegue} tu as deux minutes ? {resume}',
    '@{collegue} un avis ? {resume}',
    '@{collegue} un coup de main ? {resume}',
    '@{collegue} c’est ton rayon, non ? {resume}',
    'Question pour @{collegue} : {resume}',
    '@{collegue} petite question 🙂 {resume}',
    '@{collegue} je te dérange ? {resume}',
    'Ce n’est pas ma spécialité… @{collegue}, {resume}'
  ],
  question_repondue: [
    '@{demandeur} {resume}',
    '@{demandeur} voilà ce que j’en pense : {resume}',
    '@{demandeur} pour moi : {resume}',
    '@{demandeur} j’ai regardé. {resume}',
    '@{demandeur} alors : {resume}',
    'Pas de souci @{demandeur}. {resume}',
    '@{demandeur} {resume} 👍'
  ]
}

const RE_EMPLACEMENT = /\{(\w+)\}/g

function variablesDuModele(modele: string): NomVariable[] {
  return [...modele.matchAll(RE_EMPLACEMENT)].map((m) => m[1] as NomVariable)
}

/** Aplatit un texte libre en une ligne sans caractère invisible : le canal le refuserait. */
function aplatir(texte: string): string {
  return texte
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Coupe à `max` caractères, de préférence à un mot, avec une ellipse. */
function couper(texte: string, max: number): string {
  const lettres = [...texte]
  if (lettres.length <= max) return texte
  const net = lettres.slice(0, Math.max(1, max - 1)).join('')
  const dernierEspace = net.lastIndexOf(' ')
  const base = dernierEspace > net.length * 0.5 ? net.slice(0, dernierEspace) : net
  return `${base.replace(/[\s,;:.]+$/u, '')}…`
}

/** Résume un texte en une ou deux phrases courtes, sans la mise en forme Markdown : ce que
 *  l'on voit d'une question ou d'une réponse dans le canal. Pas d'IA : on garde les premières
 *  phrases qui tiennent dans `max` caractères. */
export function resumer(texte: string, max: number): string {
  const brut = texte
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>]/g, '')
  const net = aplatir(brut)
  if (net === '') return ''
  const phrases = net.split(/(?<=[.!?…])\s+/u)
  let resume = ''
  for (const phrase of phrases.slice(0, 2)) {
    const suite = resume === '' ? phrase : `${resume} ${phrase}`
    if ([...suite].length > max) break
    resume = suite
  }
  return resume === '' ? couper(phrases[0] ?? net, max) : resume
}

/** Un tirage au sort, injectable pour les tests : un nombre dans [0, 1[. */
export type Aleatoire = () => number

export interface BanqueCanal {
  /** La phrase de la situation, emplacements remplis, ou `null` si aucun modèle ne peut l'être. */
  dire(cle: string, situation: SituationCanal, variables: VariablesPhrase): string | null
}

/** Banque avec mémoire : une phrase déjà dite pour cette clé (un projet) et cette situation ne
 *  revient pas avant que `memoire` autres soient passées (moins si la situation en a peu). */
export function creerBanqueCanal(
  options: { aleatoire?: Aleatoire; memoire?: number; modeles?: typeof BANQUE_CANAL } = {}
): BanqueCanal {
  const { aleatoire = Math.random, memoire = 4, modeles = BANQUE_CANAL } = options
  const recents = new Map<string, number[]>()

  return {
    dire(cle, situation, variables) {
      const liste = modeles[situation]
      const valeurs: Partial<Record<NomVariable, string>> = {}
      for (const [nom, valeur] of Object.entries(variables) as [
        NomVariable,
        string | undefined
      ][]) {
        // Le résumé garde ses sauts de ligne : `resumer` s'en sert pour lire le Markdown.
        const net = nom === 'resume' ? (valeur ?? '').trim() : aplatir(valeur ?? '')
        if (net !== '') valeurs[nom] = net
      }
      const possibles = liste
        .map((modele, rang) => ({ modele, rang }))
        .filter(({ modele }) =>
          variablesDuModele(modele).every((nom) => valeurs[nom] !== undefined)
        )
      if (possibles.length === 0) return null

      const entree = `${cle}|${situation}`
      const deja = recents.get(entree) ?? []
      const jamaisDits = possibles.filter(({ rang }) => !deja.includes(rang))
      const dernier = deja.at(-1)
      const sansLeDernier = possibles.filter(({ rang }) => rang !== dernier)
      const tirage =
        jamaisDits.length > 0 ? jamaisDits : sansLeDernier.length > 0 ? sansLeDernier : possibles
      const choix = tirage[Math.min(tirage.length - 1, Math.floor(aleatoire() * tirage.length))]

      recents.set(
        entree,
        [...deja, choix.rang].slice(-Math.max(1, Math.min(memoire, liste.length - 1)))
      )
      return remplir(choix.modele, valeurs)
    }
  }
}

/** Remplit les emplacements. `titre` est raccourci ; `resume` prend la place qui reste dans les
 *  `TEXTE_MAX` caractères du canal, résumé à ce qui tient. */
function remplir(modele: string, valeurs: Partial<Record<NomVariable, string>>): string {
  const sansResume = modele.replace(/\{resume\}/g, '')
  const reste = TEXTE_MAX - [...substituer(sansResume, valeurs, true)].length
  return substituer(modele, valeurs, false, reste).trim()
}

function substituer(
  modele: string,
  valeurs: Partial<Record<NomVariable, string>>,
  sansResume: boolean,
  placeResume = 0
): string {
  return modele.replace(RE_EMPLACEMENT, (_, nom: NomVariable) => {
    const valeur = valeurs[nom] ?? ''
    if (nom === 'titre') return couper(valeur, TITRE_MAX)
    if (nom === 'resume') return sansResume ? '' : resumer(valeur, placeResume)
    return valeur
  })
}
