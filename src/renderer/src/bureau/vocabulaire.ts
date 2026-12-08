// De quoi parle chaque métier dans le bureau, et comment reconnaître le métier d'un agent. Tout
// est au singulier et sans accord à porter : un gabarit peut dire « {objet} tient » ou « {souci}
// m’attend » quel que soit le mot tiré. Rien ici ne touche à un vrai dossier ni à la clinique.
import { figureDe } from './figures'
import type { Metier, Nom, Vocabulaire } from './grammaire'

const VOYELLE = /^[aeiouyâêîôûéèëïüœ]/i

/** Un nom commun avec ses articles : `nom('f', 'requête')` donne « la requête », « une requête »,
 *  « de la requête », « à la requête » ; devant une voyelle, « l’API », « de l’API ». */
function nom(genre: 'm' | 'f', mot: string): Nom {
  const voyelle = VOYELLE.test(mot)
  return {
    le: voyelle ? `l’${mot}` : `${genre === 'm' ? 'le' : 'la'} ${mot}`,
    un: `${genre === 'm' ? 'un' : 'une'} ${mot}`,
    de: voyelle ? `de l’${mot}` : genre === 'm' ? `du ${mot}` : `de la ${mot}`,
    a: voyelle ? `à l’${mot}` : genre === 'm' ? `au ${mot}` : `à la ${mot}`
  }
}

const VOCABULAIRES: Record<Metier, Vocabulaire> = {
  dotnet: {
    objets: [
      nom('f', 'API'),
      nom('f', 'requête'),
      nom('m', 'service'),
      nom('m', 'contrôleur'),
      nom('f', 'migration'),
      nom('f', 'route'),
      nom('m', 'point d’accès')
    ],
    taches: [
      'relire une requête',
      'brancher un service',
      'nettoyer une route',
      'revoir un contrat d’API',
      'ranger les dépendances'
    ],
    soucis: [
      'une route qui répond 500',
      'un service qui rame',
      'un contrat d’API bancal',
      'une dépendance capricieuse',
      'un délai d’attente trop court'
    ]
  },
  react: {
    objets: [
      nom('m', 'composant'),
      nom('m', 'écran'),
      nom('m', 'formulaire'),
      nom('f', 'page'),
      nom('m', 'hook'),
      nom('m', 'état'),
      nom('m', 'bouton')
    ],
    taches: [
      'découper un composant',
      'vérifier l’écran vide',
      'brancher un état',
      'caler un espacement',
      'relire un formulaire'
    ],
    soucis: [
      'un écran qui clignote',
      'un état qui se perd',
      'un composant trop gros',
      'un bouton mal aligné',
      'un chargement qui n’en finit pas'
    ]
  },
  sql: {
    objets: [
      nom('m', 'index'),
      nom('m', 'plan d’exécution'),
      nom('f', 'requête'),
      nom('f', 'table'),
      nom('f', 'jointure'),
      nom('f', 'vue'),
      nom('f', 'clé')
    ],
    taches: [
      'lire un plan d’exécution',
      'ajouter un index',
      'récrire une jointure',
      'comparer deux plans',
      'vérifier une clé'
    ],
    soucis: [
      'un index manquant',
      'une jointure trop large',
      'un plan qui change sans prévenir',
      'une requête qui scanne toute la table',
      'un verrou têtu'
    ]
  },
  test: {
    objets: [
      nom('m', 'cas limite'),
      nom('m', 'scénario'),
      nom('m', 'jeu d’essai'),
      nom('m', 'test'),
      nom('f', 'règle'),
      nom('f', 'régression'),
      nom('m', 'rapport de bug')
    ],
    taches: [
      'rejouer un scénario',
      'chercher un cas limite',
      'écrire un test de plus',
      'vérifier une règle',
      'relancer la série'
    ],
    soucis: [
      'un cas limite oublié',
      'une régression discrète',
      'un test qui passe trop facilement',
      'un scénario jamais rejoué',
      'une règle trop vague'
    ]
  },
  securite: {
    objets: [
      nom('m', 'correctif'),
      nom('f', 'politique'),
      nom('m', 'accès'),
      nom('m', 'journal'),
      nom('m', 'droit'),
      nom('f', 'procédure'),
      nom('m', 'jeton')
    ],
    taches: [
      'relire une politique',
      'vérifier un droit d’accès',
      'passer un journal en revue',
      'faire tourner un secret',
      'cadrer une procédure'
    ],
    soucis: [
      'un droit trop large',
      'un secret oublié dans un fichier',
      'un journal muet',
      'un correctif en attente',
      'une procédure que personne ne lit'
    ]
  },
  redaction: {
    objets: [
      nom('m', 'compte rendu'),
      nom('m', 'cahier des charges'),
      nom('f', 'note'),
      nom('m', 'paragraphe'),
      nom('m', 'titre'),
      nom('f', 'consigne'),
      nom('f', 'documentation')
    ],
    taches: [
      'relire un compte rendu',
      'reformuler une consigne',
      'raccourcir un paragraphe',
      'trouver le bon titre',
      'ranger la documentation'
    ],
    soucis: [
      'un paragraphe trop long',
      'une phrase à rallonge',
      'un titre qui ne dit rien',
      'un mot qui revient trois fois',
      'une consigne ambiguë'
    ]
  },
  design: {
    objets: [
      nom('f', 'maquette'),
      nom('f', 'couleur'),
      nom('m', 'contraste'),
      nom('f', 'icône'),
      nom('f', 'grille'),
      nom('f', 'typographie'),
      nom('m', 'espacement')
    ],
    taches: [
      'ajuster un contraste',
      'aligner une grille',
      'dessiner une icône',
      'revoir un espacement',
      'choisir une teinte'
    ],
    soucis: [
      'un contraste trop faible',
      'une icône de travers',
      'une marge qui dérive',
      'un bleu qui n’est pas le bon',
      'une grille qui bouge'
    ]
  },
  reflexion: {
    objets: [
      nom('f', 'idée'),
      nom('f', 'piste'),
      nom('f', 'hypothèse'),
      nom('f', 'question'),
      nom('m', 'pari'),
      nom('f', 'option'),
      nom('m', 'scénario')
    ],
    taches: [
      'poser la bonne question',
      'écarter une piste',
      'comparer deux options',
      'tester une hypothèse',
      'prendre du recul'
    ],
    soucis: [
      'une piste qui tourne en rond',
      'une hypothèse jamais vérifiée',
      'une question mal posée',
      'une option oubliée',
      'un pari trop grand'
    ]
  },
  chef: {
    objets: [
      nom('m', 'planning'),
      nom('f', 'mission'),
      nom('f', 'équipe'),
      nom('f', 'priorité'),
      nom('m', 'point d’étape'),
      nom('f', 'répartition'),
      nom('m', 'calendrier')
    ],
    taches: [
      'répartir les missions',
      'faire le point',
      'trancher une priorité',
      'réorganiser le planning',
      'relire un compte rendu'
    ],
    soucis: [
      'une priorité qui change',
      'un planning serré',
      'une mission mal cadrée',
      'un point qui s’éternise',
      'deux demandes pour le même créneau'
    ]
  },
  moteur: {
    objets: [
      nom('m', 'processus principal'),
      nom('m', 'événement'),
      nom('m', 'type'),
      nom('f', 'promesse'),
      nom('m', 'stockage'),
      nom('m', 'contrat'),
      nom('m', 'test Vitest')
    ],
    taches: [
      'typer un contrat',
      'écrire un test Vitest',
      'brancher un événement',
      'attendre une promesse',
      'ranger le stockage'
    ],
    soucis: [
      'une promesse jamais attendue',
      'un type trop large',
      'un événement sans écouteur',
      'une valeur undefined',
      'un test instable'
    ]
  },
  general: {
    objets: [
      nom('m', 'dossier'),
      nom('f', 'tâche'),
      nom('m', 'document'),
      nom('m', 'sujet'),
      nom('f', 'affaire'),
      nom('f', 'liste')
    ],
    taches: [
      'avancer sur un dossier',
      'faire le tri',
      'finir une tâche',
      'relire un document',
      'mettre de l’ordre'
    ],
    soucis: [
      'une tâche qui traîne',
      'un dossier qui grossit',
      'un message resté sans réponse',
      'une liste qui s’allonge',
      'un détail qui résiste'
    ]
  }
}

