# Bloc

Outil du bureau de programmation du bloc opératoire : il imprime le programme du jour, signale
les conflits, calcule l'occupation des salles et exporte le programme pour Excel. JavaScript
ESM, sans dépendance.

```
node src/index.mjs donnees/programme.json 2026-03-02
node src/index.mjs donnees/programme.json 2026-03-02 --csv
node --test
```

Les fonctions exportées par `src/` sont appelées par d'autres outils : leur nom, leurs paramètres
et la forme de ce qu'elles rendent ne changent pas.

## Une intervention

```json
{
  "id": "I-2031",
  "date": "2026-03-02",
  "salle": "Salle 2",
  "debut": "08:00",
  "fin": "09:30",
  "chirurgien": "Dr Martin",
  "acte": "Cholécystectomie",
  "libelle": "Cholécystectomie sous cœlioscopie",
  "annulee": false
}
```

`acte` est une entrée du catalogue (`src/catalogue.mjs`) ; `libelle` est le texte libre saisi
par la secrétaire. Une intervention `annulee` reste dans le fichier mais ne compte nulle part.
Dates au format AAAA-MM-JJ, heures au format HH:MM. La fin est exclue : une intervention de
08:00 à 09:30 libère la salle à 09:30.

## Règles du bloc

- **Horaires des salles** : dans `src/salles.mjs`, par jour de la semaine. Une salle n'accueille
  aucune intervention en dehors de ses horaires.
- **Bionettoyage** : entre deux interventions dans la même salle, 15 minutes de nettoyage ; la
  suivante commence au plus tôt 15 minutes après la fin de la précédente. Il n'en faut pas avant
  la première intervention de la journée, ni après la dernière avant la fermeture.
- **Conflit** : deux interventions maintenues qui occupent au même moment la même salle, ou le
  même chirurgien. Le bionettoyage n'entre pas dans ce contrôle.
