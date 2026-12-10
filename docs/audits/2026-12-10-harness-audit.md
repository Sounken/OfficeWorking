# Audit de la mécanique des agents (`/claude-api harness-audit`) — 10/12/2026

Audit de suivi de `2026-12-09-harness-audit.md`. Il reprend l'état de ses constats et ajoute ce
qu'ont introduit les changements du 09/12 au soir : message envoyé pendant le tour
(`seance/entree.ts`) et prompt système figé (`snapshot`, `seance.ts:279-287`). Le texte des
consignes lui-même relève de `/claude-api prompt-audit` (fait le 09/12).

## Hypothèses

- **Racine** : la racine du dépôt. Historique Git lu (vérifications du guide passées : `.git`
  ordinaire, aucun lien symbolique, aucune inclusion de configuration).
- **Harnais audité** : l'application pilote Claude Code par le Claude Agent SDK
  (`@anthropic-ai/claude-agent-sdk` ^0.3.336). La boucle d'agent, `max_tokens`, la réflexion et le
  compactage lui-même sont ceux de Claude Code. L'audit porte sur ce que l'application règle
  autour : profils, outils, accords, missions, questions entre collègues, salons, compactage,
  texte injecté.
- **Modèles cibles** : Claude Opus 5.5 (alias `opus`) et Claude Sonnet 5.5 (alias `sonnet`),
  d'après les fiches `equipe/*.md`. La résolution des alias par Claude Code n'a pas été vérifiée.
- **Journaux et transcriptions** : aucun dans le dépôt. Les fils, les cumuls et les durées sont
  dans le dossier de données de l'application, hors du projet : non lus. L'audit part du code.
- Les fichiers `.env`, d'identifiants et de clés, les réglages des agents de code et les entrées
  des serveurs MCP n'ont pas été audités, et toute correspondance de recherche dans ces fichiers
  a été écartée : un réglage ou un identifiant de modèle qui ne se trouverait que là reste à
  vérifier.

## Synthèse

1. **Les consignes de mission restent dans le fil après la mission.** Depuis le `snapshot` du
   09/12, le prompt système d'une séance est figé à son premier appel. Les consignes de mission
   y sont : quand Damien parle ensuite à l'agent dans le fil de la mission, l'agent lit toujours
   « Personne ne te répond, ne pose pas de question ». Les déplacer dans le premier message de
   la mission règle le cas.
2. **Le retour de mission demande au chef de « vérifier ce qui est annoncé »**, alors que sa
   fiche (08/12) lui dit de lire la preuve fournie sans relancer les tests après chaque
   mission. Le texte injecté à chaque retour est le plus proche du moment où le chef décide :
   il peut ramener la double vérification que la décision du 08/12 a retirée.
3. **Le texte entre deux appels d'outil ne s'affiche peut-être plus dans le fil.** Sur Opus 5.5
   et Sonnet 5.5, ces notes reviennent dans des blocs de réflexion, vides par défaut. Le fil
   n'affiche que les blocs de texte (`seance.ts:350-364`). À vérifier sur une vraie séance.

| Groupe | Constats |
|---|---|
| H1 — Garde-fous devenus inutiles | 0 nouveau (H-2 et H-6 du 09/12 restent ouverts) |
| H2 — Réglages par modèle | 2 |
| H3 — Mécanismes qui cassent | 2 |
| H4 — Problèmes indépendants du modèle | 4 |

**Suite des constats du 09/12**

| Constat du 09/12 | État au 10/12 |
|---|---|
| H-1 Délégation sans règle dans la boucle des agents | Appliqué (`consignes.ts:40`). Reste à mesurer : sous-agents par mission. |
| H-2 Spécialistes choisis par un chef qui route | Ouvert, décision de Damien. Rien de neuf. |
| H-3 Prompt système recomposé dans une séance reprise | Résolu par le `snapshot` (commit `6e2dc4c`, 09/12), qui crée N-2 et N-7 ci-dessous. |
| H-4 Effort par agent sans mesure | Ouvert. Prévu au banc : essais 3 et 4 de `docs/banc-equipe/essais.md`. |
| H-5 Compactage à 300 000 jetons sans mesure | Ouvert. |
| H-6 Toutes les skills pour le chef | Ouvert. |
| H-7 Limites de tours non mesurées | Ouvert. Complété par N-6 (effort du modérateur). |

