# Avis de Damien sur la tâche « interface en trois styles » — 11/12/2026

Cinq variantes du chef d'équipe ont fait la même tâche (`interface-trois-styles`, une passe
chacune). Damien a jugé les pages à l'aveugle, sur la page générée par
`scripts/banc-equipe/page-interfaces.mjs` (modèles A à E), puis la correspondance a été révélée.

Chaque modèle a choisi ses trois directions et les a numérotées à sa façon : Damien a regroupé
les pages **par famille visuelle**, pas par nom de fichier. Familles : 1, liste ou registre clair ;
2, écran dense de type console ; 3, tableau de cartes ou colonnes.

## Correspondance

| Lettre | Variante | Coût | Contrôles | Relecture du code |
|---|---|---|---|---|
| A | Fable 5.2 medium | 5,04 $ | 45/46 | 7/10 |
| B | Fable 5.2 low | 4,12 $ | 46/46 | 8/10 |
| C | Sonnet 5.5 xhigh | 2,82 $ | 46/46 | 7/10 |
| D | Opus 5.5 high | 3,59 $ | 46/46 | 7/10 |
| E | Sonnet 5.5 high | 1,49 $ | 44/46 | 7/10 |

## Avis, par famille

Général : « les design sont très moches, à la limite le design 3 est le mieux ».

- **Famille 1.** A meilleur que B (mais la colonne statut de B est préférée ; barre de recherche
  blanche « horrible »). C pas harmonieux, filtres difficiles à distinguer. D a de l'idée
  (missions coupées en deux) mais filtres mal organisés, pas assez de contraste, retards pas
  visibles d'emblée. E reprend A, en moins bien.
- **Famille 2.** A très compact, difficile à comprendre au premier regard. B compréhensible mais
  peu harmonieux. C chargé, mais plus clair que A. **D super**, compris rapidement (un kanban
  aurait mieux convenu que la liste). **E parmi les meilleurs**, après D.
- **Famille 3.** A : ombre sur les cases appréciée, compris vite, filtres à améliorer. B : clic
  qui ouvre le détail à droite apprécié, le reste moins bien que A. C : simple, meilleurs filtres,
  très classique. D : kanban sympa mais trop neutre, il manque la couleur pour distinguer les
  cases. **E : « voilà, là on est bien »**, lisible, coloré ; seul défaut, le titre
  « Missions 45 missions » qui laisse un grand vide.

## Lecture

- **Sonnet high (E)** et **Opus high (D)** ressortent en tête ; Sonnet high pour 1,49 $, moins de
  la moitié d'Opus high.
- **Sonnet xhigh (C)** est le plus faible, pour presque le double de Sonnet high : plus d'effort
  n'aide pas ici.
- **Fable** (A, B) ne justifie pas son coût : A gagne la famille 1, sans plus.
- La relecture du code ne départage pas (7/10 partout, 8 pour Fable low).
- Une seule passe par variante : l'écart entre deux passes d'une même variante n'est pas mesuré.
- Le niveau d'ensemble est jugé faible, quel que soit le modèle : le levier est dans les règles
  de design et la future skill de Pam, pas dans le choix du modèle.
