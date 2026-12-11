// Données fictives : les missions de l'équipe « Outils numériques » d'un établissement imaginaire.
// Chargées par chaque page avec <script src="donnees.js"></script> ; elles sont dans
// window.DONNEES_MISSIONS. Ne pas recopier ces données dans les pages.
window.DONNEES_MISSIONS = {
  "equipe": "Outils numériques",
  "miseAJour": "2026-12-09T17:30:00",
  "personnes": [
    {
      "id": "p1",
      "nom": "Camille Roussel",
      "role": "Cheffe de projet"
    },
    {
      "id": "p2",
      "nom": "Mehdi Benali",
      "role": "Administrateur systèmes"
    },
    {
      "id": "p3",
      "nom": "Sophie Lemaire",
      "role": "Développeuse"
    },
    {
      "id": "p4",
      "nom": "Thomas Girard",
      "role": "Technicien de proximité"
    },
    {
      "id": "p5",
      "nom": "Aurélie Fontaine",
      "role": "Analyste de données"
    },
    {
      "id": "p6",
      "nom": "Julien Marchetti",
      "role": "Administrateur réseau"
    },
    {
      "id": "p7",
      "nom": "Nadia Ferreira",
      "role": "Développeuse"
    },
    {
      "id": "p8",
      "nom": "Bastien Leroy",
      "role": "Technicien de proximité"
    }
  ],
  "missions": [
    {
      "id": "M-101",
      "titre": "Remplacer les imprimantes du deuxième étage",
      "description": "Six imprimantes arrivent en fin de garantie. Les nouvelles sont livrées ; il reste à les installer, à reprendre les files d’impression et à former les secrétariats.",
      "statut": "en-cours",
      "priorite": "normale",
      "responsable": "p4",
      "contributeurs": [
        "p8"
      ],
      "demandeur": "Services de soins",
      "creeLe": "2026-10-14",
      "echeance": "2026-12-18",
      "avancement": 60,
      "estimationJours": 3,
      "etiquettes": [
        "matériel",
        "impression"
      ],
      "blocage": null
    },
    {
      "id": "M-102",
      "titre": "Renouveler le certificat du portail des rendez-vous",
      "description": "Le certificat expirait le 24 novembre. Renouvelé et déployé le 18, vérifié sur les navigateurs du parc.",
      "statut": "terminee",
      "priorite": "critique",
      "responsable": "p2",
      "contributeurs": [],
      "demandeur": "Direction",
      "creeLe": "2026-11-02",
      "echeance": "2026-11-20",
      "avancement": 100,
      "estimationJours": 1,
      "etiquettes": [
        "sécurité",
        "web"
      ],
      "blocage": null
    },
    {
      "id": "M-103",
      "titre": "Inventaire des postes de l’accueil",
      "description": "Relever le numéro de série, la version du système et l’emplacement de chaque poste de l’accueil et des caisses.",
      "statut": "terminee",
      "priorite": "basse",
      "responsable": "p8",
      "contributeurs": [
        "p4"
      ],
      "demandeur": "Accueil",
      "creeLe": "2026-09-22",
      "echeance": "2026-10-31",
      "avancement": 100,
      "estimationJours": 2,
      "etiquettes": [
        "matériel"
      ],
      "blocage": null
    },
    {
      "id": "M-104",
      "titre": "Migration de la messagerie vers la nouvelle version",
      "description": "Bascule des boîtes par vagues de trente utilisateurs. Les vagues 1 et 2 sont faites ; la vague 3 commence après les congés.",
      "statut": "en-cours",
      "priorite": "haute",
      "responsable": "p2",
      "contributeurs": [
        "p6",
        "p1"
      ],
      "demandeur": "Direction",
      "creeLe": "2026-09-01",
      "echeance": "2027-01-29",
      "avancement": 35,
      "estimationJours": 15,
      "etiquettes": [
        "messagerie",
        "serveur"
      ],
      "blocage": null
    },
    {
      "id": "M-105",
      "titre": "Tableau de suivi des stocks de la pharmacie",
      "description": "Écran qui montre les ruptures prévues à sept jours et les produits proches de la péremption. En relecture par la pharmacienne référente.",
      "statut": "en-revue",
      "priorite": "haute",
      "responsable": "p5",
      "contributeurs": [
        "p3"
      ],
      "demandeur": "Pharmacie",
      "creeLe": "2026-10-05",
      "echeance": "2026-12-11",
      "avancement": 90,
      "estimationJours": 6,
      "etiquettes": [
        "données",
        "tableau de bord"
      ],
      "blocage": null
    },
    {
      "id": "M-106",
      "titre": "Câblage de la nouvelle salle de réunion",
      "description": "Quatre prises réseau, un point d’accès sans fil et l’écran mural. Attendre la fin des travaux de peinture.",
      "statut": "a-faire",
      "priorite": "normale",
      "responsable": "p6",
      "contributeurs": [
        "p4"
      ],
      "demandeur": "Services généraux",
      "creeLe": "2026-11-25",
      "echeance": "2027-01-15",
      "avancement": 0,
      "estimationJours": 2,
      "etiquettes": [
        "réseau",
        "travaux"
      ],
      "blocage": null
    },
    {
      "id": "M-107",
      "titre": "Corriger l’export des plannings en PDF",
      "description": "Les plannings de plus de quatre semaines sortent tronqués à l’impression. La mise en page doit passer en paysage au-delà de trois semaines.",
      "statut": "en-cours",
      "priorite": "haute",
      "responsable": "p7",
      "contributeurs": [],
      "demandeur": "Ressources humaines",
      "creeLe": "2026-11-28",
      "echeance": "2026-12-08",
      "avancement": 40,
      "estimationJours": 2,
      "etiquettes": [
        "développement",
        "planning"
      ],
      "blocage": null
    },
    {
      "id": "M-108",
      "titre": "Audit des comptes inactifs",
      "description": "Lister les comptes sans connexion depuis 90 jours, les faire valider par chaque responsable de service puis les désactiver.",
      "statut": "a-faire",
      "priorite": "haute",
      "responsable": "p2",
      "contributeurs": [
        "p1"
      ],
      "demandeur": "Direction",
      "creeLe": "2026-11-30",
      "echeance": "2026-12-15",
      "avancement": 0,
      "estimationJours": 3,
      "etiquettes": [
        "sécurité",
        "comptes"
      ],
      "blocage": null
    },
    {
      "id": "M-109",
      "titre": "Remplacer le commutateur du sous-sol",
      "description": "Le commutateur actuel perd des ports depuis septembre. Le remplacement demande une coupure d’une heure, à caler un dimanche matin.",
      "statut": "bloquee",
      "priorite": "critique",
      "responsable": "p6",
      "contributeurs": [
        "p2"
      ],
      "demandeur": "Services généraux",
      "creeLe": "2026-10-20",
      "echeance": "2026-11-27",
      "avancement": 20,
      "estimationJours": 2,
      "etiquettes": [
        "réseau",
        "matériel"
      ],
      "blocage": "Le matériel commandé n’est pas livré : le fournisseur annonce une rupture jusqu’à fin janvier."
    },
    {
      "id": "M-110",
      "titre": "Formulaire de demande de matériel",
      "description": "Formulaire en ligne qui remplace les demandes par courriel : choix dans un catalogue, validation par le cadre, suivi par le demandeur.",
      "statut": "terminee",
      "priorite": "normale",
      "responsable": "p3",
      "contributeurs": [
        "p7"
      ],
      "demandeur": "Services généraux",
      "creeLe": "2026-09-08",
      "echeance": "2026-10-15",
      "avancement": 100,
      "estimationJours": 5,
      "etiquettes": [
        "développement",
        "formulaire"
      ],
      "blocage": null
    },
    {
      "id": "M-111",
      "titre": "Rapprochement mensuel des factures fournisseurs",
      "description": "Requête qui rapproche les bons de commande et les factures reçues, et liste les écarts de plus de 50 euros.",
      "statut": "en-cours",
      "priorite": "normale",
      "responsable": "p5",
      "contributeurs": [],
      "demandeur": "Comptabilité",
      "creeLe": "2026-11-03",
      "echeance": "2026-12-12",
      "avancement": 70,
      "estimationJours": 4,
      "etiquettes": [
        "données",
        "comptabilité"
      ],
      "blocage": null
    },
    {
      "id": "M-112",
      "titre": "Mise à jour des postes vers la dernière version du système",
      "description": "Environ 180 postes à mettre à jour, service par service. Les postes des blocs et de la réanimation passent en dernier, avec l’accord des cadres.",
      "statut": "en-cours",
      "priorite": "haute",
      "responsable": "p8",
      "contributeurs": [
        "p4",
        "p2"
      ],
      "demandeur": "Tous services",
      "creeLe": "2026-08-25",
      "echeance": "2027-02-26",
      "avancement": 45,
      "estimationJours": 20,
      "etiquettes": [
        "matériel",
        "système"
      ],
      "blocage": null
    },
    {
      "id": "M-113",
      "titre": "Sauvegarde hors site des serveurs de fichiers",
      "description": "Copie chiffrée chaque nuit vers le second site. Le test de restauration complet est fait ; il reste à relire la procédure écrite.",
      "statut": "en-revue",
      "priorite": "critique",
      "responsable": "p2",
      "contributeurs": [
        "p6"
      ],
      "demandeur": "Direction",
      "creeLe": "2026-10-01",
      "echeance": "2026-12-09",
      "avancement": 95,
      "estimationJours": 8,
      "etiquettes": [
        "sauvegarde",
        "serveur"
      ],
      "blocage": null
    },
    {
      "id": "M-114",
      "titre": "Nouvelle charte des fonds d’écran",
      "description": "Diffuser les fonds d’écran de la nouvelle charte sur tous les postes, avec le numéro du support informatique en bas à droite.",
      "statut": "a-faire",
      "priorite": "basse",
      "responsable": "p7",
      "contributeurs": [],
      "demandeur": "Communication",
      "creeLe": "2026-12-01",
      "echeance": "2027-03-31",
      "avancement": 0,
      "estimationJours": 1,
      "etiquettes": [
        "communication"
      ],
      "blocage": null
    },
    {
      "id": "M-115",
      "titre": "Relance automatique des devis non signés",
      "description": "Envoyer une relance quinze jours après l’envoi d’un devis resté sans signature, avec un lien pour le signer en ligne.",
      "statut": "a-faire",
      "priorite": "normale",
      "responsable": "p3",
      "contributeurs": [
        "p5"
      ],
      "demandeur": "Accueil",
      "creeLe": "2026-11-18",
      "echeance": "2027-01-08",
      "avancement": 0,
      "estimationJours": 4,
      "etiquettes": [
        "développement",
        "courriel"
      ],
      "blocage": null
    },
    {
      "id": "M-116",
      "titre": "Étiquettes des prélèvements illisibles",
      "description": "Depuis le changement de rouleaux, les codes-barres des étiquettes ne passent plus au lecteur une fois sur cinq. Réglage de la densité d’impression en cours.",
      "statut": "en-cours",
      "priorite": "critique",
      "responsable": "p4",
      "contributeurs": [
        "p7"
      ],
      "demandeur": "Laboratoire",
      "creeLe": "2026-12-02",
      "echeance": "2026-12-05",
      "avancement": 50,
      "estimationJours": 1,
      "etiquettes": [
        "impression",
        "laboratoire"
      ],
      "blocage": null
    },
    {
      "id": "M-117",
      "titre": "Documentation du réseau sans fil",
      "description": "Plan des points d’accès, réseaux diffusés et procédure de redémarrage, rangés dans le coffre de documentation.",
      "statut": "terminee",
      "priorite": "basse",
      "responsable": "p6",
      "contributeurs": [],
      "demandeur": "Informatique",
      "creeLe": "2026-09-15",
      "echeance": "2026-11-06",
      "avancement": 100,
      "estimationJours": 2,
      "etiquettes": [
        "réseau",
        "documentation"
      ],
      "blocage": null
    },
    {
      "id": "M-118",
      "titre": "Accès des internes au dossier de soins",
      "description": "Créer les comptes des internes du semestre de novembre avec les droits de leur service, et prévoir leur fermeture automatique en fin de stage.",
      "statut": "en-revue",
      "priorite": "haute",
      "responsable": "p1",
      "contributeurs": [
        "p2"
      ],
      "demandeur": "Direction des soins",
      "creeLe": "2026-11-04",
      "echeance": "2026-12-14",
      "avancement": 85,
      "estimationJours": 3,
      "etiquettes": [
        "comptes",
        "habilitations"
      ],
      "blocage": null
    },
    {
      "id": "M-119",
      "titre": "Écran d’attente des consultations",
      "description": "Afficher dans la salle d’attente le numéro appelé et le temps d’attente moyen, sans aucun nom de patient.",
      "statut": "bloquee",
      "priorite": "normale",
      "responsable": "p3",
      "contributeurs": [
        "p8"
      ],
      "demandeur": "Consultations externes",
      "creeLe": "2026-10-12",
      "echeance": "2026-12-04",
      "avancement": 30,
      "estimationJours": 6,
      "etiquettes": [
        "développement",
        "affichage"
      ],
      "blocage": "En attente de la validation du texte d’accueil par la direction."
    },
    {
      "id": "M-120",
      "titre": "Purge des anciens partages réseau",
      "description": "Archiver puis retirer les partages sans écriture depuis deux ans, après accord des services propriétaires.",
      "statut": "a-faire",
      "priorite": "basse",
      "responsable": "p2",
      "contributeurs": [],
      "demandeur": "Informatique",
      "creeLe": "2026-11-10",
      "echeance": "2027-02-12",
      "avancement": 0,
      "estimationJours": 3,
      "etiquettes": [
        "serveur",
        "stockage"
      ],
      "blocage": null
    },
    {
      "id": "M-121",
      "titre": "Téléphones du service de nuit",
      "description": "Remplacer les quatre téléphones sans fil dont la batterie ne tenait plus une garde complète.",
      "statut": "terminee",
      "priorite": "haute",
      "responsable": "p8",
      "contributeurs": [],
      "demandeur": "Services de soins",
      "creeLe": "2026-11-12",
      "echeance": "2026-11-19",
      "avancement": 100,
      "estimationJours": 1,
      "etiquettes": [
        "téléphonie",
        "matériel"
      ],
      "blocage": null
    },
    {
      "id": "M-122",
      "titre": "Calcul automatique des heures supplémentaires",
      "description": "Calculer les heures supplémentaires à partir des plannings réalisés, avec les majorations de nuit et de jour férié.",
      "statut": "en-cours",
      "priorite": "haute",
      "responsable": "p7",
      "contributeurs": [
        "p5",
        "p1"
      ],
      "demandeur": "Ressources humaines",
      "creeLe": "2026-10-19",
      "echeance": "2027-01-22",
      "avancement": 25,
      "estimationJours": 10,
      "etiquettes": [
        "développement",
        "planning"
      ],
      "blocage": null
    },
    {
      "id": "M-123",
      "titre": "Revue des droits sur le dossier patient informatisé",
      "description": "Comparer les droits réels aux profils validés par service, et corriger les écarts avant le contrôle annuel.",
      "statut": "a-faire",
      "priorite": "critique",
      "responsable": "p1",
      "contributeurs": [
        "p2",
        "p5"
      ],
      "demandeur": "Direction",
      "creeLe": "2026-12-03",
      "echeance": "2026-12-17",
      "avancement": 0,
      "estimationJours": 5,
      "etiquettes": [
        "sécurité",
        "habilitations"
      ],
      "blocage": null
    },
    {
      "id": "M-124",
      "titre": "Écran du bureau des entrées trop lent",
      "description": "La recherche d’un dossier prenait huit secondes. Un index manquant a été ajouté : moins d’une seconde désormais.",
      "statut": "terminee",
      "priorite": "normale",
      "responsable": "p3",
      "contributeurs": [],
      "demandeur": "Accueil",
      "creeLe": "2026-10-27",
      "echeance": "2026-11-13",
      "avancement": 100,
      "estimationJours": 2,
      "etiquettes": [
        "développement",
        "performance"
      ],
      "blocage": null
    },
    {
      "id": "M-125",
      "titre": "Bornes de recharge des chariots informatiques",
      "description": "Installer une borne par étage pour recharger les chariots de soins équipés d’un portable.",
      "statut": "bloquee",
      "priorite": "basse",
      "responsable": "p4",
      "contributeurs": [],
      "demandeur": "Services de soins",
      "creeLe": "2026-10-30",
      "echeance": "2027-01-30",
      "avancement": 10,
      "estimationJours": 2,
      "etiquettes": [
        "matériel",
        "travaux"
      ],
      "blocage": "Les prises électriques prévues ne sont pas encore posées par les services techniques."
    },
    {
      "id": "M-126",
      "titre": "Statistiques d’activité du bloc pour le rapport annuel",
      "description": "Nombre d’interventions par spécialité et par mois, durée moyenne d’occupation des salles et taux de reprogrammation.",
      "statut": "en-cours",
      "priorite": "normale",
      "responsable": "p5",
      "contributeurs": [
        "p1"
      ],
      "demandeur": "Direction",
      "creeLe": "2026-11-16",
      "echeance": "2026-12-23",
      "avancement": 55,
      "estimationJours": 4,
      "etiquettes": [
        "données",
        "rapport"
      ],
      "blocage": null
    },
    {
      "id": "M-127",
      "titre": "Changer le mot de passe des comptes de service",
      "description": "Rotation annuelle des mots de passe des comptes techniques, consignée dans le coffre des secrets.",
      "statut": "terminee",
      "priorite": "critique",
      "responsable": "p2",
      "contributeurs": [
        "p6"
      ],
      "demandeur": "Informatique",
      "creeLe": "2026-10-06",
      "echeance": "2026-10-23",
      "avancement": 100,
      "estimationJours": 2,
      "etiquettes": [
        "sécurité",
        "comptes"
      ],
      "blocage": null
    },
    {
      "id": "M-128",
      "titre": "Visioconférence pour les réunions de pôle",
      "description": "Équiper les deux salles de pôle d’une caméra et d’un micro de table. Essai fait avec le pôle médecine ; retour attendu du pôle chirurgie.",
      "statut": "en-revue",
      "priorite": "normale",
      "responsable": "p6",
      "contributeurs": [
        "p8"
      ],
      "demandeur": "Direction",
      "creeLe": "2026-10-22",
      "echeance": "2026-12-10",
      "avancement": 80,
      "estimationJours": 3,
      "etiquettes": [
        "réseau",
        "téléphonie"
      ],
      "blocage": null
    },
    {
      "id": "M-129",
      "titre": "Alerte de fin de validité des contrats de maintenance",
      "description": "Prévenir le responsable du contrat soixante jours avant son échéance, puis trente jours avant.",
      "statut": "a-faire",
      "priorite": "normale",
      "responsable": "p7",
      "contributeurs": [],
      "demandeur": "Comptabilité",
      "creeLe": "2026-11-24",
      "echeance": "2027-01-29",
      "avancement": 0,
      "estimationJours": 3,
      "etiquettes": [
        "développement",
        "courriel"
      ],
      "blocage": null
    },
    {
      "id": "M-130",
      "titre": "Écrans de la salle de pause",
      "description": "Fixer les deux écrans et diffuser le menu du self et les informations internes.",
      "statut": "terminee",
      "priorite": "basse",
      "responsable": "p4",
      "contributeurs": [],
      "demandeur": "Services généraux",
      "creeLe": "2026-09-29",
      "echeance": "2026-10-09",
      "avancement": 100,
      "estimationJours": 1,
      "etiquettes": [
        "affichage",
        "matériel"
      ],
      "blocage": null
    },
    {
      "id": "M-131",
      "titre": "Remonter les erreurs du logiciel de facturation",
      "description": "Récupérer chaque matin les rejets de facturation de la veille et les classer par motif pour le service des admissions.",
      "statut": "bloquee",
      "priorite": "haute",
      "responsable": "p5",
      "contributeurs": [
        "p3"
      ],
      "demandeur": "Comptabilité",
      "creeLe": "2026-11-06",
      "echeance": "2026-11-30",
      "avancement": 40,
      "estimationJours": 4,
      "etiquettes": [
        "données",
        "comptabilité"
      ],
      "blocage": "L’éditeur n’a pas encore donné l’accès en lecture au journal des erreurs."
    },
    {
      "id": "M-132",
      "titre": "Changement des onduleurs de la salle serveurs",
      "description": "Les batteries ont cinq ans. Prévoir le remplacement à chaud, une baie après l’autre.",
      "statut": "a-faire",
      "priorite": "haute",
      "responsable": "p6",
      "contributeurs": [
        "p2"
      ],
      "demandeur": "Informatique",
      "creeLe": "2026-12-04",
      "echeance": "2027-01-08",
      "avancement": 0,
      "estimationJours": 2,
      "etiquettes": [
        "matériel",
        "serveur"
      ],
      "blocage": null
    },
    {
      "id": "M-133",
      "titre": "Mise en place du guichet unique du support",
      "description": "Un seul numéro et une seule adresse pour toutes les demandes, avec un suivi visible par le demandeur.",
      "statut": "en-cours",
      "priorite": "normale",
      "responsable": "p1",
      "contributeurs": [
        "p4",
        "p8"
      ],
      "demandeur": "Tous services",
      "creeLe": "2026-09-10",
      "echeance": "2026-12-31",
      "avancement": 65,
      "estimationJours": 12,
      "etiquettes": [
        "support",
        "organisation"
      ],
      "blocage": null
    },
    {
      "id": "M-134",
      "titre": "Corriger les accents dans les courriers aux patients",
      "description": "Les lettres générées remplaçaient les lettres accentuées par des points d’interrogation. Encodage corrigé dans le modèle.",
      "statut": "terminee",
      "priorite": "normale",
      "responsable": "p7",
      "contributeurs": [],
      "demandeur": "Secrétariats médicaux",
      "creeLe": "2026-11-17",
      "echeance": "2026-11-26",
      "avancement": 100,
      "estimationJours": 1,
      "etiquettes": [
        "développement",
        "courrier"
      ],
      "blocage": null
    },
    {
      "id": "M-135",
      "titre": "Nettoyage des listes de diffusion",
      "description": "Retirer les personnes parties et fusionner les listes en double, avec l’accord de chaque propriétaire de liste.",
      "statut": "a-faire",
      "priorite": "basse",
      "responsable": "p8",
      "contributeurs": [],
      "demandeur": "Communication",
      "creeLe": "2026-11-20",
      "echeance": "2027-02-27",
      "avancement": 0,
      "estimationJours": 2,
      "etiquettes": [
        "messagerie"
      ],
      "blocage": null
    },
    {
      "id": "M-136",
      "titre": "Tablettes pour la visite des chambres",
      "description": "Six tablettes configurées pour la saisie au lit du patient. Retour de l’essai de deux semaines en cours de lecture.",
      "statut": "en-revue",
      "priorite": "haute",
      "responsable": "p4",
      "contributeurs": [
        "p3",
        "p1"
      ],
      "demandeur": "Direction des soins",
      "creeLe": "2026-10-08",
      "echeance": "2026-12-16",
      "avancement": 90,
      "estimationJours": 5,
      "etiquettes": [
        "matériel",
        "mobilité"
      ],
      "blocage": null
    },
    {
      "id": "M-137",
      "titre": "Requête des séjours longs pour la commission",
      "description": "Liste mensuelle des séjours de plus de trente jours, par service, sans nom de patient.",
      "statut": "terminee",
      "priorite": "haute",
      "responsable": "p5",
      "contributeurs": [],
      "demandeur": "Direction médicale",
      "creeLe": "2026-10-26",
      "echeance": "2026-11-04",
      "avancement": 100,
      "estimationJours": 1,
      "etiquettes": [
        "données",
        "rapport"
      ],
      "blocage": null
    },
    {
      "id": "M-138",
      "titre": "Wifi des patients saturé le soir",
      "description": "Le débit chute entre 19 h et 22 h. Limiter le débit par appareil et ajouter un point d’accès au troisième étage.",
      "statut": "en-cours",
      "priorite": "haute",
      "responsable": "p6",
      "contributeurs": [],
      "demandeur": "Services de soins",
      "creeLe": "2026-11-26",
      "echeance": "2026-12-07",
      "avancement": 30,
      "estimationJours": 3,
      "etiquettes": [
        "réseau"
      ],
      "blocage": null
    },
    {
      "id": "M-139",
      "titre": "Archivage des dossiers papier numérisés",
      "description": "Classer les dossiers numérisés depuis 2019 dans l’archive électronique, avec leur durée de conservation.",
      "statut": "bloquee",
      "priorite": "normale",
      "responsable": "p1",
      "contributeurs": [
        "p5"
      ],
      "demandeur": "Archives",
      "creeLe": "2026-09-18",
      "echeance": "2026-12-01",
      "avancement": 15,
      "estimationJours": 10,
      "etiquettes": [
        "stockage",
        "archives"
      ],
      "blocage": "La durée de conservation à appliquer n’est pas encore arrêtée par le service juridique."
    },
    {
      "id": "M-140",
      "titre": "Clavier et souris sans fil du secrétariat",
      "description": "Remplacer les claviers et souris filaires des quatre postes du secrétariat de consultation.",
      "statut": "terminee",
      "priorite": "basse",
      "responsable": "p8",
      "contributeurs": [],
      "demandeur": "Secrétariats médicaux",
      "creeLe": "2026-11-23",
      "echeance": "2026-11-25",
      "avancement": 100,
      "estimationJours": 1,
      "etiquettes": [
        "matériel"
      ],
      "blocage": null
    },
    {
      "id": "M-141",
      "titre": "Synchronisation des annuaires",
      "description": "Alimenter l’annuaire des comptes à partir du logiciel des ressources humaines : arrivées, départs et changements de service.",
      "statut": "en-cours",
      "priorite": "normale",
      "responsable": "p2",
      "contributeurs": [
        "p7"
      ],
      "demandeur": "Informatique",
      "creeLe": "2026-11-09",
      "echeance": "2027-01-15",
      "avancement": 20,
      "estimationJours": 6,
      "etiquettes": [
        "comptes",
        "serveur"
      ],
      "blocage": null
    },
    {
      "id": "M-142",
      "titre": "Prise de rendez-vous en ligne pour la radiologie",
      "description": "Étendre le portail des rendez-vous aux examens de radiologie qui ne demandent pas de préparation.",
      "statut": "a-faire",
      "priorite": "haute",
      "responsable": "p3",
      "contributeurs": [
        "p7",
        "p1"
      ],
      "demandeur": "Imagerie",
      "creeLe": "2026-12-02",
      "echeance": "2027-03-15",
      "avancement": 0,
      "estimationJours": 15,
      "etiquettes": [
        "développement",
        "web"
      ],
      "blocage": null
    },
    {
      "id": "M-143",
      "titre": "Remplacer le scanner de l’accueil",
      "description": "Le scanner bourrait une page sur dix. Remplacé par un modèle à chargeur recto verso.",
      "statut": "terminee",
      "priorite": "normale",
      "responsable": "p4",
      "contributeurs": [],
      "demandeur": "Accueil",
      "creeLe": "2026-10-15",
      "echeance": "2026-10-28",
      "avancement": 100,
      "estimationJours": 1,
      "etiquettes": [
        "matériel",
        "numérisation"
      ],
      "blocage": null
    },
    {
      "id": "M-144",
      "titre": "Indicateurs du temps de réponse du support",
      "description": "Délai de première réponse et de résolution par catégorie de demande, mois par mois.",
      "statut": "en-revue",
      "priorite": "normale",
      "responsable": "p5",
      "contributeurs": [
        "p1"
      ],
      "demandeur": "Informatique",
      "creeLe": "2026-11-13",
      "echeance": "2026-12-12",
      "avancement": 85,
      "estimationJours": 2,
      "etiquettes": [
        "données",
        "support"
      ],
      "blocage": null
    },
    {
      "id": "M-145",
      "titre": "Plan de reprise après sinistre",
      "description": "Rédiger et tester le plan : ordre de redémarrage des serveurs, rôles de chacun et procédure en mode dégradé pour les services de soins.",
      "statut": "en-cours",
      "priorite": "critique",
      "responsable": "p1",
      "contributeurs": [
        "p2",
        "p6"
      ],
      "demandeur": "Direction",
      "creeLe": "2026-09-03",
      "echeance": "2026-12-30",
      "avancement": 50,
      "estimationJours": 20,
      "etiquettes": [
        "sauvegarde",
        "organisation"
      ],
      "blocage": null
    }
  ]
}
