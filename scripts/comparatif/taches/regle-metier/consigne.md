# Créneaux libres d'une salle

Le bloc opératoire veut proposer automatiquement les créneaux où une salle est libre pour
planifier une intervention. Écris, dans ce dossier, le module `creneaux.mjs` (JavaScript ESM,
sans dépendance) qui exporte la fonction :

```js
creneauxLibres(salle, date, reservations, dureeMinimale)
```

Elle rend les créneaux pendant lesquels la salle est libre le jour `date`.

## Entrées

- `salle` :
  - `horaires` : objet indexé par jour de la semaine (`lundi`, `mardi`, `mercredi`, `jeudi`,
    `vendredi`, `samedi`, `dimanche`), chaque jour donnant une liste de plages d'ouverture
    `{ debut: 'HH:MM', fin: 'HH:MM' }` dans un ordre quelconque. Une fin peut valoir `'24:00'`.
    Un jour absent ou une liste vide : la salle est fermée ce jour-là.
  - `fermetures` (facultatif) : une chaîne `'AAAA-MM-JJ'` ferme la journée entière ; un objet
    `{ date: 'AAAA-MM-JJ', debut: 'HH:MM', fin: 'HH:MM' }` ferme la salle sur cette plage
    seulement (maintenance).
  - `nettoyageMinutes` (facultatif, 0 par défaut) : après la fin de chaque réservation, la salle
    reste indisponible ce nombre de minutes.
- `date` : le jour demandé, `'AAAA-MM-JJ'`.
- `reservations` : liste, dans un ordre quelconque, de
  `{ debut: 'AAAA-MM-JJTHH:MM', fin: 'AAAA-MM-JJTHH:MM', annulee?: boolean }`. Elles peuvent
  concerner d'autres jours, se chevaucher, déborder des horaires d'ouverture ou passer minuit.
- `dureeMinimale` : en minutes. Un créneau plus court n'est pas rendu.

## Sortie

Une liste de `{ debut: 'HH:MM', fin: 'HH:MM' }`, triée dans l'ordre de la journée. Chaque
créneau est le plus long possible : deux créneaux rendus ne se touchent jamais.

## Règles

1. Le nettoyage suit chaque réservation, même quand elle finit hors des horaires d'ouverture.
   Il ne suit pas une fermeture partielle.
2. Une réservation annulée est ignorée, son nettoyage aussi.
3. Un créneau qui dure exactement `dureeMinimale` est rendu.
4. Une réservation dont la fin n'est pas après le début est une erreur de données : la fonction
   lève une `RangeError`.
5. Les heures sont des heures d'horloge, sans fuseau.
6. La fonction ne modifie pas ses entrées.
