// Ce que les personnages se disent dans le bureau. Tout est écrit ici : aucun appel à Claude,
// donc aucun jeton dépensé pour animer le bureau. Les phrases sont originales, légères, et ne
// parlent ni de la clinique ni de ses patients ; elles ne reprennent aucune réplique de la série.
// Exception : les répliques de `repliques-cubicle.ts`, adaptées du projet libre cubicle
// (copyright (c) 2026 Çağlar Utku Güler, licence MIT, texte de la licence dans ce fichier).
//
// Une scène se joue entre deux agents : une ouverture, une relance, parfois une suite et une
// chute. Le moteur (`grammaire.ts`) choisit les gabarits selon le lieu, le métier, le moment de
// la journée, et écarte ceux joués récemment ; les emplacements `{…}` sont remplis ensuite.
//
// Une réplique sur trois environ est drôle : une blague propre au métier de qui parle et la
// réaction du collègue, ou une scène écrite en entier (la réponse suit ce qui vient d'être dit),
// à deux ou, pour la machine à café et la réunion, à trois ou quatre. L'humour reste bon enfant :
// jamais sur une personne réelle, le lieu de travail ni la santé, jamais une réplique de la série.
import type { GenrePlace } from './plan'
import {
  jouerScene,
  phrase,
  jouerGroupe,
  type Alea,
  type DemandeGroupe,
  type DemandeScene,
  type Gabarit,
  type Memoire,
  type Metier,
  type Moment,
  type Replique,
  type RepliqueGroupe,
  type Reservoir,
  type SceneEcrite,
  type Ton,
  type TypeReplique
} from './grammaire'
import { MURMURES, SCENES_CUBICLE, SCENES_FAITS } from './repliques-cubicle'

