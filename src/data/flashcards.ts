import type { Flashcard } from '../types';

export const FLASHCARDS: Flashcard[] = [
  // Maths
  { id: 'fc-m1', subjectId: 'maths', gradeLevel: '9e', front: 'Théorème de Pythagore (triangle rectangle en A)', back: 'Le carré de l’hypoténuse est égal à la somme des carrés des deux autres côtés.', formula: 'BC² = AB² + AC²' },
  { id: 'fc-m2', subjectId: 'maths', gradeLevel: '10e', front: 'Théorème de Thalès (droites parallèles)', back: 'Si (MN) // (BC) dans ABC, les longueurs correspondantes sont proportionnelles.', formula: 'AM/AB = AN/AC = MN/BC' },
  { id: 'fc-m3', subjectId: 'maths', gradeLevel: '8e', front: 'Division de deux fractions', back: 'Diviser par une fraction revient à multiplier par son inverse.', formula: '(a/b) ÷ (c/d) = (a/b) × (d/c)' },
  { id: 'fc-m4', subjectId: 'maths', gradeLevel: '10e', front: 'Première identité remarquable', back: 'Développement du carré d’une somme.', formula: '(a + b)² = a² + 2ab + b²' },
  // Physique
  { id: 'fc-p1', subjectId: 'physique', gradeLevel: '9e', front: 'Loi d’Ohm et puissance', back: 'Tension = Résistance × Intensité (en V, Ω, A). Puissance = U × I (Watts).', formula: 'U = R × I  |  P = U × I' },
  { id: 'fc-p2', subjectId: 'physique', gradeLevel: '8e', front: 'Vitesse moyenne', back: 'Quotient de la distance parcourue par la durée.', formula: 'v = d / t  (1 m/s = 3,6 km/h)' },
  { id: 'fc-p3', subjectId: 'physique', gradeLevel: '10e', front: 'Relation entre poids et masse', back: 'Poids en Newton (N), masse en kg, intensité de pesanteur g ≈ 9,8 N/kg.', formula: 'P = m × g' },
  { id: 'fc-p4', subjectId: 'physique', gradeLevel: '10e', front: 'Énergie cinétique', back: 'Dépend de la masse et du carré de la vitesse.', formula: 'Ec = 0,5 × m × v²' },
  // Chimie
  { id: 'fc-c1', subjectId: 'chimie', gradeLevel: '10e', front: 'Échelle de pH (solutions aqueuses)', back: 'Comprise entre 0 et 14 : acide (< 7), neutre (= 7), basique (> 7).', formula: 'pH < 7 | pH = 7 | pH > 7' },
  { id: 'fc-c2', subjectId: 'chimie', gradeLevel: '9e', front: 'Alumine extraite de la bauxite', back: 'Oxyde d’aluminium (2 atomes Al et 3 atomes O) issu du raffinage de la bauxite.', formula: 'Al₂O₃' },
  { id: 'fc-c3', subjectId: 'chimie', gradeLevel: '10e', front: 'Formule générale des alcanes', back: 'Hydrocarbures saturés (méthane, éthane, propane, butane).', formula: 'CₙH₂ₙ₊₂' },
  { id: 'fc-c4', subjectId: 'chimie', gradeLevel: '10e', front: 'Effet de la dilution sur le pH', back: 'En ajoutant de l’eau pure, le pH d’un acide ou d’une base tend toujours vers 7.' },
  // Biologie
  { id: 'fc-b1', subjectId: 'biologie', gradeLevel: '7e', front: 'Les 3 parties communes à toute cellule', back: 'Membrane plasmique, cytoplasme et noyau (information génétique).' },
  { id: 'fc-b2', subjectId: 'biologie', gradeLevel: '8e', front: 'Agent et vecteur du paludisme', back: 'Parasite : Plasmodium · Vecteur : moustique Anophèle femelle · Prévention : moustiquaire imprégnée.' },
  { id: 'fc-b3', subjectId: 'biologie', gradeLevel: '10e', front: 'Nombre de chromosomes humains', back: '46 chromosomes (23 paires) dans une cellule somatique ; 23 dans un gamète.' },
  { id: 'fc-b4', subjectId: 'biologie', gradeLevel: '10e', front: 'Antibiotiques vs virus', back: 'Les antibiotiques agissent uniquement contre les bactéries, jamais contre les virus.' },
  // ECM
  { id: 'fc-e1', subjectId: 'ecm', gradeLevel: '7e', front: 'Devise et drapeau de la Guinée', back: 'Travail – Justice – Solidarité · Bandes verticales Rouge, Jaune, Vert · Hymne : « Liberté ».' },
  { id: 'fc-e2', subjectId: 'ecm', gradeLevel: '10e', front: 'Les trois pouvoirs en démocratie', back: 'Exécutif (applique), législatif (vote la loi), judiciaire (rend la justice).' },
  { id: 'fc-e3', subjectId: 'ecm', gradeLevel: '8e', front: 'CIDE (1989)', back: 'Convention internationale des droits de l’enfant adoptée par l’ONU le 20 novembre 1989.' },
  { id: 'fc-e4', subjectId: 'ecm', gradeLevel: '10e', front: 'Majorité électorale en Guinée', back: 'Tout citoyen âgé de 18 ans révolus jouit du droit de vote.' },
  // Histoire
  { id: 'fc-h1', subjectId: 'histoire', gradeLevel: '8e', front: 'Charte de Kouroukan Fouga (1236)', back: 'Proclamée par Soundiata Keïta après Kirina (1235) ; charte des droits du Manden (UNESCO).' },
  { id: 'fc-h2', subjectId: 'histoire', gradeLevel: '9e', front: 'Almamy Samory Touré (1882–1898)', back: 'Fondateur de l’État du Wassoulou (capitale Bissandougou) et figure majeure de la résistance.' },
  { id: 'fc-h3', subjectId: 'histoire', gradeLevel: '10e', front: '28 septembre & 2 octobre 1958', back: 'Vote « Non » au référendum le 28 sept. · Proclamation de l’indépendance de la Guinée le 2 oct. 1958.' },
  { id: 'fc-h4', subjectId: 'histoire', gradeLevel: '10e', front: 'Bandung (1955) & Guerre froide (1989)', back: '1955 : non-alignement des pays décolonisés · 9 nov. 1989 : chute du mur de Berlin.' },
  // Géographie
  { id: 'fc-g1', subjectId: 'geographie', gradeLevel: '7e', front: 'Les 4 régions naturelles de Guinée', back: 'Basse-Guinée (côte), Moyenne-Guinée (Fouta-Djalon), Haute-Guinée (Niger), Guinée Forestière (Nimba).' },
  { id: 'fc-g2', subjectId: 'geographie', gradeLevel: '8e', front: 'Fleuves et barrages de Guinée', back: 'Niger, Bafing (Sénégal), Gambie, Konkouré (barrages de Garafiri, Kaléta et Souapiti).' },
  { id: 'fc-g3', subjectId: 'geographie', gradeLevel: '10e', front: 'Grands bassins miniers de Guinée', back: 'Bauxite (Boké, Sangaredi, Fria, Kindia), Fer (Simandou), Or (Siguiri).' },
  { id: 'fc-g4', subjectId: 'geographie', gradeLevel: '10e', front: 'CEDEAO', back: 'Communauté économique des États de l’Afrique de l’Ouest regroupant 15 pays dont la Guinée.' },
  // Français
  { id: 'fc-f1', subjectId: 'francais', gradeLevel: '9e', front: 'Comparaison vs Métaphore', back: 'Comparaison : utilise un mot outil (comme, tel). Métaphore : rapprochement sans outil.' },
  { id: 'fc-f2', subjectId: 'francais', gradeLevel: '9e', front: 'L’Enfant noir (1953) — Camara Laye', back: 'Roman autobiographique guinéen racontant l’enfance à Kouroussa et Tindican.' },
  { id: 'fc-f3', subjectId: 'francais', gradeLevel: '10e', front: 'Oxymore', back: 'Alliance de deux mots de sens contraire côte à côte (ex : « obscure clarté »).' },
  { id: 'fc-f4', subjectId: 'francais', gradeLevel: '10e', front: 'Accord du participe passé avec avoir', back: 'Il s’accorde uniquement avec le COD si celui-ci est placé AVANT le verbe.' },
  // Anglais
  { id: 'fc-a1', subjectId: 'anglais', gradeLevel: '8e', front: 'Present Simple vs Continuous', back: 'Simple = habitude (he plays). Continuous = en cours maintenant (he is playing).' },
  { id: 'fc-a2', subjectId: 'anglais', gradeLevel: '9e', front: 'Règle du prétérit avec didn’t', back: 'Après did ou didn’t, le verbe revient toujours à la base verbale (didn’t go).' },
  { id: 'fc-a3', subjectId: 'anglais', gradeLevel: '10e', front: 'FOR vs SINCE', back: 'FOR + durée (for 2 years) · SINCE + point de départ précis (since 2022).' },
  { id: 'fc-a4', subjectId: 'anglais', gradeLevel: '9e', front: 'Faux ami : « actually »', back: 'Signifie « en fait / en réalité » (et non « actuellement » qui se dit « currently »).' },
];
