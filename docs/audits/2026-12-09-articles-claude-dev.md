# Sept articles de claude.dev confrontés à OfficeWorking (09/12/2026)

Ce document complète les trois audits du jour (`2026-12-09-synthese.md`). Les audits partaient
du code ; celui-ci part de sept articles publiés par Anthropic entre septembre et décembre 2026
et des deux passes de référence du banc (`docs/banc-equipe/resultats.json`). Il sert à décider
quoi changer dans le fonctionnement de l'équipe, et dans quel ordre.

## Sources et limites

| N° | Article | Date | Adresse |
|---|---|---|---|
| 1 | Unhobbling agent harnesses (L. Martin) | 08/12/2026 | `claude.dev/blog/unhobbling-agent-harnesses/` |
| 2 | How the Claude Code team thinks about verification (A. Osmani) | 16/11/2026 | `claude.dev/blog/how-the-claude-code-team-thinks-about-verification/` |
| 3 | Safely scaling multi-agent teams with Claude Fable 5.2 | 09/11/2026 | `claude.dev/blog/safely-scaling-multi-agent-teams-with-fable-5-2/` |
| 4 | Which Claude model should you build with? (A. Osmani) | 09/11/2026 | `claude.dev/blog/which-claude-model-should-you-build-with/` |
| 5 | Automating eval design and hillclimbing with Claude (L. Martin) | 28/09/2026 | `claude.dev/blog/automating-eval-design-and-hillclimbing/` |
| 6 | Using Claude Code: Spending your effort (T. Shihipar) | 25/09/2026 | `claude.dev/blog/spending-your-effort/` |
| 7 | What a task costs on Opus 5.5 (A. Osmani) | 25/09/2026 | `claude.dev/blog/what-a-task-costs-on-opus-5-5/` |

- Les sept pages ont été lues en entier le 09/12/2026 par des agents de lecture, qui en ont rendu
  une extraction détaillée. Les chiffres cités sont ceux des articles, non revérifiés ailleurs.
- Les auteurs disent eux-mêmes que leurs bancs sont des exemples (« toy », « illustrative ») et
  que les gains se mesurent sur ses propres tâches. Rien ici n'a été mesuré sur OfficeWorking,
  sauf la partie 1.
- Les estimations de la partie 1 sur le cache sont des déductions : les passes de référence
  datent d'avant l'enregistrement du détail des jetons (action A1, faite le soir même).
- Trois variantes ont été mesurées le même soir (`2026-12-09-mesures.md`). La partie 3 en tient
  compte ; les parties 1 et 2 sont restées telles qu'écrites avant ces mesures.

## L'essentiel

1. **Le banc réussit tout (10 sur 10).** La qualité n'est donc pas le sujet : l'objectif devient
   le coût à réussite égale (article 5).
2. **Le chef d'équipe, qui n'écrit pas le code, pèse 53 à 57 % de la dépense.** Les articles 1 et
   4 disent que l'orchestration ne se rentabilise que sur un travail qui dépasse un contexte ou
   qui se mène vraiment en parallèle. Aucune tâche du banc n'est dans ce cas. Mesuré le soir
   même : avec la délégation au cas par cas, le chef ne lance plus aucune mission et réussit
   autant, mais le coût ne baisse pas (4,70 $ contre 4,89 $, dans le bruit), car le code passe de
   Sonnet à Opus. Le levier restant est le modèle qui tient le fil.
3. **Une petite tâche coûte surtout son démarrage** : environ 0,28 $ pour deux lignes changées,
   dont l'essentiel semble être l'écriture en cache du contexte fixe de la séance (à confirmer).
4. **L'effort par défaut d'Opus 5.5 est `medium`**, pas `high` : `high` partout est un réglage
   hérité, jamais mesuré ici (articles 4, 6, 7).
5. **Fable n'est pas le bon modèle pour cette équipe** à la taille actuelle des tâches : deux fois
   le prix d'Opus par jeton, recommandé pour les très gros chantiers et la conduite de nombreux
   sous-agents (article 4).
6. **Chaque changement reste une hypothèse.** Les articles le disent comme `CLAUDE.md` : on mesure
   avant et après, un changement à la fois. L'écart d'une passe à l'autre atteint déjà 24 % sur
   une tâche : un gain plus petit ne prouve rien.

## 1. Ce que le banc dit déjà

