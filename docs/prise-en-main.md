# OfficeWorking : prise en main en 10 minutes

Ce guide s'adresse à une personne qui installe OfficeWorking sur son poste Windows et n'est pas informaticienne. Après l'avoir lu, vous saurez lancer un travail, garder la main et savoir ce qui est protégé.

## 1. À quoi sert l'application

OfficeWorking réunit sur un seul écran une équipe d'assistants (appelés « agents »), chacun avec un rôle : cadrer, rédiger, tester, lire une base de données, etc. Vous leur confiez du travail sur vos dossiers, en discutant comme dans une messagerie. Ils utilisent votre propre connexion Claude Code, donc votre abonnement.

## 2. Avant de commencer

- **Claude Code installé et connecté.** OfficeWorking s'appuie dessus. L'installation se fait depuis la page officielle de Claude Code, sur le site d'Anthropic. Une fois connecté, lancez-le une fois pour vérifier qu'il répond.
- **Un compte SQL en lecture seule, seulement si vous voulez que l'agent SQL lise une base.** Demandez-le à la personne qui gère la base. Un compte « en lecture seule » ne peut rien modifier, même par erreur. Sans lui, ne reliez aucune base : le reste fonctionne.

## 3. Premier lancement : composer votre équipe

Au premier démarrage, un écran « Bienvenue : composons votre équipe » s'ouvre. Il se déroule en deux temps.

1. **Vérification de Claude Code.** L'application regarde si Claude Code est installé et connecté. Un message vert « Claude Code est prêt sur cet ordinateur » vous laisse continuer. Sinon, un message rouge explique ce qui manque : corrigez-le, puis cliquez sur « Vérifier à nouveau ». Pendant ce temps, vous pouvez déjà cocher vos agents dans la liste, mais pas discuter avec le chef.
2. **Choix des agents.** Le chef d'équipe est toujours présent (« Toujours présent »). Pour les autres, deux voies, combinables :
   - **Choisir dans la liste** : cochez les agents qui vous seront utiles.
   - **Décrire mon métier** : écrivez en quelques phrases ce que vous faites, puis cliquez sur « Envoyer ». Le chef peut poser une question, puis coche pour vous les agents qui conviennent. Ajustez la liste avant de valider.

Cliquez sur « Commencer avec cette équipe » pour enregistrer. Rien n'est enregistré avant ce clic. Si vous cliquez sur « Plus tard », le chef travaille seul et l'écran revient au démarrage suivant. Vous pourrez toujours ajouter ou retirer des agents dans la page **Équipe**.

## 4. Premiers pas

La colonne de gauche contient le menu : **Accueil**, **Bureau**, **Équipe**, **Tableau de bord**, **Bases de données**, **Réglages**.

