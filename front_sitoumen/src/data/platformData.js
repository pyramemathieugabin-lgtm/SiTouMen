export const specialties = ["nature", "culture", "aventure", "ville", "parc national"];

export const interestOptions = ["nature", "culture", "aventure", "plage", "decouverte"];

export const languageOptions = ["Francais", "Anglais", "Malagasy"];

export const sampleGuides = [
  {
    id: "g1",
    nom: "Rakoto",
    prenom: "Jean",
    localisation: "Antananarivo",
    langues: ["Francais", "Anglais"],
    specialite: "culture",
    experience: 6,
    prix: 40,
    description: "Guide culturel specialise en histoire de la ville.",
    isValidated: true,
  },
  {
    id: "g2",
    nom: "Rasoanaivo",
    prenom: "Mina",
    localisation: "Nosy Be",
    langues: ["Francais", "Malagasy"],
    specialite: "nature",
    experience: 4,
    prix: 35,
    description: "Accompagnement randonnee et ecotourisme.",
    isValidated: true,
  },
  {
    id: "g3",
    nom: "Andry",
    prenom: "Paul",
    localisation: "Morondava",
    langues: ["Anglais", "Francais"],
    specialite: "aventure",
    experience: 8,
    prix: 55,
    description: "Excursions baobabs et circuits aventure.",
    isValidated: false,
  },
];

export const sampleRequests = [
  {
    id: "r1",
    touristeNom: "Alice Martin",
    guideId: "g1",
    dateVisite: "2026-03-20",
    message: "Visite culturelle sur une journee.",
    statut: "en_attente",
  },
  {
    id: "r2",
    touristeNom: "Noah Bernard",
    guideId: "g2",
    dateVisite: "2026-03-24",
    message: "Decouverte des parcs nationaux.",
    statut: "acceptee",
  },
];

export const sampleReports = [
  {
    id: "s1",
    cible: "Guide g3",
    motif: "Informations incompletes",
    statut: "a_traiter",
  },
];