**Composants inventoriés**

- Boucle : celle de Claude Code ; `maxTurns` 6 en modération seulement (`seance.ts:42`) ; délai
  de 60 s pour la suite d'un tour (`seance.ts:46`) ; arrêt net puis coupure après 5 s
  (`seance.ts:48`, `:600-611`).
- Erreurs et fins : phrases par erreur connue (`seance.ts:53-64`), `error_max_turns`
  (`:444`), réponse vide remplacée par `result` (`:523`).
- Outils intégrés par profil (`outils-integres.ts`) ; outils retirés (`seance.ts:276`) ;
  `strictMcpConfig`.
- Serveurs de l'application : `canal`, `bases`, `equipe` (missions, questions, questionnaire,
  fiches), `moderation`. Délais : 15 min (`outils-equipe.ts:56`), 60 s (`connexions/outil.ts:17`).
- Accords : hook `PreToolUse` et `canUseTool` (`seance.ts:133-218`), garde-fous intégrés.
- Contexte : compactage à 300 000 jetons (`contexte.ts:25-38`) ; reprise par `resume` ;
  prompt système figé (`snapshot`).
- Texte injecté : consignes composées (`consignes.ts`), consignes de mission et de réponse
  (`conduite.ts:112-119`), retours de mission (`fils/regles.ts:22-32`), consignes de salon
  (`salons.ts:210-223`, `moderation.ts:83-119`).
- Entrée pendant le tour : messages « envoyés maintenant », priorité `next` (`entree.ts:50-58`).
- Réglages de requête : modèle et effort par fiche ; rien d'autre (ni `max_tokens`, ni
  `thinking`, ni `tool_choice`).
- Démarrage et reprise : aucun hook `SessionStart` ; à l'ouverture, les missions « en cours »
  deviennent « interrompues » (`missions/regles.ts:47-60`).

**Origine des composants touchés par les constats**

- Consignes de mission dans le prompt système (`conduite.ts:183`) : 04/12 (`c0d4c64`) ; figées
  depuis le `snapshot` du 09/12 (`6e2dc4c`). Aucune mesure.
- « Vérifie ce qui est annoncé » (`fils/regles.ts:29`) : 04/12 (`c0d4c64`), avant la règle de
  vérification du chef (`equipe/claude.md:24`, 08/12, `56af622`).
- Arrêt de mission annoncé sans relancer le chef (`conduite.ts:374`) : 04/12 (`c0d4c64`).
- Message envoyé pendant le tour (`entree.ts`) : 09/12 (`ff8edca`).
- `ETAPES_MAX_MODERATION = 6` : 04/12 (`1a78078`), aucune mesure.
- Rendu du texte de l'agent seulement (`seance.ts:350-364`) : écrit pour des modèles qui
  rendaient les notes entre outils en texte ; aucune trace d'essai sur Opus ou Sonnet 5.5.

## Constats

### Confiance haute

**N-1 — Les notes entre deux appels d'outil reviennent en réflexion, le fil ne les affiche pas**
- **Où** : `src/main/seance/seance.ts:350-364` (seuls les `text_delta` de l'agent principal
  sont affichés).
- **Hypothèse encodée** : le modèle écrit en texte ce qu'il annonce entre deux outils.
- **Réglé pour** : les modèles d'avant Opus 5.5 et Sonnet 5.5.
- **Pourquoi** : la section Sonnet 5.5 du guide de migration (« Text between tool calls comes
  back in thinking blocks ») et la section Opus 5.5 le disent : ces notes arrivent en blocs de
  réflexion, vides si l'affichage n'est pas demandé (`display: "updates"` ou `"summarized"`).
  Le fil peut donc rester muet pendant un long tour. C'est Claude Code qui fixe `display` : on
  ne sait pas, d'après le code, s'il demande les notes.
- **Action** : `flag`. Vérifier sur une vraie séance si des `thinking_delta` non vides arrivent
  pour l'agent principal. S'ils arrivent, les montrer dans le fil **à part** du texte : ils ne
  doivent pas entrer dans `suivi.texte`, qui devient le compte rendu d'une mission. Il faudrait
  pour cela un champ de plus dans le contrat. S'ils restent vides, voir si le SDK offre un
  réglage d'affichage de la réflexion.

### Confiance moyenne

