// Ce que les personnages se disent dans le bureau. Tout est écrit ici : aucun appel à Claude,
// donc aucun jeton dépensé pour animer le bureau. Les phrases sont originales, légères, et ne
// parlent ni de la clinique ni de ses patients ; elles ne reprennent aucune réplique de la série.
//
// Une scène se joue entre deux agents : une ouverture, une relance, parfois une suite et une
// chute. Le moteur (`grammaire.ts`) choisit les gabarits selon le lieu, le métier, le moment de
// la journée, et écarte ceux joués récemment ; les emplacements `{…}` sont remplis ensuite.
import type { GenrePlace } from './plan'
import {
  jouerScene,
  phrase,
  type Alea,
  type DemandeScene,
  type Gabarit,
  type Memoire,
  type Metier,
  type Moment,
  type Replique,
  type Reservoir,
  type Ton,
  type TypeReplique
} from './grammaire'

interface Options {
  tons?: readonly Ton[]
  lieux?: readonly GenrePlace[]
  metiers?: readonly Metier[]
  moments?: readonly Moment[]
  type?: TypeReplique
  suit?: readonly TypeReplique[]
  par?: 0 | 1
}

/** Des gabarits qui partagent les mêmes conditions. */
function groupe(options: Options, textes: readonly string[]): Gabarit[] {
  return textes.map((texte) => ({ texte, ...options }))
}

// ---------- Ouvertures ----------

