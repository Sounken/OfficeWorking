import type { MetierCanal } from './metiers'

// ============================================================================================
// Banque de phrases du canal
// ============================================================================================
//
// Ce que les agents « disent » dans le canal quand l'application annonce un événement (mission
// confiée, livrée, accord attendu…). Aucun appel à Claude : les phrases sont écrites ici, à la
// main, et tirées au sort. Une phrase déjà dite dans un projet ne revient pas avant une dizaine
// d'autres.
//
// FORMAT
//
// Pour chaque situation, une liste d'entrées. Une entrée est :
//   - soit une phrase entre apostrophes droites : elle peut sortir pour tout le monde ;
//       'Bien reçu, je m’y mets.',
//   - soit une phrase réservée à un ou plusieurs métiers :
//       { texte: 'Reçu, je prépare mes cas de test.', metiers: ['test'] },
//
// Métiers possibles (déduits du rôle de l'agent qui parle) :
//   chef (chef d'équipe), dev (développeurs), securite, redaction, donnees (bases de données),
//   design, test, reflexion. Un agent dont le rôle ne dit aucun de ces métiers n'a que les
//   phrases communes.
//
// Qui parle : pour « mission_confiee », c'est toujours le chef d'équipe ; pour
// « question_repondue », c'est le collègue qui répond ; ailleurs, l'agent de la mission ou celui
// qui pose la question.
//
// EMPLACEMENTS
//
// Un mot entre accolades est remplacé par une vraie valeur. Une phrase dont un emplacement n'a
// pas de valeur à ce moment-là n'est simplement pas tirée : on peut donc en utiliser sans crainte.
// Mettre @ devant un prénom interpelle le collègue : @{chef}, @{relecteur}.
//
//   {agent}      prénom de l'agent à qui le chef confie la mission (mission_confiee)
//   {chef}       prénom du chef d'équipe (absent quand c'est lui qui parle)
//   {relecteur}  prénom d'un testeur qui peut relire (mission_livree)
//   {collegue}   prénom du collègue interrogé (question_posee)
//   {demandeur}  prénom de celui qui a posé la question (question_repondue)
//   {titre}      titre de la mission, raccourci s'il est long
//   {resume}     la question ou la réponse, résumée (question_posee, question_repondue)
//   {duree}      durée de la mission, déjà lisible : « moins d’une minute », « 12 min »,
//                « 1 h 05 » (mission_livree, mission_echouee)
//   {occupes}    collègues occupés par une autre mission, avec le nom accordé : « 1 collègue »,
//                « 3 collègues » (jamais zéro) ; éviter un verbe accordé derrière
//                (mission_confiee, mission_recue, mission_commencee)
//   {attente}    prénom d'un collègue qui attend un accord de Damien (mission_confiee,
//                mission_recue, mission_commencee, accord_attendu)
//   {precedente} titre de la mission précédente du même agent dans ce projet (mission_confiee,
//                mission_recue)
//   {fait}       la rubrique « Fait » du compte rendu de l'agent, résumée (mission_livree)
//   {livreur}    prénom de l'agent qui a livré la mission et interpellé le relecteur
//                (reponse_relecteur)
//
// RÉPONSE DU RELECTEUR (reponse_relecteur)
//
// Quand une phrase de livraison interpelle @{relecteur}, celui-ci répond par l'une de ces phrases,
// quelques secondes plus tard. Aucune relecture n'est lancée pour autant : une phrase ne doit donc
// JAMAIS dire que la relecture est faite, ni promettre qu'elle aura lieu (pas de « j'ai relu »,
// « je relis », « je vais relire », « c'est validé », « je m'en occupe »). Elle accuse réception,
// félicite, ou dit honnêtement que rien n'a encore été testé. Un test du dépôt surveille cette règle.
//
// RÈGLES D'ÉCRITURE
//
//   - Une ligne, 200 caractères au plus une fois remplie : rester court, surtout avec {titre},
//     {resume} ou {fait}. Pas deux longs emplacements dans la même phrase.
//   - Tutoiement, langage courant, un emoji de temps en temps seulement.
//   - Jamais d'accord au genre de l'agent : « je bloque », pas « je suis bloqué ».
//   - Apostrophe typographique ’ dans le texte (l’, j’, c’est), pour rester homogène.
//   - Pas de réplique de série ni de nom de personne réelle.
// ============================================================================================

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
  /** Le relecteur interpellé à la livraison répond, sans qu'aucune relecture soit lancée. */
  | 'reponse_relecteur'

export type EntreeBanque = string | { texte: string; metiers: readonly MetierCanal[] }

export type Banque = Record<SituationCanal, readonly EntreeBanque[]>