interface Options {
  tons?: readonly Ton[]
  lieux?: readonly GenrePlace[]
  metiers?: readonly Metier[]
  moments?: readonly Moment[]
  type?: TypeReplique
  suit?: readonly TypeReplique[]
  par?: 0 | 1
  humour?: boolean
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

// ---------- Humour : une veine par métier ----------

/** Des blagues courtes, lisibles dans une bulle. Elles se moquent du métier, jamais d'une personne
 *  réelle, du lieu de travail ni de ce qui touche à la santé ; aucune n'a d'emplacement, donc aucun
 *  accord à porter. Seul, un agent en lâche une de temps en temps ; à deux, le collègue réagit. */
const BLAGUES: readonly Gabarit[] = [
  // .NET et API.
  ...groupe({ type: 'blague', humour: true, metiers: ['dotnet'] }, [
    'J’ai appelé ma méthode « Traiter ». Elle fait tout. C’est le problème.',
    'J’ai nommé une variable « temp ». Elle est en production depuis trois ans.',
    'Mon code est propre : je n’y touche plus depuis qu’il marche.',
    'Ça marche sur ma machine. Je propose qu’on livre ma machine.',
    'Une exception avalée, c’est un mystère qui attend son enquêteur.',
    'Déployer le vendredi soir : un week-end sans surprises. Pour les autres.',
    'J’ai laissé un commentaire « à nettoyer plus tard ». Il fête ses deux ans.',
    'Mon API répond 200 même quand ça va mal. Elle est d’un optimisme !',
    'Le cache est formel : j’ai raison. Dommage que ce soit celle d’hier.',
    'Une date, deux fuseaux horaires : c’est là que naissent les légendes.',
    'Mon service fait un appel. Il lui a fallu une interface, une fabrique et deux fichiers de config.',
    'Mon test passe en local et casse en intégration. Il a des principes à géométrie variable.',
    'Une migration réussie, c’est une migration dont personne ne se souvient.'
  ]),
  // React et interfaces.
  ...groupe({ type: 'blague', humour: true, metiers: ['react'] }, [
    'J’ai centré le bouton. Il est parfaitement centré, dans le mauvais écran.',
    'Mon composant s’affiche deux fois. Il aime qu’on le regarde.',
    'Un état dérivé dans un effet, c’est écrire une lettre pour se la lire à soi-même.',
    'Mon écran de chargement dure plus longtemps que le chargement. C’est de l’art.',
    'Quatre états à gérer : chargement, erreur, vide, rempli. Mon humeur en a un cinquième.',
    'Un bouton qui ne fait rien, je l’appelle « minimaliste ».',
    'Je n’ai touché qu’une ligne de CSS. Tout a bougé. Une seule ligne !',
    'Une clé de liste, c’est un prénom : sans elle, on appelle tout le monde « toi ».',
    'Mon hook a trois dépendances et zéro confiance.',
    'Un composant de trois cents lignes, ce n’est plus un composant, c’est un roman.',
    'Le mode sombre, c’est facile : on inverse tout. Puis on rattrape les sept exceptions.',
    'Mon écran est adaptatif : il s’adapte à tout, sauf à mes attentes.',
    'Un effet sans liste de dépendances, c’est un moulin qui tourne même sans vent.'
  ]),
  // SQL.
  ...groupe({ type: 'blague', humour: true, metiers: ['sql'] }, [
    'Ma requête tourne depuis le déjeuner. Je lui garde une part de dessert.',
    'NULL n’est égal à rien, pas même à lui-même. Un vrai philosophe.',
    'Une jointure sans condition, c’est un buffet : chaque ligne se sert chez toutes les autres.',
    'J’ai ajouté un index : la requête est passée de dix secondes à dix secondes, mais mieux rangée.',
    'Un SELECT *, c’est commander « un peu de tout » dans un restaurant de trois cents plats.',
    'Un plan d’exécution, c’est un plan de ville : on y trouve tout, sauf où l’on est.',
    'L’index est le seul endroit du bureau où quelqu’un range vraiment ses affaires.',
    'Une table sans clé primaire, c’est un classeur dont toutes les pages s’appellent « page ».',
    'Un verrou, c’est une file d’attente où personne ne sait qui passe.',
    'Un doublon, c’est une ligne qui a cru que la première n’était pas sérieuse.',
    'Je ne dis pas que ma requête est lente. Je dis qu’elle prend son temps.',
    'Un DISTINCT pour masquer des doublons, c’est glisser la poussière sous le tapis.',
    'Une sauvegarde jamais restaurée, ce n’est pas une sauvegarde, c’est une croyance.'
  ]),
  // Test.
  ...groupe({ type: 'blague', humour: true, metiers: ['test'] }, [
    'Mon test du jour : un nom de 400 lettres, avec un emoji. Pour voir.',
    '« Ça ne se reproduit pas. » Évidemment : il attend que je regarde ailleurs.',
    'Un bug que je reproduis une fois sur trois, c’est un bug avec un emploi du temps.',
    'Un test qui ne casse jamais ne teste rien. Ou alors il est très bien élevé.',
    'J’ai trouvé un bug dans le formulaire. C’était une fonctionnalité qu’on n’avait pas expliquée.',
    'Le cas limite, c’est l’invité qu’on n’attendait pas. Il vient toujours.',
    'Je teste avec un 29 février. Je suis cruel, mais équitable.',
    'Mon rapport de bug fait trois pages. Le bug fait une ligne.',
    'Chaque correctif a un petit frère qui s’appelle régression.',
    'Si ça passe du premier coup, je relance. Par politesse.',
    'Mon scénario préféré : cliquer partout, très vite, sans rien lire.',
    '« Il suffit de recharger la page. » La phrase qui fait vieillir les testeurs.',
    'Rien de plus suspect qu’un tableau entièrement vert un lundi.'
  ]),
  // Sécurité.
  ...groupe({ type: 'blague', humour: true, metiers: ['securite'] }, [
    'Un mot de passe sur un post-it, c’est un coffre-fort avec la clé scotchée dessus.',
    'Un mail qui annonce un colis que je n’attends pas : le seul que je n’ouvrirai pas.',
    'Une mise à jour repoussée, c’est une porte laissée entrouverte « juste pour ce soir ».',
    'Mon mot de passe est impossible à deviner. Moi non plus, d’ailleurs.',
    'Le maillon faible, ce n’est jamais le chiffrement. C’est « Mot de passe oublié ? ».',
    'Dans mon métier, « ça ne peut pas arriver » ouvre la plupart des rapports.',
    'Un droit d’accès, c’est un double de clés : plus il y en a, moins on sait qui entre.',
    'Un jeton oublié dans un dépôt, c’est une clé sous le paillasson, avec un panneau.',
    'J’ai testé un faux mail piégé : le premier à cliquer, c’était moi. Pour la science.',
    'Un journal que personne ne lit, c’est un journal intime.',
    'Double authentification : le moment où je regrette d’avoir laissé mon téléphone dans l’autre pièce.',
    'Douze caractères, une majuscule, un chiffre, un symbole et beaucoup de patience : bienvenue.',
    '« Ceci est un test interne » : la phrase préférée des mails suspects.'
  ]),
  // Rédaction.
  ...groupe({ type: 'blague', humour: true, metiers: ['redaction'] }, [
    'J’ai relu mon texte trois fois. À la quatrième, il y avait une virgule de plus.',
    'Je me suis disputée avec une virgule. Elle a mis un point final.',
    '« Dans les meilleurs délais » : l’expression qui veut dire « un jour, peut-être ».',
    'Mon titre faisait douze mots. Le lecteur a lu les trois premiers, et il a eu raison.',
    'Personne n’a jamais lu l’annexe 4. L’annexe 4 le sait.',
    '« Pour faire simple » est toujours suivi d’un paragraphe compliqué.',
    'J’ai retiré tous les « très » du texte. Il est devenu très bien.',
    'Une phrase de soixante mots, ce n’est pas un style, c’est une randonnée.',
    'Mon compte rendu tient sur une page. Avec ses annexes, bien sûr.',
    '« Synergie » : un mot qui remplit une phrase sans rien y mettre.',
    'Mon plus grand défi : écrire « néanmoins » sans prendre un air solennel.',
    'J’ai demandé une relecture rapide. On m’a rendu une réécriture lente.',
    'On reconnaît un bon texte à ce qu’on peut y couper un paragraphe sans que personne ne pleure. Sauf moi.'
  ]),
  // Design.
  ...groupe({ type: 'blague', humour: true, metiers: ['design'] }, [
    'Un pixel de décalage, personne ne le voit. Sauf moi, la nuit.',
    'J’ai changé le bleu de deux pour cent. Personne n’a rien vu. Moi, je dors mieux.',
    'Le blanc n’est pas du vide : c’est du silence bien placé.',
    '« Plus de punch ! » veut dire « plus gros », puis « moins gros ».',
    'Une marge de 16 pixels, c’est une marge. Une marge de 15 pixels, c’est un incident.',
    'Gris clair sur fond blanc : parfait pour ceux qui aiment les devinettes.',
    'Un bouton qui ressemble à un bouton, c’est du luxe. Je me le permets.',
    'J’ai testé vingt polices. La dix-septième était la bonne. Je l’ai su à la dix-neuvième.',
    'Le contraste, c’est de l’honnêteté : on lit, ou on ne lit pas.',
    'Centrer à l’œil, c’est un art. Centrer à la règle, c’est une preuve.',
    'Chaque icône que je dessine a un jumeau « presque pareil » qu’on me demande de refaire.',
    'Mon dégradé était subtil. Si subtil qu’il est devenu un aplat.',
    'L’espacement, c’est un équilibre : trop serré, on étouffe ; trop large, on se perd.'
  ]),
  // Réflexion.
  ...groupe({ type: 'blague', humour: true, metiers: ['reflexion'] }, [
    'Je n’ai pas de réponse, mais j’ai six questions. Elles sont meilleures.',
    'Une bonne question en cache trois autres. Je commence à manquer de tiroirs.',
    '« Et si on faisait l’inverse ? » : ma réponse à tout, et elle marche étonnamment souvent.',
    'J’ai deux options, trois variantes et une quatrième que je viens d’inventer. Pour compliquer.',
    'Réfléchir à voix haute, c’est penser avec un public. Merci d’être le public.',
    'Toute décision a un moment parfait. On le reconnaît seulement après.',
    'Un « pourquoi » de plus, et on touche le fond. Ou une autre question.',
    'J’ai retourné le problème dans tous les sens. Il est toujours là, mais mieux regardé.',
    'On dit que la nuit porte conseil. Chez moi, elle porte surtout des questions.',
    'Mon plan B est tellement bon que le plan A commence à s’inquiéter.',
    '« Ça dépend » : la plus petite phrase qui contient le plus de travail.',
    'Un remue-méninges, c’est une pluie d’idées. Mon métier, c’est le parapluie.',
    'J’ai écarté dix idées. Elles reviennent toujours, avec un autre chapeau.'
  ]),
  // Chef d'équipe.
  ...groupe({ type: 'blague', humour: true, metiers: ['chef'] }, [
    'La réunion de dix minutes existe. Je l’ai vue une fois, c’était un mirage.',
    'Tout est prioritaire. Donc rien ne l’est. Donc je tranche, et vite.',
    'Un point d’étape, c’est une réunion qui a fait des économies sur le titre.',
    'Mon planning est une œuvre de fiction : beaucoup de personnages, peu de dates exactes.',
    'J’ai demandé qui prenait le compte rendu. Tout le monde a regardé sa tasse.',
    '« Juste un petit changement » : le début de toute la semaine.',
    'Une réunion qui aurait pu être un message : la mienne dure déjà moins que les autres.',
    'Je répartis les missions comme les parts de gâteau : en surveillant les jalousies.',
    'Mon agenda a des créneaux libres. Ils sont en train d’être découverts par d’autres.',
    'J’ai un nouveau système de priorités : trois couleurs. Tout est orange.',
    'Un bon chef sait déléguer. Un excellent chef sait à qui.',
    '« On en reparle lundi » : la phrase qui fait vivre les lundis.',
    'Un tour de table dure cinq minutes quand personne n’a rien à dire. Sinon, c’est une saison.'
  ]),
  // Moteur TypeScript.
  ...groupe({ type: 'blague', humour: true, metiers: ['moteur'] }, [
    'undefined, c’est ma façon de dire « je ne sais pas », mais avec un type.',
    'Une promesse non attendue, c’est une promesse qu’on a oublié de croire.',
    'Le compilateur m’a signalé trois erreurs. Je lui en dois une.',
    'J’ai écrit any pour aller plus vite. J’ai passé la journée à aller moins vite.',
    'Un type bien posé, c’est un bug qui n’aura pas lieu.',
    'Le processus principal tient en une consigne : « ne rien casser ». Le reste, des détails.',
    'Un événement émis sans écouteur, c’est une lettre sans adresse : elle part, personne ne la lit.',
    'Un test qui ne passe qu’avec de la chance, c’est une loterie avec un joli nom.',
    'Deux façons de dire « rien » : null et undefined. Elles ne se parlent plus.',
    'Une promesse qui ne se résout jamais, c’est un ami qui répond « j’arrive ».',
    'Un dossier par domaine : la seule façon de perdre un fichier de manière organisée.',
    'Un JSON valide n’est pas un JSON voulu. Je le sais depuis mercredi.',
    'Le typage strict, c’est un ami qui relit mes messages avant l’envoi.'
  ]),
  // Tout le monde.
  ...groupe({ type: 'blague', humour: true }, [
    'Mon dossier « à trier » est le mieux rangé : c’est le seul qui a un nom.',
    'Un « rapide coup d’œil », c’est vingt minutes en moyenne.',
    'Je vais faire une liste de tâches. Ça comptera pour la première.',
    'J’ai trois onglets ouverts. Enfin, quarante, mais trois me regardent.',
    'Mon clavier a une touche qui colle. Elle se sent seule.',
    'Le vrai multitâche : chercher un stylo en en tenant un.',
    'Une tâche terminée, c’est un instant de gloire. Puis arrive la suivante.',
    'J’ai appris à dire « je regarde ça » avec beaucoup de conviction.',
    'Aujourd’hui, j’ai répondu à un message avant qu’il soit urgent. Je suis un modèle.',
    'Ma liste de choses à faire a sa propre liste de choses à faire.'
  ]),
  // Selon le lieu.
  ...groupe({ type: 'blague', humour: true, lieux: ['cafe'] }, [
    'La machine à café a plus d’options que mon logiciel. Et elle, elle les respecte.',
    'La machine hésite entre « café » et « eau chaude ». Elle a décidé de ne pas choisir.',
    'Je bois du café pour me réveiller, puis je me réveille pour boire du café.'
  ]),
  ...groupe({ type: 'blague', humour: true, lieux: ['frigo'] }, [
    'Il y a dans ce frigo un pot dont personne ne connaît l’origine. On l’appelle « le doyen ».',
    'Une étiquette sur un yaourt, c’est de la poésie : personne ne la respecte, tout le monde la lit.'
  ]),
  ...groupe({ type: 'blague', humour: true, lieux: ['fontaine'] }, [
    'À la fontaine naissent les meilleures idées. Les pires aussi, mais à voix basse.'
  ]),
  ...groupe({ type: 'blague', humour: true, lieux: ['fenetre'] }, [
    'De la fenêtre, on voit le parking. J’y vois surtout des idées de week-end.'
  ]),
  ...groupe({ type: 'blague', humour: true, lieux: ['detente', 'detente_debout'] }, [
    'Dans le coin détente, il y a un fauteuil que tout le monde regarde en pensant « plus tard ».'
  ])
]

/** Ce que répond le collègue à une blague : un rire, un soupir ou une contre-blague, ou une
 *  réponse dans le ton de son métier. */
const REACTIONS: readonly Gabarit[] = [
  ...groupe({ suit: ['blague'], par: 1, humour: true }, [
    'Ha ! Celle-là, je la garde.',
    'Je ne devrais pas rire, mais si.',
    'Bien tenté. Et tu m’as eu.',
    'Tu as gagné ta pause.',
    'J’ai failli renverser mon café.',
    'Ça mérite un applaudissement. Discret.',
    'Excellente. Je la ressortirai demain.',
    'Ha ! J’aurais voulu l’avoir trouvée.',
    'Je soupire, mais en souriant.',
    'Je vais faire comme si je n’avais rien entendu.',
    'Retourne à ton poste, humoriste.',
    'Elle était là depuis ce matin, celle-là, non ?',
    'Aïe. Mais bien joué.',
    'Mon sourire est involontaire.',
    'Tu as des blagues pour la semaine entière, ou c’est tout le stock ?',
    'Je te réponds quand j’aurai trouvé mieux. Dans trois jours.',
    'Pas mal. La mienne est plus courte : « lundi ».'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['dotnet'] }, [
    'Celle-là, je la déploie directement. Sans test.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['react'] }, [
    'Je la rends en trois états : chargement, rire, et soupir.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['sql'] }, [
    'Je l’indexe, celle-là : elle est trop bonne pour se perdre.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['test'] }, [
    'Je la rejoue, pour voir si elle se reproduit.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['securite'] }, [
    'Je la classe « confidentielle ». Sinon tout le monde la répétera.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['redaction'] }, [
    'Je la mets en citation. Avec les bonnes virgules.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['design'] }, [
    'Elle est bien alignée, celle-là. Je valide.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['reflexion'] }, [
    'Et si c’était la vraie question ? Non, d’accord, c’est une blague.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['chef'] }, [
    'Je note : humour validé, priorité basse.'
  ]),
  ...groupe({ suit: ['blague'], par: 1, humour: true, metiers: ['moteur'] }, [
    'Celle-là, elle compile sans erreur. Je valide.'
  ])
]

// ---------- Scènes écrites en entier ----------

interface OptionsDuo {
  tons?: readonly Ton[]
  lieux?: readonly GenrePlace[]
  moments?: readonly Moment[]
  /** Métiers de celui qui ouvre, de celui qui répond. */
  a?: readonly Metier[]
  b?: readonly Metier[]
  humour: boolean
}

/** Une scène à deux : les répliques se renvoient la balle (celui qui ouvre, puis celui qui
 *  répond, et ainsi de suite), et chacune suit ce qui vient d'être dit. */
function duo(options: OptionsDuo, textes: readonly string[]): Omit<SceneEcrite, 'id'> {
  const { a, b, ...reste } = options
  return {
    ...reste,
    roles: [a, b],
    lignes: textes.map((texte, i) => ({ role: i % 2, texte }))
  }
}

/** Une scène à plusieurs : chaque ligne dit son rôle. */
function groupeDe(
  options: Omit<SceneEcrite, 'id' | 'lignes'>,
  lignes: readonly (readonly [number, string])[]
): Omit<SceneEcrite, 'id'> {
  return { ...options, lignes: lignes.map(([role, texte]) => ({ role, texte })) }
}

function numeroter(prefixe: string, liste: readonly Omit<SceneEcrite, 'id'>[]): SceneEcrite[] {
  return liste.map((s, i) => ({ ...s, id: `${prefixe}-${i + 1}` }))
}

const D = (options: OptionsDuo, ...textes: string[]): Omit<SceneEcrite, 'id'> =>
  duo(options, textes)

const SCENES_ORIGINALES: readonly SceneEcrite[] = numeroter('duo', [
  // ----- Drôles, entre deux métiers -----
  D(
    { humour: true, a: ['dotnet'], b: ['test'] },
    'Ça marche sur ma machine.',
    'Alors on va livrer ta machine.',
    'D’accord, j’ajoute un test. Sur la tienne.'
  ),
  D(
    { humour: true, a: ['test'], b: ['dotnet'] },
    'J’ai trouvé un bug.',
    'Impossible. Chez moi, il n’existe pas.',
    'Il est chez toi aussi. Il s’est installé.'
  ),
  D(
    { humour: true, a: ['test'], b: ['react'] },
    'J’ai saisi un nom de 400 lettres avec un emoji.',
    'Et le bouton, qu’est-ce qu’il a dit ?',
    'Il a tout pris, puis il est sorti de l’écran.'
  ),
  D(
    { humour: true, a: ['react'], b: ['design'] },
    'J’ai centré le bouton.',
    'Au pixel près ?',
    'Au pixel près de ce que je voyais.'
  ),
  D(
    { humour: true, a: ['design'], b: ['react'] },
    'Il y a un pixel de décalage.',
    'Un seul ?',
    'Un seul. Mais il est très visible.'
  ),
  D(
    { humour: true, a: ['sql'], b: ['dotnet'] },
    'Ton service fait mille appels à la base.',
    'C’est un service très appliqué.',
    'Surtout très bavard.'
  ),
  D(
    { humour: true, a: ['dotnet'], b: ['sql'] },
    'Mon appel à la base est lent.',
    'Montre-moi la requête.',
    'Elle tourne depuis midi.',
    'Alors ce n’est pas lent, c’est un voyage.'
  ),
  D(
    { humour: true, a: ['securite'], b: ['dotnet'] },
    'J’ai trouvé un mot de passe dans ton code.',
    'C’est un mot de passe de test.',
    'Il fonctionne en production. C’est bien le problème.'
  ),
  D(
    { humour: true, a: ['securite'] },
    'Tu as changé ton mot de passe depuis l’an dernier ?',
    'Oui ! J’ai ajouté un point d’exclamation.',
    'Parfait. Les pirates détestent l’exclamation.'
  ),
  D(
    { humour: true, b: ['securite'] },
    'On me demande un mot de passe de quatorze caractères.',
    'C’est une bonne idée. Lequel as-tu choisi ?',
    '« quatorzecaractères ». Je suis fier.',
    'Ne le dis à personne. Surtout pas à moi.'
  ),
  D(
    { humour: true, a: ['redaction'], b: ['chef'] },
    'Ton compte rendu fait douze pages.',
    'L’essentiel est dedans, je te promets.',
    'Alors je le résume en trois lignes, et on le retrouvera.'
  ),
  D(
    { humour: true, a: ['chef'], b: ['redaction'] },
    'Un compte rendu d’une page, pour la réunion ?',
    'Une page, des annexes et un sommaire.',
    'Un sommaire d’une page ?',
    'D’une demi-page. Je tiens à la sobriété.'
  ),
  D(
    { humour: true, a: ['chef'] },
    'Je propose une réunion de dix minutes.',
    'Comme celle de la semaine dernière ?',
    'Oui. Celle-là a fini à seize heures, mais l’intention y était.'
  ),
  D(
    { humour: true, b: ['chef'] },
    'Quelle est la priorité ?',
    'Tout est prioritaire.',
    'Alors je commence par la tasse de café.',
    'C’est la bonne priorité.'
  ),
  D(
    { humour: true, a: ['reflexion'] },
    'J’ai une question.',
    'Une seule ?',
    'Une seule… qui en contient quatre.'
  ),
  D(
    { humour: true, b: ['reflexion'] },
    'Quelle est la bonne décision ?',
    'Ça dépend.',
    'De quoi ?',
    'Excellente question. J’y réfléchis depuis hier.'
  ),
  D(
    { humour: true, a: ['test'], b: ['sql'] },
    'J’ai mis NULL dans le champ.',
    'Et il l’a accepté ?',
    'Oui. Puis il a refusé de se reconnaître.',
    'C’est NULL : il ne s’égale à personne.'
  ),
  D(
    { humour: true, a: ['sql'], b: ['react'] },
    'Ton écran demande toute la table.',
    'C’est pour être sûr de ne rien rater.',
    'Il va surtout rater son chargement.'
  ),
  D(
    { humour: true, a: ['moteur'], b: ['react'] },
    'Mon événement part, mais personne ne l’écoute.',
    'Je l’écoute ! Mais il arrive en undefined.',
    'Alors c’était une carte postale vide.'
  ),
  D(
    { humour: true, a: ['moteur'], b: ['test'] },
    'J’ai tout typé, plus rien ne peut casser.',
    'Je prends ça comme un défi.',
    'Tu me promets un cas limite d’ici ce soir ?',
    'Je t’en promets trois, avec un nom de 400 lettres.'
  ),
  D(
    { humour: true, a: ['react'], b: ['moteur'] },
    'Ta promesse ne revient pas.',
    'Elle revient. Elle est juste en retard.',
    'De combien ?',
    'Elle dit « bientôt ». Depuis le début.'
  ),
  D(
    { humour: true, a: ['design'], b: ['redaction'] },
    'Ton texte ne tient pas dans le bouton.',
    'Le bouton est trop petit pour la nuance.',
    'Alors le bouton dira « OK », et la nuance ira en dessous.'
  ),
  D(
    { humour: true, a: ['redaction'], b: ['design'] },
    'Mon titre fait deux lignes.',
    'Dans ma maquette, il en fait quatre.',
    'Alors je le coupe en deux. En deux mots.'
  ),
  D(
    { humour: true, a: ['design'], b: ['chef'] },
    'On me demande plus de punch.',
    'Plus de punch comment ?',
    'Plus gros, plus discret, et dans un autre bleu.'
  ),
  D(
    { humour: true, a: ['dotnet'], b: ['redaction'] },
    'J’ai documenté mon API.',
    'Combien de lignes ?',
    'Trois : la route, le verbe, et « voir le code ».',
    'Je vais te rendre la documentation que tu mérites.'
  ),
  D(
    { humour: true, a: ['redaction'], b: ['dotnet'] },
    'Ta documentation dit « évident ».',
    'Parce que c’est évident.',
    'Alors j’ajoute « pour toi ».'
  ),
  D(
    { humour: true, a: ['test'], b: ['chef'] },
    'Je n’ai trouvé aucun bug.',
    'Super !',
    'Non. Ça m’inquiète.',
    'Alors tu cherches jusqu’à demain.'
  ),
  D(
    { humour: true, a: ['chef'], b: ['test'] },
    'On livre quand ?',
    'Dès que tu me promets que ça ne casse rien.',
    'Je te promets que ça ne casse rien.',
    'Alors je livrerai le jour où je te croirai.'
  ),
  D(
    { humour: true, a: ['securite'], b: ['react'] },
    'Ton champ de mot de passe affiche les caractères.',
    'C’est pour que l’utilisateur vérifie.',
    'Et pour que son voisin aussi.'
  ),
  D(
    { humour: true, a: ['securite'], b: ['sql'] },
    'Qui peut tout lire dans cette base ?',
    'Moi, et un compte de service oublié.',
    'Il va prendre sa retraite, le compte.'
  ),
  D(
    { humour: true, a: ['reflexion'], b: ['chef'] },
    'Et si on ne faisait rien ?',
    'Je le note comme option trois.',
    'Et l’option quatre : le faire demain.',
    'Je la note aussi. Elle est très populaire.'
  ),
  D(
    { humour: true, a: ['chef'], b: ['reflexion'] },
    'Peux-tu me donner une réponse nette ?',
    'Oui. Enfin, non. Enfin : ça dépend.',
    'Je note « ça dépend », en gras.'
  ),
  D(
    { humour: true, a: ['chef'], b: ['dotnet'] },
    'On déploie vendredi ?',
    'Je préférerais mardi.',
    'Mardi est pris par le déploiement de lundi.',
    'Alors on le fait jeudi, et on dit que c’était vendredi.'
  ),
  D(
    { humour: true, a: ['dotnet'], b: ['chef'] },
    'Je peux livrer vendredi soir.',
    'Tu peux. La question, c’est : doit-on ?',
    'Ma réponse change selon la tasse.',
    'Alors reviens avec une tasse de mardi.'
  ),
  D(
    { humour: true, a: ['chef'], b: ['sql'] },
    'La requête est finie ?',
    'Elle est partie déjeuner. Elle revient.',
    'Avant ou après le dessert ?',
    'Elle prend le café.'
  ),
  D(
    { humour: true, a: ['react'], b: ['test'] },
    'J’ai testé mon écran dans tous les cas.',
    'Même avec un nom de quatre cents lettres ?',
    '… Non.',
    'Alors je viens te montrer le cas numéro un.'
  ),
  // ----- Drôles, tous métiers -----
  D(
    { humour: true, tons: ['poste'] },
    'Tu as deux minutes ?',
    'Ça dépend : ce sont des minutes, ou des « deux minutes » ?',
    'Les deux minutes habituelles.',
    'Alors apporte une chaise.'
  ),
  D(
    { humour: true, tons: ['poste'] },
    'Ça avance, de ton côté ?',
    'Oui. Dans le sens du temps, comme d’habitude.',
    'Au moins, on ne recule pas.',
    'On n’a pas encore vérifié.'
  ),
  D(
    { humour: true, tons: ['cuisine'] },
    'Je jure que j’arrête le café après celui-là.',
    'C’est le troisième « celui-là » de la matinée.',
    'Ils sont tous les derniers.',
    'Ils sont tous très bons.'
  ),
  D(
    { humour: true, tons: ['pause'] },
    'Je réfléchis à un problème.',
    'Lequel ?',
    'Celui de savoir ce que je faisais avant de réfléchir.',
    'Tu t’en souviendras en te rasseyant.'
  ),
  D(
    { humour: true, tons: ['reunion'] },
    'Quelqu’un a une question ?',
    'Oui : à quelle heure finit la réunion ?',
    'À l’heure prévue.',
    'Alors on peut commencer.'
  ),
  D(
    { humour: true, tons: ['reunion'] },
    'On fait un tour de table ?',
    'Rapide, alors.',
    'Rapide, comme les précédents.',
    'Alors prévois à manger.'
  ),
  D(
    { humour: true, lieux: ['cafe'] },
    'Il reste un fond de café.',
    'Un fond ? C’est le début d’une dispute.',
    'Alors partageons, en adultes.',
    'Je vais chercher un deuxième gobelet. Pour la diplomatie.'
  ),
  D(
    { humour: true, lieux: ['frigo'] },
    'C’est quel yaourt, celui-là ?',
    'Le mien. Il a une étiquette.',
    'L’étiquette porte la date d’hier.',
    'Il est toujours le mien. Il a vieilli, voilà.'
  ),
  D(
    { humour: true, lieux: ['fontaine'] },
    'La fontaine fait un drôle de bruit.',
    'Elle chante.',
    'Elle chante faux.',
    'Elle a de l’avenir en salle de réunion.'
  ),
  D(
    { humour: true, lieux: ['fenetre'] },
    'Regarde ce nuage.',
    'Il a la forme d’une tâche en retard.',
    'Tous les nuages ont cette forme, ce soir.',
    'Alors on rentre.'
  ),
  D(
    { humour: true, lieux: ['bibliotheque'] },
    'Je cherche le livre sur la gestion du temps.',
    'Il est emprunté.',
    'Par qui ?',
    'Par quelqu’un qui n’a pas le temps de le rendre.'
  ),
  D(
    { humour: true, lieux: ['detente', 'detente_debout'] },
    'Je ne dors pas, je fais une pause active.',
    'Tu as les yeux fermés.',
    'C’est la partie active.'
  ),
  // ----- Sérieuses, mais qui répondent au sujet -----
  D(
    { humour: false, a: ['react'], b: ['dotnet'] },
    'Ton contrat d’API renvoie quoi quand la liste est vide ?',
    'Une liste vide, pas une erreur.',
    'Parfait, c’est l’état vide que je prévoyais.',
    'Alors on est d’accord.'
  ),
  D(
    { humour: false, a: ['react'], b: ['dotnet'] },
    'Peux-tu ajouter la date de modification à la réponse ?',
    'Oui. Dans quel format ?',
    'Le format ISO, avec le fuseau.',
    'C’est noté. Je te préviens quand c’est en place.'
  ),
  D(
    { humour: false, a: ['dotnet'], b: ['sql'] },
    'Il me faut un index pour cette recherche.',
    'Sur quelles colonnes ?',
    'Le nom, puis la date.',
    'Dans cet ordre, c’est mieux. Je regarde le plan.'
  ),
  D(
    { humour: false, a: ['sql'], b: ['dotnet'] },
    'Ta requête lit toute la table.',
    'Même avec le filtre ?',
    'Il est appliqué trop tard. Il faut le remonter.',
    'Je le remonte tout de suite.'
  ),
  D(
    { humour: false, a: ['test'], b: ['dotnet'] },
    'J’ai un cas limite pour ton service : une liste de zéro élément.',
    'Il doit renvoyer une liste vide.',
    'Il renvoie une erreur.',
    'Je corrige, merci de l’avoir vu.'
  ),
  D(
    { humour: false, a: ['test'], b: ['react'] },
    'Sur l’écran vide, le bouton reste actif.',
    'Il ne devrait pas ?',
    'Non, il n’y a rien à valider.',
    'Compris. Je le désactive.'
  ),
  D(
    { humour: false, a: ['react'], b: ['design'] },
    'L’espacement est de 12 ou de 16 ?',
    'Seize. Partout.',
    'Même dans les cartes ?',
    'Même dans les cartes.'
  ),
  D(
    { humour: false, a: ['design'], b: ['react'] },
    'Le contraste du texte gris est trop faible.',
    'Je le fonce d’un cran ?',
    'De deux. Je te donne la valeur.',
    'Envoie, je l’applique.'
  ),
  D(
    { humour: false, a: ['redaction'], b: ['chef'] },
    'Le compte rendu est prêt.',
    'Combien de lignes ?',
    'Dix, comme convenu.',
    'Merci, je le lis avant la réunion.'
  ),
  D(
    { humour: false, a: ['chef'], b: ['dotnet'] },
    'Où en est la mission ?',
    'L’API répond, il reste les tests.',
    'Combien de temps ?',
    'Une heure, si rien ne casse.'
  ),
  D(
    { humour: false, a: ['chef'], b: ['react'] },
    'L’écran est prêt à montrer ?',
    'Les quatre états sont faits.',
    'Même l’état vide ?',
    'Même l’état vide. Je te le montre.'
  ),
  D(
    { humour: false, a: ['securite'], b: ['dotnet'] },
    'Les secrets sont-ils sortis du code ?',
    'Oui, ils sont dans la configuration.',
    'Et la configuration est suivie dans le dépôt ?',
    'Non, je viens de la retirer.'
  ),
  D(
    { humour: false, a: ['securite'], b: ['react'] },
    'Le jeton est-il stocké côté écran ?',
    'Non, il reste dans le moteur.',
    'Parfait. L’écran n’a pas à le connaître.'
  ),
  D(
    { humour: false, a: ['reflexion'], b: ['chef'] },
    'Avant de décider : que se passe-t-il si on ne le fait pas ?',
    'Rien, pendant un mois.',
    'Alors on a le temps de bien choisir.'
  ),
  D(
    { humour: false, a: ['reflexion'] },
    'Je vois deux options pour ce sujet.',
    'Dis-moi les deux.',
    'La rapide et la solide.',
    'Prenons la solide. La rapide, on l’a déjà essayée.'
  ),
  D(
    { humour: false, a: ['redaction'], b: ['react'] },
    'Le bouton dit « Soumettre ». On peut faire mieux ?',
    'Tu proposes quoi ?',
    '« Envoyer » : plus court et plus clair.',
    'Va pour « Envoyer ».'
  ),
  D(
    { humour: false, a: ['moteur'], b: ['react'] },
    'J’ai ajouté un événement : il arrive avec l’identifiant et la date.',
    'Je peux m’y abonner ?',
    'Oui, et pense à te désabonner à la fermeture.',
    'Toujours, merci du rappel.'
  ),
  D(
    { humour: false, a: ['react'], b: ['moteur'] },
    'Il me faut un appel pour lister les missions.',
    'Je l’ajoute d’abord au contrat.',
    'Avec les types ?',
    'Avec les types. Sinon ce n’est pas un contrat.'
  ),
  D(
    { humour: false, b: ['test'] },
    'Tu as eu le temps de relancer la série ?',
    'Oui, tout est vert.',
    'Même les cas limites ?',
    'Même eux. Je les relance quand même ce soir.'
  ),
  D(
    { humour: false, tons: ['cuisine'] },
    'Tu prends un café ?',
    'Oui, sans sucre.',
    'Il reste du sucre, mais plus de touillettes.',
    'Je touillerai avec mon crayon.'
  ),
  D(
    { humour: false, tons: ['cuisine', 'pause'], moments: ['matin'] },
    'Bien dormi ?',
    'Pas assez, mais le café arrive.',
    'On se retrouve à la machine après ?',
    'Compte sur moi, {prenom}.'
  ),
  D(
    { humour: false, tons: ['cuisine', 'pause'], moments: ['midi'] },
    'Tu manges où, ce midi ?',
    'Ici, au calme.',
    'Je te rejoins avec ma salade.',
    'Garde-moi la table près de la fenêtre.'
  ),
  D(
    { humour: false, tons: ['cuisine', 'pause', 'poste'], moments: ['soir'] },
    'Tu tiens le coup ?',
    'Encore ce point et je souffle.',
    'Je fais du thé, tu en veux ?',
    'Volontiers. Merci.'
  ),
  D(
    { humour: false, tons: ['reunion'] },
    'On commence par quoi ?',
    'Par le plus urgent.',
    'Qui décide ce qui l’est ?',
    'Décidons-le ensemble, en cinq minutes.'
  ),
  D(
    { humour: false, tons: ['reunion'] },
    'Qui prend les notes ?',
    'Je m’en charge.',
    'Merci. Envoie-les ce soir.',
    'Avant dix-huit heures.'
  )
])

/** Les scènes à deux du bureau, et celles reprises de cubicle. */
const SCENES_A_DEUX: readonly SceneEcrite[] = [...SCENES_ORIGINALES, ...SCENES_CUBICLE]

// ---------- Scènes de groupe : la machine à café et la réunion ----------

const CAFE: readonly Ton[] = ['cuisine', 'pause']

const SCENES_DE_GROUPE: readonly SceneEcrite[] = numeroter('groupe', [
  groupeDe({ humour: true, tons: CAFE }, [
    [0, 'Il n’y a plus de café.'],
    [1, 'Encore ? Qui l’a fini ?'],
    [2, 'Je ne dis rien. Mais ce n’était pas moi.'],
    [0, 'Alors c’est la machine.'],
    [1, 'Elle a toujours été suspecte.']
  ]),
  groupeDe({ humour: true, tons: CAFE, roles: [['dotnet'], ['test'], ['chef']] }, [
    [0, 'Ça marche sur ma machine.'],
    [1, 'On ne livre pas ta machine.'],
    [2, 'On livre un correctif. Mardi.'],
    [0, 'Mardi, c’est un vendredi qui a bien vieilli.']
  ]),
  groupeDe({ humour: true, tons: CAFE, roles: [['sql']] }, [
    [0, 'Ma requête tourne depuis le déjeuner.'],
    [1, '{p0}, elle a un index, au moins ?'],
    [2, 'Elle a surtout un plan : durer.'],
    [0, 'Je vais lui montrer son plan d’exécution. On verra s’il lui plaît.']
  ]),
  groupeDe({ humour: true, tons: CAFE, roles: [['securite']] }, [
    [0, 'Qui a encore un mot de passe sur un post-it ?'],
    [1, 'Pas moi. Le mien est sur deux post-it.'],
    [2, '{p1}, ça ne compte pas.'],
    [0, 'Le sujet du jour est trouvé.']
  ]),
  groupeDe({ humour: true, tons: CAFE, roles: [['redaction'], ['design']] }, [
    [0, 'Mon titre fait deux lignes.'],
    [1, 'Le mien aussi, dans la maquette.'],
    [2, 'Je ne vois pas le problème.'],
    [0, 'Parce que tu n’as pas de virgule à placer.'],
    [1, 'Ni de marge à défendre.']
  ]),
  groupeDe({ humour: true, tons: CAFE, roles: [['reflexion'], ['chef']] }, [
    [0, 'Question : et si on faisait tout à l’envers ?'],
    [1, 'Je note : option trois.'],
    [2, 'Quelles sont les deux premières ?'],
    [1, 'Prendre un café, puis en reparler.'],
    [0, 'Je vote pour la première, du coup.']
  ]),
  groupeDe({ humour: true, tons: CAFE, roles: [['test']] }, [
    [0, 'J’ai un bug que je ne reproduis qu’un jour sur trois.'],
    [1, 'Quel jour ?'],
    [0, 'Celui où personne ne regarde.'],
    [2, 'Alors regardons tous ailleurs, très attentivement.']
  ]),
  groupeDe({ humour: true, tons: CAFE, roles: [['design'], ['react']] }, [
    [0, 'Il y a un pixel de décalage.'],
    [1, 'Un seul ?'],
    [2, 'Un pixel, c’est un tiers de millimètre.'],
    [0, 'C’est exactement la largeur de mon indignation.']
  ]),
  groupeDe({ humour: false, tons: CAFE }, [
    [0, 'Quelqu’un veut un café ?'],
    [1, 'Oui, un petit.'],
    [2, 'Moi aussi, merci.'],
    [0, 'Trois cafés, c’est parti.']
  ]),
  groupeDe({ humour: true, tons: ['reunion'], roles: [['chef']] }, [
    [0, 'Merci d’être venus. Ça tiendra en dix minutes.'],
    [1, 'Je lance un chronomètre.'],
    [2, 'Je prends les paris.'],
    [0, 'Je suis fier de cette équipe.']
  ]),
  groupeDe({ humour: true, tons: ['reunion'], roles: [['chef'], ['dotnet'], ['test']] }, [
    [0, 'Quelle est la date de livraison ?'],
    [1, 'Vendredi.'],
    [2, 'Vendredi de quelle semaine ?'],
    [1, '… De celle où tout sera testé.'],
    [0, 'Je note « vendredi, sous réserve ».']
  ]),
  groupeDe({ humour: false, tons: ['reunion'], roles: [['chef']] }, [
    [0, 'Premier point : qui fait quoi ?'],
    [1, 'Je prends la partie déjà commencée.'],
    [2, 'Je prends celle qui ne l’est pas.'],
    [0, 'Parfait, ça nous fait un dossier complet.']
  ]),
  groupeDe({ humour: false, tons: ['reunion'] }, [
    [0, 'On a deux options sur la table.'],
    [1, 'Laquelle est la moins risquée ?'],
    [2, 'La deuxième, mais elle est plus longue.'],
    [0, 'Alors on prend la deuxième, et on la raccourcit.']
  ]),
  groupeDe({ humour: true, tons: ['reunion'], roles: [['reflexion'], ['redaction']] }, [
    [0, 'Une idée : une réunion pour préparer la réunion.'],
    [1, 'Je rédige l’invitation.'],
    [2, 'Je tiens le compte rendu, pour gagner du temps.'],
    [0, 'On aura gagné une journée entière de réunions.']
  ])
])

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
  chutes: CHUTES,
  blagues: BLAGUES,
  reactions: REACTIONS,
  scenes: SCENES_A_DEUX,
  scenesGroupe: SCENES_DE_GROUPE,
  murmures: MURMURES,
  scenesFaits: SCENES_FAITS
}

