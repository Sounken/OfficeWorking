# OfficeWorking

Application de bureau (Windows) pour piloter une équipe d'agents Claude Code sur les projets
locaux du poste : projets, discussions avec chaque agent, salons entre agents, vue du bureau en
pixel art, tableau de bord. Projet personnel de Damien, destiné à être confié plus tard à un
stagiaire ou un alternant. Le reste à faire est dans `docs/reste-a-faire.md`.

## Commandes

| Action | Commande |
|---|---|
| Lancer l'application (rechargement automatique) | `npm run dev` |
| Vérifier les types | `npm run typecheck` |
| Tester | `npm test` |
| Linter | `npm run lint` |
| Construire | `npm run build` |

Pas de compte de test : l'application utilise la connexion Claude Code du poste.

## Architecture

Electron, monté avec electron-vite. Les dépendances vont dans un seul sens :
interface → passerelle → moteur.

- `src/shared/contrat.ts` : **le contrat** entre le moteur et l'interface (types, appels,
  événements). Le modifier d'abord, puis le code des deux côtés.
- `src/main` : le moteur (processus principal), un dossier par domaine.
  - `noyau` : stockage en fichiers JSON dans le dossier de l'utilisateur, diffusion des événements.
  - `seance` : un tour d'un agent, par le Claude Agent SDK. Seul endroit qui appelle le SDK.
  - `equipe`, `projets`, `fils`, `missions`, `salons`, `accords`, `connexions`,
    `tableau-de-bord`, `reglages`.
- `src/preload` : la passerelle. La fenêtre ne reçoit que les appels du contrat, sous
  `window.bureau`.
- `src/renderer` : l'interface. React, TypeScript strict, Tailwind, shadcn/ui. Thème de la
  clinique dans `src/renderer/src/styles/` (`jetons.css` est la source des couleurs).
- `equipe/` : l'équipe de départ, un fichier Markdown par agent, copiée au premier lancement.
- Tests : Vitest, à côté du code (`*.test.ts`), sur les règles seulement (accords, filtre de
  lecture SQL, tour de parole, déplacements du bureau, synthèse de consommation).

## Règles propres au projet

- **Un agent ne voit jamais un mot de passe.** Les connexions aux bases sont chiffrées par
  Windows (`safeStorage`) dans le dossier de l'utilisateur ; les agents passent par l'outil de
  lecture de l'application. Rien de tout cela ne va dans le dépôt ni dans l'environnement des
  agents.
- **Lecture seule sur les bases** : l'outil refuse tout ce qui n'est pas un `SELECT` unique. La
  vraie garantie reste les droits du compte SQL saisi.
- **Les règles du poste restent actives** : chaque séance de travail charge les réglages
  utilisateur de Claude Code (`CLAUDE.md`, hooks de `custom-agent`). L'application n'en copie
  aucune.
- **La fenêtre n'a ni Node ni `ipcRenderer`** : isolation du contexte, bac à sable, pas de
  contenu distant.

## Décisions de Damien (04/12/2026)

- Application de bureau, ce poste seulement. Équipe globale, affectée aux projets.
- Agents sans mémoire : un rôle et une manière de réagir fixes.
- Mode d'accord par défaut : tout part sans question, sauf trois familles qui demandent son
  accord, présentées par le chef d'équipe : **supprimer**, **toucher à une base de données**,
  **modifier une interface sans qu'il l'ait demandé**.
- Salons : le chef d'équipe modère, coupe ce qui dévie et va droit au but ; les agents peuvent
  s'interpeller avec `@Prénom` ; un nombre de tours limité rend la main à Damien.
- Bases : SQL Server, identifiant et mot de passe saisis dans l'application.
- Bureau en pixel art dessiné par le code d'abord ; un pack de sprites pourra le remplacer.
- Ambiance « The Office », mais décor et personnages originaux.
- Pas d'artifact web : les livrables restent dans le dépôt.