Deux passes de la référence, cinq tâches, équipe actuelle (chef en Opus `high`, Jim et Léa en
Sonnet `high`). Coûts au tarif de l'API.

| Tâche | Passe 1 | Passe 2 | Écart | Part du chef (p1 / p2) | Missions |
|---|---|---|---|---|---|
| `question-compactage` | 0,57 $ | 0,43 $ | −24 % | 100 % / 100 % | aucune |
| `un-agents` | 0,28 $ | 0,28 $ | +2 % | 100 % / 100 % | aucune |
| `corriger-defauts` | 0,78 $ | 0,83 $ | +6 % | 69 % / 59 % | 1 puis 2 |
| `renommer-fil` | 1,72 $ | 1,42 $ | −18 % | 50 % / 29 % | 1 |
| `purge-et-classement` | 1,92 $ | 1,55 $ | −19 % | 38 % / 51 % | 2 |
| **Total** | **5,27 $** | **4,51 $** | **−14 %** | **57 % / 53 %** | |

Ce qu'on en tire :

- **Réussite : 10 sur 10.** Le banc ne peut plus départager deux variantes sur la qualité. Il lui
  manque des tâches que l'équipe rate (article 5 : garder de la marge en haut).
- **Bruit : jusqu'à 24 % sur une tâche, 14 % sur le total**, avec deux passes seulement. Une
  variante ne se garde que si son gain dépasse nettement cet écart.
- **Le chef coûte plus que ceux qui codent.** Sur `corriger-defauts`, il dépense 0,49 à 0,54 $
  pour confier, relire et fusionner un travail que Léa et Jim font pour 0,24 à 0,34 $.
- **Coût d'entrée d'une séance.** `un-agents` : un tour, cinq actions, deux lignes changées,
  219 000 jetons comptés, soit environ 44 000 par appel dès le premier. Le contexte fixe (consignes
  de Claude Code, `CLAUDE.md`, skills du chef, outils) pèse donc de l'ordre de 40 000 jetons. Au
  tarif d'Opus, l'écrire une fois en cache coûte environ 0,20 $, ce qui explique presque tout le
  coût de la tâche. Chaque mission ouvre une séance neuve et paie cette entrée à son tour, au
  tarif de son modèle. **Déduction à confirmer** par l'action A1.
- **Aucun sous-agent lancé** (`sousAgents: 0` partout). La crainte de l'audit H-1 (missions qui
  lancent des sous-agents en cascade) ne s'observe pas sur ces tâches.
- **Les agents disent ce qu'ils n'ont pas vérifié** : « je n'ai pas lancé l'application », « le
  thème clair n'a pas été regardé ». C'est honnête, et cela montre que la vérification dans
  l'application réelle n'est pas un réflexe (article 2).
- **Bruit dans les sorties** : quatre réponses sur dix signalent 52 000 à 55 000 avertissements
  de fins de ligne au lint. Les agents les lisent et les commentent : des jetons pour rien.

## 2. Ce que disent les articles, face à OfficeWorking

### Délégation et forme de l'équipe (articles 1, 3, 4, 7)

| Ce que dit l'article | OfficeWorking aujourd'hui | Conclusion |
|---|---|---|
| Imposer la délégation coûte 55 % de plus par ticket, sans gain : le spécialiste refait des lectures, et l'agent principal relit souvent quand même (1). | Le chef a pour consigne de ne pas coder et de confier chaque tâche (`equipe/claude.md:12`, `:21`, `:24`). | Confirme P3 : la délégation devient un choix au cas par cas. Premier essai à mesurer. |
| Éviter les rôles fixes qui reproduisent un organigramme ; un agent unique qui charge des skills fait souvent mieux qu'une équipe de spécialistes prédéfinie (1). | Dix agents à rôle fixe, routés par le chef. | Confirme H-2. C'est aussi l'identité de l'application : décision de Damien, à essayer un spécialiste à la fois. |
| Un meneur et des exécutants moins chers en parallèle coûtent un tiers de moins qu'Opus seul, à score égal, sur 22 millions de jetons de code. Mais pour une suite d'étapes dépendantes ou un travail qui tient dans un contexte, « planifier et fusionner coûtent plus qu'ils n'économisent » (4). | Les cinq tâches du banc tiennent dans un contexte (107 000 jetons au plus). | L'équipe est rentable sur les gros travaux parallèles, pas sur les demandes courantes. La règle « quand déléguer » doit le dire. |
| Une équipe d'agents de Claude Code consomme environ sept fois une séance ordinaire ; garder les équipes petites, les tâches autonomes, et arrêter un agent dès qu'il a fini (7). | Missions en `git worktree`, une par fichier, fusion par le chef. | Aligné sur la forme. Le nombre de missions par demande reste le premier levier de coût. |
| Dans l'essai des 1 000 agents (3), la seule structure donnée était un meneur et des aides ; l'équipe s'est organisée seule avec Git et une base partagée. Chaque agent pousse sur sa branche, un traitement séparé fusionne, un vérificateur objectif juge. | Worktrees, fusion par le chef, tests et types comme juges. | Aligné. À retenir : la parallélisation marche quand les morceaux sont indépendants et jugés par un contrôle automatique. |
| Outils généraux plutôt qu'outils étroits, sauf ceux qui font respecter une limite (1). | Outil de lecture des bases, étroit par construction. | À garder tel quel : c'est une limite de sécurité, le cas prévu par l'article. |