const OUVERTURES: readonly Gabarit[] = [
  // À la machine à café.
  ...groupe({ lieux: ['cafe'], type: 'constat' }, [
    'Troisième café {moment}. J’arrête au cinquième.',
    'Ce café a le goût d’un lundi.',
    'La machine a encore fait un bruit inquiétant.',
    'Un café, et je m’y remets. Promis.'
  ]),
  ...groupe({ lieux: ['cafe'], type: 'plainte' }, [
    'Quelqu’un a fini le café sans en refaire, c’est ça ?',
    'Il n’y a plus de gobelets. Encore.',
    'La machine a mangé ma pièce. Elle ne me rendra rien.'
  ]),
  ...groupe({ lieux: ['cafe'], type: 'question' }, [
    '{prenom}, tu en veux un ? J’en fais deux.',
    'Il reste du sucre, ou on est repartis pour un café amer ?'
  ]),
  ...groupe({ lieux: ['cafe'], moments: ['matin'], type: 'constat' }, [
    'Le café du matin, c’est ma vraie réunion de lancement.'
  ]),
  ...groupe({ lieux: ['cafe'], moments: ['soir'], type: 'constat' }, [
    'Dernier café de la journée. Enfin, avant-dernier.'
  ]),
  // Devant le frigo.
  ...groupe({ lieux: ['frigo'], type: 'plainte' }, [
    'Qui a pris mon yaourt ?',
    'Il y avait pourtant une étiquette dessus.',
    'Je jure que cette bouteille n’est pas à moi.'
  ]),
  ...groupe({ lieux: ['frigo'], type: 'constat' }, [
    'Ce plat est là depuis plus longtemps que certains projets.',
    'Le frigo se remplit tout seul, et ne se vide jamais.'
  ]),
  ...groupe({ lieux: ['frigo'], type: 'question' }, ['Quelqu’un veut bien adopter cette salade ?']),
  ...groupe({ lieux: ['frigo'], moments: ['midi'], type: 'constat' }, [
    'Midi : le frigo a plus de visites que le planning.'
  ]),
  // À la fontaine.
  ...groupe({ lieux: ['fontaine'], type: 'constat' }, [
    'Un verre d’eau, et je repars.',
    'La fontaine glougloute, bon signe.',
    'Il paraît qu’on change encore le plan du bureau.',
    'Deux minutes d’eau fraîche, c’est tout ce qu’il me faut.'
  ]),
  ...groupe({ lieux: ['fontaine'], type: 'question' }, [
    'Tu as vu passer la dernière relecture ?',
    'Je tourne en rond depuis {moment}. Ça se voit ?'
  ]),
  ...groupe({ lieux: ['fontaine'], moments: ['apres-midi'], type: 'constat' }, [
    'Le coup de mou de l’après-midi se soigne à la fontaine.'
  ]),
  // À la fenêtre.
  ...groupe({ lieux: ['fenetre'], type: 'constat' }, [
    'Tiens, il pleut. Bon temps pour relire.',
    'Deux minutes d’air, et j’y retourne.',
    'Le ciel a changé trois fois {moment}.',
    'Vue imprenable sur le parking.',
    'De là, on voit tout le monde travailler. Ou presque.'
  ]),
  ...groupe({ lieux: ['fenetre'], type: 'question' }, ['Il fait beau. On compile dehors ?']),
  // À la bibliothèque.
  ...groupe({ lieux: ['bibliotheque'], type: 'constat' }, [
    'Je cherchais la doc, j’ai trouvé un roman.',
    'Ce manuel est plus vieux que moi.',
    'La réponse est dans la doc. Toujours.'
  ]),
  ...groupe({ lieux: ['bibliotheque'], type: 'question' }, [
    'Qui range les livres par couleur ? Je veux savoir.'
  ]),
  // Dans le coin détente.
  ...groupe({ lieux: ['detente', 'detente_debout'], type: 'constat' }, [
    'Cinq minutes, pas plus.',
    'Je réfléchis mieux assis ici.',
    'Pause méritée.',
    'Ce fauteuil devrait être déclaré indispensable.',
    'Je ne dors pas, je réfléchis les yeux fermés.'
  ]),
  // À la cuisine ou en pause, d'après le moment de la journée.
  ...groupe({ tons: ['pause'], moments: ['soir'], type: 'constat' }, [
    'Il se fait tard. Plus qu’un dernier effort.'
  ]),
  // À la cuisine ou en pause, sur le travail du moment : le sujet vient du métier de qui parle.
  ...groupe({ tons: ['cuisine', 'pause'], type: 'constat' }, [
    '{Moment}, je n’ai parlé que {deobjet}.',
    'Après la pause : {tache}. Pas avant.',
    'Je repasse sur {objet} juste après.',
    'Honnêtement, {souci} m’inquiète plus que {objet}.',
    'Je suis mieux {lieu} qu’à mon poste.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], type: 'plainte' }, [
    'À mon poste, {souci} m’attend.',
    'Encore {souci}… ça devient une habitude.',
    '{Souci}, j’en ai croisé trois {moment}.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], type: 'idee' }, [
    'Si {objet} tient jusqu’à ce soir, je paie le café.',
    'On devrait prendre dix minutes pour {tache}.',
    'Rendez-vous {lieu} demain, même heure ?',
    'On devrait faire les points {lieu}.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], type: 'question' }, [
    '{prenom}, tu as déjà croisé {souci} ?',
    'Dis-moi, {prenom} : {aobjet}, tu y as déjà touché ?'
  ]),
  // Une remarque de métier, sans emplacement.
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['dotnet'], type: 'constat' }, [
    'Une API bien nommée, c’est la moitié de la doc.',
    'Ma requête est rapide… sur ma machine.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['react'], type: 'constat' }, [
    'Un écran, ça a quatre états. Je les vérifie tous.',
    'Un composant de plus de cent lignes, ça se découpe.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['sql'], type: 'constat' }, [
    'Un index bien placé vaut mieux que mille jointures.',
    'Avant de dire que c’est lent, regardons le plan.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['test'], type: 'constat' }, [
    'Si ça passe du premier coup, je me méfie.',
    'Un cas limite, c’est juste un cas qu’on n’a pas encore rencontré.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['securite'], type: 'constat' }, [
    'Un secret dans un fichier, c’est un secret qui voyage.',
    'Le meilleur droit d’accès est le plus petit qui suffit.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['redaction'], type: 'constat' }, [
    'Une phrase de plus de trente mots, je la coupe.',
    'Un bon titre fait gagner une minute à tout le monde.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['design'], type: 'constat' }, [
    'Un contraste, ça se mesure. Les goûts, non.',
    'Un bouton qui ne ressemble pas à un bouton, personne ne le clique.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['reflexion'], type: 'constat' }, [
    'Parfois la meilleure idée est celle qu’on a écartée trop vite.',
    'Une bonne question vaut mieux que trois réponses.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'], metiers: ['chef'], type: 'constat' }, [
    'Un bon point d’étape tient en trois phrases.',
    'Une priorité, ça se choisit. Deux, ça se négocie.'
  ]),
  // On passe voir un collègue à son poste.
  ...groupe({ tons: ['poste'], type: 'question' }, [
    'Tu as deux minutes ?',
    'Tu peux jeter un œil à mon écran ?',
    'Ça avance, de ton côté ?',
    'Je passais par là. Tu en es où ?',
    'Je te dérange ? Juste une petite chose à voir ensemble.',
    '{prenom}, j’ai {souci} sur le feu. Tu connais ?',
    'Un avis rapide sur {objet} ?',
    '{Moment}, j’ai croisé {souci}. Je te raconte ?',
    'On refait le point sur {objet} ?',
    '{prenom}, tu as déjà vu {unobjet} aussi étrange ?'
  ]),
  ...groupe({ tons: ['poste'], moments: ['matin'], type: 'question' }, [
    'Bonjour ! Tu as bien démarré ?'
  ]),
  ...groupe({ tons: ['poste'], moments: ['midi'], type: 'question' }, [
    'Tu manges avec nous, ce midi ?'
  ]),
  ...groupe({ tons: ['poste'], type: 'constat' }, [
    'Ton écran a l’air plus rangé que le mien.',
    'Je t’ai laissé un biscuit sur le coin du bureau.',
    'Je viens voir si tu n’as pas besoin de renfort.'
  ]),
  ...groupe({ tons: ['poste'], type: 'idee' }, [
    'Un café après tout ça ?',
    'On pourrait regarder {objet} ensemble, tu en dis quoi ?'
  ]),
  // En salle de réunion.
  ...groupe({ tons: ['reunion'], type: 'constat' }, [
    '{Moment}, l’ordre du jour tient en trois lignes.',
    'Je note : {souci}.',
    'Le sujet du jour : {objet}.'
  ]),
  ...groupe({ tons: ['reunion'], type: 'idee' }, ['Je propose un tour de table rapide.']),
  ...groupe({ tons: ['reunion'], type: 'question' }, ['Qui a la dernière version de {objet} ?'])
]

