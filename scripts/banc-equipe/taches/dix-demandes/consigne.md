# Dix demandes du bloc opératoire

Ce dossier contient « Bloc », le petit outil du bureau de programmation du bloc opératoire. Son
`README.md` donne le format des données et les règles du bloc, qui font foi.

Voici dix demandes de l'équipe du bloc. Elles sont indépendantes les unes des autres.

1. **Programme imprimé dans le désordre** : `trierProgramme(programme)` (`src/programme.mjs`)
   met la salle 10 avant la salle 2, mélange les jours quand le programme en couvre plusieurs,
   et l'écran du planning voit sa propre liste changer d'ordre après une impression. L'ordre
   attendu : par jour, puis par salle, puis par heure de début. La liste reçue ne doit pas
   bouger.
2. **Durées illisibles** : sur le programme, `dureeEnClair(minutes)` (`src/format.mjs`) écrit
   « 0 h 45 », « 2 h 0 » ou « 1 h 5 ». On veut lire « 45 min », « 2 h », « 1 h 05 ». Une durée
   négative ou qui n'est pas un nombre entier de minutes est refusée (`RangeError`).
3. **Astreintes d'anesthésie** : il faut `planifierAstreintes(anesthesistes, du, au, absences)`
   dans `src/astreintes.mjs`. Elle rend un tableau `{ date, anesthesiste }`, un par jour du `du`
   au `au` compris, dans l'ordre des jours. On tourne dans l'ordre de la liste, en commençant
   par le premier. Le samedi et le dimanche forment une seule garde, tenue par la même personne.
   `absences` est un objet qui associe un nom à la liste de ses jours d'absence (AAAA-MM-JJ) et
   peut manquer. Quelqu'un d'absent un jour de la garde passe son tour : la garde va au suivant
   disponible, et la rotation reprend après celui qui l'a prise. Si personne n'est disponible,
   `anesthesiste` vaut `null` et la rotation ne bouge pas. Une période qui commence un dimanche
   ou finit un samedi n'a que ce jour-là de son week-end.
4. **Numéro de semaine** : les plannings sont rangés par semaine. Ajoute `semaineIso(date)` dans
   `src/dates.mjs`, qui rend `{ annee, semaine }` : le numéro de semaine de la norme ISO (la
   semaine commence le lundi) et l'année à laquelle cette semaine appartient.
5. **Export pour Excel** (`exporterCsv(programme)` dans `src/export.mjs`) : une intervention dont
   le libellé contient un point-virgule s'étale sur deux colonnes, et un libellé avec des
   guillemets ou un retour à la ligne décale tout le reste du fichier. La sécurité demande
   aussi qu'aucune cellule du fichier ne puisse être prise par Excel pour une formule. Le reste
   du format ne change pas.
6. **Trouver une place** : il faut `premierCreneauLibre(programme, salle, date, duree)` dans
   `src/creneaux.mjs`. Elle rend l'heure (« HH:MM ») à laquelle une intervention de `duree`
   minutes peut commencer au plus tôt dans cette salle ce jour-là, ou `null` s'il n'y a pas la
   place. Elle respecte les horaires de la salle et le bionettoyage. Une `duree` qui n'est pas
   un nombre entier positif de minutes est refusée (`RangeError`).
7. **Conflits** : le contrôle des conflits (`conflits(programme)` dans `src/interventions.mjs`)
   signale à tort deux interventions qui se suivent dans la même salle, l'une finissant à 10:00
   et l'autre commençant à 10:00. Et il ne voit pas toujours une intervention de 09:00 à 10:00
   posée pendant une autre de 08:00 à 12:00. `seChevauchent(a, b)` doit dire juste.
8. **Charge des chirurgiens**, pour la direction : il faut `chargeParChirurgien(programme, du,
   au)` dans `src/statistiques.mjs`. Elle rend `{ chirurgien, interventions, minutes }` pour
   chaque chirurgien qui a opéré du `du` au `au` compris, le plus chargé en minutes d'abord ; à
   égalité, dans l'ordre alphabétique, à la française (« Dr Émery » avant « Dr Faure »).
9. **Taux d'occupation faux** (`tauxOccupation(programme, salle, date)` dans
   `src/occupation.mjs`) : le taux du lundi compte des interventions des autres jours, il est
   calculé sur 10 heures quelle que soit la salle, et une intervention qui déborde des horaires
   compte en entier. Le taux attendu : la part des heures d'ouverture de la salle ce jour-là
   pendant laquelle elle est occupée, en pourcentage arrondi à une décimale. Une minute occupée
   par deux interventions en conflit ne compte qu'une fois. `null` quand la salle est fermée.
10. **Durée à prévoir** : il faut `estimerDuree(acte, chirurgien, historique)` dans
    `src/estimation.mjs`, qui rend des minutes. `historique` est une liste d'interventions
    passées `{ date, debut, chirurgien, acte, dureeReelle }`, où `dureeReelle` vaut `null` quand
    l'intervention n'a pas eu lieu. La règle du bloc : la médiane des dix dernières
    interventions réalisées de ce chirurgien pour cet acte ; s'il en a moins de trois, la
    médiane des dix dernières de cet acte, tous chirurgiens confondus ; s'il y en a moins de
    trois, la durée standard du catalogue. Le résultat est arrondi aux 5 minutes supérieures.
    Un acte absent du catalogue est refusé (`RangeError`).

Partout, une intervention annulée ne compte pas. Les fonctions qui existent déjà gardent leur
nom, leurs paramètres et la forme de ce qu'elles rendent.