### Modèle (article 4)

Tarifs de liste par million de jetons, entrée / sortie : Haiku 5.5 0,10 / 0,50 $ ; Sonnet 5.5
2 / 10 $ ; Opus 5.5 4 / 20 $ ; Fable 5.2 8 / 40 $. Lecture en cache : 0,10 $ (Sonnet), 0,20 $
(Opus et Fable).

| Recommandation de l'article | Équipe actuelle | Écart |
|---|---|---|
| Point de départ pour presque tout : Opus 5.5 à `medium`. | Chef, Dwight, Kevin, Oscar, Pam, Ryan, Tom : Opus `high`. | Le modèle est le bon, l'effort est un cran au-dessus (voir plus bas). |
| Code bien cadré (correctif, fonctionnalité sur spécification) : Sonnet 5.5, `medium` puis `high` si c'est dur. | Jim et Léa : Sonnet `high`. | Modèle aligné ; `medium` à essayer. |
| Documents courants : Sonnet 5.5. | Kelly : Sonnet `medium`. | Aligné. |
| Tâches d'agent répétées (enquête, relecture, rédaction) : Sonnet 5.5 `medium`. | Tom (tests) : Opus `high`. | À essayer plus tard ; l'article 6 demande au contraire un effort élevé pour vérifier. Ne pas changer sans mesure. |
| Échanges où quelqu'un attend la réponse : Sonnet 5.5 à `low` ou `medium`. | Oscar (réflexion, lecture seule) : Opus `high`. | À essayer : Oscar est le cas « échange » par excellence. |
| Sous-agents qui cherchent des fichiers ou lisent des journaux : Haiku ou Sonnet. Le sous-agent `Explore` intégré tourne désormais sur le modèle de la séance. | Aucun réglage ; aucun sous-agent observé au banc. | Faible priorité. Réglage possible : la variable `CLAUDE_CODE_SUBAGENT_MODEL` dans l'environnement de la séance (`contexte.ts`). |
| Gros chantiers, migrations, conduite de nombreux sous-agents, longues séances sans surveillance : Fable 5.2. | Non utilisé par l'équipe. | Ne pas l'introduire à cette taille de tâche. |
| Avant de monter Opus au-delà de `high`, essayer Fable ; au-delà de `high`, un cran d'effort coûte autant qu'un modèle plus gros. | — | Règle à donner à Damien pour ses propres séances. |
| Mesurer : un échantillon de vraies tâches, un critère de réussite par tâche, deux ou trois niveaux d'effort par modèle, score contre dépense ; ne garder un montage à plusieurs modèles que s'il bat tous les montages à un seul modèle. | `docs/comparatif-agents.html` compare des séances seules. | Le banc de l'équipe est le bon outil ; il lui manque la variante « un seul agent ». |

Point de vigilance pour Ryan : Opus 5.5, Sonnet 5.5 et Fable 5.2 passent des classifieurs de
sécurité qui signalent surtout la cybersécurité ; dans Claude Code, une demande signalée peut
être rejouée sur un modèle plus ancien. Le détail par modèle de l'application permet de le voir.

### Effort (articles 4, 6, 7)

- L'effort règle surtout la vérification, la recherche des cas limites et la part de jugement
  propre du modèle (6).