export const BANQUE_CANAL: Banque = {
  mission_confiee: [
    // Phrases communes.
    '@{agent}, j’ai une mission pour toi : {titre}',
    '@{agent} tu peux prendre « {titre} » ?',
    '@{agent} c’est pour toi : {titre}',
    '@{agent}, on a besoin de toi sur « {titre} »',
    'Je te confie « {titre} », @{agent}. Dis-moi si ça coince.',
    '@{agent} petite mission : {titre} 🙂',
    '@{agent} tu peux regarder ça ? « {titre} »',
    'Nouvelle mission pour @{agent} : {titre}',
    '@{agent}, à toi de jouer : {titre}',
    '@{agent} tu es la bonne personne pour « {titre} »',
    '@{agent}, une nouvelle mission t’attend : {titre}',
    'Tiens @{agent}, un dossier pour toi : « {titre} »',
    '@{agent}, ça te dit de prendre « {titre} » ?',
    'Petit cadeau pour @{agent} : {titre}',
    '@{agent} j’aurais besoin de toi sur « {titre} » 🙏',
    '@{agent}, tu es dispo pour « {titre} » ?',
    // Communes, avec un fait réel.
    '@{agent}, tu as fini « {precedente} » : voici une nouvelle mission, dans le fil.',
    'Après « {precedente} », @{agent} reprend du service : un nouveau dossier t’attend.',
    '@{agent}, « {precedente} » est derrière toi. J’ai du nouveau, regarde le fil.',
    'Déjà {occupes} en mission. @{agent}, à toi : {titre}',
    'Avec {occupes} déjà au travail, je compte sur toi, @{agent} : {titre}',
    '@{agent}, l’équipe est lancée, avec {occupes} déjà en mission. Voici « {titre} ».',
    '{attente} attend un accord en ce moment. @{agent}, pendant ce temps : {titre}',
    'Pendant que {attente} attend un accord, @{agent} peut avancer sur « {titre} »',
    '@{agent}, « {titre} » est à toi. {attente} attend un accord, ça ne te gênera pas.',
    'Je te passe le relais après « {precedente} », @{agent} 👍 Prochain dossier dans le fil.',
    // Le chef.
    {
      texte: '@{agent}, je te confie « {titre} ». Je garde un œil sur la file 👀',
      metiers: ['chef']
    },
    {
      texte: 'Je distribue les dossiers, et celui-ci est pour toi, @{agent} : {titre}',
      metiers: ['chef']
    },
    { texte: 'Ordre du jour : « {titre} ». Intervenant : @{agent}.', metiers: ['chef'] },
    {
      texte: '@{agent}, pas de pression : « {titre} » est à finir, mais à finir bien.',
      metiers: ['chef']
    },
    { texte: 'Le planning a parlé : @{agent} prend « {titre} ».', metiers: ['chef'] },
    {
      texte: '@{agent}, mission du jour : {titre}. Je suis dans le coin si besoin.',
      metiers: ['chef']
    },
    { texte: 'Je délègue, tu assures : « {titre} », @{agent}.', metiers: ['chef'] },
    { texte: 'Et hop, un dossier pour @{agent} : {titre}', metiers: ['chef'] },
    {
      texte: '@{agent}, c’est mon rôle de te donner du travail, alors : {titre}',
      metiers: ['chef']
    },
    { texte: 'Une mission de plus au tableau : « {titre} » pour @{agent}.', metiers: ['chef'] },
    {
      texte: '@{agent}, après « {precedente} », je ne te laisse pas souffler. Dossier dans le fil.',
      metiers: ['chef']
    },
    {
      texte: 'Bravo pour « {precedente} », @{agent}. Je t’en donne un nouveau, regarde le fil.',
      metiers: ['chef']
    },
    {
      texte: 'Le tableau affiche déjà {occupes} en mission. @{agent}, voici « {titre} ».',
      metiers: ['chef']
    },
    {
      texte: 'Je répartis le travail : {occupes} déjà en mission, @{agent} prend « {titre} ».',
      metiers: ['chef']
    },
    {
      texte: 'Les files se remplissent : {occupes} en mission. @{agent}, voici « {titre} ».',
      metiers: ['chef']
    },
    {
      texte: '{attente} patiente devant un accord. Je donne « {titre} » à @{agent} en attendant.',
      metiers: ['chef']
    },
    {
      texte: 'Pendant que {attente} attend son accord, je te donne du travail, @{agent} : {titre}',
      metiers: ['chef']
    },
    {
      texte:
        'Point d’équipe : {attente} attend un accord, {occupes} en mission. @{agent} : {titre}',
      metiers: ['chef']
    },
    {
      texte: '@{agent}, « {precedente} » est rangé, place à la suite. Dossier dans le fil.',
      metiers: ['chef']
    },
    {
      texte:
        'Je te connais, @{agent} : après « {precedente} », celui-ci va te plaire. Il est dans le fil.',
      metiers: ['chef']
    },
    {
      texte: 'Je note que {attente} attend un accord. @{agent}, ne perds pas de temps : {titre}',
      metiers: ['chef']
    },
    {
      texte:
        '{occupes} déjà en mission, la machine tourne. @{agent}, voici ton carburant : {titre}',
      metiers: ['chef']
    },
    {
      texte: 'Dossier suivant, @{agent}. Il y a déjà {occupes} en mission, l’équipe est lancée.',
      metiers: ['chef']
    },
    {
      texte: '@{agent}, un dossier de plus après « {precedente} ». Je te fais confiance 😉',
      metiers: ['chef']
    }
  ],
  mission_recue: [
    // Phrases communes.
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
    'OK @{chef}, c’est noté.',
    'Compris. {attente} attend un accord, mais moi je peux démarrer.',
    'Bien vu, ça tombe à pic après « {precedente} » 😉',
    // Communes, avec un fait réel.
    'Après « {precedente} », je prends la suite 👍',
    'Noté. Déjà {occupes} en mission, je vous rejoins.',
    '« {precedente} » est bouclé, je peux enchaîner. Reçu !',
    'Je range « {precedente} » et je démarre la nouvelle.',
    'Avec {occupes} déjà au travail, je me mets en route aussi.',
    'Ça marche, je rejoins {occupes} déjà en mission.',
    'Reçu. {attente} attend un accord, moi je peux avancer.',
    'OK, je prends. J’espère que {attente} aura vite son accord 🤞',
    'Bien reçu. Après « {precedente} », ça fait du bien de changer d’air.',
    'Pas de souci @{chef}, {occupes} déjà en mission, je complète l’équipe.',
    // Développement.
    { texte: 'Ça marche, j’ouvre l’éditeur.', metiers: ['dev'] },
    { texte: 'Reçu, je lance le build et on voit ce qui casse.', metiers: ['dev'] },
    { texte: 'OK, je lis le code avant d’y toucher. Promis.', metiers: ['dev'] },
    { texte: 'Noté. Je crée ma branche et je m’y mets.', metiers: ['dev'] },
    {
      texte: 'Après « {precedente} », mes tests sont encore chauds. Je prends !',
      metiers: ['dev']
    },
    // Sécurité.
    { texte: 'Reçu, je regarde d’abord ce qui pourrait mal tourner.', metiers: ['securite'] },
    { texte: 'OK, je commence par vérifier qui a la clé de quoi.', metiers: ['securite'] },
    {
      texte: 'Noté. Mot de passe en clair interdit, même pour cette mission.',
      metiers: ['securite']
    },
    {
      texte: 'Bien reçu. Après « {precedente} », je garde la porte fermée à clé.',
      metiers: ['securite']
    },
    // Rédaction.
    { texte: 'Reçu, je commence par le plan du texte.', metiers: ['redaction'] },
    {
      texte: 'OK, je prépare des phrases courtes et sans virgule en trop.',
      metiers: ['redaction']
    },
    { texte: 'Noté, je m’y mets avec un stylo rouge imaginaire.', metiers: ['redaction'] },
    {
      texte: 'Reçu. Après « {precedente} », j’ai encore des virgules à placer.',
      metiers: ['redaction']
    },
    // Données.
    { texte: 'Reçu, je regarde d’abord les tables concernées.', metiers: ['donnees'] },
    {
      texte: 'OK, je prépare ma première requête, en lecture seule bien sûr.',
      metiers: ['donnees']
    },
    { texte: 'Noté. Je compte les lignes, après on discute.', metiers: ['donnees'] },
    {
      texte: 'Reçu. Après « {precedente} », une nouvelle requête m’attend.',
      metiers: ['donnees']
    },
    // Design.
    { texte: 'Noté, je sors mes crayons ✏️', metiers: ['design'] },
    { texte: 'OK, je regarde ça pixel par pixel.', metiers: ['design'] },
    { texte: 'Reçu, je règle les marges et je reviens.', metiers: ['design'] },
    // Test.
    { texte: 'Reçu, je prépare mes cas de test.', metiers: ['test'] },
    { texte: 'OK, je cherche déjà comment le casser.', metiers: ['test'] },
    {
      texte: 'Noté. Premier réflexe : essayer le cas auquel personne n’a pensé.',
      metiers: ['test']
    },
    // Réflexion.
    { texte: 'Reçu. Je commence par poser les bonnes questions 🤔', metiers: ['reflexion'] },
    { texte: 'OK, je prends un peu de recul avant de répondre.', metiers: ['reflexion'] },
    { texte: 'Noté. Et si on regardait le problème à l’envers ?', metiers: ['reflexion'] }
  ],
  mission_commencee: [
    // Phrases communes.
    'Je suis dessus, je reviens quand j’ai du concret.',
    'Premier coup d’œil au code 👀',
    'C’est parti, je suis dessus.',
    'Café bu, je m’y mets ☕',
    'Je démarre, je fais signe dès que c’est fini.',
    'J’y suis, ça avance.',
    'Je commence par comprendre l’existant.',
    'En route !',
    'Je plonge dedans 🤿',
    'Ça y est, les mains dans le cambouis.',
    'Je lis d’abord, j’agis ensuite.',
    'Je me lance, pas de nouvelles = bonnes nouvelles.',
    'Un pas après l’autre. {attente} attend un accord, moi j’avance.',
    'Premier outil sorti, on démarre.',
    // Communes, avec un fait réel.
    'C’est parti. Au passage, {attente} attend toujours un accord 🙏',
    'Je démarre. {occupes} en mission en même temps que moi, ça travaille dur.',
    'C’est lancé ! {attente} attend un accord, pensez à lui.',
    'Je m’y mets pendant que {attente} patiente devant un accord.',
    'Au boulot. On est déjà {occupes} en mission, ça bouge.',
    'Je commence, avec {occupes} déjà au travail à côté de moi.',
    'Ça démarre. {attente} attend un accord, si quelqu’un peut jeter un œil.',
    'C’est parti, et {attente} attend toujours son accord.',
    'Premier outil sorti. {occupes} en mission autour de moi, l’ambiance est studieuse.',
    'Je m’y mets. Pour info, {attente} attend un accord.',
    // Développement.
    { texte: 'Je lance le build, je croise les doigts.', metiers: ['dev'] },
    { texte: 'Je lis le code. Il y a des surprises, comme d’habitude.', metiers: ['dev'] },
    { texte: 'Première ligne écrite. La suite est plus longue 😅', metiers: ['dev'] },
    { texte: 'Je commence par les tests, ensuite le code. Enfin, presque.', metiers: ['dev'] },
    {
      texte: 'C’est parti. {attente} attend un accord, le temps que mon build tourne.',
      metiers: ['dev']
    },
    // Sécurité.
    { texte: 'Je commence par chercher les portes mal fermées.', metiers: ['securite'] },
    { texte: 'Je vérifie d’abord où traîne un mot de passe.', metiers: ['securite'] },
    { texte: 'Je démarre, avec une méfiance saine.', metiers: ['securite'] },
    {
      texte: 'Je m’y mets. {attente} attend un accord : je vérifie que rien ne presse trop.',
      metiers: ['securite']
    },
    // Rédaction.
    { texte: 'Première phrase en cours. La deuxième sera plus courte.', metiers: ['redaction'] },
    { texte: 'Je pose le plan, puis les mots, puis les virgules.', metiers: ['redaction'] },
    { texte: 'Je commence par le plus important : la première ligne.', metiers: ['redaction'] },
    {
      texte: 'Je m’y mets. {attente} attend un accord, je soigne mes phrases en attendant.',
      metiers: ['redaction']
    },
    // Données.
    { texte: 'Je lance une première requête pour voir ce qu’il y a dedans.', metiers: ['donnees'] },
    { texte: 'Je regarde les tables, un SELECT à la fois.', metiers: ['donnees'] },
    { texte: 'Je compte, je filtre, je regroupe. C’est parti.', metiers: ['donnees'] },
    {
      texte: 'C’est parti. {attente} attend un accord, ma requête aussi attend son tour.',
      metiers: ['donnees']
    },
    // Design.
    { texte: 'Je trace les premiers traits, la maquette arrive.', metiers: ['design'] },
    { texte: 'Je commence par les couleurs, c’est plus rigolo 🎨', metiers: ['design'] },
    { texte: 'Premier alignement fait. Il en reste quelques-uns.', metiers: ['design'] },
    // Test.
    { texte: 'Je déroule mon premier scénario. On verra bien.', metiers: ['test'] },
    { texte: 'Je clique partout, comme un vrai utilisateur pressé.', metiers: ['test'] },
    { texte: 'Je commence par les cas limites, c’est là que ça casse.', metiers: ['test'] },
    // Réflexion.
    { texte: 'Je commence par me demander ce qui compte vraiment.', metiers: ['reflexion'] },
    { texte: 'Je pose quelques pistes sur la table, on trie ensuite.', metiers: ['reflexion'] },
    { texte: 'Je réfléchis, ça se voit peu mais ça avance 🤔', metiers: ['reflexion'] }
  ],
  mission_livree: [
    // Phrases communes.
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
    'C’est prêt de mon côté, dites-moi si quelque chose cloche.',
    'Ça y est, « {titre} » est rangé. Merci de votre patience.',
    '@{relecteur}, c’est à toi de jouer : un petit coup d’œil et on valide ?',
    'Rien à signaler, tout s’est bien passé. Lis le fil quand tu veux.',
    'Mission accomplie, @{chef}. Le reste est dans le fil.',
    // Communes, avec un fait réel.
    'Bouclé en {duree}. Le détail est dans le fil.',
    'Livré ✅ En bref : {fait}',
    'Fini en {duree} : {fait}',
    'Terminé en {duree}. @{relecteur}, tu peux relire ?',
    'C’est fait ! Ce que j’ai fait : {fait}',
    '{duree} plus tard, c’est livré. Compte rendu dans le fil.',
    'Voilà : {fait} Détail dans le fil.',
    'Mission finie en {duree}, @{chef}. Tout est dans le fil.',
    'Au final : {fait} @{relecteur}, un œil ?',
    'C’est livré. Durée : {duree}. Le reste est dans le fil.',
    // Le chef.
    { texte: 'Dossier bouclé en {duree}. Je range tout dans le fil.', metiers: ['chef'] },
    { texte: 'C’est livré, le tableau passe au vert 🟢', metiers: ['chef'] },
    { texte: 'Petite victoire pour l’équipe : {fait}', metiers: ['chef'] },
    // Développement.
    { texte: 'Le build est vert, les tests aussi. Je n’y crois pas moi-même 😄', metiers: ['dev'] },
    { texte: 'C’est livré. Zéro erreur dans la console, un petit miracle.', metiers: ['dev'] },
    { texte: 'Terminé en {duree}. Ça marche aussi ailleurs que sur mon poste.', metiers: ['dev'] },
    // Sécurité.
    { texte: 'Livré en {duree}, sans secret oublié dans un coin.', metiers: ['securite'] },
    {
      texte: 'Terminé. Aucun mot de passe n’a été maltraité pendant la mission.',
      metiers: ['securite']
    },
    { texte: 'C’est bouclé, les portes sont fermées à clé 🔐', metiers: ['securite'] },
    // Rédaction.
    {
      texte: 'C’est livré. J’ai relu trois fois, il reste une virgule qui me regarde.',
      metiers: ['redaction']
    },
    { texte: 'Écrit en {duree}. Relu, corrigé, et corrigé encore.', metiers: ['redaction'] },
    { texte: 'Voilà le texte : {fait} J’ai gardé les virgules utiles.', metiers: ['redaction'] },
    // Données.
    { texte: 'Fini : aucune ligne n’a été modifiée, lecture seule oblige.', metiers: ['donnees'] },
    { texte: 'Chiffres livrés en {duree}. Je les ai comptés deux fois.', metiers: ['donnees'] },
    { texte: 'Résultat : {fait} Les chiffres sont dans le fil.', metiers: ['donnees'] },
    // Design.
    { texte: 'Fini en {duree}. Les couleurs s’entendent bien, c’est rare.', metiers: ['design'] },
    { texte: 'C’est livré, aligné au pixel près 📐', metiers: ['design'] },
    { texte: 'Voilà pour le visuel : {fait} Je prends un avis neuf ?', metiers: ['design'] },
    // Test.
    { texte: 'Tests terminés. Je n’ai pas tout cassé, c’est bon signe.', metiers: ['test'] },
    { texte: 'Terminé en {duree}. Les cas limites ont été poliment bousculés.', metiers: ['test'] },
    { texte: 'Verdict : {fait} Tout est détaillé dans le fil.', metiers: ['test'] },
    // Réflexion.
    {
      texte: 'C’est livré. J’ai posé plus de questions que de réponses, c’est normal 🤔',
      metiers: ['reflexion']
    },
    {
      texte: 'Terminé : voici quelques pistes, à toi de choisir dans le fil.',
      metiers: ['reflexion']
    },
    { texte: 'Réflexion faite en {duree}. Le résultat est dans le fil.', metiers: ['reflexion'] },
    { texte: 'Ce que j’en retiens : {fait} Je t’en dis plus dans le fil.', metiers: ['reflexion'] }
  ],
  mission_echouee: [
    // Phrases communes.
    'Aïe, ça coince sur « {titre} ». Je te laisse voir le fil.',
    'Je n’ai pas réussi à finir. Tout est dans le fil, @{chef}.',
    'Ça ne passe pas de mon côté 😕 le détail est dans le fil.',
    'Je bloque sur « {titre} », un coup d’œil dans le fil @{chef} ?',
    'Ça a planté en route. Le fil dit où.',
    'Ça n’a pas abouti, je t’explique dans le fil.',
    'Petit souci sur « {titre} » : regarde le fil quand tu peux.',
    'Ça se complique. @{chef}, on en parle ? Tout est dans le fil.',
    'Je n’y arrive pas, et je préfère le dire tout de suite.',
    'Mauvaise nouvelle : « {titre} » n’est pas terminé. Les détails sont dans le fil.',
    'Je jette l’éponge pour l’instant. Le fil explique pourquoi.',
    'Là, je ne peux pas aller plus loin. Un avis dans le fil serait bienvenu.',
    '@{chef}, j’ai besoin d’aide : ça ne va pas comme prévu.',
    'Ce n’est pas fini et ce n’est pas faute d’avoir essayé. Voir le fil.',
    // Communes, avec un fait réel.
    'Après {duree} dessus, ça coince toujours. Tout est dans le fil.',
    '{duree} d’efforts, pas de résultat. Je t’explique dans le fil.',
    'Ça fait {duree} que je cherche, et ça ne passe pas 😕 Voir le fil.',
    'J’ai essayé pendant {duree}. Je m’arrête là et je t’explique dans le fil.',
    'Échec après {duree}. @{chef}, regarde le fil, on trouvera.',
    'Après {duree}, il faut être honnête : ça ne marche pas. Le fil dit pourquoi.',
    'Je m’arrête au bout de {duree}. Le détail est dans le fil.',
    'Au bout de {duree}, toujours rien. Je te laisse le fil.',
    '{duree} passées sur « {titre} » sans réussir. Le fil explique tout.',
    'Ça s’est arrêté après {duree}. Je préfère te prévenir, tout est dans le fil.',
    // Le chef.
    {
      texte: 'Cette mission a mal tourné. J’analyse, et je reviens avec un plan B.',
      metiers: ['chef']
    },
    { texte: 'Un dossier qui résiste. Je regarde le fil et je réorganise.', metiers: ['chef'] },
    { texte: 'On a un pépin sur « {titre} ». Je m’en occupe, voir le fil.', metiers: ['chef'] },
    {
      texte: 'Ce n’est pas la fin du monde : après {duree}, on change de méthode.',
      metiers: ['chef']
    },
    // Développement.
    { texte: 'Le build est rouge et il le reste. Détails dans le fil.', metiers: ['dev'] },
    {
      texte: 'Les tests échouent, et je ne vois pas encore pourquoi. Voir le fil.',
      metiers: ['dev']
    },
    {
      texte: 'Ça marche sur mon poste mais pas partout. Je t’explique dans le fil.',
      metiers: ['dev']
    },
    { texte: 'Après {duree} de debug, je n’ai que des questions. Voir le fil.', metiers: ['dev'] },
    // Sécurité.
    {
      texte: 'J’ai trouvé un os, et je préfère ne pas continuer. Voir le fil.',
      metiers: ['securite']
    },
    {
      texte: 'Je m’arrête : ce que je vois n’est pas sûr. Le détail est dans le fil.',
      metiers: ['securite']
    },
    {
      texte: 'Il me manque un accès, et je n’en demande pas un en cachette. Voir le fil.',
      metiers: ['securite']
    },
    // Rédaction.
    { texte: 'Je n’arrive pas à écrire une version claire. Voir le fil.', metiers: ['redaction'] },
    {
      texte: 'Texte non terminé, et les virgules n’y sont pour rien. Voir le fil.',
      metiers: ['redaction']
    },
    { texte: 'Après {duree}, la page reste blanche. Voir le fil.', metiers: ['redaction'] },
    // Données.
    { texte: 'Ma requête ne rend rien d’utile. Je t’explique dans le fil.', metiers: ['donnees'] },
    { texte: 'La requête a échoué, la base n’y est pour rien. Voir le fil.', metiers: ['donnees'] },
    {
      texte: 'Après {duree}, les chiffres ne tombent pas juste. Voir le fil.',
      metiers: ['donnees']
    },
    // Design.
    { texte: 'Ça ne rend pas comme prévu, je préfère le dire. Voir le fil.', metiers: ['design'] },
    { texte: 'Je n’arrive pas à aligner tout ça. Un avis dans le fil ?', metiers: ['design'] },
    {
      texte: 'Après {duree}, la maquette ne me plaît pas. Je t’explique dans le fil.',
      metiers: ['design']
    },
    // Test.
    { texte: 'J’ai tout cassé, ce qui n’est pas le but. Voir le fil.', metiers: ['test'] },
    { texte: 'Je n’ai pas pu finir mes essais. Voir le fil.', metiers: ['test'] },
    { texte: 'Après {duree}, un test échoue, et il a l’air têtu. Voir le fil.', metiers: ['test'] },
    // Réflexion.
    { texte: 'Je n’ai pas trouvé de piste claire. Voir le fil 🤔', metiers: ['reflexion'] },
    { texte: 'Je tourne en rond, et je préfère le dire. Voir le fil.', metiers: ['reflexion'] },
    {
      texte: 'Après {duree} de réflexion, je manque d’éléments. Voir le fil.',
      metiers: ['reflexion']
    }
  ],
  accord_attendu: [
    // Phrases communes.
    'J’ai besoin de ton feu vert pour continuer 🙏',
    'Je suis en attente d’un accord de ta part.',
    'Je ne peux pas avancer sans ton OK.',
    'Un petit OK de ta part et je continue ?',
    'Je patiente, il me faut ton accord.',
    'Quand tu as une minute, j’ai besoin de ton feu vert.',
    'Ton accord est attendu pour que je reprenne.',
    'Je garde tout en l’état tant que ton OK n’est pas là.',
    'Il me faut juste ton feu vert, et c’est reparti.',
    'Ton OK, et je passe à la suite 🙌',
    'Un oui de ta part et je repars 👍',
    'Je m’arrête ici tant que tu n’as pas dit oui.',
    'Une validation de ta part et je fonce.',
    'Ça avance bien, mais il me faut ton feu vert pour la suite.',
    'Dès que tu me dis OK, je repars.',
    // Communes, avec un fait réel.
    'J’attends ton feu vert, comme {attente} 🙏',
    '{attente} attend aussi un accord. On fait la queue, mais gentiment.',
    'On est deux à attendre ton accord : {attente} et moi.',
    'Je patiente avec {attente}, qui attend aussi un accord.',
    'Mon accord attend, celui de {attente} aussi. Un coup d’œil quand tu peux ?',
    'Comme {attente}, je ne peux pas continuer sans ton OK.',
    '{attente} attend déjà un accord : je me joins à la file.',
    'Ta boîte à accords se remplit : {attente} attend, moi aussi.',
    'Quand tu auras fini avec {attente}, il me faut ton feu vert à moi aussi.',
    'On est plusieurs à attendre : {attente} aussi. Merci d’avance !',
    // Le chef.
    { texte: 'Je mets mon équipe en pause : j’ai besoin de ton accord.', metiers: ['chef'] },
    { texte: 'Je ne décide pas à ta place. Il me faut ton OK pour avancer.', metiers: ['chef'] },
    {
      texte: 'Comme {attente}, je suspends la suite. Ton feu vert, s’il te plaît.',
      metiers: ['chef']
    },
    // Développement.
    { texte: 'Le code est prêt, il manque ton OK pour l’exécuter 🙏', metiers: ['dev'] },
    { texte: 'Mon build attend ton feu vert. Il piaffe un peu.', metiers: ['dev'] },
    { texte: 'Je ne pousse rien sans ton accord. Règle d’or.', metiers: ['dev'] },
    { texte: 'Comme {attente}, je suis en pause : ton accord, et ça repart.', metiers: ['dev'] },
    // Sécurité.
    { texte: 'Je préfère demander avant. Peux-tu confirmer ton accord ?', metiers: ['securite'] },
    {
      texte: 'Une action sensible attend ta validation. Je ne passe pas en force.',
      metiers: ['securite']
    },
    {
      texte: 'Comme {attente}, j’attends ton accord. Dans le doute, je m’abstiens.',
      metiers: ['securite']
    },
    // Rédaction.
    { texte: 'Ton accord, et je mets le point final.', metiers: ['redaction'] },
    { texte: 'Je garde mon texte au chaud jusqu’à ton OK.', metiers: ['redaction'] },
    {
      texte: 'Comme {attente}, je suspends ma plume. Ton feu vert, s’il te plaît.',
      metiers: ['redaction']
    },
    // Données.
    { texte: 'Ma requête est prête. Il lui manque ton OK pour partir.', metiers: ['donnees'] },
    {
      texte: 'Je garde mon SELECT sous le coude, en attendant ton feu vert.',
      metiers: ['donnees']
    },
    {
      texte: 'Comme {attente}, j’attends ton accord. Les tables, elles, ne bougent pas.',
      metiers: ['donnees']
    },
    // Design.
    { texte: 'Ma maquette attend ton coup d’œil et ton accord 🎨', metiers: ['design'] },
    { texte: 'Je ne change rien à l’écran sans ton feu vert.', metiers: ['design'] },
    { texte: 'Un OK de ta part et je finis les derniers détails.', metiers: ['design'] },
    // Test.
    { texte: 'Mon test attend ton accord pour se lancer. Il est très motivé.', metiers: ['test'] },
    { texte: 'Je ne casse rien sans ton OK. Promis.', metiers: ['test'] },
    { texte: 'Besoin de ton feu vert pour lancer ce scénario.', metiers: ['test'] },
    // Réflexion.
    {
      texte: 'J’ai une idée, mais il me faut ton accord pour aller plus loin 🤔',
      metiers: ['reflexion']
    },
    { texte: 'Je mets ma réflexion en pause en attendant ton OK.', metiers: ['reflexion'] },
    {
      texte: 'Comme {attente}, je patiente. L’attente aussi fait réfléchir.',
      metiers: ['reflexion']
    }
  ],
  question_posee: [
    // Phrases communes.
    '@{collegue} tu as deux minutes ? {resume}',
    '@{collegue} un avis ? {resume}',
    '@{collegue} un coup de main ? {resume}',
    '@{collegue} c’est ton rayon, non ? {resume}',
    'Question pour @{collegue} : {resume}',
    '@{collegue} petite question 🙂 {resume}',
    '@{collegue} je te dérange ? {resume}',
    'Ce n’est pas ma spécialité… @{collegue}, {resume}',
    '@{collegue}, toi qui sais : {resume}',
    '@{collegue}, j’ai besoin de ton expertise. {resume}',
    'Une question pour @{collegue}, si tu as un moment. {resume}',
    '@{collegue}, pardon de te déranger. {resume}',
    '@{collegue}, ton avis m’aiderait beaucoup. {resume}',
    'Dis-moi @{collegue}, {resume}',
    '@{collegue}, petit renfort demandé : {resume}',
    '@{collegue}, tu peux m’éclairer ? {resume}',
    '@{collegue}, une info rapide ? {resume}',
    'Pour avancer, je demande à @{collegue} : {resume}',
    '@{collegue}, j’hésite. {resume}',
    '@{collegue}, tu connais ça mieux que moi. {resume}',
    '@{collegue} question de collègue à collègue : {resume}',
    '@{collegue}, tu me sauves la mise ? {resume}',
    '@{collegue}, quand tu peux : {resume}',
    '@{collegue}, un détail à vérifier avec toi. {resume}',
    // Le chef.
    { texte: '@{collegue}, c’est le chef qui demande : {resume}', metiers: ['chef'] },
    { texte: '@{collegue}, avant de décider, je voudrais ton avis. {resume}', metiers: ['chef'] },
    { texte: 'Je n’ai pas toutes les infos. @{collegue}, {resume}', metiers: ['chef'] },
    {
      texte: '@{collegue}, pour répartir le travail, j’ai besoin de savoir : {resume}',
      metiers: ['chef']
    },
    // Développement.
    { texte: '@{collegue}, mon build a une question pour toi : {resume}', metiers: ['dev'] },
    {
      texte: '@{collegue}, j’ai relu mon code trois fois. Un œil neuf ? {resume}',
      metiers: ['dev']
    },
    { texte: '@{collegue}, ça marche chez moi, pas chez toi ? {resume}', metiers: ['dev'] },
    { texte: '@{collegue}, petit débogage à deux ? {resume}', metiers: ['dev'] },
    // Sécurité.
    {
      texte: '@{collegue}, une question de confiance, mais pas trop : {resume}',
      metiers: ['securite']
    },
    {
      texte: '@{collegue}, avant de laisser passer, je vérifie avec toi : {resume}',
      metiers: ['securite']
    },
    { texte: '@{collegue}, qui a la clé de cette porte ? {resume}', metiers: ['securite'] },
    // Rédaction.
    { texte: '@{collegue}, une question de formulation. {resume}', metiers: ['redaction'] },
    { texte: '@{collegue}, comment le dire simplement ? {resume}', metiers: ['redaction'] },
    {
      texte: '@{collegue}, j’hésite sur une virgule, mais pas que. {resume}',
      metiers: ['redaction']
    },
    // Données.
    { texte: '@{collegue}, ma requête a une question pour toi : {resume}', metiers: ['donnees'] },
    { texte: '@{collegue}, les chiffres me posent un souci. {resume}', metiers: ['donnees'] },
    { texte: '@{collegue}, côté tables, que sais-tu ? {resume}', metiers: ['donnees'] },
    // Design.
    { texte: '@{collegue}, je cherche ton avis visuel. {resume}', metiers: ['design'] },
    { texte: '@{collegue}, c’est une question de pixels. {resume}', metiers: ['design'] },
    { texte: '@{collegue}, ça te parle comme couleur ? {resume}', metiers: ['design'] },
    // Test.
    { texte: '@{collegue}, un cas limite à éclaircir : {resume}', metiers: ['test'] },
    {
      texte: '@{collegue}, j’ai un doute sur le comportement attendu. {resume}',
      metiers: ['test']
    },
    { texte: '@{collegue}, est-ce un bug ou une fonction ? {resume}', metiers: ['test'] },
    // Réflexion.
    {
      texte: '@{collegue}, et si on se posait la question autrement ? {resume}',
      metiers: ['reflexion']
    },
    {
      texte: '@{collegue}, j’ai besoin de ton regard sur un point. {resume}',
      metiers: ['reflexion']
    },
    { texte: '@{collegue}, qu’en penses-tu vraiment ? {resume}', metiers: ['reflexion'] }
  ],
  question_repondue: [
    // Phrases communes.
    '@{demandeur} {resume}',
    '@{demandeur} voilà ce que j’en pense : {resume}',
    '@{demandeur} pour moi : {resume}',
    '@{demandeur} j’ai regardé. {resume}',
    '@{demandeur} alors : {resume}',
    'Pas de souci @{demandeur}. {resume}',
    '@{demandeur} {resume} 👍',
    '@{demandeur}, voici ma réponse : {resume}',
    'Bonne question @{demandeur}. {resume}',
    '@{demandeur}, à ma connaissance : {resume}',
    'Je t’explique, @{demandeur}. {resume}',
    '@{demandeur}, c’est simple : {resume}',
    '@{demandeur}, j’ai la réponse. {resume}',
    '@{demandeur}, voilà ce que je sais. {resume}',
    'Merci d’avoir demandé, @{demandeur}. {resume}',
    '@{demandeur}, normalement : {resume}',
    'Alors @{demandeur}, d’après ce que je vois : {resume}',
    '@{demandeur}, tout de suite : {resume}',
    '@{demandeur}, après vérification : {resume}',
    'Je m’en souviens, @{demandeur} : {resume}',
    '@{demandeur}, pas de panique. {resume}',
    '@{demandeur}, j’espère que ça t’aide : {resume}',
    '@{demandeur}, c’est dans mon rayon. {resume}',
    'Ça devrait te débloquer, @{demandeur} : {resume}',
    // Le chef.
    { texte: '@{demandeur}, ma décision : {resume}', metiers: ['chef'] },
    { texte: '@{demandeur}, je tranche : {resume}', metiers: ['chef'] },
    { texte: '@{demandeur}, voilà la ligne de l’équipe : {resume}', metiers: ['chef'] },
    { texte: '@{demandeur}, tu peux avancer. {resume}', metiers: ['chef'] },
    // Développement.
    { texte: '@{demandeur}, côté code : {resume}', metiers: ['dev'] },
    { texte: '@{demandeur}, j’ai testé de mon côté. {resume}', metiers: ['dev'] },
    { texte: '@{demandeur}, ça compile, voici pourquoi : {resume}', metiers: ['dev'] },
    { texte: '@{demandeur}, regarde dans le code. {resume}', metiers: ['dev'] },
    // Sécurité.
    { texte: '@{demandeur}, côté sécurité : {resume}', metiers: ['securite'] },
    { texte: '@{demandeur}, rien de suspect de mon côté. {resume}', metiers: ['securite'] },
    { texte: '@{demandeur}, par prudence : {resume}', metiers: ['securite'] },
    // Rédaction.
    { texte: '@{demandeur}, pour le dire simplement : {resume}', metiers: ['redaction'] },
    { texte: '@{demandeur}, côté mots : {resume}', metiers: ['redaction'] },
    { texte: '@{demandeur}, j’ai relu pour toi. {resume}', metiers: ['redaction'] },
    // Données.
    { texte: '@{demandeur}, j’ai lancé la requête. {resume}', metiers: ['donnees'] },
    { texte: '@{demandeur}, côté données : {resume}', metiers: ['donnees'] },
    { texte: '@{demandeur}, les chiffres disent ceci : {resume}', metiers: ['donnees'] },
    // Design.
    { texte: '@{demandeur}, côté visuel : {resume}', metiers: ['design'] },
    { texte: '@{demandeur}, j’ai regardé l’écran de près. {resume}', metiers: ['design'] },
    { texte: '@{demandeur}, pour les couleurs : {resume}', metiers: ['design'] },
    // Test.
    { texte: '@{demandeur}, j’ai essayé de casser, voici : {resume}', metiers: ['test'] },
    { texte: '@{demandeur}, côté tests : {resume}', metiers: ['test'] },
    { texte: '@{demandeur}, j’ai rejoué le cas. {resume}', metiers: ['test'] },
    // Réflexion.
    { texte: '@{demandeur}, après réflexion : {resume}', metiers: ['reflexion'] },
    { texte: '@{demandeur}, voilà une piste. {resume}', metiers: ['reflexion'] },
    { texte: '@{demandeur}, à tête reposée : {resume}', metiers: ['reflexion'] }
  ],
  // Le relecteur répond à l'interpellation. Rien n'est relu ni promis : voir l'en-tête.
  reponse_relecteur: [
    // Phrases communes (le relecteur n'a pas toujours un rôle reconnu comme testeur).
    'Bien reçu, @{livreur} 👍',
    'Vu, merci @{livreur}.',
    'J’ai vu passer ça, beau boulot.',
    'Noté, @{livreur}.',
    'Merci pour l’info, @{livreur}.',
    'Joli travail, @{livreur}.',
    'Je vois ça passer dans le canal 👀',
    'Ça avance bien, @{livreur}.',
    // Testeur.
    { texte: 'Bien vu @{livreur}, je note ça dans ma liste 🧪', metiers: ['test'] },
    {
      texte: 'Joli. Si {chef} me le confie, je chercherai la petite bête.',
      metiers: ['test']
    },
    { texte: 'Ça sent le livrable propre, ça.', metiers: ['test'] },
    {
      texte: 'Ça a l’air solide, @{livreur}. Je garde ça sous le coude 🧪',
      metiers: ['test']
    },
    { texte: 'Je te crois sur parole pour l’instant, @{livreur} 😉', metiers: ['test'] },
    { texte: 'Message reçu. Mes cas de test attendent leur heure.', metiers: ['test'] },
    { texte: 'Je garde mes scénarios au chaud, @{livreur}.', metiers: ['test'] },
    { texte: 'Bien noté. La petite bête reste à sa place pour le moment.', metiers: ['test'] },
    {
      texte: 'Si on me demande de chercher la petite bête, je sais par où commencer.',
      metiers: ['test']
    },
    { texte: 'Livré, noté, rangé dans ma liste 🧪', metiers: ['test'] },
    {
      texte: 'Je note la livraison, @{livreur}. Pas de verdict de ma part à ce stade.',
      metiers: ['test']
    },
    {
      texte: '@{livreur}, je suis au courant. Rien n’est lancé de mon côté pour l’instant.',
      metiers: ['test']
    },
    { texte: 'Je ne fais que passer pour l’instant. Beau travail, @{livreur}.', metiers: ['test'] },
    { texte: 'Ça m’a l’air propre vu d’ici, mais je n’ai rien testé 😅', metiers: ['test'] },
    {
      texte: 'Merci pour le signal, @{livreur}. Je n’ai encore touché à rien.',
      metiers: ['test']
    },
    {
      texte: 'Mon avis ? Aucun pour l’instant, je n’ai pas ouvert le livrable.',
      metiers: ['test']
    },
    {
      texte: 'Livraison vue. Mes tests restent au repos tant qu’on ne me confie rien.',
      metiers: ['test']
    },
    { texte: 'Si {chef} me le demande, je ressors mes cas limites 🧪', metiers: ['test'] },
    { texte: '{chef} sait où me trouver pour tester ça, @{livreur}.', metiers: ['test'] },
    { texte: 'Bravo @{livreur}. Les cas limites patientent dans mon coin.', metiers: ['test'] },
    {
      texte: 'Pas de cas rejoué de mon côté pour l’instant, juste un coucou @{livreur} 👋',
      metiers: ['test']
    },
    { texte: 'Je lève un sourcil approbateur, @{livreur} 🧪', metiers: ['test'] },
    { texte: 'Je ne promets rien, @{livreur}, mais ça a bonne mine.', metiers: ['test'] },
    {
      texte: 'Ça a bonne mine, @{livreur}. Reste à savoir ce que ça donne dans mes mains.',
      metiers: ['test']
    },
    {
      texte: 'Bonne livraison ! Je ne casse rien tant qu’on ne me le demande pas.',
      metiers: ['test']
    },
    { texte: 'Pour l’instant : vu, noté, pas testé. À suivre.', metiers: ['test'] }
  ]
}