export function vocabulairePour(metier: Metier): Vocabulaire {
  return VOCABULAIRES[metier]
}

function simplifier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** Dans l'ordre : « designer d'interface » est du design avant d'être de l'interface. */
const METIER_PAR_MOT: readonly (readonly [RegExp, Metier])[] = [
  [/graphiste|designer|design\b/, 'design'],
  [/chef d.?equipe|chef de projet/, 'chef'],
  [/moteur|electron|\bnode\b/, 'moteur'],
  [/\.net|c#|dotnet|\bapi\b|back-?end/, 'dotnet'],
  [/react|typescript|front-?end|interface/, 'react'],
  [/sql|base de donnees|\bdba\b/, 'sql'],
  [/test/, 'test'],
  [/rssi|cyber|securite/, 'securite'],
  [/redact|documentat/, 'redaction'],
  [/reflexion|partenaire|strateg/, 'reflexion']
]

const METIER_DE_FIGURE: Record<string, Metier> = {
  dwight: 'securite',
  ryan: 'securite',
  jim: 'dotnet',
  pam: 'design',
  kelly: 'redaction',
  kevin: 'sql',
  oscar: 'reflexion',
  darryl: 'moteur'
}

/** Le métier d'un agent d'après l'intitulé de son rôle (« Développeuse React »), à défaut
 *  d'après son prénom quand c'est une figure du bureau ; sinon un métier général. */
export function metierDe(role: string | undefined, prenom: string): Metier {
  if (role) {
    const simple = simplifier(role)
    for (const [motif, metier] of METIER_PAR_MOT) if (motif.test(simple)) return metier
  }
  const figure = figureDe(prenom)
  return figure === null ? 'general' : (METIER_DE_FIGURE[figure] ?? 'general')
}