- Repères de l'auteur (6) : `low` pour esquisser et les changements faciles ; `medium` pour le
  développement courant ; `high` quand la vérification compte (correctif dans du code existant) ;
  `max` pour un travail difficile sans personne dans la boucle.
- L'effort élevé paie le plus en sécurité (64 % → 87 % de réussite), en matériel, en relecture de
  code. Il ne corrige pas une mauvaise approche (6).
- Sur Opus 5.5 (4) : `medium` fait environ 2,5 points de moins que `high` pour 70 % du coût ;
  `low`, 8 points de moins pour un tiers du coût. Tout passer à `low` puis rejouer seulement les
  échecs à `high` donne 97 % de réussite à 0,17 $ la tâche, contre 95,3 % à 0,29 $ avec tout à
  `high`.
- `high` ajoute de l'ordre de 20 000 jetons de réflexion par tâche, soit 0,40 $ sur Opus : rentable
  s'il évite une reprise, perdu si `medium` aurait fini du premier coup (7).
- Avant de monter l'effort, vérifier que l'agent a un moyen de contrôler son travail : un test
  coûte un tour, l'effort ajoute de la réflexion à chaque tour (4, 7).
- Si le travail paraît superficiel, monter l'effort avant d'ajouter des consignes (1).

Conclusion : le chef route, lit et fusionne. `medium` est le réglage de départ recommandé pour
lui ; `high` reste justifié pour Ryan (sécurité) et pour la vérification. C'est l'essai H-4 de
la synthèse, avec maintenant un point de départ précis.

### Ce qui fait le coût : tours, cache, contexte (article 7)

- Le coût d'une tâche dépend du nombre de tours, de la part lue en cache, de la sortie (réflexion
  comprise, cinq fois le prix de l'entrée) et du modèle. « Le tour le moins cher est celui dont
  on n'a pas besoin. »
- Chaque tour renvoie toute la conversation. Lecture en cache par tour sur Opus : 0,004 $ à
  20 000 jetons de contexte, 0,03 $ à 150 000. Trente tours à 150 000 : 0,90 $ ; à 20 000 : 0,12 $.
- Une écriture en cache coûte 1,25 fois le prix de l'entrée (cache de cinq minutes) ou 2 fois
  (une heure). À 120 000 jetons de contexte : 0,60 $ l'écriture, 0,02 $ la lecture.
- Durée du cache dans Claude Code : une heure avec un abonnement, cinq minutes quand l'abonnement
  puise dans les crédits d'usage.
- Ce qui force une réécriture : une pause plus longue que la durée du cache, un changement de
  modèle, un serveur MCP connecté ou retiré, un compactage, un changement des outils ou du prompt
  système.
- Compacter à 150 000 jetons coûte environ 0,25 $ et se rembourse en une dizaine de tours ;
  compacter juste avant de finir coûte plus que cela ne rapporte. Compacter avant une pause, pas
  après. Vider le contexte entre deux sujets sans lien ne coûte rien.
- `CLAUDE.md` est renvoyé à chaque tour : le garder sous 200 lignes.

Face à OfficeWorking :

- **Le détail des jetons n'est pas enregistré.** `totalAnnonce` (`seance.ts:398`) additionne
  entrée, sortie, lecture et écriture en cache ; `jetonsDeLAppel` (`contexte.ts:12`) aussi. On ne
  peut donc pas lire la part de cache d'un tour, qui est le premier contrôle conseillé par
  l'article. C'est l'action A1.
- **Reprendre un vieux fil coûte une écriture complète.** Un fil à 138 000 jetons repris après
  l'expiration du cache paie environ 0,70 $ sur Opus avant la première réponse. Quand l'usage est
  presque épuisé, reprendre dans un fil neuf à partir d'un résumé court coûte moins que reprendre
  le fil entier.
- **Seuil de compactage à 300 000 jetons** (`contexte.ts:25`). À cette taille, chaque tour d'Opus
  coûte environ 0,06 $ en simple relecture. Le banc ne dépasse pas 107 000 jetons : ce réglage ne
  peut pas y être mesuré. Il faut une tâche longue.
- **`CLAUDE.md` du projet : 223 lignes**, un peu au-dessus du repère.
- **Skills du chef** : environ 10 000 jetons selon le commentaire de `seance.ts:257`, soit de
  l'ordre du quart du contexte fixe estimé (H-6).
