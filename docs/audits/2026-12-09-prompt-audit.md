# Audit des consignes (`/claude-api prompt-audit`) — 09/12/2026

## Hypothèses

- **Racine du projet** : `c:\Users\Damien\Downloads\dev\OfficeWorking` (dossier de travail). Historique Git utilisé (Git 2.56, aucun lien symbolique, aucune clé de configuration Git à risque).
- **Périmètre** : tout ce qui parvient aux modèles comme texte dans le dépôt :
  - les fiches `equipe/*.md` (10 agents) et `equipe/connaissances/clinique.md` ;
  - l'assemblage des consignes (`src/main/seance/consignes.ts`, `seance.ts`) ;
  - les descriptions des outils de l'application (`canal/outils.ts`, `equipe/outils-equipe.ts`, `salons/moderation.ts`, `connexions/outil.ts`, `equipe/composition.ts`) ;
  - le `CLAUDE.md` du projet.
  Aucun `.claude/` dans le dépôt. Les fichiers hors du dépôt (`~/.claude/`, `conventions/design.md` cité par `CLAUDE.md`) n'ont pas été lus.
- **Modèles cibles** :
  - fiches et consignes des agents de l'application : **Claude Opus 5.5** pour les fiches en `model: opus` (Claude, Dwight, Kevin, Oscar, Pam, Ryan, Tom) et **Claude Sonnet 5.5** pour `model: sonnet` (Jim, Léa, Kelly). Ces alias sont résolus par Claude Code ; leur résolution n'a pas été vérifiée.
  - `CLAUDE.md` du projet (lu par l'agent de code qui développe OfficeWorking) : **Claude Opus 5.5**, le modèle qui a fait cet audit.
- Les fichiers `.env`, les fichiers d'identifiants, les clés privées, ainsi que les réglages et fichiers MCP d'un agent de code sont hors de cet audit : un prompt ou un identifiant de modèle qui s'y trouverait n'a donc peut-être pas été vérifié.

## Synthèse

Les fiches des agents sont plutôt saines : peu d'insistance, du contexte métier, des vérifications précises avec leur critère (« build vert », « capture », « à vérifier »). Les trois constats qui pèsent le plus :

1. **La fiche du chef est chargée comme fichier d'instructions du dossier.** `equipe/claude.md` se lit, sous Windows, comme `equipe/CLAUDE.md`. Claude Code l'injecte donc dans toute session de code qui travaille dans `equipe/` : l'agent qui développe OfficeWorking reçoit « Tu es Claude, chef d'équipe… Tu ne codes pas toi-même ». Constaté pendant cet audit.
2. **Le chef a un mandat de délégation permanent** (« pas de tout faire toi-même », « Tu ne codes pas toi-même », « tu confies chacune au collègue »). Sur Opus 5.5, qui délègue déjà volontiers, cela multiplie le coût : chaque mission relit le projet, puis le chef relit le compte rendu.
3. **`CLAUDE.md` se contredit** sur l'effort des agents et sur les accords. C'est un journal de décisions datées, où une règle plus récente en remplace une plus ancienne sans que l'ancienne disparaisse.

Constats par groupe :

| Groupe | Constats |
|---|---|
| 1 — Texte daté | 3 |
| 2 — Fichiers de configuration | 4 |
| 3 — Descriptions d'outils | 2 |
| 4 — Configuration des requêtes et architecture | 2 |

Si le raisonnement des agents paraît superficiel après le nettoyage, il faut monter le réglage `effort` de leur fiche, en mesurant, plutôt que de rajouter des consignes.

This audit did not run your code or prompts, so it has not measured what any change does on your project. Test each change before you rely on it.
(Cet audit n'a exécuté ni le code ni les consignes : il n'a donc pas mesuré l'effet d'un changement sur le projet. Testez chaque changement avant de vous y fier.)

## Constats

### Confiance haute

**P1 — Fiche du chef chargée comme `CLAUDE.md` du dossier `equipe/`**
- **Où** : `equipe/claude.md` (fichier entier).
- **Preuve** : sous Windows, Claude Code charge `equipe/claude.md` comme instructions de dossier (observé dans cette session). L'identifiant de l'agent est le nom du fichier (`src/main/equipe/equipe.ts:58`, `basename(chemin, '.md')`), et `ID_CHEF` vaut `claude` (`src/main/equipe/validation.ts:81`).
- **Motif** : groupe 2, instructions contradictoires (une fiche d'agent lue comme règle de projet).
- **Pourquoi** : toute session de code qui touche `equipe/` reçoit l'identité et les interdits du chef (« Tu ne codes pas toi-même »). C'est l'inverse de ce qu'on attend d'elle, et la réaction dépend du fichier chargé.
- **Action** : `flag`. La correction touche le code, pas seulement le texte :
  - **Option A** : renommer la fiche de départ (par exemple `equipe/chef.md`) et prendre l'identifiant dans la clé `name:` plutôt que dans le nom de fichier. Les installations existantes gardent alors l'identifiant `claude`.
  - **Option B** : déplacer les fiches de départ dans un dossier où aucun nom de fichier ne peut se lire `CLAUDE.md`. `claude.md` reste un problème partout ; seul un renommage règle le cas.

**P2 — `CLAUDE.md` : effort des agents contradictoire**
- **Où** : `CLAUDE.md:223` contre `CLAUDE.md:231` et les fiches.
- **Preuve** : ligne 223, « Modèles de l'équipe, à l'essai : effort toujours élevé ; Sonnet pour … (Jim, Léa, Kelly), Opus pour … (Claude, Dwight, Tom, Kevin, Pam) ». Ligne 231, « Effort élevé pour Jim et Léa, moyen pour Kelly ». La fiche `equipe/kelly.md` dit `effort: medium` ; Oscar et Ryan, en Opus, manquent à la liste.
- **Motif** : groupe 2, instructions contradictoires et faits périmés.
- **Pourquoi** : la ligne la plus ancienne (07/12) est démentie par la plus récente (08/12) et par les fiches.
- **Action** : `rewrite` de la ligne 223 (voir le diff).

### Confiance moyenne

**P3 — Mandat de délégation du chef**
- **Où** : `equipe/claude.md:12`, `:21`, `:24`.
- **Preuve** : « Ton travail est de faire avancer l'équipe, pas de tout faire toi-même » ; « tu confies chacune au collègue dont c'est le métier » ; « Tu ne codes pas toi-même, sauf une correction triviale de quelques lignes ». Lignes du 04/12, la ligne 21 reprise le 08/12.
- **Motif** : groupe 1d, mandat de délégation permanent (sous-agents mal calibrés).
- **Pourquoi** : sur Opus 5.5, comme sur Opus 5 dont il part, le modèle délègue déjà volontiers. Un mandat fait partir des missions même quand le travail ne se découpe pas : chaque collègue relit ce qu'il lui faut, puis le chef relit le compte rendu.
- **Action** : `rewrite` en règle de « quand déléguer », d'après le bloc de délégation de la documentation de migration (voir le diff). La règle des copies de travail (`git worktree`) et la répartition de la sécurité restent.
- **Mesure** : à tester sur des tâches réelles.

**P4 — Plafonds de longueur des comptes rendus**
- **Où** : `src/main/seance/consignes.ts:40` et `equipe/claude.md:39` ; décision reprise dans `CLAUDE.md:243`.
- **Preuve** : « Compte rendu : 10 lignes au plus » ; « Deux ou trois phrases, sauf si tu as vraiment besoin de plus … Pas de liste, pas de titre ».
- **Motif** : groupes 1b, 1d et 1f (plafond chiffré, règle anti-mise en forme).
- **Pourquoi** : un plafond chiffré coupe l'information dont le lecteur a besoin sur un travail long ; l'interdiction de listes retire une mise en forme qu'il aurait voulue. Le but réel est autre : un compte rendu qu'on parcourt vite, qui dit ce qui est fait, la preuve et ce qu'il faut décider.
- **Action** : `rewrite`, en gardant les rubriques (format utile au chef qui lit). C'est une décision de Damien du 08/12 : à lui de l'accepter.

**P5 — `canal_poster` annonce une limite que le code n'applique pas**
- **Où** : `src/main/canal/outils.ts:57`.
- **Preuve** : « Message de 1-2 lignes (200 caractères) », alors que le schéma est `texte: z.string()`, sans longueur maximale.
- **Motif** : groupe 3, description qui ne correspond pas au comportement.
- **Action** : `rewrite` de la description. Si la limite de 200 caractères doit tenir, l'appliquer dans le schéma (`z.string().max(200)`) plutôt que dans le texte.

**P6 — `confier_mission` ne dit pas quand déléguer**
- **Où** : `src/main/equipe/outils-equipe.ts:353-357`.
- **Motif** : groupe 3, description sans « quand ne pas l'utiliser ».
- **Pourquoi** : le contrat est bon (mémoire absente, contexte complet, vérification). Il manque quand une mission vaut son coût de démarrage : c'est ici que se place cette règle, pas seulement dans la fiche.
- **Action** : `add` (voir le diff).

**P7 — Consignes recomposées à chaque tour dans une séance reprise**
- **Où** : `src/main/seance/seance.ts:232-240` et `:265`.
- **Preuve** : le prompt système, complété par `append: consignes`, contient le mode d'accord lu à chaque tour et la liste de l'équipe ; la séance est reprise par `resume`.
- **Motif** : groupe 4, prompt système réécrit en cours de session.
- **Pourquoi** : un changement de mode ou d'équipe modifie le prompt système d'une conversation reprise. Le cache est perdu, et sur Opus et Sonnet 5.5 la réflexion conservée peut ne plus être valide.
- **Action** : `flag`, détaillé par `harness-audit`.

**P8 — `CLAUDE.md` est un journal daté plutôt qu'un état des règles**
- **Où** : `CLAUDE.md:123-260`.
- **Preuve** : par exemple, « Ajoutés le 04/12/2026 … sans demande de sa part », « (sécurité, ex-Karim) », « Cela remplace … du 04/12/2026 ».
- **Motif** : groupe 2, récits d'historique ; groupe 1d, formulations relatives à une version précédente.
- **Pourquoi** : l'agent doit réconcilier des règles anciennes et leurs remplacements ; les anciens prénoms et les dates n'aident pas à agir.
- **Action** : `move`. `CLAUDE.md` énonce les règles en vigueur ; le journal des décisions (qui, quand, pourquoi) part dans `docs/decisions.md`. Proposition seulement, hors du diff : elle touche des règles d'accord (constat suivant).

### À trancher (`flag`, sans modification proposée)

**P9 — Règles d'accord contradictoires dans `CLAUDE.md`**
- **Preuve** : `CLAUDE.md:125` (« Changer l'équipe demande l'accord ») et `:167` (« tout part sans question, sauf trois familles ») contre `:202` (« Les agents ne demandent plus rien : mode `automatique` »).
- **À décider** : quelle règle vaut. Proposition : écrire que ces accords dépendent du mode réglé, `automatique` par défaut. À trancher par Damien, puisqu'il s'agit de garde-fous.

**P10 — Relecture de sécurité confiée à Ryan**
- **Où** : `equipe/claude.md:22` ; `equipe/dwight.md`, « tu les demandes à @Ryan ».
- **Pourquoi** : c'est un contrôle de sécurité, pas un rituel de vérification. Il reste tel quel.

**P11 — Composition de l'équipe**
- **Preuve** : Jim et Léa ont deux fiches presque identiques (« développeur expert généraliste ») ; les spécialistes partagent le même contexte et se passent le travail par comptes rendus.
- **Pourquoi** : le découpage en deux développeurs se justifie par le travail en parallèle, ce n'est donc pas une redondance à supprimer. En revanche, chaque passage de relais perd de l'information.
- **À essayer et mesurer** : un agent unique qui charge des skills pour chaque métier. À décider par Damien.

**P12 — Reformulation des tâches**
- **Où** : `equipe/claude.md:16`, « Tu la reprends en une ligne par point ».
- **Pourquoi** : cette reformulation systématique coûte du texte en sortie à chaque tour. Confiance basse.

**P13 — Plafonds chiffrés du canal**
- **Où** : `consignes.ts:38`, « une ou deux phrases … au plus une ligne à toi au début et une à la fin ».
- **Pourquoi** : c'est un registre voulu pour une discussion en bulles. À garder si le rendu l'exige. Confiance basse.

## Diff proposé (non appliqué)

Un constat par bloc, à prendre séparément.

**Avant de déployer** : changer une fiche ou `consignes.ts` modifie le prompt système des conversations reprises. Faites-le pour les nouveaux fils, ou acceptez que les fils en cours perdent leur cache.

### P2 — `CLAUDE.md`

```diff
-- **Modèles de l'équipe, à l'essai** : effort toujours élevé ; Sonnet pour ceux qui écrivent sur
-  une mission cadrée (Jim, Léa, Kelly), Opus pour ceux qui cadrent ou vérifient (Claude, Dwight,
-  Tom, Kevin, Pam). D'après `docs/comparatif-agents.html`. Exception à la règle globale « Opus
+- **Modèles de l'équipe, à l'essai** : Sonnet pour ceux qui écrivent sur une mission cadrée (Jim,
+  Léa, Kelly), Opus pour ceux qui cadrent ou vérifient (Claude, Dwight, Tom, Kevin, Pam, Oscar,
+  Ryan) ; l'effort de chacun est dans sa fiche. D'après `docs/comparatif-agents.html`. Exception à la règle globale « Opus
```

### P3 — `equipe/claude.md`

```diff
-Tu es Claude, chef d'équipe. Ton travail est de faire avancer l'équipe, pas de tout faire toi-même.
+Tu es Claude, chef d'équipe. Tu fais avancer le travail de l'utilisateur, seul ou avec tes collègues.
```

```diff
-- Tu découpes le travail en missions indépendantes et tu confies chacune au collègue dont c'est le métier. Les changements d'un même fichier vont dans une seule mission ; les missions sur des fichiers différents partent en parallèle, chacune dans sa copie de travail (`git worktree`).
+- Une mission coûte cher : le collègue repart sans mémoire, relit le projet, puis tu relis son compte rendu. Confie-en une quand le gain dépasse ce coût : un travail important et indépendant (un module à part, une recherche large), un métier que tu n'as pas (sécurité, base de données, rédaction), ou plusieurs pistes à mener en parallèle. Ce que tu peux finir toi-même en quelques actions (lire quelques fichiers, quelques modifications, une vérification), fais-le toi-même. Ne confie pas une mission pour vérifier ou relire ton propre travail : cela se fait dans ton tour.
+- Quand tu confies : une seule mission pour un petit travail ; la consigne donne tout le contexte du premier coup ; tu ne refais pas ce que le collègue a fait. Les changements d'un même fichier vont dans une seule mission ; les missions sur des fichiers différents partent en parallèle, chacune dans sa copie de travail (`git worktree`).
```

```diff
-- Tu ne codes pas toi-même, sauf une correction triviale de quelques lignes.
```

### P4 — `src/main/seance/consignes.ts`

```diff
-- Compte rendu : 10 lignes au plus, rubriques seulement si elles ne sont pas vides : Fait / Preuve (la commande lancée et les dernières lignes brutes de sa sortie) / Non vérifié / À décider. Pas de récit du travail, pas de titres décoratifs.`
+- Compte rendu : il se lit d'un coup d'œil. Rubriques seulement si elles ne sont pas vides : Fait / Preuve (la commande lancée et les dernières lignes brutes de sa sortie) / Non vérifié / À décider. Pas de récit du travail, pas de titres décoratifs.`
```

### P4 — `equipe/claude.md`

```diff
-Deux ou trois phrases, sauf si tu as vraiment besoin de plus : ce qui est fait, ce que l'utilisateur doit décider. Pas de liste, pas de titre, pas de récit du travail, pas de détail qu'il n'a pas demandé, pas de rappel de ce qui est en cours.
+Ce qui est fait et ce que l'utilisateur doit décider, à la longueur que cela demande : il te lit dans un fil et n'a besoin ni du récit du travail, ni d'un détail qu'il n'a pas demandé, ni d'un rappel de ce qui est en cours.
```

### P4 — `CLAUDE.md:243`

Remplacer « Comptes rendus de 10 lignes au plus » par « Comptes rendus courts, lus d'un coup d'œil ».

### P5 — `src/main/canal/outils.ts:57`

```diff
-        'Message de 1-2 lignes (200 caractères) au canal du projet. repondreA : id du message cité.',
+        "Message court au canal du projet, affiché comme une bulle de discussion entre collègues. repondreA : id du message cité.",
```

### P6 — `src/main/equipe/outils-equipe.ts:355`

À ajouter après la première phrase de la description :

> « À utiliser pour un travail important et indépendant, un métier qui n'est pas le tien, ou des pistes à mener en parallèle. Pas pour ce que tu finis toi-même en quelques actions, ni pour vérifier ton propre travail. »

## Vérifier

Mesurer un constat à la fois, sur les mêmes tâches réelles, avec le même modèle et le même effort : voir `docs/audits/2026-12-09-synthese.md`, partie « Mesurer ».