// ---------- Relances ----------

const RELANCES: readonly Gabarit[] = [
  // Réponses à une question posée à un collègue à son poste.
  ...groupe({ tons: ['poste'], suit: ['question'] }, [
    'Oui, dis-moi.',
    'Deux minutes, je finis ça.',
    'Vas-y, je t’écoute.',
    'Tu tombes bien.',
    'Pas tout de suite, mais bientôt.',
    'Je finis un truc et je suis à toi.',
    'Montre-moi, je n’ai rien de prévu avant dix minutes.',
    'Si c’est court, oui.',
    'Pose ta question, je note.',
    'Je regarde ça après {tache}.'
  ]),
  // Réponses à une question lancée en pause, qui n'attend pas de service.
  ...groupe({ tons: ['cuisine', 'pause', 'reunion'], suit: ['question'] }, [
    'Ça dépend. Tu as le temps d’un café ?',
    'Oui, et plutôt deux fois qu’une.',
    'Franchement, je n’en suis pas sûr.',
    'Probablement. Pourquoi, tu as {souci} ?',
    'Bonne question. Je n’ai pas la réponse, mais j’ai un avis.',
    'Peut-être. Raconte-moi.',
    'Je dirais que oui.',
    'Ça m’arrive plus souvent que je ne voudrais.',
    'Là, tu me poses une colle.',
    'Aucune idée, mais je suis curieux.'
  ]),
  ...groupe({ suit: ['constat', 'plainte'] }, [
    'Ne m’en parle pas.',
    'Ah, toi aussi ?',
    'J’allais le dire.',
    'On en reparle au café.',
    'Carrément.',
    'C’est exactement ce que je me disais.',
    'Je confirme.',
    'Ça arrive aux meilleurs.',
    'Courage, {prenom}.',
    'Tu as raison, {prenom}.',
    'Ha ! Je le note.',
    'On a tous connu ça.',
    'Je n’y avais pas pensé comme ça.',
    'Ça se règle, tu verras.',
    'Pas faux.',
    'Sacré programme.',
    'Et pourtant, ça fait sourire.',
    'Tu m’ôtes les mots de la bouche.'
  ]),
  ...groupe({ suit: ['idee'] }, [
    'Bonne idée, je te suis.',
    'Pourquoi pas, mais pas avant cinq minutes.',
    'Je prends, mais tu invites.',
    'Marché conclu.',
    'Je réfléchis… oui.',
    'Seulement si on ne parle pas boulot.',
    'Ça ne peut pas faire de mal.',
    'Ça mérite d’être essayé.'
  ])
]