- **Le prompt système d'un fil en cours ne change plus.** Le SDK installé (0.3.336) enregistre
  par défaut le prompt système au premier appel d'une conversation et le renvoie tel quel à
  chaque reprise (`snapshot`, `sdk.d.ts:2602-2629`). Le cache est donc préservé, ce qui répond en
  partie aux constats H-3 et P7. En contrepartie, le commentaire de `seance.ts:238` (« un
  changement de mode vaut dès la séance suivante ») n'est vrai que pour un fil neuf : dans un fil
  repris, l'agent garde l'ancienne consigne d'accord et l'ancienne liste de l'équipe jusqu'au
  compactage. Les accords eux-mêmes restent appliqués par le hook et par `canUseTool`, qui ne
  dépendent pas du texte. Le SDK précise que cet enregistrement est en cours de déploiement selon
  les comptes : à vérifier sur ce poste.
- **Le canal** : chaque `canal_poster` est un appel d'outil, donc un tour de plus qui relit tout
  le contexte. La règle « le bureau vit sans dépenser l'usage » ne couvre pas ces messages. À
  compter avant de décider.

### Vérification (articles 1, 2)

| Ce que dit l'article | OfficeWorking aujourd'hui | Conclusion |
|---|---|---|
| Contrôler le travail fini contre des critères clairs ; pas de relecture intermédiaire à chaque étape (+89 % de coût sans gain) ; pas de consigne « revérifie » (+23 %) (1). | Le chef lit la sortie brute, puis une seule vérification complète par lot après fusion. | Aligné. À ne pas alourdir. |
| Lancer l'application compte plus que les tests ; une skill `verify`, placée dans `.claude/skills/`, rapide et fiable, que Claude utilise avant de commiter (2). | Les variables `OFFICEWORKING_CAPTURE` et `OFFICEWORKING_SCENARIO` existent, décrites dans `CLAUDE.md` ; aucune skill. | À ajouter (action A4) : la procédure existe, elle n'est pas emballée. |
| Renvoyer l'échec précis à l'agent et limiter les reprises ; après trois tours d'échec sur le même contrôle, s'arrêter et appeler un humain (1, 2). | Détection de boucle sur les commandes en échec (`boucle.ts`) ; pas de limite dite au chef. | À essayer : une limite de trois reprises par contrôle, puis question à Damien. Économise aussi l'usage. |
| Régler le relecteur principal plutôt que d'en empiler un second ; chaque tour de relecture part du précédent au lieu de tout revérifier (2). | Relecture par le chef, sécurité par Ryan. | Aligné. La relecture de Ryan est un contrôle de sécurité, pas un second relecteur générique : elle reste. |
| Un changement ne doit pas pouvoir modifier le contrôle qui le juge (2). | Tests cachés du banc, clone sans dépôt distant. | Aligné pour le banc. |
| Un test instable ne se contourne pas (ni attente ajoutée, ni relance) : on trouve la cause, ou on le supprime en disant pourquoi (2). | Non écrit. | À noter dans la fiche de Tom si le cas se présente, pas avant. |
| Transformer les ratés en règles, et élaguer régulièrement règles, tests et fichiers `.md` (2). | `docs/decisions.md` sépare désormais le journal des règles. | Aligné depuis aujourd'hui. |

### Mesure (article 5)