/** Les échanges qui citent un fait réel du bureau. */
export const SCENES_A_FAIT_REEL = SCENES_FAITS

/** Les blagues d'ouverture : au moins 120, toutes distinctes. */
export const TOUTES_LES_BLAGUES: readonly Gabarit[] = BLAGUES

/** Les scènes écrites en entier, à deux puis à plusieurs. */
export const TOUTES_LES_SCENES: readonly SceneEcrite[] = [...SCENES_A_DEUX, ...SCENES_DE_GROUPE]
export const SCENES_DE_DEUX: readonly SceneEcrite[] = SCENES_A_DEUX
export const SCENES_DU_GROUPE: readonly SceneEcrite[] = SCENES_DE_GROUPE

/** Tous les gabarits, pour compter et vérifier qu'ils sont uniques et que leurs emplacements
 *  existent. */
export const TOUS_LES_GABARITS: readonly Gabarit[] = [
  ...OUVERTURES,
  ...RELANCES,
  ...SUITES,
  ...CHUTES,
  ...BLAGUES,
  ...REACTIONS,
  ...MURMURES,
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

/** Une scène à plusieurs (3 ou 4 agents, la machine à café ou la réunion) : `locuteur` est
 *  l'indice du parleur dans `demande.participants`, et `humour` dit si la scène est drôle. Une
 *  scène écrite, jouée en entier : les rôles vont aux agents selon leur métier. Rend aussi la
 *  mémoire mise à jour, à garder comme celle de `scene`. */
export function sceneGroupe(
  demande: DemandeGroupe,
  memoire: Memoire,
  alea: Alea
): { repliques: RepliqueGroupe[]; memoire: Memoire } {
  return jouerGroupe(RESERVOIR, demande, memoire, alea)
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
