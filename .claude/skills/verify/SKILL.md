---
name: verify
description: Vérifie un changement d'OfficeWorking dans l'application réelle, pas seulement par les tests - construit, lance l'application cachée sur des données d'essai, prend une capture d'un écran ou joue un scénario par `window.bureau`. À utiliser avant de commiter un changement qui touche l'interface, le contrat ou le moteur, et chaque fois qu'on demande de voir, lancer ou capturer l'application.
---

# Vérifier dans l'application réelle

Les tests couvrent les règles. Ils ne disent pas qu'un écran s'affiche ni qu'un appel du contrat
fait ce qu'il annonce dans l'application construite. Cette vérification le dit.

Depuis **PowerShell**, à la racine du dépôt (pas Git Bash : il transforme une route comme
`/bureau` en chemin Windows).

## D'abord, à peu de frais

```
npm run typecheck
npm test
npm run lint
```

## Voir un écran

```
powershell -File .claude\skills\verify\lancer.ps1 -Route /bureau -Capture <dossier temporaire>\ecran.png
```

Le script construit l'application, la lance cachée sur un dossier de données d'essai neuf, écrit
la capture après 4 secondes et ferme. Lis ensuite l'image avec `Read` : une capture qu'on n'a
pas regardée ne prouve rien.

Sur des données neuves, l'application montre l'écran du premier lancement. Pour voir un autre
écran, compose d'abord l'équipe par un scénario, ou réutilise le même dossier avec `-Donnees`.

## Rejouer un geste

Un scénario est un script joué dans la fenêtre. Il dispose de `window.bureau`, c'est-à-dire des
appels du contrat (`src/shared/contrat.ts`) et de rien d'autre. `console.log('SCENARIO_FIN')`
ferme l'application, après la capture si elle est demandée.

```js
;(async () => {
  const bureau = window.bureau
  if (await bureau.equipe.aComposer()) {
    const depart = await bureau.equipe.depart()
    await bureau.equipe.composer(depart.map((agent) => agent.id))
  }
  const equipe = await bureau.equipe.lister()
  console.log('VERIF ' + JSON.stringify({ agents: equipe.length }))
  console.log('SCENARIO_FIN')
})()
```

```
powershell -File .claude\skills\verify\lancer.ps1 -Scenario <dossier temporaire>\scenario.js -Capture <dossier temporaire>\ecran.png
```

Les lignes écrites par le scénario sortent dans la console : écris-y ce que tu veux constater
(`VERIF …`) et relis-les. Un scénario plus long que 60 secondes demande `-DelaiMax <secondes>`.

`scripts/banc-equipe/scenario-tache.mjs` est un exemple complet : importer un projet, ouvrir un
fil, envoyer une demande, attendre que l'équipe soit au repos.

## Ce qui consomme l'abonnement

Un scénario qui appelle `fils.envoyer` lance un vrai tour d'agent. N'en lance que si le
changement touche le déroulement d'un tour, sur un petit dossier de projet jetable, et dis dans
ton compte rendu combien de tours tu as lancés.

## Ce qu'on rapporte

La commande lancée, les dernières lignes de sa sortie, le chemin de la capture, et ce qui n'a
pas été vu (thème clair, clic réel, autre taille de fenêtre). Les données d'essai restent dans
le dossier temporaire, jamais dans les vraies données de l'application : le script refuse de
partir sans capture ni scénario, et l'application refuse l'un et l'autre sans dossier d'essai.