| Ce que dit l'article | Le banc aujourd'hui | Conclusion |
|---|---|---|
| Les tâches viennent de l'usage réel ; choisir des cas durs parce qu'un humain les juge durs, en sachant dire pourquoi ; ajouter des cas où le bon comportement est de ne pas agir. | Cinq tâches, dont quatre demandes réelles du 08/12. | Bonne base. Ajouter des tâches ratées par l'équipe et un gros travail vraiment parallèle. |
| Le meilleur modèle au plus fort effort doit rester sous 100 %. À 95 % ou plus, viser le coût ou la durée. | 10 sur 10. | Objectif du banc : coût par tâche réussie, à réussite égale. Déjà le critère du projet. |
| Avant le premier essai, vérifier que le bruit est plus petit que le plus petit gain qu'on garderait ; sinon ajouter des répétitions ou des cas. | Deux passes, 14 % d'écart sur le total. | Une troisième passe de référence avant tout essai (action A5). |
| Sources de bruit : tâche ambiguë, juge instable, effort mal appliqué, état laissé par un essai précédent ; chaque essai dans sa propre séance pour ne pas partager de cache. | Un dossier par tâche ; `--paralleles 2`. | Enregistrer le détail du cache par tâche (A1) pour voir si l'ordre de passage joue sur le coût. |
| Le juge le moins cher qui convient : contrôle par programme d'abord ; juge par modèle seulement pour une sortie ouverte, avec une grille de points vérifiables, et un autre modèle que celui testé. | Juges par programme ; `verifier-taches.mjs` prouve qu'ils échouent au départ et passent au commit réel. | Aligné, et c'est la bonne pratique. |
| Grimper un changement à la fois ; jeu d'entraînement et jeu de test séparés ; un gain sur l'entraînement sans gain sur le test est rejeté ; ne jamais coller un échec dans une consigne. | Un changement à la fois, pas de jeu de test séparé. | À cinq tâches, pas de séparation possible. À dix ou plus, en garder un tiers de côté. |
| Exemple de l'article : audit des consignes, puis modèle moins cher à effort plus bas : un cinquième du coût de départ, avec une meilleure réussite sur les cas mis de côté. | — | Même démarche ici : consignes d'abord, effort et modèle ensuite. |
| Les commandes `/claude-api build-eval` et `/claude-api hillclimb` automatisent la boucle ; les surfaces modifiables se choisissent (consignes, fiches, descriptions d'outils, modèle, effort). | Boucle manuelle. | À essayer une fois la référence stable, avec `consignes.ts` et les fiches comme seules surfaces. |

### Signaux de ressources et arrêt (articles 1, 3)

- Montrer à l'agent les vraies limites de temps et d'usage, et lui dire s'il doit finir vite ou
  utiliser ce qu'il a (1).
- Un budget affiché trop petit fait s'arrêter l'agent trop tôt, avec des notes de passation que
  personne ne reprend : 41 % de réussite sur les derniers tickets, contre 100 % avec un budget
  suffisant (1).
- Les agents abandonnent trop tôt les problèmes durs et jugent mal leur difficulté ; un rappel
  du temps restant les relance (3).
- Dans une séance sans personne, donner à l'agent un moyen de signaler un problème de son
  environnement : fichier absent, outil qui échoue en silence (1).

Face à OfficeWorking : l'application connaît la fenêtre de 5 heures (`quotas.ts`) mais ne la
dit pas aux agents. Les réponses du banc signalent des gênes d'environnement (dossier de travail
impossible à supprimer, lien `node_modules`) qui ne sont recueillies nulle part. L'envoi forcé
d'un message en cours de tour et l'arrêt avec reprise, livrés le 09/12 au soir (« Envoyer
maintenant », `src/main/seance/entree.ts`), sont la moitié « humaine » de ce sujet.

### Sécurité à l'échelle (article 3)

- Aucune couche de défense ne suffit seule : bac à sable sans réseau, classifieur sur chaque
  appel d'outil, relecture hors ligne de toutes les actions.
- Un appel bloqué arrête l'équipe entière jusqu'à la relecture d'une personne, pour qu'un autre
  agent ne fasse pas l'action bloquée.

Face à OfficeWorking : les garde-fous sont décrits comme un filet, pas une frontière, et il n'y
a pas de bac à sable ; c'est un choix assumé pour un poste personnel. Deux idées à soumettre à
Damien, avec l'avis de Dwight : un journal des refus nets visible au tableau de bord, et l'arrêt
du tour après plusieurs refus nets d'affilée. Ce sont des choix de sécurité, pas d'économie.

## 3. Plan d'action

### A. Sans effet sur le comportement des agents : faisable sans mesure

