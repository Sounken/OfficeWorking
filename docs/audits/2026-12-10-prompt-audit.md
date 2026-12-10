# Audit des consignes (`/claude-api prompt-audit`) — 10/12/2026

Deuxième passe, après celle du 09/12 (`2026-12-09-prompt-audit.md`). Elle ne repose pas les
décisions du 09/12 (`docs/decisions.md`) et ne répète pas les constats de l'audit de la mécanique
du 10/12 (`2026-12-10-harness-audit.md`). Rien n'est appliqué : le diff en fin de fichier est une
proposition.

## Hypothèses

- **Racine du projet** : la racine du dépôt (dossier de travail). Historique Git utilisé
  (Git 2.52, aucun lien symbolique, `.git` vérifié comme le guide le demande).
- **Périmètre** : tout ce qui parvient aux modèles comme texte dans le dépôt.
  - Lus en entier : `CLAUDE.md` ; les dix fiches `equipe/*.md` et
    `equipe/connaissances/clinique.md` ; `.claude/skills/verify/SKILL.md` ;
    `src/main/seance/consignes.ts`, `seance.ts`, `outils.ts`, `outils-integres.ts`,
    `contexte.ts` ; les descriptions d'outils (`equipe/outils-equipe.ts`, `canal/outils.ts`,
    `connexions/outil.ts`, `salons/moderation.ts`) ; `fils/regles.ts`.
  - Lus par extraits : les consignes de mission et de réponse (`fils/conduite.ts:112-119`),
    de l'invité d'un salon (`salons/salons.ts:210-223`), de la composition de l'équipe
    (`equipe/composition.ts:61-78`).
  - Cherchés par motifs seulement, pas lus en entier : `scripts/banc-equipe/` et
    `scripts/comparatif/` (consignes des tâches d'essai).
- **Non audités** :
  - `.claude/worktrees/` (`lot-7`, `saisie`, `ecrans`, `maj`) : copies de travail Git du même
    dépôt sur d'autres branches. Les fiches qu'elles contiennent n'ont pas été lues.
  - Les règles et les skills du poste (hors du dépôt) : ni lues ni citées. Les fiches disent
    qu'elles priment ; un conflit avec elles n'a donc pas pu être cherché.
  - `node_modules`, `out`, `dist`.
- **Modèles cibles** :
  - fiches en `model: opus` (Claude, Pam, Kevin, Tom, Dwight, Ryan, Oscar) : **Claude Opus 5.5** ;
  - fiches en `model: sonnet` (Jim, Léa, Kelly) : **Claude Sonnet 5.5** ;
  - ces alias sont résolus par Claude Code ; leur résolution n'a pas été vérifiée ;
  - `CLAUDE.md` et la skill `verify` : **Claude Fable 5.2**, le modèle qui a fait cet audit.
    `CLAUDE.md` est aussi lu par les agents de l'application quand ils travaillent sur ce dépôt.
- **Autre fournisseur** : aucun SDK d'un autre fournisseur dans `package.json` ni dans le code.
- .env files, credential files, private keys, and a coding agent's settings and MCP files are
  outside this audit, so a prompt or model ID kept in one may not have been checked.
  (Les fichiers `.env`, les fichiers d'identifiants, les clés privées, ainsi que les réglages et
  fichiers MCP d'un agent de code sont hors de cet audit : un prompt ou un identifiant de modèle
  qui s'y trouverait n'a donc peut-être pas été vérifié.)

## Synthèse

Les consignes sont en bon état : pas d'insistance, pas de mandat de délégation, des
vérifications nommées, aucun paramètre d'API périmé. Ce qui reste, ce sont des textes que le
projet a dépassés ou qui se contredisent entre eux. Les trois qui pèsent le plus :

1. **Le chef d'équipe reçoit encore la règle « opus pour tout agent qui écrit ou relit du
   code »** quand il crée ou modifie un agent, alors que les deux développeurs de l'équipe sont
   en Sonnet depuis le 07/12. Un agent de code créé par le chef partira donc en Opus, à
   l'inverse du choix en vigueur.
2. **Les outils qui changent l'équipe disent que l'utilisateur lit la fiche et donne son
   accord.** En mode `automatique`, le mode par défaut, l'appel repart sans que personne n'ait
   rien lu. Le chef croit donc à une relecture qui n'a pas eu lieu. C'est à Damien de dire si
   le texte est périmé ou si l'accord doit tenir dans tous les modes.
3. **Un agent en mission lit trois formes de compte rendu** dans le même prompt : celle de sa
   fiche, celle des règles de l'application (08/12) et celle des consignes de mission (04/12),
   qui ne nomment pas les mêmes rubriques.

| Groupe | Constats |
|---|---|
| 1 — Texte daté | 1 (signalement) |
| 2 — Fichiers de configuration, faits périmés, contradictions | 6 |
| 3 — Descriptions d'outils | 4 |
| 4 — Configuration des requêtes et architecture | 0 nouveau (voir l'audit de la mécanique du 10/12) |

This audit did not run your code or prompts, so it has not measured what any change does on your
project. Test each change before you rely on it.
(Cet audit n'a exécuté ni le code ni les consignes : il n'a donc pas mesuré l'effet d'un
changement sur le projet. Testez chaque changement avant de vous y fier.)

Étape suivante : aucun nouvel audit à lancer. Les changements contestés se mesurent au banc du
projet (`scripts/banc-equipe/`), comme `CLAUDE.md` le demande.

## Constats

### Confiance haute

**C1 — « opus pour tout agent qui écrit ou relit du code » : démenti par l'équipe**
- **Où** : `src/main/equipe/outils-equipe.ts:142`, `:211`, `:281` (04/12, `c0d4c64`).
- **Preuve** : « opus pour tout agent qui écrit ou relit du code ; sonnet sinon. » ; « Modèle :
  opus ou sonnet, rien d'autre ; opus pour tout agent qui écrit ou relit du code. »
- **Ce qui le contredit** : `equipe/jim.md:4` et `equipe/lea.md:4`, `model: sonnet` (07/12,
  `c586087`) ; `CLAUDE.md:187-190` (09/12) ; `docs/decisions.md:174-175` (« Sonnet pour ceux qui
  écrivent sur une mission cadrée, Opus pour ceux qui cadrent ou vérifient ») et `:19-20` (la
  règle « Opus pour écrire du code » vient d'un autre poste).
- **Motif** : groupe 2, instructions contradictoires ; groupe 3, consigne de choix glissée dans
  une description.
- **Pourquoi** : le texte le plus ancien dit l'inverse du choix le plus récent. Le chef
  l'applique tel quel à chaque création ou modification d'agent.
- **Action** : `rewrite`, l'ancien texte aligné sur le nouveau (hypothèse : le plus récent
  vaut). La règle n'est plus dite qu'une fois, dans la description du paramètre `modele`.

**C2 — La règle des sous-agents va aussi à l'agent qui n'a pas l'outil `Agent`**
- **Où** : `src/main/seance/consignes.ts:40` (09/12, `4c3e009`).
- **Preuve** : « Sous-agents (outil `Agent`) : chacun repart de zéro… N'en lance un que
  pour… », envoyé à tout agent en profil `travail`.
- **Ce qui le contredit** : un agent en lecture seule (Oscar) n'a pas `Agent`
  (`src/main/seance/outils-integres.ts:23`). Le même fichier applique déjà la règle inverse à
  l'outil des bases (`consignes.ts:32-33` : « un autre la lirait comme une invitation à chercher
  un outil qu'il n'a pas »), avec son test (`consignes.test.ts:87-93`).
- **Motif** : groupe 3, nom d'outil dans le prompt système qui renvoie à un outil absent.
- **Action** : `rewrite` : la ligne ne part qu'à l'agent qui a l'outil, avec un test.

### Confiance moyenne

**C3 — `CLAUDE.md` : « les consignes suivent le mode réglé, recomposées à chaque tour »**
- **Où** : `CLAUDE.md:159-161` (09/12, `7e02062`).
- **Ce qui le contredit** : `src/main/seance/seance.ts:247-250` : le texte recomposé n'atteint
  que les fils neufs ; un fil en cours garde la consigne de son premier tour, car son prompt
  système est figé (`snapshot`). Seul l'accord lui-même suit le mode tout de suite.
- **Motif** : groupe 2, fait périmé sur ce que fait la mécanique.
- **Pourquoi** : qui lit `CLAUDE.md` croit qu'un changement de mode change aussitôt ce que
  l'agent lit. Le titre du test `consignes.test.ts:72` (« rien n'est figé ») dit la même chose.