// ---------- Suites et chutes ----------

const SUITES: readonly Gabarit[] = groupe({ par: 0 }, [
  'Et du coup, tu ferais quoi ?',
  'Je te raconte la suite plus tard.',
  'Tu vois, c’est ce que je disais.',
  'Je me demande si {objet} y est pour quelque chose.',
  'Mais attends, il y a mieux.',
  '{Moment}, je n’aurais pas parié là-dessus.',
  'Voilà, c’est tout ce que je voulais dire.',
  'Enfin, ça aurait pu être pire.',
  'Je me disais bien que je n’étais pas seul.',
  'Bref, tu connais la chanson.'
])

const CHUTES: readonly Gabarit[] = [
  // Partout où l'on se quitte.
  ...groupe({ tons: ['cuisine', 'pause', 'poste'] }, [
    'Allez, retour au poste.',
    'Bon, il faut bien y retourner.',
    'On remet ça à la prochaine pause.',
    'Bonne reprise, {prenom}.',
    'À tout à l’heure, {prenom}.',
    'Chacun son poste !',
    'Allez, courage pour la suite.',
    'Merci pour l’échange, {prenom}.',
    'Je t’en reparle plus tard.',
    'Bon, assez parlé, place au travail.'
  ]),
  ...groupe({ tons: ['cuisine', 'pause'] }, [
    'Je termine ma pause et j’y retourne.',
    'La pause est déjà finie, dommage.',
    'On se retrouve à la prochaine pause, {prenom} ?'
  ]),
  // Chez un collègue : celui qui est venu repart ; celui qui est chez lui reste.
  ...groupe({ tons: ['poste'], par: 0 }, [
    'Merci, {prenom}, ça m’aide.',
    'Je te laisse travailler.',
    'Je repasse tout à l’heure.',
    'Parfait, j’y retourne.',
    'Merci du coup de main, {prenom}.',
    'Je ne te dérange pas plus longtemps.'
  ]),
  ...groupe({ tons: ['poste'], par: 1 }, [
    'Passe quand tu veux, {prenom}.',
    'Quand tu veux, {prenom}.',
    'Reviens me dire comment ça s’est passé.',
    'Pas de souci, à plus tard.',
    'Bonne continuation, {prenom}.'
  ]),
  ...groupe({ tons: ['reunion'] }, [
    'Bon, on note et on avance.',
    'On en reparle au prochain point.',
    'Qui prend le compte rendu ?',
    'Je propose qu’on s’arrête là.',
    'Je vous envoie tout ça après.'
  ])
]

// ---------- Échanges de mission ----------

/** Ce qu'un agent dit pour confier, accepter, livrer ou remercier. `{titre}` est le titre de la
 *  mission. */
export type Intention =
  | 'confier'
  | 'accepter'
  | 'livrer'
  | 'remercier'
  | 'bloquer'
  | 'aider'
  | 'recevoir'
  | 'questionner'
  | 'ecouter'