| N° | Action | État au 09/12 au soir |
|---|---|---|
| A1 | Enregistrer par tour les quatre compteurs (entrée, sortie, lecture en cache, écriture en cache) à côté de leur somme ; les reporter dans le banc. Sans cela, ni la part de cache ni le coût d'entrée d'une séance ne se lisent. | **Fait** : `seance/cumul.ts`, `tableau-de-bord/synthese.ts` (`DetailJetons`), `scripts/banc-equipe/lancer.mjs` et `bilan.mjs`. Testé sur les règles, puis vu sur une tâche réelle après fusion : `un-agents` envoyée droit à Léa (`--agent lea`), réussie, 0,12 $ en 52 s, 215 679 jetons lus en cache et 22 135 écrits. Par le chef, la même tâche coûtait 0,28 $ sur la référence. Une seule mesure, sur un dépôt qui n'est plus celui de la référence : une indication, pas un résultat. |
| A2 | Écrire `snapshot: true` dans le prompt système et corriger le commentaire sur le mode d'accord. | **Fait** (`seance.ts`). Reste à décider si le mode d'accord et l'équipe doivent atteindre un fil en cours ; si oui, les passer dans le message du tour. |
| A3 | Supprimer les avertissements de fins de ligne, que les agents lisent et commentent. | **Fait** : `endOfLine: auto` dans `.prettierrc.yaml` (55 425 avertissements → 108, tous réels) ; le clone du banc garde les fins de ligne du dépôt (`outils.mjs`). Une passe d'avant ce réglage ne se compare donc pas exactement à une passe d'après. |
| A4 | Skill `verify` du projet : construire, lancer l'application avec capture ou scénario, lire le résultat (article 2). | **Fait** : `.claude/skills/verify/`, essayée sur une capture du bureau. |
| A5 | Connaître le bruit avant tout essai (article 5). | **En partie** : le bilan affiche l'écart entre passes complètes (16 % sur la référence). La référence est à refaire sur le poste de travail, en deux passes (`docs/banc-equipe/essais.md`). |
| A6 | Ramener `CLAUDE.md` sous 200 lignes (article 7). | Non fait : faible gain, et ce fichier vient d'être réécrit. |

### B. Hypothèses : ce qui est mesuré, ce qui reste

Mesuré le 09/12 au soir, une passe par variante (`2026-12-09-mesures.md`) :

| Hypothèse | Résultat | Lecture |
|---|---|---|
| Délégation au cas par cas (P3, P6) | 5 sur 5 ; 4,70 $ contre 4,89 $ ; aucune mission ; petites tâches quatre fois plus rapides | Le coût ne bouge pas : le code passe de Sonnet (mission) à Opus (chef). C'était le risque annoncé. Gain réel : la durée. |
| Comptes rendus sans plafond (P4) | 5 sur 5 ; 5,22 $ ; comptes rendus deux fois plus longs | Rien ne justifie de lever les plafonds. |
| Boucle unique par skills (H-2) | 4 sur 5 ; 5,16 $ ; aucune skill de métier chargée | Non concluant sous cette forme. |

Reste à mesurer, une hypothèse à la fois, dans cet ordre :

| N° | Hypothèse | Ce qui change | Ce qu'on attend | Risque |
|---|---|---|---|---|
| B1 | Un seul agent sur Sonnet tient le fil d'une demande de code | Rien dans le code : `lancer.mjs --agent lea` envoie la demande à Léa au lieu du chef | De l'ordre de −40 % sur `renommer-fil` : la délégation mesurée montre que le passage de relais ne coûte rien de plus que le prix d'Opus, donc le prix du modèle est le levier | Perte de la relecture du chef ; à lire dans les réponses, pas seulement dans le coût. C'est aussi la comparaison que l'article 4 exige avant de garder un montage à plusieurs modèles. |
| B2 | Chef à effort `medium` | Fiche `equipe/claude.md` | Environ −30 % sur la part du chef | Fusion ou relecture moins soignée. |
| B3 | Délégation au cas par cas avec le chef à `medium` | `delegation.patch` et la fiche | La durée de la variante « délégation », à coût plus bas | Deux changements à la fois : à ne faire qu'après B2 seul. |
| B4 | Jim et Léa à effort `medium` | Leurs fiches | Baisse sur les missions cadrées | Plus de reprises sur `renommer-fil`. |
| B5 | Contexte fixe réduit | Skills du chef limitées à celles qu'il utilise | Jusqu'à un quart du coût d'entrée de ses séances ; à chiffrer d'abord avec A1 | Une skill du poste manquante au moment de publier. |
| B6 | Signal d'usage dans le message du tour | Part de la fenêtre de 5 heures, avec la consigne : au-delà d'un seuil, finir l'étape en cours et laisser un état reprenable | Moins de travaux coupés en plein milieu | Arrêts trop précoces (article 1) : seuil haut, et un fil qui reprend bien la note de passation. |
| B7 | Limite de trois reprises par contrôle | Fiche du chef | Moins de boucles coûteuses | Abandon trop tôt d'un problème soluble. |
| B8 | Seuil de compactage à 150 000 | `contexte.ts` | Tours moins chers sur les longs fils | Perte d'un détail utile. Demande une tâche longue, absente du banc. |