1. **Importer un projet.** Un projet est un dossier de votre poste sur lequel les agents travaillent. Depuis l'Accueil (« Importez un premier projet »), choisissez-le dans la liste. S'il n'y figure pas, utilisez le bouton qui permet de désigner le dossier à la main. Choisissez un dossier précis, pas tout votre disque.
2. **Ouvrir un fil.** Un fil est une discussion avec un agent, rattachée à un projet. Cliquez sur « Nouveau fil » : le projet est proposé d'avance, vous pouvez en changer.
3. **Parler au chef d'équipe.** C'est le choix par défaut, gardez-le. Écrivez votre besoin avec vos mots, par exemple : « Prépare une note de synthèse à partir du dossier X ». Le chef d'équipe décide qui fait quoi et vous rend compte. Vous pouvez parler directement à un autre agent, mais commencez par le chef.
4. **Ce que fait une mission.** Quand le chef confie une tâche à un agent, c'est une mission. L'agent travaille seul, sans vous poser de question en route, puis rend un compte rendu court : ce qui est fait, la preuve, ce qui n'est pas vérifié, ce que vous devez décider. Lisez toujours la partie « à décider ».
5. **Le canal du projet.** Chaque projet a un canal, comme une messagerie d'équipe. Ouvrez-le avec « Canal », sous le nom du projet dans la colonne de gauche. Les agents y disent en langage courant ce qu'ils font : ils prennent une mission, la terminent, signalent un blocage. Vous pouvez leur écrire un mot (zone « Un mot pour l'équipe… », bouton « Envoyer »), répondre à un message (« Répondre ») ou réagir par un emoji. Pratique pour suivre sans ouvrir chaque fil. Ces messages ne consomment pas votre abonnement.
6. **L'accueil, pour reprendre la main.** Quand vous revenez, la page **Accueil** vous résume la situation :
   - **« Point du jour »** : les missions finies depuis hier, ce qu'elles laissent « À décider » ou « Non vérifié », et la dépense d'hier (une estimation, voir § 8). Un clic sur une mission ouvre son fil.
   - **« Missions »** : celles qui sont en cours (« En cours », « En file », « Attend un accord »). Ce bloc disparaît quand rien ne tourne.
   - **Recherche dans les fils** : « Rechercher » en haut de la colonne de gauche, ou le raccourci **Ctrl+K** depuis n'importe quel écran.
7. **Le bureau.** C'est une vue en dessin de l'équipe au travail. Les personnages marchent, s'échangent des missions, discutent. C'est du décor : il ne coûte rien sur votre abonnement.

## 5. Garder la main

### Le mode d'accord

Dans **Réglages**, bloc « Accord des agents », vous choisissez quand un agent doit attendre votre réponse. Le choix vaut pour tous les agents et tous les projets.

| Mode | Ce qui se passe |
|---|---|
| Automatique | Les agents travaillent sans rien demander. Ce que le poste interdit reste interdit. |
| Demander pour le sensible | Accord demandé avant de supprimer, d'agir sur une base de données, de modifier un écran non demandé ou de changer l'équipe. Le reste part sans question. |
| Tout demander | Accord demandé avant chaque modification de fichier et chaque commande. Le plus prudent, mais beaucoup de clics. |

**Quand on débute, choisissez « Demander pour le sensible ».** Vous voyez passer les gestes qui comptent, sans être interrompu à chaque ligne. Le mode « Automatique » est le réglage de départ de l'application : changez-le dès le premier jour, puis cliquez sur « Enregistrer » dans le bloc.

### Répondre à une demande d'accord

Quand un agent a besoin de votre feu vert, une demande apparaît avec son motif (par exemple « Suppression » ou « Base de données ») et un résumé de ce qu'il veut faire. **L'agent est bloqué tant que vous n'avez pas répondu.** Trois boutons :

- **Accorder** : l'agent fait ce geste.
- **Accorder pour ce tour** : il peut enchaîner les gestes du même type jusqu'à la fin de sa réponse en cours.
- **Refuser** : il ne le fait pas.

Dans le doute, refusez : un refus ne casse rien.

### Répondre à un questionnaire de décisions

Parfois le chef d'équipe vous pose plusieurs questions d'un coup, dans le fil. Chaque question propose des choix à cocher, avec la mention « Recommandé » sur celui qu'il conseille (déjà coché). Vous pouvez ajouter une précision dans la zone de texte. Quand c'est bon, cliquez sur « Envoyer les réponses ». Vous répondez en une fois, pas question par question.

### La consommation et l'alerte des 5 heures

Votre abonnement Claude a une limite sur une période glissante de 5 heures. Le **Tableau de bord** montre ce que vous avez dépensé aujourd'hui et sur les 7 derniers jours, par agent et par modèle. Dans **Réglages**, « Alertes et notifications » : activez « Me prévenir quand la limite des 5 heures se remplit » et choisissez le seuil en pourcentage. Un bandeau s'affiche alors en haut de l'écran tant que le seuil est dépassé. Les « Notifications Windows » sont facultatives et ne disent jamais le contenu des échanges.

## 6. Les mises à jour

Elles arrivent seules : l'application cherche une nouvelle version au démarrage, puis toutes les 4 heures, et la télécharge. Un bandeau en haut de l'écran annonce alors « La version X est prête ». Cliquez sur « Redémarrer » pour l'installer tout de suite. Sans clic, elle s'installe à la fermeture de l'application.

## 7. Ce que l'application protège, et ce qu'elle ne protège pas

**Ce qu'elle protège**

- Les mots de passe des bases sont chiffrés par Windows sur votre poste. Les agents ne les voient jamais : ils passent par l'outil de lecture de l'application.
- L'outil de lecture des bases refuse tout ce qui n'est pas une simple lecture.
- Elle refuse aux agents d'écrire dans son dossier de données et dans la configuration de Claude Code.

**Ce qu'elle ne protège pas**

- **Les agents travaillent avec les droits de votre session Windows.** Ils peuvent lire, et selon le mode d'accord modifier ou supprimer, ce que vous pouvez lire, modifier ou supprimer. Les refus de l'application sont un filet, pas un mur.
- **La vraie garantie sur une base, c'est le compte SQL limité à la lecture.** Si le compte ne peut pas écrire, personne ne peut écrire avec lui.
- Un agent peut se tromper ou être trompé par un texte piégé dans un document. Relisez ce qu'il livre avant de l'envoyer à quelqu'un.

**Réflexes** : n'importez que les dossiers utiles ; n'y laissez pas de mots de passe en clair ; respectez le secret professionnel et la confidentialité de vos dossiers (à confirmer : règle de la maison sur les données sensibles confiées à un agent).

## 8. Questions fréquentes

**Je ne veux que quelques agents. Puis-je en retirer ?**
Oui. Vous les choisissez au premier lancement (§ 3). Plus tard, la page **Équipe** liste les agents : chaque ligne a un bouton **Supprimer**. Le chef d'équipe, lui, reste toujours.

**L'agent ne répond plus, que faire ?**
Regardez si une demande d'accord attend votre réponse : c'est la cause la plus fréquente. Sinon, vérifiez que Claude Code est toujours connecté (§ 2).

**Est-ce que cela coûte de l'argent en plus ?**
Non, l'application utilise votre abonnement Claude Code. Le Tableau de bord affiche une dépense « au tarif de l'API » : c'est une estimation de ce que cela coûterait à l'usage, pas une facture.

**Un agent a fait une erreur dans mes fichiers.**
Dites-le-lui dans le fil : il corrigera. Si vos dossiers sont suivis par un outil de versions, vous pouvez aussi revenir à l'état précédent. Sinon, gardez une copie des dossiers importants avant de débuter.