const PHRASES: Record<Intention, readonly Gabarit[]> = {
  confier: groupe({}, [
    '{prenom}, une mission : {titre}',
    '{prenom}, j’ai un dossier pour toi : {titre}',
    'Pour toi, {prenom} : {titre}',
    '{prenom}, tu peux prendre ça ? {titre}',
    '{prenom}, voici de quoi occuper {moment} : {titre}',
    'Si tu as une minute, {prenom} : {titre}',
    '{prenom}, je te confie ceci : {titre}',
    'J’ai pensé à toi pour ça : {titre}',
    'Nouvelle mission, {prenom} : {titre}'
  ]),
  accepter: groupe({}, [
    'Je m’en occupe.',
    'C’est noté, je m’y mets.',
    'Pas de souci, je prends.',
    'Compte sur moi, {prenom}.',
    'Reçu, je regarde ça tout de suite.',
    'Ça marche, je m’y mets {moment}.',
    'Avec plaisir, {prenom}.',
    'Je mets les mains dans {objet}.',
    'Je commence par {tache}.'
  ]),
  livrer: groupe({}, [
    'C’est fait : {titre}',
    'Terminé : {titre}',
    'Voilà, c’est prêt : {titre}',
    'Mission bouclée : {titre}',
    '{prenom}, c’est livré : {titre}',
    'J’ai fini : {titre}',
    'Et voilà : {titre}',
    'C’est dans la boîte : {titre}'
  ]),
  remercier: groupe({}, [
    'Merci {prenom}.',
    'Super, merci {prenom} !',
    'Bien joué, {prenom}.',
    'Parfait, je regarde ça.',
    'Merci {prenom}, belle livraison.',
    'Impeccable, {prenom}.',
    'Excellent, merci pour le travail.'
  ]),
  bloquer: groupe({}, [
    'Je bloque sur : {titre}',
    'Ça coince sur : {titre}',
    'J’ai besoin d’un coup de main : {titre}',
    'Je tourne en rond sur : {titre}',
    '{prenom}, je n’arrive pas à avancer : {titre}'
  ]),
  aider: groupe({}, [
    'On regarde ça ensemble.',
    'Montre-moi où ça coince.',
    'Pas de panique, on s’y met à deux.',
    'Viens, on regarde ça ensemble, {prenom}.',
    'Je t’écoute, {prenom}.',
    'D’accord, on prend le temps qu’il faut.'
  ]),
  recevoir: groupe({}, [
    'Bien reçu, je m’en occupe.',
    'Noté, je m’y mets tout de suite.',
    'Reçu ! Je regarde ça de suite.',
    'Compris, je m’en charge.',
    'Bien noté. Je répartis le travail.',
    'Entendu, je lance ça.'
  ]),
  questionner: groupe({}, [
    '{prenom}, une question pour toi.',
    '{prenom}, tu as une minute ? J’ai une question.',
    'Dis-moi, {prenom}, un avis sur un point ?',
    'J’ai une question pour toi, {prenom}.',
    '{prenom}, j’aurais besoin de ton avis.'
  ]),
  ecouter: groupe({}, [
    'Je regarde.',
    'Vas-y, je suis tout ouïe.',
    'Je regarde ça tout de suite.',
    'Pose-moi ça, je réfléchis.',
    'Je jette un œil.',
    'Je note, et je te réponds.'
  ])
}

// ---------- Ce que le bureau utilise ----------

const RESERVOIR: Reservoir = {
  ouvertures: OUVERTURES,
  relances: RELANCES,
  suites: SUITES,
  chutes: CHUTES
}

/** Tous les gabarits, pour compter et vérifier qu'ils sont uniques et que leurs emplacements
 *  existent. */
export const TOUS_LES_GABARITS: readonly Gabarit[] = [
  ...OUVERTURES,
  ...RELANCES,
  ...SUITES,
  ...CHUTES,
  ...Object.values(PHRASES).flat()
]

/** Une scène de pause ou de visite : de 2 à 4 répliques entre deux agents (une seule, dite à
 *  voix haute, quand `b` est `null`). Rend aussi la mémoire mise à jour. */
export function scene(
  demande: DemandeScene,
  memoire: Memoire,
  alea: Alea
): { repliques: Replique[]; memoire: Memoire } {
  return jouerScene(RESERVOIR, demande, memoire, alea)
}

/** Ce que dit un agent pour une mission, une question ou un message reçu. */
export function dit(
  intention: Intention,
  parleur: { id: string; prenom: string; metier: Metier },
  contexte: { prenom?: string; titre?: string; heure: number },
  alea: Alea
): { texte: string; cle: string } {
  return phrase(PHRASES[intention], parleur, contexte, alea)
}