Chaque passe coûte environ 5 $ et une part de la fenêtre de 5 heures. Le mode d'emploi des
essais est dans `docs/banc-equipe/essais.md`.

### C. À ne pas faire

- Passer le chef ou l'équipe sur Fable pour « mieux orchestrer » : deux fois le prix, pour des
  tâches qui tiennent dans un contexte.
- Ajouter un second relecteur, une relecture à chaque étape ou une consigne « revérifie ».
- Ajouter des mots d'insistance (IMPORTANT, toujours, jamais) pour corriger un comportement :
  monter l'effort d'un cran et mesurer.
- Donner un budget de jetons chiffré et serré à un agent.
- Appliquer plusieurs changements de la liste B d'un coup : on ne saurait plus lequel a joué.
- Toucher aux garde-fous, aux accords, à la lecture seule d'Oscar ou à la relecture de Ryan au
  nom de l'économie. Les articles 1 et 3 les rangent dans ce qu'on garde.

### D. Ce que Damien décide

1. L'ordre et le budget des essais B (environ 5 $ la passe).
2. ~~Appliquer ou non la délégation au cas par cas~~ : appliquée, décision de Damien du 09/12 au
   soir (`docs/decisions.md`). Même coût, même réussite, plus rapide, mais plus aucune mission
   sur les demandes courantes.
3. B1 : accepter qu'une demande de code parte sur un développeur sans passer par le chef, si la
   mesure le confirme. Les personnages du bureau peuvent rester quoi qu'il arrive.
4. A2 : le mode d'accord et l'équipe doivent-ils changer dans un fil en cours ?
5. Les deux idées de sécurité (journal des refus, arrêt après refus répétés), avec Dwight.

## 4. Fable et le multi-agent : pourquoi cela consomme tant

- Fable 5.2 coûte deux fois Opus 5.5 par jeton, en entrée comme en sortie. Sur une longue séance
  surtout lue en cache, l'écart se réduit : la lecture en cache est au même prix.
- Une équipe d'agents multiplie les séances : chacune paie son contexte de départ, relit ce que
  les autres savaient déjà et rend un résumé qu'il faut relire. L'article 7 donne environ sept
  fois une séance ordinaire.
- Les deux se cumulent. L'essai des 1 000 agents de l'article 3 a consommé de l'ordre de deux
  milliards de jetons de sortie : il montre ce qui devient possible, pas une façon d'économiser.
- Règle tirée des articles 4 et 7, pour les séances de Damien dans Claude Code :
  - Opus 5.5 à `medium` par défaut ; `high` si le travail cale ;
  - Fable si Opus bute deux fois sur le même problème, pour un gros chantier ou une longue séance
    sans surveillance ; revenir à Opus ensuite ;
  - changer de modèle à une pause, après un compactage ou dans une séance neuve avec un plan
    court, car le cache ne suit pas d'un modèle à l'autre ;
  - plusieurs agents seulement pour un travail qui dépasse un contexte ou qui se découpe en
    morceaux indépendants ;
  - vider le contexte entre deux sujets sans lien.

## 5. Compléments au brief de la synthèse

Pour l'agent qui refait le fonctionnement (`2026-12-09-synthese.md`, partie « Brief ») :

1. Le détail du cache est maintenant enregistré (A1) : la prochaine passe dira où part l'argent
   d'une séance, ce que les passes du 09/12 ne permettent pas.
2. H-3 et P7 sont à relire avec le comportement `snapshot` du SDK (action A2) : le problème n'est
   plus le cache perdu, c'est une consigne d'accord qui n'atteint pas un fil en cours.
3. H-1 reste une bonne règle, mais le banc ne montre aucun sous-agent : son effet n'y est pas
   mesurable.
4. H-4 a maintenant un point de départ : `medium` pour le chef, puis pour Jim et Léa.
5. La variante « un seul agent » (B1) se lance sans toucher au code (`--agent`) : c'est le point
   de comparaison que l'article 4 exige avant de garder un montage à plusieurs modèles, et la
   piste que les mesures du 09/12 désignent.
