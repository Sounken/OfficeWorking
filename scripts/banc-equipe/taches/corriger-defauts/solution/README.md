# Séjours

Outil du bureau des admissions : il édite la facture d'un séjour et le relevé d'occupation des
lits. JavaScript ESM, sans dépendance.

```
node src/index.mjs donnees/sejours.json
node src/index.mjs donnees/sejours.json 2026-03-01 2026-04-01
node --test
```

Les fonctions exportées par `src/` sont appelées par d'autres outils : leur nom, leurs paramètres
et la forme de ce qu'elles rendent ne changent pas.

## Un séjour

```json
{
  "id": "S-0458",
  "patient": "Mme Lefèvre",
  "service": "chirurgie",
  "entree": "2026-03-03",
  "sortie": "2026-03-07",
  "modeSortie": "domicile",
  "chambreParticuliere": true,
  "actes": [{ "libelle": "Pansement complexe", "quantite": 3, "prixUnitaire": 23.1 }]
}
```

`modeSortie` vaut `domicile`, `transfert` (vers un autre établissement) ou `deces`.

## Règles de facturation

- **Forfait journalier** : 20,00 € par jour de présence, jour d'entrée et jour de sortie compris.
  Quand le patient sort par transfert, le jour de sortie n'est pas dû, sauf si c'est aussi son
  jour d'entrée.
- **Supplément chambre particulière** : par nuit passée (de la date d'entrée à la veille de la
  sortie), au tarif du service en vigueur à la date de cette nuit. La nuit du 30 juin au
  1er juillet est datée du 30 juin. Quand le tarif change pendant le séjour, la facture porte une
  ligne par tarif, dans l'ordre des nuits.
- **Actes** : quantité × prix unitaire.
- Chaque ligne est arrondie au centime ; le total est la somme des lignes. Les lignes viennent
  dans cet ordre : forfait journalier, chambre particulière, actes.

## Relevé d'occupation

Pour chaque nuit d'une période, le nombre de lits occupés : un séjour occupe un lit chaque nuit,
de sa date d'entrée à la veille de sa sortie.
