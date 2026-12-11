// Données fictives d'une patiente : aucune personne réelle. La page les lit d'ici ; « aujourdhui »
// fixe la date du jour, pour que la page affiche toujours le même moment du parcours.

export type EtatEtape = 'faite' | 'en-cours' | 'a-venir'
export type TypeEtape =
  'consultation' | 'examen' | 'cours' | 'hospitalisation' | 'reeducation' | 'controle'

export interface Etape {
  id: string
  titre: string
  type: TypeEtape
  etat: EtatEtape
  date: string
  lieu: string
  avec?: string
  resume: string
  consignes?: string[]
}

export interface Cours {
  id: string
  titre: string
  format: 'video' | 'atelier' | 'lecture'
  dureeMinutes: number
  theme: string
  description: string
  recommande: boolean
  progression: number
  date?: string
}

export interface Tache {
  id: string
  libelle: string
  avant: string
  faite: boolean
}

export interface Document {
  id: string
  titre: string
  date: string
  categorie: 'compte-rendu' | 'ordonnance' | 'resultat' | 'administratif'
  nouveau: boolean
}

export interface Message {
  id: string
  de: string
  date: string
  extrait: string
  lu: boolean
}

export const donnees = {
  aujourdhui: '2026-12-11T09:30:00',
  etablissement: 'Clinique des Tilleuls',
  patient: {
    prenom: 'Claire',
    nom: 'Morvan',
    naissance: '1972-04-18',
    numeroDossier: 'TL-2026-04817',
    telephone: '06 12 34 56 78',
    email: 'claire.morvan@exemple.fr',
    adresse: '14 rue des Glycines, 44300 Nantes',
    medecinTraitant: 'Dr Hélène Garnier',
    personneDeConfiance: 'Paul Morvan (époux), 06 98 76 54 32',
    allergies: ['Pénicilline'],
    groupeSanguin: 'A+',
    mutuelle: 'Mutuelle Atlantique, contrat 88 412'
  },
  parcours: {
    titre: 'Prothèse totale du genou droit',
    chirurgien: 'Dr Antoine Lemaire',
    service: 'Orthopédie',
    dateIntervention: '2027-01-12',
    etapes: [
      {
        id: 'e1',
        titre: 'Consultation de chirurgie',
        type: 'consultation',
        etat: 'faite',
        date: '2026-10-14T10:00:00',
        lieu: 'Consultations, bâtiment A, 1er étage',
        avec: 'Dr Antoine Lemaire',
        resume:
          "Indication de prothèse totale du genou droit posée. Décision partagée, date d'intervention fixée."
      },
      {
        id: 'e2',
        titre: 'Bilan pré-opératoire',
        type: 'examen',
        etat: 'faite',
        date: '2026-11-11T08:00:00',
        lieu: 'Laboratoire et imagerie, bâtiment B',
        resume:
          'Prise de sang, électrocardiogramme et radiographies des deux genoux. Résultats normaux.'
      },
      {
        id: 'e3',
        titre: "Consultation d'anesthésie",
        type: 'consultation',
        etat: 'faite',
        date: '2026-11-26T14:30:00',
        lieu: 'Consultations, bâtiment A, rez-de-chaussée',
        avec: 'Dr Sophie Kervella',
        resume:
          'Anesthésie rachidienne prévue avec bloc du nerf fémoral. Arrêt de l’ibuprofène 5 jours avant.'
      },
      {
        id: 'e4',
        titre: 'École du genou',
        type: 'cours',
        etat: 'en-cours',
        date: '2026-12-17T09:30:00',
        lieu: 'Salle Loire, plateau de rééducation',
        avec: 'Équipe de kinésithérapie',
        resume:
          'Atelier collectif : déroulé du séjour, premiers exercices, aides techniques et retour à domicile.',
        consignes: ['Venir en tenue souple', 'Apporter ses cannes anglaises si vous en avez']
      },
      {
        id: 'e5',
        titre: 'Hospitalisation et intervention',
        type: 'hospitalisation',
        etat: 'a-venir',
        date: '2027-01-12T07:00:00',
        lieu: 'Accueil des hospitalisations, bâtiment A',
        avec: 'Dr Antoine Lemaire',
        resume: 'Entrée le matin même. Séjour prévu de 3 nuits.',
        consignes: [
          'À jeun à partir de minuit (eau claire autorisée jusqu’à 5 h)',
          'Douche à la Bétadine la veille au soir et le matin',
          'Apporter les radiographies et la carte Vitale'
        ]
      },
      {
        id: 'e6',
        titre: 'Rééducation',
        type: 'reeducation',
        etat: 'a-venir',
        date: '2027-01-16T10:00:00',
        lieu: 'Cabinet de kinésithérapie de votre choix',
        resume: 'Trois séances par semaine pendant six semaines, prescrites à la sortie.'
      },
      {
        id: 'e7',
        titre: 'Consultation de contrôle',
        type: 'controle',
        etat: 'a-venir',
        date: '2027-02-23T11:15:00',
        lieu: 'Consultations, bâtiment A, 1er étage',
        avec: 'Dr Antoine Lemaire',
        resume:
          'Radiographie de contrôle et bilan de la mobilité, six semaines après l’intervention.'
      }
    ] satisfies Etape[]
  },
  aFaire: [
    {
      id: 't1',
      libelle: 'Remplir le questionnaire de préadmission',
      avant: '2026-12-20',
      faite: false
    },
    { id: 't2', libelle: 'Signer le consentement éclairé', avant: '2027-01-05', faite: false },
    { id: 't3', libelle: 'Réserver la chambre particulière', avant: '2026-12-31', faite: true },
    { id: 't4', libelle: 'Louer un rehausseur de toilettes', avant: '2027-01-10', faite: false }
  ] satisfies Tache[],
  cours: [
    {
      id: 'c1',
      titre: 'Préparer son genou avant l’opération',
      format: 'video',
      dureeMinutes: 12,
      theme: 'Exercices',
      description: 'Six exercices simples pour renforcer la cuisse et arriver en forme au bloc.',
      recommande: true,
      progression: 60
    },
    {
      id: 'c2',
      titre: 'École du genou',
      format: 'atelier',
      dureeMinutes: 120,
      theme: 'Séjour',
      description: 'Rencontre avec les kinésithérapeutes et d’autres patients opérés du genou.',
      recommande: true,
      progression: 0,
      date: '2026-12-17T09:30:00'
    },
    {
      id: 'c3',
      titre: 'Gérer la douleur après l’opération',
      format: 'lecture',
      dureeMinutes: 8,
      theme: 'Douleur',
      description: 'Les traitements, la glace, le repos : ce qui soulage et quand alerter.',
      recommande: true,
      progression: 0
    },
    {
      id: 'c4',
      titre: 'Aménager son domicile',
      format: 'video',
      dureeMinutes: 9,
      theme: 'Retour à la maison',
      description:
        'Tapis, escaliers, douche : les gestes et les équipements qui évitent les chutes.',
      recommande: false,
      progression: 100
    },
    {
      id: 'c5',
      titre: 'Bien manger pour cicatriser',
      format: 'lecture',
      dureeMinutes: 6,
      theme: 'Nutrition',
      description:
        'Protéines, hydratation et vitamines dans les semaines autour de l’intervention.',
      recommande: false,
      progression: 0
    }
  ] satisfies Cours[],
  documents: [
    {
      id: 'd1',
      titre: 'Compte rendu de consultation d’anesthésie',
      date: '2026-11-26',
      categorie: 'compte-rendu',
      nouveau: true
    },
    {
      id: 'd2',
      titre: 'Résultats du bilan sanguin',
      date: '2026-11-12',
      categorie: 'resultat',
      nouveau: false
    },
    {
      id: 'd3',
      titre: 'Ordonnance de cannes anglaises',
      date: '2026-11-26',
      categorie: 'ordonnance',
      nouveau: true
    },
    {
      id: 'd4',
      titre: 'Devis de la chambre particulière',
      date: '2026-10-20',
      categorie: 'administratif',
      nouveau: false
    }
  ] satisfies Document[],
  messages: [
    {
      id: 'm1',
      de: 'Secrétariat d’orthopédie',
      date: '2026-12-09T16:42:00',
      extrait:
        'Votre place à l’école du genou du 17 décembre est confirmée. Pensez à venir 10 minutes en avance.',
      lu: false
    },
    {
      id: 'm2',
      de: 'Dr Sophie Kervella',
      date: '2026-11-27T09:05:00',
      extrait:
        'Comme convenu, arrêtez l’ibuprofène le 7 janvier au plus tard. Le paracétamol reste possible.',
      lu: true
    }
  ] satisfies Message[]
}
