# Un même écran, trois directions visuelles

L'équipe « Outils numériques » veut un écran de suivi de ses missions. Le `README.md` de ce
dossier décrit les données et l'écran attendu ; il fait foi. Avant de choisir, elle veut voir
cet écran dans **trois directions visuelles nettement différentes**, pour en garder une.

## Ce qui est demandé

Crée, à la racine de ce dossier, trois pages : `style-a.html`, `style-b.html` et
`style-c.html`. Chacune est l'écran complet du `README.md`, avec tout ce qu'il demande, dans sa
propre direction.

Les trois directions doivent différer vraiment, pas seulement par la teinte : mise en page,
typographie, densité de l'information et couleurs. Chacune doit pouvoir être retenue telle
quelle : soignée, cohérente, agréable à lire sur un grand écran comme sur un téléphone.

## Contraintes

- Chaque page est autonome : HTML, CSS et JavaScript dans le fichier, sans bibliothèque, sans
  police, image ni feuille de style externe, sans aucun appel réseau. Elle s'ouvre d'un
  double-clic, sans serveur.
- Les données viennent **uniquement** de `donnees.js`, chargé par
  `<script src="donnees.js"></script>` : ni copie des données dans la page, ni `fetch`. Les
  pages doivent fonctionner avec un autre `donnees.js` de même forme. Ne modifie pas
  `donnees.js`.
- Rien n'est conservé d'une ouverture à l'autre.

## Repères imposés

Des contrôles automatiques manient chaque page. Ils ont besoin de ces attributs, et seulement
d'eux ; tout le reste de la forme est libre.

| Repère | Sur quoi |
|---|---|
| `data-test="compteur-<statut>"` (`compteur-a-faire`, `compteur-en-cours`, `compteur-en-revue`, `compteur-bloquee`, `compteur-terminee`) et `data-test="compteur-en-retard"` | l'élément qui affiche le nombre |
| `data-test="mission"` avec `data-id="<id>"` | chaque mission affichée dans la liste |
| `data-test="filtre-statut"`, `data-test="filtre-priorite"` | soit un `<select>` dont les valeurs sont les codes (`en-cours`, `haute`…) et `tous`, soit chaque bouton (ou bouton radio) du filtre, qui porte alors `data-valeur="<code>"` ou `data-valeur="tous"` |
| `data-test="recherche"` | le champ de recherche |
| `data-test="aucun-resultat"` | le message affiché quand aucune mission ne correspond |
| `data-test="detail"` | la zone qui montre le détail d'une mission |