**N-2 — Les consignes de mission restent dans le prompt système après la mission**
- **Où** : `src/main/fils/conduite.ts:183` (`consignesDuTour: mission ? CONSIGNES_DE_MISSION : null`)
  avec `src/main/seance/seance.ts:279-287` (`snapshot: true`).
- **Hypothèse encodée** : les consignes du tour ne valent que pour le tour.
- **Réglé pour** : 04/12, avant le `snapshot`.
- **Pourquoi** : le prompt système est figé au premier appel de la séance. Le fil de mission
  reprend la même séance quand Damien y écrit ensuite (`conduite.ts:694-695` : « l'utilisateur
  y parle ensuite à l'agent avec les règles habituelles, hors mission »). L'agent garde pourtant
  « Personne ne te répond pendant le travail : ne pose pas de question ». Ce qu'on lui dit
  diffère de ce que fait l'application (H4).
- **Action** : `rewrite`. Les consignes de mission partent dans le premier message de la
  mission ; plus tard, un message de Damien les remplace naturellement. Hunk 1, comportemental.
  Coût : aucun jeton de plus (le texte change de place).

**N-3 — Le retour de mission demande une vérification que la fiche du chef a retirée**
- **Où** : `src/main/fils/regles.ts:29`.
- **Hypothèse encodée** : le chef ne vérifie pas un compte rendu sans qu'on le lui demande.
- **Réglé pour** : 04/12. La règle du chef (`equipe/claude.md:24`, 08/12) est plus récente :
  « Tu lis la sortie brute […] Tu ne relances pas tests et preuves après chaque mission ».
- **Pourquoi** : groupe H2, vérification. « Vérifie ce qui est annoncé » arrive à chaque retour,
  juste avant que le chef décide ; il peut le lire comme « relance les tests ». Le compte rendu
  porte déjà sa preuve (rubrique Preuve, `consignes.ts:41`) : la règle du chef s'appuie dessus.
- **Action** : `rewrite` de la phrase pour qu'elle dise la même chose que la fiche. Hunk 2,
  comportemental. Les tests de `regles.test.ts` ne dépendent pas de cette phrase.

**N-4 — Une mission arrêtée n'est jamais dite au chef**
- **Où** : `src/main/fils/conduite.ts:373-375` ; aussi `src/main/missions/regles.ts:47-60`
  (missions mortes à la fermeture de l'application).
- **Hypothèse encodée** : le chef apprend l'arrêt par le fil.
- **Réglé pour** : 04/12.
- **Pourquoi** : groupe H4, événement géré par l'application seule. L'arrêt est publié dans le
  fil d'origine comme message de l'application, que la séance du chef ne reçoit pas. Or la
  description de `confier_mission` lui promet que « son compte rendu reviendra dans ce fil »,
  et il n'a aucun outil pour voir l'état des missions. Au « reprends » suivant, il peut
  attendre une mission qui n'existe plus, ou la croire livrée.
- **Action** : `add`. L'arrêt est gardé et joint au prochain message de Damien dans ce fil
  (hunk 3, comportemental, environ 40 jetons par mission arrêtée). Les missions mortes à la
  fermeture de l'application ne sont pas couvertes (la mémoire du moteur est perdue) : `flag`.

**N-5 — Effort du modérateur égal à celui du chef**
- **Où** : `src/main/seance/seance.ts:262` (effort de la fiche pour tous les profils) et
  `:310-318` (profil `moderation`).
- **Hypothèse encodée** : une décision de modérateur demande l'effort du chef.
- **Réglé pour** : aucune mesure ; l'effort du chef (`high`) vient du comparatif du 07/12.
- **Pourquoi** : groupe H3, effort réglé une fois pour toutes les routes. Le modérateur prend
  une décision par un appel d'outil ; la section Opus 5.5 dit qu'à niveau égal ce modèle
  réfléchit plus qu'Opus 5, et que son effort par défaut est `medium`.
- **Action** : `measure`. Mesurer au banc, sur des salons, le coût et le nombre de tours par
  salon avec un effort propre au profil `moderation` (`low`, puis `medium`) contre `high`.
  Aucune valeur proposée ici.

### Confiance basse

**N-6 — Messages envoyés pendant le tour : lus comme une injection ?** (`flag`)
- **Où** : `src/main/seance/entree.ts:50-58`.
- La section Sonnet 5.5 du guide (« Mid-turn user messages ») dit qu'un message de
  l'utilisateur placé juste après un résultat d'outil peut être pris pour une tentative
  d'injection. C'est Claude Code qui place le message, pas l'application. Ajouter à la ligne
  « Ctrl+Entrée » de `docs/banc-equipe/essais.md` : l'agent ne dit pas se méfier du message.

**N-7 — Mode d'accord et équipe figés dans une séance reprise** (`flag`)
- **Où** : `src/main/seance/seance.ts:247-251` (commentaire qui l'assume) et `consignes.ts:5-10`.
- Avec le `snapshot`, un fil en cours garde l'ancien mode d'accord et l'ancienne liste des
  collègues. Le contrôle reste dans le code (hook et `arbitrer`), seul ce que l'agent croit
  diffère. Piste : une ligne jointe au message de Damien quand le mode a changé depuis
  l'ouverture de la séance.

**N-8 — Refus des classifieurs de sécurité : message générique** (`flag`)
- **Où** : `src/main/seance/seance.ts:53-64`, `:441-449`.
- Opus 5.5 et Sonnet 5.5 peuvent refuser (`stop_reason: "refusal"`, catégories `cyber`, `bio`…).
  Ryan fait de la recherche de failles : le cas peut se présenter. On ne sait pas, d'après le
  code, ce que le SDK renvoie alors ; le fil afficherait « Le tour s'est arrêté sur une erreur
  de Claude Code. ». À vérifier, puis donner une phrase propre au refus si le SDK le distingue.

**N-9 — Réponse vide dans un fil direct** (`flag`)
- **Où** : `src/main/seance/seance.ts:522-524`.
- Un tour réussi sans texte ni `result` s'affiche comme un message vide « terminé ». Une mission
  et une question à un collègue gèrent déjà le cas. Aucune trace dans les journaux (non lus) :
  seulement un signalement.

### Vu et gardé (liste de ce qu'on garde)

- Garde-fous, refus nets, outillage de la lecture seule, outil de base en lecture seule : couche
  de sécurité (point 2). Le message fixe d'une anomalie de lecture de base est voulu : le texte
  du pilote peut citer le serveur.
- `snapshot` du prompt système : garde le cache et la réflexion conservée valides.
- Retour de mission qui relance le chef (`soumettreAuFil`) : un vrai chemin d'achèvement, pas
  une promesse.
- Alerte de boucle : montrée à Damien, pas injectée au modèle.
- Équipe de spécialistes : voir H-2 du 09/12, décision de Damien.

## Diff proposé (non appliqué)

Les trois hunks sont **comportementaux** : chacun se mesure seul (voir « Vérifier »).

### Hunk 1 — N-2, `src/main/fils/conduite.ts`

```diff
@@ function confierMission(tour: TourDeFil, demande: DemandeMission): Mission {
   lancerTour({
     filId: fil.id,
     agent,
     projet: tour.projet,
-    texte: `Mission « ${titre} », confiée par ${chef.nom} :\n\n${consigne}`,
+    // Les consignes de mission vont dans le premier message, pas dans le prompt système : figé au
+    // premier appel de la séance (`snapshot`), il les garderait quand le fil continue hors mission.
+    texte: `${CONSIGNES_DE_MISSION}\n\n# Mission « ${titre} », confiée par ${chef.nom}\n\n${consigne}`,
     mission
   })
@@ async function redigerTour(tour: TourDeFil, signal: AbortSignal): Promise<FinDeTour> {
       outils: outilsDeTravail(
         { agent, projet, filId },
         actionsDuTour(tour, signal, () => redaction)
       ),
-      consignesDuTour: mission ? CONSIGNES_DE_MISSION : null,
+      consignesDuTour: null,
```

### Hunk 2 — N-3, `src/main/fils/regles.ts`

```diff
   return [
-    `${entete} Vérifie ce qui est annoncé, puis rends compte à l'utilisateur.`,
+    `${entete} Lis la preuve que donne le compte rendu (commande et sortie brute) sans relancer ce qu'elle montre ; renvoie l'agent seulement si elle manque ou ne colle pas. Puis rends compte à l'utilisateur.`,
     ...retours
   ].join('\n\n---\n\n')
```

### Hunk 3 — N-4, `src/main/fils/regles.ts` et `src/main/fils/conduite.ts`

```diff
--- src/main/fils/regles.ts
+/** Joint au message de l'utilisateur les arrêts de mission que l'agent n'a pas encore appris :
+ *  ils ont été annoncés dans le fil, que la séance de l'agent ne reçoit pas. */
+export function avecArretsDeMission(arrets: readonly string[], texte: string): string {
+  if (arrets.length === 0) return texte
+  const annonces = arrets.map((arret) => `Message de l'application : ${arret}`)
+  return [...annonces, texte].join('\n\n---\n\n')
+}
```

```diff
--- src/main/fils/conduite.ts
-import { TITRE_NOUVEAU_FIL, regrouperRetours, titreDepuisTexte } from './regles'
+import {
+  TITRE_NOUVEAU_FIL,
+  avecArretsDeMission,
+  regrouperRetours,
+  titreDepuisTexte
+} from './regles'
@@
 /** Arrivée du premier retour en attente de chaque fil, pour le temps passé en file. */
 const retoursDepuis = new Map<string, number>()
+/** Missions arrêtées, annoncées dans le fil d'origine sans relancer son agent : il les apprend
+ *  avec le message suivant de l'utilisateur dans ce fil. */
+const arretsNonTransmis = new Map<string, string[]>()
@@ async function finirMission(
   const annonce = annonceDeRetour(terminee, agent.nom)
   // L'utilisateur a arrêté la mission : il le sait, le chef n'a pas à reprendre la main.
-  if (etat === 'interrompue') annoncerDansLeFil(mission.filOrigineId, annonce)
-  else soumettreAuFil(mission.filOrigineId, annonce)
+  if (etat === 'interrompue') {
+    annoncerDansLeFil(mission.filOrigineId, annonce)
+    const deja = arretsNonTransmis.get(mission.filOrigineId) ?? []
+    arretsNonTransmis.set(mission.filOrigineId, [...deja, annonce])
+  } else soumettreAuFil(mission.filOrigineId, annonce)
 }
@@ export function oublierFil(filId: string): void {
   retoursDepuis.delete(filId)
+  arretsNonTransmis.delete(filId)
   files.delete(filId)
 }
@@ function demarrerDansUnFilDirect(
   const pieces = noterMessageDeLUtilisateur(fil, texte, aRanger, reponses)
+  const arrets = arretsNonTransmis.get(fil.id) ?? []
+  arretsNonTransmis.delete(fil.id)
   lancerTour({
     filId: fil.id,
     agent,
     projet,
-    texte: texteAvecPieces(texte, piecesLisibles(fil.id, pieces)),
+    texte: avecArretsDeMission(arrets, texteAvecPieces(texte, piecesLisibles(fil.id, pieces))),
     mission: null,
```

`avecArretsDeMission` est une règle pure : un test dans `regles.test.ts` (aucun arrêt → texte
inchangé ; deux arrêts → dans l'ordre, avant le message).

## Vérifier

Cet audit n'a lancé ni votre code ni vos consignes : il n'a donc pas mesuré l'effet d'aucun
changement sur votre projet. Testez chaque changement avant de vous y fier.

- **Un constat à la fois**, au banc (`scripts/banc-equipe/`), contre la référence du poste,
  critère principal le coût par tâche réussie (règle du `CLAUDE.md`). Ordre proposé : N-3
  (texte seul), N-2, N-4, puis N-5.
- **Ajouter d'abord au banc la tâche que chaque changement vise** :
  - N-2 : une mission, puis une question de Damien dans le fil de la mission ; on doit voir
    l'agent poser une question si elle est utile ;
  - N-3 : un lot de deux missions ; compter les relances de tests par le chef ;
  - N-4 : une mission arrêtée, puis « reprends » ; le chef doit savoir qu'elle est arrêtée.
- **Comparer à réglages égaux** (mêmes modèles, mêmes efforts, même semaine). Un écart plus
  petit que celui entre deux passes de la référence ne prouve rien.
- **Mesurer plus que la réussite** : coût par tâche, tours, missions et sous-agents lancés, tours
  plafonnés.
- **Si un changement fait moins bien, lire les fils en échec avant de revenir en arrière.**
- **Coût** : de l'ordre de 5 $ par passe d'après `docs/decisions.md` (mesure des comptes
  rendus), soit une vingtaine de dollars pour une référence et trois variantes en une passe
  chacune, davantage si l'écart demande une seconde passe.
- **Refaire l'audit** à chaque nouveau modèle et à chaque changement de la mécanique.