- **Action** : `rewrite` de la phrase. Le fond est le constat N-7 de l'audit de la mécanique.

**C4 — Trois formes de compte rendu dans le prompt d'une mission**
- **Où** : `src/main/fils/conduite.ts:115` (04/12, `c0d4c64`) contre
  `src/main/seance/consignes.ts:41` (08/12, `56af622`) ; s'y ajoute la section « Ton compte
  rendu » de chaque fiche.
- **Preuve** : « un compte rendu court, en quatre points : ce qui est fait ; ce qui est vérifié,
  et comment… ; ce qui reste ; ce que l'utilisateur doit décider » contre « 10 lignes au plus,
  rubriques… : Fait / Preuve (la commande lancée et les dernières lignes brutes de sa sortie) /
  Non vérifié / À décider ».
- **Motif** : groupe 2, deux passages d'un même prompt qui règlent le même point autrement.
- **Pourquoi** : les rubriques diffèrent (« ce qui reste » d'un côté, « Preuve » brute et « Non
  vérifié » de l'autre). L'agent doit les réconcilier, et le chef attend la forme du 08/12
  (`equipe/claude.md:24`).
- **Action** : `rewrite` du texte le plus ancien, qui renvoie à la règle de l'application. La
  ligne 114 dit déjà quoi faire de ce qui n'a pas pu être fait. `docs/prise-en-main.md:32`
  décrit l'ancienne forme : à aligner.

**C5 — Outils du canal : paramètres sans description**
- **Où** : `src/main/canal/outils.ts:56-78` (08/12, `d9e774c`).
- **Preuve** : `{ texte: z.string(), repondreA: z.string().optional() }`,
  `{ messageId: z.string(), emoji: z.string() }`. Rien ne dit que l'identifiant attendu est le
  premier mot de chaque ligne rendue par `canal_lire`, ni ce qui arrive au-delà de la limite.
- **Motif** : groupe 3, description d'une ligne et paramètres non décrits.
- **Pourquoi** : la description est le contrat de l'outil. Le refus au-delà de 200 caractères
  ou de deux lignes existe bien (`canal.ts:44-45`, `src/shared/regles-canal.ts`) : autant le
  dire. Le constat P5 du 09/12 (limite non appliquée) est réglé.
- **Action** : `add`. Le commentaire du fichier (« les descriptions restent d'une ligne : elles
  sont envoyées à chaque tour ») est un choix de coût : Damien peut refuser ce hunk.

**C6 — Fiche du chef : deux lignes jumelles sur le questionnaire, et un ordre non dit**
- **Où** : `equipe/claude.md:19`, `:20`, `:25`.
- **Preuve** : ligne 19 (« un seul questionnaire groupé et numéroté… chaque question propose ta
  recommandation ») et ligne 25 (« par l'outil `poser_questionnaire` : une question par décision,
  ta recommandation marquée, puis tu termines ton tour sans rien ajouter ») ont été ajoutées à
  26 secondes d'écart, par deux commits (`7468f35` et `f64f45a`, 08/12). Ligne 20 : « Tu avances
  sans attendre sur tout ce qui ne dépend pas de ses réponses. »
- **Motif** : groupe 2, même point réglé deux fois ; groupe 3, nom d'outil dans le prompt
  système (la fiche sert aussi en salon et en discussion, où l'outil n'existe pas).
- **Pourquoi** : « avance sans attendre » et « termine ton tour » ne tiennent ensemble que si
  le travail indépendant passe avant le questionnaire. Le texte ne le dit pas.
- **Action** : `rewrite` : une seule ligne sur le questionnaire, et l'ordre écrit. La
  description de l'outil porte déjà la mécanique (`outils-equipe.ts:405-407`).
- **Attention** : une fiche du chef déjà installée et modifiée ne change pas seule ; la nouvelle
  version est proposée dans la page Équipe.

### À trancher (`flag`, sans modification proposée)

**F1 — Les outils d'équipe annoncent un accord que le mode par défaut ne demande pas**
(confiance haute sur l'écart)
- **Où** : `src/main/equipe/outils-equipe.ts:209`, `:279`, `:326`, `:358` (04/12).
- **Preuve** : « à la demande de l'utilisateur, qui lit la fiche et donne son accord : l'appel
  attend sa réponse » ; « il le confirme alors lui-même avant le départ de la mission… Sinon,
  toute écriture dans un fichier d'interface demandera son accord ».
- **Ce qui le contredit** : `src/main/accords/mode.ts:10-11` et `accords.ts:22-23` (en mode
  `automatique`, l'action part sans demande) ; `CLAUDE.md:165` ; `docs/decisions.md:9-11`.
- **Pourquoi c'est un signalement** : le passage décrit un accord. Deux lectures sont
  possibles, et le choix revient à Damien :
  - le texte est périmé : l'écrire « quand le mode d'accord le demande, l'utilisateur lit la
    fiche et donne son accord ; l'appel attend alors sa réponse » ;
  - l'accord devait tenir dans tous les modes pour l'équipe (raison notée le 04/12,
    `docs/decisions.md:76-79` : un texte piégé ne doit pas pouvoir s'installer dans une fiche) :
    c'est alors le code qu'il faut changer, pas le texte. Un accord qui ne doit jamais sauter se
    garantit dans le code.
- La décision du 09/12 (« mode `automatique` par défaut, tel quel ») n'est pas remise en cause :
  le constat porte sur ce que le chef lit.

**F2 — Compte rendu du chef : deux limites dans le même prompt** (confiance moyenne)
- **Où** : `equipe/claude.md:39` (08/12, 16 h 23) contre `src/main/seance/consignes.ts:41`
  (08/12, 18 h 45), tous deux dans le prompt de travail du chef.
- **Preuve** : « Deux ou trois phrases… Pas de liste, pas de titre » contre « 10 lignes au plus,
  rubriques… Fait / Preuve / Non vérifié / À décider ».
- **À décider** : la forme en rubriques vaut-elle pour le chef quand il rend compte à Damien, ou
  seulement pour les agents qui rendent compte au chef ? Dans le second cas, le dire dans la
  règle (« Compte rendu d'une mission… »). Même question pour Dwight (`equipe/dwight.md:37`) et
  Ryan (`equipe/ryan.md:36`), dont le compte rendu par point tient mal en dix lignes.
- Les plafonds eux-mêmes ont été mesurés et gardés le 09/12 : ils ne sont pas remis en cause.

**F3 — Ryan : « corriger une faille sans l'accord de l'utilisateur »** (confiance moyenne)
- **Où** : `equipe/ryan.md:32` (07/12).
- **Pourquoi** : en mission, « personne ne te répond » (`conduite.ts:113`) et, en mode
  `automatique`, « tes actions partent sans demande d'accord ». Ryan ne peut donc pas obtenir
  cet accord, et rien ne dit si une mission du chef en tient lieu. Le chef, lui, prévoit des
  corrections de sécurité (`equipe/claude.md:24`).
- **À décider** : c'est une règle de sécurité, elle reste. Forme plus précise possible :
  « corriger une faille que la demande ne t'a pas confiée : tu la signales ».

**F4 — Skill de Dwight : nom à vérifier sur le poste** (confiance basse)
- **Où** : `equipe/dwight.md:10`, `anthropic-skills:dossier-documentaire-dev-csth`.
- **Pourquoi** : les skills vivent hors du dépôt, donc rien ne se vérifie ici. Dans la session
  qui a fait cet audit, cette skill est listée sous un autre préfixe
  (`dossier-documentaire-dev-csth:dossier-documentaire-dev-csth`). Si le nom ne correspond à
  rien, Dwight travaille sans elle, sans message. Les skills des autres fiches portent le nom
  que cette session leur connaît.

**F5 — Ryan : « un peu trop sûr de toi parfois »** (confiance basse)
- **Où** : `equipe/ryan.md:26`.
- **Pourquoi** : les modèles actuels suivent un trait de caractère à la lettre. Pour l'agent
  qui juge les failles, un excès d'assurance joué va contre le reste de sa fiche (« sans
  preuve, à vérifier »). Version sans le trait : « Curieux et précis : tu montres tes sources. »

### Vu et laissé en place

- **Plafonds des comptes rendus** (10 lignes ; deux ou trois phrases) : mesurés et gardés le
  09/12. Les plafonds des salons (120 et 150 mots) et du canal sont de la même famille et n'ont
  pas été mesurés ; ils ne sont pas reproposés.
- **Règles de délégation** (fiche du chef, `consignes.ts:40`, description de
  `confier_mission`) : ce sont des règles « quand ne pas déléguer », mesurées le 09/12. Les
  trois textes disent la même chose.
- **Vérifications** des fiches (« build vert », « capture », « une seule vérification par
  lot ») : chacune nomme son contrôle.
- **Contrôles de sécurité** : relecture par Ryan, avis de Dwight, refus nets, garde-fous,
  lecture seule d'Oscar. `equipe/connaissances/clinique.md` : du contexte, à garder.
- **Jim et Léa**, fiches proches : deux agents pour travailler en parallèle.
- **« Publication sans demande »** (`CLAUDE.md:210-211`) : décision notée dans
  `docs/decisions.md:185-187`.
- **Exemple unique du modérateur** (`moderation.ts:93`) : une paire « bonne question, mauvaise
  question » qui fixe la forme attendue.
- **`CLAUDE.md`** : tous les chemins cités existent, les six variables d'environnement sont
  dans le code, les scripts `npm` cités existent. **Skill `verify`** : paramètres de
  `lancer.ps1` et appels du contrat vérifiés.
- **Requêtes** : modèle par alias, effort par fiche, aucun `temperature`, `budget_tokens`,
  préremplissage ni `tool_choice`. La consommation est suivie par tour.
- **Déjà dans l'audit de la mécanique du 10/12**, non repris ici : texte entre deux outils
  rendu en blocs de réflexion (N-1), consignes de mission figées dans le prompt système (N-2),
  « Vérifie ce qui est annoncé » au retour de mission (N-3), message envoyé pendant le tour
  (N-6), mode d'accord figé dans un fil repris (N-7).

## Diff proposé (non appliqué)

Les hunks C1, C2, C4, C5 et C6 changent un prompt système ou une description d'outil. Un fil
déjà ouvert garde son prompt système (`snapshot`), mais reçoit les nouvelles descriptions
d'outils à sa reprise : mesurer sur des fils neufs. Aucun hunk n'a été compilé ni testé.

### Hunk C1 — `src/main/equipe/outils-equipe.ts`

```diff
 const MODELE = z
   .enum(MODELES_AGENT)
-  .describe('opus pour tout agent qui écrit ou relit du code ; sonnet sinon.')
+  .describe(
+    'sonnet pour un agent qui écrit sur une mission cadrée (code, rédaction) ; opus pour un agent qui cadre, vérifie ou conseille.'
+  )
@@ const creerAgent = tool(
       CONSEIL_CONSIGNES,
-      `Modèle : ${MODELES_AGENT.join(' ou ')}, rien d'autre ; opus pour tout agent qui écrit ou relit du code.`,
+      `Modèle : ${MODELES_AGENT.join(' ou ')}, rien d'autre.`,
@@ const modifierAgent = tool(
       CONSEIL_CONSIGNES,
-      `Modèle : ${MODELES_AGENT.join(' ou ')}, rien d'autre ; opus pour tout agent qui écrit ou relit du code.`
+      `Modèle : ${MODELES_AGENT.join(' ou ')}, rien d'autre.`
```

### Hunk C2 — `src/main/seance/outils-integres.ts`, `consignes.ts`, `consignes.test.ts`

```diff
--- src/main/seance/outils-integres.ts
+/** Qui peut lancer des sous-agents : la consigne qui en parle suit la même règle. */
+export function aLesSousAgents(agent: Agent): boolean {
+  return outilsDeTravailDe(agent).includes('Agent')
+}

--- src/main/seance/consignes.ts
-import { aLOutilDesBases } from './outils-integres'
+import { aLesSousAgents, aLOutilDesBases } from './outils-integres'
@@
+const CONSIGNE_SOUS_AGENTS =
+  "- Sous-agents (outil `Agent`) : chacun repart de zéro, relit et te rend un compte rendu que tu relis. N'en lance un que pour un travail important et indépendant (une recherche large sur beaucoup de fichiers, des pistes sans lien à mener en parallèle). Ce que tu finis toi-même en quelques actions, ou une vérification de ton propre travail, se fait dans ton tour. Un seul sous-agent pour un petit travail, avec tout le contexte du premier coup ; tu ne refais pas ce qu'il a fait.\n"
@@ function reglesDeTravail(agent: Agent, mode: ModeAccord): string {
 - Notes de suivi (Obsidian, coffre, fichier de documentation) : seulement pour un gros besoin ou un gros changement, jamais pour une petite tâche.
-- Sous-agents (outil \`Agent\`) : chacun repart de zéro, … tu ne refais pas ce qu'il a fait.
-- Compte rendu : 10 lignes au plus, …
+${aLesSousAgents(agent) ? CONSIGNE_SOUS_AGENTS : ''}- Compte rendu : 10 lignes au plus, …

--- src/main/seance/consignes.test.ts
+  it('ne parlent des sous-agents qu’à l’agent qui peut en lancer', () => {
+    expect(travail('automatique')).toContain('Sous-agents (outil `Agent`)')
+    const lecteur = { ...equipe[0], lectureSeule: true }
+    const texte = composerConsignes(lecteur, equipe, 'travail', null, [], 'automatique')
+    expect(texte).not.toContain('Sous-agents')
+    expect(texte).toContain('- Compte rendu')
+  })
```

### Hunk C3 — `CLAUDE.md:159-161`

```diff
-Le mode d'accord se règle dans l'application (`src/main/accords/mode.ts`). Les consignes des
-agents suivent le mode réglé (`consigneAccords`, `src/main/seance/consignes.ts`, recomposées à
-chaque tour).
+Le mode d'accord se règle dans l'application (`src/main/accords/mode.ts`). L'accord lui-même
+suit le mode réglé dès le tour suivant (hook et `arbitrer`, `src/main/seance/seance.ts`). Le
+texte que lit l'agent (`consigneAccords`, `src/main/seance/consignes.ts`) ne change que dans un
+fil neuf : un fil en cours garde la consigne de son premier tour, car son prompt système est
+figé (`snapshot`).
```

### Hunk C4 — `src/main/fils/conduite.ts:115` et `docs/prise-en-main.md:32`

```diff
--- src/main/fils/conduite.ts
-- Termine par un compte rendu court, en quatre points : ce qui est fait ; ce qui est vérifié, et comment (compilation, tests, capture, cas rejoué) ; ce qui reste ; ce que l'utilisateur doit décider.
+- Termine par ton compte rendu, dans la forme que donnent les règles de l'application.

--- docs/prise-en-main.md
-… puis rend un compte rendu court : ce qui est fait, ce qui est vérifié, ce qui reste, ce que vous devez décider. …
+… puis rend un compte rendu court : ce qui est fait, la preuve, ce qui n'est pas vérifié, ce que vous devez décider. …
```

Ce hunk se combine avec le hunk 1 de l'audit de la mécanique du 10/12, qui déplace ces
consignes dans le premier message de la mission : il ne touche que leur texte.

### Hunk C5 — `src/main/canal/outils.ts`

```diff
-import { MESSAGES_LUS_PAR_UN_AGENT } from '@shared/regles-canal'
+import { LIGNES_MAX, MESSAGES_LUS_PAR_UN_AGENT, TEXTE_MAX } from '@shared/regles-canal'

-// Outils du canal pour un agent en séance de travail. Les descriptions restent d'une ligne :
-// elles sont envoyées à chaque tour.
+// Outils du canal pour un agent en séance de travail. Les descriptions restent courtes (elles
+// sont envoyées à chaque tour), mais disent le contrat : limites, refus, identifiants.
+
+const ID_MESSAGE = 'Identifiant du message : le premier mot de sa ligne dans canal_lire.'
@@
         'canal_poster',
-        'Message de 1-2 lignes (200 caractères) au canal du projet. repondreA : id du message cité.',
-        { texte: z.string(), repondreA: z.string().optional() },
+        `Poste un message au canal du projet, lu par l'utilisateur et les collègues. Au-delà de ${LIGNES_MAX} lignes ou de ${TEXTE_MAX} caractères, l'appel est refusé avec la raison.`,
+        {
+          texte: z.string().describe(`Le message : ${LIGNES_MAX} lignes et ${TEXTE_MAX} caractères au plus.`),
+          repondreA: z.string().optional().describe(`Pour répondre à un message. ${ID_MESSAGE}`)
+        },
@@
         'canal_reagir',
         'Réagit par un emoji à un message du canal (2e appel : retire).',
-        { messageId: z.string(), emoji: z.string() },
+        { messageId: z.string().describe(ID_MESSAGE), emoji: z.string() },
@@
         'canal_lire',
-        `Les ${MESSAGES_LUS_PAR_UN_AGENT} derniers messages du canal.`,
+        `Les ${MESSAGES_LUS_PAR_UN_AGENT} derniers messages du canal, un par ligne : identifiant, auteur, texte, réactions.`,
```

### Hunk C6 — `equipe/claude.md:19-20` et `:25`

```diff
-- Les décisions à lui poser partent en un seul questionnaire groupé et numéroté, qu'il remplit et te renvoie ; chaque question propose ta recommandation.
-- Tu avances sans attendre sur tout ce qui ne dépend pas de ses réponses.
+- Tu avances d'abord sur tout ce qui ne dépend pas de ses réponses.
+- Les décisions à lui poser partent ensuite en un seul questionnaire groupé : une question par décision, ta recommandation marquée. Le questionnaire posé, tu termines ton tour.
@@
-- Tu poses tes décisions à l'utilisateur par l'outil `poser_questionnaire` : une question par décision, ta recommandation marquée, puis tu termines ton tour sans rien ajouter.
```

## Vérifier

- **Les constats de fait** (C1, C2, C3, F1) se vérifient dans le dépôt : relire les deux
  passages cités. Ils ne demandent pas de mesure.
- **Les constats de comportement** (C4, C5, C6) se mesurent au banc (`scripts/banc-equipe/`),
  un à la fois, contre la référence du poste. Un écart plus petit que celui de deux passes de
  la référence ne prouve rien.
- **Tâches à ajouter au banc avant de mesurer** : une demande qui mêle du travail indépendant
  et une décision à poser (C6) ; une mission dont on lit la forme du compte rendu (C4).
- **Textes cités ailleurs** : les fichiers `docs/banc-equipe/variantes/*.patch` reprennent en
  contexte la ligne 25 de la fiche du chef et la description de `confier_mission` ; après C6,
  ils ne s'appliqueront plus tels quels. Aucun test ne cite les textes modifiés ;
  `consignes.test.ts` reçoit un test de plus (hunk C2).
- **F4** : ouvrir une séance de Dwight et lui demander la liste de ses skills.
- **Refaire l'audit** à chaque nouveau modèle et à chaque changement des consignes.
