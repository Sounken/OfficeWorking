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

export type EntreeBanque = string | { texte: string; metiers: readonly MetierCanal[] }

export type Banque = Record<SituationCanal, readonly EntreeBanque[]>

export const BANQUE_CANAL: Banque = {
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
    '@{agent} tu es la bonne personne pour « {titre} »',
    // Exemples avec les faits réels.
    '@{agent}, après « {precedente} », la suite : {titre}',
    'Déjà {occupes} sur le pont. @{agent}, à toi : {titre}',
    {
      texte: '@{agent}, je te confie « {titre} ». Je garde un œil sur la file 👀',
      metiers: ['chef']
    }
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
    'OK @{chef}, c’est noté.',
    // Exemples avec les faits réels.
    'Après « {precedente} », je prends la suite 👍',
    'Noté. Déjà {occupes} sur le pont, je vous rejoins.',
    // Exemples par métier.
    { texte: 'Ça marche, j’ouvre l’éditeur.', metiers: ['dev'] },
    { texte: 'Reçu, je regarde d’abord ce qui pourrait mal tourner.', metiers: ['securite'] },
    { texte: 'Reçu, je commence par le plan du texte.', metiers: ['redaction'] },
    { texte: 'Reçu, je regarde d’abord les tables concernées.', metiers: ['donnees'] },
    { texte: 'Noté, je sors mes crayons ✏️', metiers: ['design'] },
    { texte: 'Reçu, je prépare mes cas de test.', metiers: ['test'] },
    { texte: 'Reçu. Je commence par poser les bonnes questions 🤔', metiers: ['reflexion'] }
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
    'Je plonge dedans 🤿',
    // Exemple avec les faits réels.
    'C’est parti. Au passage, {attente} attend toujours un accord 🙏'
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
    'C’est prêt de mon côté, dites-moi si quelque chose cloche.',
    // Exemples avec les faits réels.
    'Bouclé en {duree}. Le détail est dans le fil.',
    'Livré ✅ En bref : {fait}',
    'Fini en {duree} : {fait}'
  ],
  mission_echouee: [
    'Aïe, ça coince sur « {titre} ». Je te laisse voir le fil.',
    'Je n’ai pas réussi à finir. Tout est dans le fil, @{chef}.',
    'Ça ne passe pas de mon côté 😕 le détail est dans le fil.',
    'Je bloque sur « {titre} », un coup d’œil dans le fil @{chef} ?',
    'Ça a planté en route. Le fil dit où.',
    'Ça n’a pas abouti, je t’explique dans le fil.',
    'Petit souci sur « {titre} » : regarde le fil quand tu peux.',
    'Ça se complique. @{chef}, on en parle ? Tout est dans le fil.',
    // Exemple avec les faits réels.
    'Après {duree} dessus, ça coince toujours. Tout est dans le fil.'
  ],
  accord_attendu: [
    'J’ai besoin de ton feu vert pour continuer 🙏',
    'Je suis en attente d’un accord de ta part.',
    'Je ne peux pas avancer sans ton OK.',
    'Un petit OK de ta part et je continue ?',
    'Je patiente, il me faut ton accord.',
    'Quand tu as une minute, j’ai besoin de ton feu vert.',
    'Ton accord est attendu pour que je reprenne.',
    'Un oui de ta part et je repars 👍',
    // Exemple avec les faits réels.
    'J’attends ton feu vert, comme {attente} 🙏'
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
