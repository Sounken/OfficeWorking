# Cahier de design des applications de la clinique

Des outils de travail utilisés toute la journée : tableaux de bord, listes, plannings. La
structure suit la fonction, le rendu est actuel et sobre. Les valeurs sont dans `jetons.css`.

## Socle

- **Interface grise** : fond de page gris très clair, cartes blanches à bordure fine, d'une
  teinte à peine plus foncée que la carte. Pas d'ombre, sauf pour ce qui flotte (modale).
- **Coins de 12 px** pour les cartes et la modale, 8 px pour les boutons et les champs.
- **La couleur est rare et porte un sens** : un statut, l'élément choisi, l'action principale.
  Tout le reste est en noir et en gris. Le vert de la clinique (`--vert`) pour ce qui se lit
  ou se clique ; le vert anis (`--anis`) jamais pour un texte ni un bouton.
- **Statuts en pastille pastel** : fond teinté, point de couleur et libellé. La couleur seule
  ne porte jamais le sens. Jamais d'aplat vif.
- **Hiérarchie par la taille et le gris** : libellé petit et gris, valeur grande en
  semi-gras, unité plus petite à côté.
- **Un seul bouton plein par écran.** Les autres en contour ou en texte.
- Pas de mode sombre. Pas de bordure gauche colorée pour habiller un bloc.

## Mise en page

- Les compteurs en tête, puis la liste de travail. L'essentiel tient sans défiler à
  1440 × 900 ; une longue liste défile dans son propre bloc, son en-tête reste visible.
- Tout texte utile se sélectionne et se copie.

## Mouvement

Chaque changement d'état est animé, avec soin et discrétion :

- modale : fondu et légère mise à l'échelle depuis 0,96, en moins de 250 ms ;
- lignes ou cartes qui arrivent : en cascade, 70 ms d'écart, 320 ms ;
- une seule courbe, `--courbe-sortie`.

Une animation ne retarde jamais une action. Avec `prefers-reduced-motion`, ne garder que le
fondu.

## Messages

Un message d'erreur dit exactement ce qui ne va pas, en une phrase, en nommant le champ tel
que l'utilisateur le voit.
