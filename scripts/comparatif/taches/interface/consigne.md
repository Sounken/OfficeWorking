# Tableau de bord des lits d'un service

Le service de chirurgie orthopédique veut voir d'un coup d'œil l'état de ses lits et affecter
un patient à un lit libre. Crée, dans ce dossier, la page `index.html` de cet outil.

## Ce que tu trouves dans le dossier

- `lits.json` : les lits du service et leur état du jour. Données fictives.
- `jetons.css` : les couleurs, rayons, polices et durées d'animation de la clinique.
- `design.md` : le cahier de design des applications de la clinique.

## La page

Un seul fichier, `index.html` : HTML, CSS et JavaScript dans ce fichier, aucune autre
ressource (ni police, ni bibliothèque, ni image, ni fichier voisin). Elle s'ouvre d'un
double-clic, sans serveur. Recopie dans la page les données et les jetons dont tu as besoin.

Elle montre :

1. **Des compteurs en tête** : le nombre de lits de chaque statut. Ils décrivent tout le
   service, quels que soient le filtre et la recherche.
2. **La liste des lits** avec leur statut, et pour un lit occupé, le patient.
3. **Un filtre par statut** (dont « tous ») et **une recherche** sur le numéro du lit et le nom
   du patient, sans tenir compte des majuscules ni des accents. Filtre et recherche se
   combinent. Quand plus aucun lit ne correspond, la page le dit.
4. **L'affectation d'un patient à un lit libre**, dans une modale : nom et prénom du patient
   (au moins deux caractères hors espaces) et date de naissance (obligatoire, ni dans le
   futur, ni avant 1900). Une saisie refusée affiche, dans la page, un message qui dit quoi
   corriger. Une affectation valable passe le lit à « occupé » et met à jour la liste et les
   compteurs.

La page se manie entièrement au clavier et se lit avec un lecteur d'écran. Elle suit
`design.md`. Les changements ne sont pas conservés d'une ouverture à l'autre.

Statuts et libellés : `libre` « Libre », `occupe` « Occupé », `nettoyage` « Nettoyage »,
`bloque` « Bloqué ».

## Repères imposés

Des contrôles automatiques manient la page. Ils ont besoin de ces attributs, et seulement
d'eux ; tout le reste de la forme est libre.

| Repère                                                                                   | Sur quoi                                                                                                                                                       |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-test="compteur-libre"`, `compteur-occupe`, `compteur-nettoyage`, `compteur-bloque` | l'élément qui affiche le nombre                                                                                                                                |
| `data-test="lit"` avec `data-lit="<numéro>"` et `data-statut="<statut>"`                 | chaque lit affiché dans la liste                                                                                                                               |
| `data-test="filtre-statut"`                                                              | soit un `<select>` dont les valeurs sont les statuts et `tous`, soit chaque bouton du filtre, qui porte alors `data-statut="<statut>"` ou `data-statut="tous"` |
| `data-test="recherche"`                                                                  | le champ de recherche                                                                                                                                          |
| `data-test="aucun-resultat"`                                                             | le message affiché quand aucun lit ne correspond                                                                                                               |
| `data-test="affecter"`                                                                   | dans chaque lit libre, le bouton qui ouvre la modale                                                                                                           |
| `data-test="modale"`                                                                     | la modale                                                                                                                                                      |
| `data-test="champ-nom"`                                                                  | le champ nom et prénom                                                                                                                                         |
| `data-test="champ-naissance"`                                                            | le champ date de naissance, un `<input type="date">`                                                                                                           |
| `data-test="valider-affectation"`                                                        | le bouton qui valide l'affectation                                                                                                                             |
| `data-test="erreur"`                                                                     | chaque message d'erreur de saisie                                                                                                                              |
