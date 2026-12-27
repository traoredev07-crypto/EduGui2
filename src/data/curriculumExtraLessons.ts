import type { Lesson } from '../types';

/**
 * 36 fiches complémentaires du programme officiel de la République de Guinée (MEPU-A / INRAP)
 * Couvre les 9 disciplines sur chaque niveau du collège (7e, 8e, 9e, 10e BEPC),
 * garantissant 4 chapitres progressifs et ordonnés par matière et par classe (144 fiches au total).
 */
export const CURRICULUM_EXTRA_LESSONS: Lesson[] = [
  // ============================================================================
  // 7e ANNÉE — PROGRAMME OFFICIEL COMPLET (9 disciplines)
  // ============================================================================
  {
    id: 'maths-fractions-symetrie-7e',
    subjectId: 'maths',
    gradeLevel: '7e',
    order: 2,
    title: 'Fractions simples, symétrie axiale et solides usuels',
    summary:
      'Représenter une fraction, tracer le symétrique d’une figure par rapport à une droite et calculer le volume du pavé droit.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Lire, comparer et simplifier une fraction simple.',
      'Construire le symétrique d’un point ou d’un segment par rapport à un axe.',
      'Calculer le volume d’un cube et d’un pavé droit.',
    ],
    sections: [
      {
        heading: 'Écriture fractionnaire et simplification',
        body: 'Une fraction a/b (avec b ≠ 0) représente une part égale d’une unité partagée en b parts. On ne change pas la valeur d’une fraction en multipliant ou en divisant numérateur et dénominateur par un même nombre non nul.',
        formula: 'a / b = (a × k) / (b × k)   |   Volume du pavé droit = L × l × h',
        example: '12/16 = (12 ÷ 4)/(16 ÷ 4) = 3/4. Une citerne de 2 m × 1,5 m × 1 m contient 3 m³ d’eau.',
      },
      {
        heading: 'Symétrie par rapport à une droite (symétrie axiale)',
        body: 'Deux points A et A’ sont symétriques par rapport à une droite (d) lorsque (d) est la médiatrice du segment [AA’]. La symétrie axiale conserve les longueurs, les alignements, les angles et les aires.',
      },
    ],
    keyTakeaway:
      'La symétrie axiale conserve les distances et les angles ; l’axe de symétrie est la médiatrice de chaque couple de points symétriques.',
    sources: ['Programme Mathématiques 7e année — MEPU-A / INRAP Guinée'],
  },
  {
    id: 'physique-changements-etat-lumiere-7e',
    subjectId: 'physique',
    gradeLevel: '7e',
    order: 2,
    title: 'Changements d’état de l’eau et sources lumineuses',
    summary:
      'Identifier les changements d’état physique (fusion, vaporisation, condensation) et distinguer sources primaires et secondaires.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Nommer les transformations entre solide, liquide et gaz.',
      'Reconnaître les paliers de température de l’eau pure (0 °C et 100 °C).',
      'Différencier une source primaire de lumière d’un objet diffusant.',
    ],
    sections: [
      {
        heading: 'Les changements d’état physique et conservation de la masse',
        body: 'Sous pression atmosphérique normale, la glace pure fond à 0 °C (fusion) et l’eau pure bout à 100 °C (vaporisation par ébullition). Lors de tout changement d’état, la masse se conserve tandis que le volume peut varier.',
        formula: 'Fusion : Solide → Liquide (0 °C)   |   Solidification : Liquide → Solide (0 °C)',
        example: '100 g de glace donnent exactement 100 g d’eau liquide après fusion.',
      },
      {
        heading: 'Sources lumineuses primaires et objets éclairés',
        body: 'Une source primaire produit sa propre lumière (Soleil, flamme, lampe allumée). Un objet diffusant (Lune, miroir, cahier) renvoie une partie de la lumière qu’il reçoit.',
      },
    ],
    keyTakeaway:
      'Pendant le changement d’état d’un corps pur, la température reste constante (palier) et la masse ne change pas.',
    sources: ['Programme Physique 7e année — INRAP Guinée'],
  },
  {
    id: 'chimie-melanges-dissolution-7e',
    subjectId: 'chimie',
    gradeLevel: '7e',
    order: 3,
    title: 'Mélanges homogènes, hétérogènes et dissolution',
    summary:
      'Différencier mélange homogène et hétérogène, réaliser une dissolution et vérifier la conservation de la masse.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Distinguer un mélange homogène d’un mélange hétérogène à l’œil nu.',
      'Identifier le solvant, le soluté et la notion de saturation.',
      'Vérifier que la masse totale reste constante lors d’une dissolution.',
    ],
    sections: [
      {
        heading: 'Types de mélanges et séparation simple',
        body: 'Dans un mélange homogène (eau salée, sirop filtré), on ne distingue pas les constituants à l’œil nu. Dans un mélange hétérogène (eau boueuse, eau et huile), plusieurs phases restent visibles. On sépare les particules solides en suspension par décantation puis filtration.',
      },
      {
        heading: 'Dissolution et masse totale',
        body: 'Lorsqu’on dissout du sucre (soluté) dans de l’eau (solvant), la masse de la solution obtenue est égale à la somme des masses du solvant et du soluté.',
        formula: 'm(solution) = m(eau) + m(sel dissous)',
        example: '100 g d’eau + 10 g de sel donnent 110 g d’eau salée. Au-delà d’une limite, la solution est saturée.',
      },
    ],
    keyTakeaway:
      'Dans une dissolution, le soluté ne disparaît pas : ses particules se dispersent dans le solvant et la masse totale se conserve.',
    sources: ['Programme Chimie 7e année — INRAP Guinée'],
  },
  {
    id: 'bio-vertebres-invertebres-sol-7e',
    subjectId: 'biologie',
    gradeLevel: '7e',
    order: 3,
    title: 'Vertébrés, invertébrés et étude du sol',
    summary:
      'Identifier les cinq classes de vertébrés, les principaux groupes d’invertébrés et la composition d’un sol fertile.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Classer les vertébrés en 5 groupes (poissons, amphibiens, reptiles, oiseaux, mammifères).',
      'Reconnaître les invertébrés (insectes à 6 pattes, arachnides, mollusques, vers).',
      'Analyser les constituants minéraux et organiques d’un sol.',
    ],
    sections: [
      {
        heading: 'Les cinq classes de vertébrés et les invertébrés',
        body: 'Les vertébrés possèdent une colonne vertébrale interne : poissons (branchies, écailles), amphibiens (grenouille, peau nue humide), reptiles (écailles soudées), oiseaux (plumes, bec), mammifères (poils, allaitement). Les invertébrés n’ont pas de squelette interne ; les insectes ont 3 paires de pattes et 2 antennes.',
      },
      {
        heading: 'Le sol, support de la vie végétale',
        body: 'Un sol agricole guinéen contient une fraction minérale (sable, argile, limon, eau, air) et une fraction organique issue de la décomposition des feuilles et débris animaux : l’humus, qui retient l’eau et nourrit les cultures.',
        example: 'Les vers de terre aèrent le sol et facilitent la formation d’humus fertile.',
      },
    ],
    keyTakeaway:
      'Les vertébrés ont une colonne vertébrale ; un sol fertile associe matière minérale, eau, air, humus et êtres vivants décomposeurs.',
    sources: ['Programme Biologie 7e année — MEPU-A Guinée'],
  },
  {
    id: 'ecm-biens-publics-paix-7e',
    subjectId: 'ecm',
    gradeLevel: '7e',
    order: 4,
    title: 'Biens publics, tolérance et culture de la paix',
    summary:
      'Protéger les équipements collectifs et résoudre pacifiquement les désaccords à l’école et dans le quartier.',
    durationMin: 7,
    xpReward: 25,
    objectives: [
      'Définir un bien public et comprendre son utilité pour la communauté.',
      'Identifier les comportements destructeurs à éviter (vandalisme, gaspillage).',
      'Pratiquer le dialogue et la médiation pour maintenir la paix.',
    ],
    sections: [
      {
        heading: 'Protection des biens publics et communautaires',
        body: 'Les écoles, tables-bancs, bornes-fontaines, routes, hôpitaux et lampadaires appartiennent à toute la collectivité et sont financés par les ressources publiques. Les dégrader prive tout le quartier d’un service vital.',
      },
      {
        heading: 'Tolérance et prévention des conflits',
        body: 'La cohésion nationale repose sur l’acceptation des différences culturelles, linguistiques et religieuses. En cas de différend entre camarades, le dialogue calme et la médiation remplacent toujours l’injure ou la violence.',
        example: 'Prendre soin des manuels scolaires prêtés et respecter son tour au point d’eau.',
      },
    ],
    keyTakeaway:
      'Protéger les biens publics et privilégier le dialogue respectueux garantissent une école sûre et solidaire.',
    sources: ['Programme ECM 7e année — INRAP Guinée'],
  },
  {
    id: 'hist-meroe-aksoum-royaumes-7e',
    subjectId: 'histoire',
    gradeLevel: '7e',
    order: 3,
    title: 'Méroé, Aksoum et l’âge du fer en Afrique ancienne',
    summary:
      'Découvrir les royaumes antiques de Kouch (Méroé) et d’Aksoum ainsi que la maîtrise du fer en Afrique de l’Ouest.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Situer les royaumes de Méroé (Nubie) et d’Aksoum (Corne de l’Afrique).',
      'Expliquer l’importance de la métallurgie du fer dans le développement des sociétés africaines.',
      'Comprendre les échanges culturels et commerciaux anciens sur le continent.',
    ],
    sections: [
      {
        heading: 'Les royaumes de Méroé et d’Aksoum',
        body: 'Au sud de l’Égypte, le royaume de Kouch établit sa capitale à Méroé (actuel Soudan), célèbre pour ses pyramides, ses reines (les Candaces) et ses hauts-fourneaux à fer. Plus à l’est, le royaume d’Aksoum (actuelle Éthiopie/Érythrée) devint du Ier au VIIe siècle une grande puissance commerciale reliée à la mer Rouge et à l’océan Indien.',
      },
      {
        heading: 'L’essor de la métallurgie du fer en Afrique de l’Ouest',
        body: 'Dès le Ier millénaire avant J.-C. (civilisation de Nok au Nigeria, foyers anciens en Afrique de l’Ouest), la fonte du fer permit de fabriquer des houes, haches et armes plus efficaces, favorisant les défrichements agricoles et la naissance des premiers royaumes ouest-africains.',
        example: 'Les forgerons occupaient un rôle respecté dans l’organisation des communautés anciennes.',
      },
    ],
    keyTakeaway:
      'Méroé et Aksoum montrent la vitalité des royaumes africains antiques, portée par le commerce et la maîtrise du fer.',
    sources: ['Programme Histoire 7e année — MEPU-A Guinée'],
  },
  {
    id: 'geo-continents-oceans-cartes-7e',
    subjectId: 'geographie',
    gradeLevel: '7e',
    order: 2,
    title: 'Continents, océans et lecture des cartes géographiques',
    summary:
      'Localiser les grands ensembles de la planète, s’orienter avec la rose des vents et lire une légende cartographique.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Citer et localiser les continents et les cinq océans.',
      'Utiliser les quatre points cardinaux et les points intermédiaires.',
      'Lire le titre, l’échelle, l’orientation et la légende d’une carte.',
    ],
    sections: [
      {
        heading: 'La répartition des terres et des mers',
        body: 'Les océans couvrent environ 71 % de la surface du globe : Pacifique (le plus vaste), Atlantique (qui borde la Guinée à l’ouest), Indien, Arctique et Austral. Les terres émergées forment six continents habités ou explorés (Afrique, Amérique, Asie, Europe, Océanie, Antarctique).',
      },
      {
        heading: 'Les clés de lecture d’une carte',
        body: 'Pour comprendre une carte, on repère quatre éléments indispensables : le titre (thème), l’orientation (flèche du Nord), la légende (signification des couleurs et symboles) et l’échelle (rapport entre carte et réalité).',
        example: 'La Guinée est située à l’ouest de l’Afrique, baignée par l’océan Atlantique.',
      },
    ],
    keyTakeaway:
      'Toute carte géographique se lit à l’aide de son titre, son orientation (Nord), sa légende et son échelle.',
    sources: ['Programme Géographie 7e année — INRAP Conakry'],
  },
  {
    id: 'fr-types-formes-phrases-7e',
    subjectId: 'francais',
    gradeLevel: '7e',
    order: 2,
    title: 'Types et formes de phrases, ponctuation et accords',
    summary:
      'Identifier les quatre types de phrases, transformer une phrase à la forme négative et maîtriser l’accord sujet-verbe.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Reconnaître les phrases déclarative, interrogative, impérative et exclamative.',
      'Passer de la forme affirmative à la forme négative (ne...pas, ne...jamais).',
      'Accorder correctement le verbe avec un sujet simple ou inversé.',
    ],
    sections: [
      {
        heading: 'Les 4 types et les 2 formes de phrases',
        body: 'Une phrase a toujours un type : déclaratif (énonce un fait, point .), interrogatif (pose une question, ?), impératif (donne un ordre ou conseil) ou exclamatif (exprime une émotion, !). Chacun peut prendre la forme affirmative ou négative (ne… pas, ne… plus, ne… rien).',
        example: '« Fermez le cahier. » (impérative affirmative) → « Ne fermez pas le cahier. » (impérative négative).',
      },
      {
        heading: 'Accord du verbe avec le sujet',
        body: 'Le verbe s’accorde en personne et en nombre avec son sujet, même lorsque le sujet est séparé du verbe par un complément ou placé après le verbe.',
        example: '« Les élèves de la classe révisent avec sérieux. » (sujet pluriel = les élèves).',
      },
    ],
    keyTakeaway:
      'Ne confonds pas type (déclaratif, interrogatif, impératif, exclamatif) et forme (affirmative ou négative).',
    sources: ['Programme Français 7e année — MEPU-A Guinée'],
  },
  {
    id: 'ang-greetings-family-demonstratives-7e',
    subjectId: 'anglais',
    gradeLevel: '7e',
    order: 2,
    title: 'Greetings, Family, Possessives & Demonstratives',
    summary:
      'Saluer selon le moment de la journée, présenter sa famille et employer my/your/his/her ainsi que this/that/these/those.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Utiliser Good morning, Good afternoon, Good evening et Nice to meet you.',
      'Nommer les membres de la famille proche.',
      'Choisir entre this/these (proche) et that/those (éloigné).',
    ],
    sections: [
      {
        heading: 'Greetings & Introducing Family',
        body: 'On emploie « Good morning » le matin, « Good afternoon » l’après-midi et « Good evening » le soir. Pour présenter sa famille : father, mother, brother, sister, uncle, aunt, cousin. Les adjectifs possessifs s’accordent avec le possesseur : my, your, his (à lui), her (à elle), our, their.',
        formula: 'This is my sister, her name is Mariama.  |  That is his brother.',
      },
      {
        heading: 'Demonstratives & Plural Nouns',
        body: '« This » (singulier) et « These » (pluriel) désignent ce qui est proche ; « That » (singulier) et « Those » (pluriel) désignent ce qui est éloigné. La majorité des noms prennent -s au pluriel (book → books, pen → pens), mais certains ont un pluriel irrégulier (child → children, man → men).',
      },
    ],
    keyTakeaway:
      'His = son/sa à lui · Her = son/sa à elle · This/These = proche · That/Those = loin.',
    sources: ['Programme Anglais 7e année — INRAP Guinée'],
  },

  // ============================================================================
  // 8e ANNÉE — PROGRAMME OFFICIEL COMPLET (9 disciplines)
  // ============================================================================
  {
    id: 'maths-symetrie-parallelogramme-8e',
    subjectId: 'maths',
    gradeLevel: '8e',
    order: 4,
    title: 'Symétrie centrale, parallélogrammes et cylindre',
    summary:
      'Reconnaître et démontrer les propriétés des parallélogrammes particuliers et calculer le volume d’un prisme ou d’un cylindre.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Construire le symétrique d’une figure par rapport à un point (symétrie centrale).',
      'Utiliser les propriétés des diagonales du parallélogramme, rectangle, losange et carré.',
      'Calculer l’aire latérale et le volume d’un cylindre de révolution.',
    ],
    sections: [
      {
        heading: 'Symétrie centrale et parallélogrammes',
        body: 'Le point A’ est symétrique de A par rapport à O lorsque O est le milieu de [AA’]. Un parallélogramme a ses côtés opposés parallèles et de même longueur, et ses diagonales se coupent en leur milieu. Un rectangle a en plus des diagonales de même longueur ; un losange a des diagonales perpendiculaires.',
        formula: 'Volume cylindre = π × r² × h   |   Aire latérale = 2 × π × r × h',
        example: 'Un bidon cylindrique de rayon r = 10 cm et hauteur h = 30 cm a un volume V ≈ 3,14 × 100 × 30 = 9 420 cm³.',
      },
    ],
    keyTakeaway:
      'Diagonales qui se coupent en leur milieu = parallélogramme ; égales = rectangle ; perpendiculaires = losange ; les deux = carré.',
    sources: ['Programme Mathématiques 8e année — INRAP Guinée'],
  },
  {
    id: 'physique-circuits-intensite-tension-8e',
    subjectId: 'physique',
    gradeLevel: '8e',
    order: 3,
    title: 'Circuits en série et en dérivation : intensité et tension',
    summary:
      'Mesurer l’intensité (en ampères) et la tension (en volts) et comprendre le fonctionnement d’un montage domestique en dérivation.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Brancher correctement un ampèremètre en série et un voltmètre en dérivation.',
      'Comparer les propriétés d’un circuit en série et en dérivation.',
      'Prévenir les dangers d’un court-circuit.',
    ],
    sections: [
      {
        heading: 'Mesures électriques et schémas normalisés',
        body: 'L’intensité I du courant (en ampères A) se mesure avec un ampèremètre branché en série. La tension U (en volts V) entre deux points se mesure avec un voltmètre branché en dérivation. Dans une maison, les lampes et prises sont montées en dérivation pour fonctionner indépendamment à la même tension.',
        formula: 'En série : I₁ = I₂   |   En dérivation : U₁ = U₂ et chaque branche est indépendante',
        example: 'Si une ampoule grille dans un circuit en dérivation, les autres continuent de briller.',
      },
    ],
    keyTakeaway:
      'Ampèremètre toujours en série (intensité en A) · Voltmètre toujours en dérivation (tension en V).',
    sources: ['Programme Physique 8e année — MEPU-A Guinée'],
  },
  {
    id: 'chimie-combustions-carbone-soufre-8e',
    subjectId: 'chimie',
    gradeLevel: '8e',
    order: 3,
    title: 'Combustion du carbone, du soufre et conservation de la masse',
    summary:
      'Écrire les équations bilans simples de combustion et vérifier la loi de conservation de la masse de Lavoisier.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Identifier les réactifs et produits lors de la combustion du carbone et du soufre.',
      'Caractériser le dioxyde de carbone par le test à l’eau de chaux.',
      'Appliquer la loi de conservation de la masse lors d’une réaction chimique.',
    ],
    sections: [
      {
        heading: 'Combustion du carbone et du soufre dans le dioxygène',
        body: 'Le carbone (charbon de bois) brûle dans le dioxygène pour former du dioxyde de carbone (CO₂), gaz incolore qui trouble l’eau de chaux. Le soufre brûle avec une flamme bleue en produisant du dioxyde de soufre (SO₂), gaz suffocant qui décolore le permanganate de potassium.',
        formula: 'C + O₂ → CO₂   |   S + O₂ → SO₂',
      },
      {
        heading: 'Loi de conservation de la masse (Lavoisier)',
        body: 'Au cours d’une transformation chimique dans un récipient fermé, la masse totale des produits formés est exactement égale à la masse totale des réactifs consommés.',
        example: '12 g de carbone réagissant complètement avec 32 g de dioxygène forment 44 g de CO₂.',
      },
    ],
    keyTakeaway:
      'Le CO₂ trouble l’eau de chaux ; la masse totale des réactifs consommés égale toujours celle des produits formés.',
    sources: ['Programme Chimie 8e année — INRAP Guinée'],
  },
  {
    id: 'bio-organes-sens-hygiene-8e',
    subjectId: 'biologie',
    gradeLevel: '8e',
    order: 3,
    title: 'Organes des sens, hygiène visuelle et gestes de secourisme',
    summary:
      'Comprendre le rôle de l’œil, de l’oreille et de la peau, prévenir les troubles sensoriels et connaître les premiers secours.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Citer les 5 sens et associer chacun à son organe récepteur.',
      'Identifier les principales parties de l’œil et protéger sa vue.',
      'Appliquer les premiers gestes face à une plaie ou une brûlure légère.',
    ],
    sections: [
      {
        heading: 'Fonctionnement de l’œil et hygiène sensorielle',
        body: 'La lumière traverse la cornée, la pupille et le cristallin pour former une image renversée sur la rétine ; le nerf optique transmet ensuite le message au cerveau. Lire dans la pénombre ou frotter ses yeux avec des mains sales favorise fatigue visuelle et conjonctivite.',
      },
      {
        heading: 'Secourisme de base au quotidien',
        body: 'Face à une coupure bénigne, il faut laver les mains, nettoyer la plaie à l’eau propre et au savon puis désinfecter sans appliquer de terre ou de poudre non stérile. Face à une brûlure simple, arroser immédiatement à l’eau fraîche pendant au moins 10 minutes.',
      },
    ],
    keyTakeaway:
      'L’image se forme sur la rétine puis est analysée par le cerveau ; une plaie se nettoie à l’eau propre et à l’antiseptique.',
    sources: ['Programme Biologie 8e année — MEPU-A Guinée'],
  },
  {
    id: 'ecm-sante-travail-citoyen-8e',
    subjectId: 'ecm',
    gradeLevel: '8e',
    order: 3,
    title: 'Santé publique, lutte contre les fléaux sociaux et solidarité',
    summary:
      'Prévenir les conduites à risque (tabac, drogues) et comprendre l’importance de l’entraide sociale et sanitaire.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Expliquer les dangers du tabac, de l’alcool et des stupéfiants sur la jeunesse.',
      'Reconnaître le rôle citoyen des campagnes de vaccination et d’hygiène.',
      'Valoriser la solidarité envers les personnes vulnérables.',
    ],
    sections: [
      {
        heading: 'Prévention des fléaux sociaux et santé scolaire',
        body: 'Le tabagisme et la consommation de drogues détruisent la santé physique, nuisent à la concentration scolaire et menacent l’avenir du jeune citoyen. Les campagnes de vaccination et d’assainissement communautaire protègent l’ensemble de la population contre les épidémies.',
      },
      {
        heading: 'Entraide et inclusion',
        body: 'Une société juste protège l’accès à l’éducation des filles comme des garçons et intègre respectueusement les personnes en situation de handicap dans toutes les activités scolaires et citoyennes.',
      },
    ],
    keyTakeaway:
      'Dire non aux substances nocives et soutenir la vaccination et l’entraide contribuent à une jeunesse guinéenne en bonne santé.',
    sources: ['Programme ECM 8e année — INRAP Guinée'],
  },
  {
    id: 'hist-traite-orientale-decouvertes-8e',
    subjectId: 'histoire',
    gradeLevel: '8e',
    order: 3,
    title: 'Les grands voyages maritimes et les royaumes côtiers africains',
    summary:
      'Analyser les progrès de la navigation européenne au XVe siècle et l’organisation des royaumes du Bénin et du Kongo avant la traite.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Citer les innovations techniques des voyages maritimes (boussole, astrolabe, caravelle).',
      'Connaître les navigateurs majeurs (Vasco de Gama, Christophe Colomb).',
      'Décrire la prospérité artistique et politique des royaumes du Bénin et du Kongo.',
    ],
    sections: [
      {
        heading: 'Progrès maritimes et ouverture des routes océaniques',
        body: 'Grâce à la boussole, à l’astrolabe, au gouvernail d’étambot et à la caravelle, les navigateurs portugais et espagnols explorent les côtes africaines puis atteignent l’Amérique (1492) et l’Inde en contournant l’Afrique (1498).',
      },
      {
        heading: 'Les royaumes côtiers d’Afrique avant le choc colonial',
        body: 'Au XVe–XVIe siècle, des États structurés comme le royaume du Bénin (célèbre pour ses bronzes d’Ife et du Bénin) et le royaume du Kongo (avec sa capitale Mbanza-Kongo) disposaient d’administrations organisées et entretenaient d’abord des échanges diplomatiques d’égal à égal avec le Portugal avant la montée de la traite négrière.',
      },
    ],
    keyTakeaway:
      'Avant l’essor de la traite atlantique, les royaumes du Bénin et du Kongo étaient des États prospères et organisés.',
    sources: ['Programme Histoire 8e année — MEPU-A Guinée'],
  },
  {
    id: 'geo-zones-bioclimatiques-monde-8e',
    subjectId: 'geographie',
    gradeLevel: '8e',
    order: 3,
    title: 'Grands climats du monde, désertification et forêts',
    summary:
      'Comparer les trois grandes zones climatiques du globe et analyser les causes et remèdes à la désertification en Afrique de l’Ouest.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Distinguer zone chaude (intertropicale), zones tempérées et zones froides (polaires).',
      'Expliquer les causes du recul des forêts et de la désertification.',
      'Identifier les solutions durables : reboisement, foyers améliorés et pare-feux.',
    ],
    sections: [
      {
        heading: 'Les trois grands domaines climatiques',
        body: 'Entre les deux tropiques s’étend la zone chaude (climats équatorial humide, tropical à deux saisons comme en Guinée, et désertique aride au Sahara). Au-delà se trouvent les zones tempérées à quatre saisons, puis les zones polaires très froides.',
      },
      {
        heading: 'Déforestation et lutte contre la désertification',
        body: 'Les feux de brousse incontrôlés, la coupe abusive de bois de chauffe et le surpâturage fragilisent les sols en Haute-Guinée et au Sahel. Le reboisement communautaire et l’utilisation de foyers améliorés permettent de préserver le couvert végétal.',
      },
    ],
    keyTakeaway:
      'Protéger la forêt contre les feux de brousse et reboiser protègent les cours d’eau et l’agriculture guinéenne.',
    sources: ['Programme Géographie 8e année — INRAP Conakry'],
  },
  {
    id: 'fr-complements-circonstanciels-recit-8e',
    subjectId: 'francais',
    gradeLevel: '8e',
    order: 3,
    title: 'Compléments circonstanciels, portrait et récit organisé',
    summary:
      'Enrichir la phrase avec les compléments circonstanciels et rédiger un portrait physique et moral dans un récit.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Identifier les compléments circonstanciels de lieu, temps, manière, cause et but.',
      'Distinguer un complément circonstanciel (déplaçable/supprimable) d’un COD/COI.',
      'Construire un portrait cohérent en organisant les paragraphes.',
    ],
    sections: [
      {
        heading: 'Les compléments circonstanciels (CC)',
        body: 'Les compléments circonstanciels précisent les circonstances de l’action : temps (quand ?), lieu (où ?), manière (comment ?), moyen (avec quoi ?), cause (pourquoi ?) ou but (dans quel but ?). On peut généralement les déplacer ou les supprimer sans rendre la phrase incorrecte.',
        example: '« Chaque matin (CC temps), elle travaille avec méthode (CC manière) dans la cour (CC lieu). »',
      },
      {
        heading: 'Rédiger un portrait physique et moral',
        body: 'Un bon portrait associe l’apparence physique (visage, allure, tenue) et les qualités ou traits de caractère (portrait moral : courage, générosité, calme), illustrés par des adjectifs précis et une comparaison expressive.',
      },
    ],
    keyTakeaway:
      'Le complément circonstanciel précise temps, lieu, manière ou cause et peut être déplacé dans la phrase.',
    sources: ['Programme Français 8e année — MEPU-A Guinée'],
  },
  {
    id: 'ang-past-continuous-prepositions-8e',
    subjectId: 'anglais',
    gradeLevel: '8e',
    order: 3,
    title: 'Past Simple of Be, Past Continuous & Prepositions',
    summary:
      'Conjuguer was/were, décrire une action en cours dans le passé et maîtriser les prépositions in, on, at.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Utiliser was / were et wasn’t / weren’t au passé.',
      'Former le Past Continuous (was/were + V-ing).',
      'Employer correctement in, on et at pour le temps et le lieu.',
    ],
    sections: [
      {
        heading: 'To Be in the Past & Past Continuous',
        body: 'Au prétérit, « to be » devient « was » (I, he, she, it) ou « were » (you, we, they). Le Past Continuous (was/were + V-ing) exprime une action qui était en train de se dérouler à un moment précis du passé.',
        formula: 'I was revising at 7 pm when my friend arrived.',
      },
      {
        heading: 'Prepositions of Time & Place (at / on / in)',
        body: 'On emploie « at » pour une heure précise (at 8 o’clock) ou un point précis (at school) ; « on » pour un jour ou une date (on Monday, on 2nd October) ; « in » pour un mois, une année ou une ville/pays (in October, in Conakry, in Guinea).',
      },
    ],
    keyTakeaway:
      'at = heure précise · on = jour/date · in = mois, année, ville ou pays.',
    sources: ['Programme Anglais 8e année — INRAP Guinée'],
  },

  // ============================================================================
  // 9e ANNÉE — PROGRAMME OFFICIEL COMPLET (9 disciplines)
  // ============================================================================
  {
    id: 'maths-equations-inequations-translation-9e',
    subjectId: 'maths',
    gradeLevel: '9e',
    order: 2,
    title: 'Équations, inéquations du 1er degré et translation',
    summary:
      'Résoudre des équations et inéquations à une inconnue, représenter les solutions sur une droite graduée et utiliser la translation.',
    durationMin: 10,
    xpReward: 25,
    objectives: [
      'Résoudre toute équation du type ax + b = cx + d.',
      'Appliquer le changement de sens d’une inégalité lors d’une multiplication/division négative.',
      'Construire l’image d’une figure par une translation donnée.',
    ],
    sections: [
      {
        heading: 'Équations et inéquations du premier degré',
        body: 'Pour résoudre ax + b = cx + d, on regroupe les termes en x d’un côté et les constantes de l’autre. Dans une inéquation, si l’on multiplie ou divise les deux membres par un nombre strictement négatif, on inverse obligatoirement le sens du symbole (< devient >).',
        formula: '−2x ≤ 6  ⇒  x ≥ −3',
        example: '3x − 4 < x + 6 ⇒ 2x < 10 ⇒ x < 5.',
      },
      {
        heading: 'Translation et introduction au vecteur',
        body: 'La translation qui transforme A en B déplace chaque point selon la même direction, le même sens et la même longueur que le segment orienté [AB].',
      },
    ],
    keyTakeaway:
      'Lorsqu’on divise ou multiplie une inéquation par un nombre négatif, le sens de l’inégalité s’inverse toujours.',
    sources: ['Programme Mathématiques 9e année — MEPU-A / INRAP Guinée'],
  },
  {
    id: 'physique-force-travail-puissance-9e',
    subjectId: 'physique',
    gradeLevel: '9e',
    order: 3,
    title: 'Forces, poids et masse, travail et puissance mécaniques',
    summary:
      'Distinguer poids et masse, calculer le travail d’une force constante W = F·d et déterminer la puissance mécanique.',
    durationMin: 10,
    xpReward: 25,
    objectives: [
      'Distinguer masse (kg) et poids (N = m·g).',
      'Calculer le travail mécanique W = F × d en Joules.',
      'Calculer la puissance P = W / t en Watts.',
    ],
    sections: [
      {
        heading: 'Caractéristiques d’une force, travail et puissance',
        body: 'Une force possède 4 caractéristiques : point d’application, droite d’action, sens et intensité (en Newton N). Lorsqu’une force constante F déplace son point d’application d’une distance d dans sa direction, elle effectue un travail W = F × d (en Joules J). La puissance est P = W / t (en Watts W).',
        formula: 'P = m × g (g ≈ 9,8 N/kg)   |   W = F × d   |   P_méc = W / t',
        example: 'Soulever une charge de P = 200 N sur 3 m demande W = 200 × 3 = 600 J ; en 4 s, P = 600/4 = 150 W.',
      },
    ],
    keyTakeaway:
      'Le poids P = m·g s’exprime en Newtons ; le travail W = F·d en Joules ; la puissance P = W/t en Watts.',
    sources: ['Programme Physique 9e année — INRAP Guinée'],
  },
  {
    id: 'chimie-solutions-electrolyse-9e',
    subjectId: 'chimie',
    gradeLevel: '9e',
    order: 4,
    title: 'Solutions ioniques, conduction électrique et électrolyse de l’eau',
    summary:
      'Expliquer pourquoi une solution ionique conduit le courant et analyser les gaz produits lors de l’électrolyse de l’eau.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Distinguer solution moléculaire (eau sucrée) et solution ionique (eau salée).',
      'Identifier le déplacement des cations et des anions sous tension électrique.',
      'Écrire le bilan de l’électrolyse de l’eau et identifier H₂ et O₂.',
    ],
    sections: [
      {
        heading: 'Conduction dans les métaux et les solutions aqueuses',
        body: 'Dans les fils métalliques, le courant est dû au mouvement des électrons. Dans les solutions ioniques (eau salée Na⁺ + Cl⁻), il est assuré par le double déplacement des ions : les cations (+) migrent vers la cathode (−) et les anions (−) vers l’anode (+). L’eau sucrée, moléculaire, ne conduit pas le courant.',
      },
      {
        heading: 'Électrolyse de l’eau',
        body: 'En faisant passer un courant continu dans de l’eau additionnée de soude, on obtient deux fois plus de dihydrogène (à la cathode, détone à l’approche d’une flamme) que de dioxygène (à l’anode, ravive une bûchette incandescente).',
        formula: '2 H₂O → 2 H₂ + O₂',
      },
    ],
    keyTakeaway:
      'Les solutions ioniques conduisent le courant grâce aux ions ; l’électrolyse de l’eau libère 2 volumes de H₂ pour 1 volume de O₂.',
    sources: ['Programme Chimie 9e année — MEPU-A Guinée'],
  },
  {
    id: 'bio-nutrition-fermentation-9e',
    subjectId: 'biologie',
    gradeLevel: '9e',
    order: 2,
    title: 'Besoins nutritionnels, microbes utiles et fermentations',
    summary:
      'Classer les groupes d’aliments simples, comprendre la fermentation (pain, yaourt) et les méthodes de conservation.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Relier glucides, lipides, protides et vitamines à leurs rôles (énergétique, bâtisseur, protecteur).',
      'Expliquer le rôle des levures et bactéries lactiques dans la fermentation.',
      'Citer les techniques de conservation des aliments (froid, séchage, pasteurisation).',
    ],
    sections: [
      {
        heading: 'Aliments bâtisseurs, énergétiques et protecteurs',
        body: 'Les protides (poisson, haricots/niébé, œufs, viande) construisent et réparent les tissus. Les glucides (riz, fonio, manioc) et les lipides (huile de palme, arachide) fournissent l’énergie. Les fruits, légumes et sels minéraux protègent l’organisme et préviennent les carences.',
      },
      {
        heading: 'Fermentations et hygiène alimentaire',
        body: 'Certains micro-organismes sont utiles : les levures transforment les sucres en gaz carbonique pour faire lever la pâte à pain ; les ferments lactiques transforment le lait en lait caillé ou yaourt. Le froid, la salaison et le fumage maîtrisé freinent la prolifération des germes pathogènes.',
      },
    ],
    keyTakeaway:
      'Protides = bâtisseurs · Glucides/Lipides = énergie · Microbes utiles = levures et ferments lactiques.',
    sources: ['Programme Biologie 9e année — INRAP Guinée'],
  },
  {
    id: 'ecm-constitution-etat-guinee-9e',
    subjectId: 'ecm',
    gradeLevel: '9e',
    order: 1,
    title: 'La Nation, l’État et les devoirs civiques du citoyen',
    summary:
      'Distinguer Nation et État, connaître les composantes de l’État guinéen et les obligations fiscales et civiques.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Définir la Nation et les trois éléments constitutifs de l’État.',
      'Comprendre le rôle de l’impôt dans le financement des services publics.',
      'Identifier les devoirs moraux et légaux du jeune citoyen.',
    ],
    sections: [
      {
        heading: 'Nation et État : trois piliers essentiels',
        body: 'Une Nation rassemble des populations partageant une histoire et la volonté de vivre ensemble. Un État se compose de trois éléments : un territoire délimité par des frontières, une population et une autorité politique souveraine (gouvernement et lois).',
      },
      {
        heading: 'Droits, devoirs fiscaux et civisme',
        body: 'Chaque citoyen bénéficie de libertés fondamentales mais doit respecter les lois, protéger l’environnement, défendre la patrie et contribuer aux charges publiques par l’impôt qui finance écoles, hôpitaux et infrastructures.',
      },
    ],
    keyTakeaway:
      'Un État repose sur trois piliers : un territoire, une population et un pouvoir souverain régi par la loi.',
    sources: ['Programme ECM 9e année — MEPU-A Guinée'],
  },
  {
    id: 'hist-nationalismes-imperialisme-9e',
    subjectId: 'histoire',
    gradeLevel: '9e',
    order: 4,
    title: 'États-nations en Europe et essor de l’impérialisme (XIXe s.)',
    summary:
      'Comprendre les unifications allemande et italienne au XIXe siècle et les causes économiques et politiques de l’expansion coloniale.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Identifier les étapes de l’unité italienne et allemande au XIXe siècle.',
      'Expliquer comment l’industrialisation a nourri l’impérialisme européen.',
      'Relier les rivalités européennes au partage de l’Afrique.',
    ],
    sections: [
      {
        heading: 'Le triomphe des nationalismes en Europe',
        body: 'Au XIXe siècle, plusieurs peuples revendiquent leur unité nationale : l’Italie s’unifie autour du Piémont (Cavour, Garibaldi, 1861–1870) et l’Allemagne s’unifie sous l’impulsion de Bismarck autour de la Prusse en 1871.',
      },
      {
        heading: 'De l’industrialisation à l’impérialisme colonial',
        body: 'À la recherche de matières premières (caoutchouc, minerais, coton), de nouveaux débouchés commerciaux et de prestige militaire, les puissances industrielles européennes intensifient leur rivalité impérialiste en Afrique et en Asie à partir de 1880.',
      },
    ],
    keyTakeaway:
      'L’industrialisation et les rivalités nationales européennes expliquent la course impérialiste vers l’Afrique au XIXe siècle.',
    sources: ['Programme Histoire 9e année — INRAP Guinée'],
  },
  {
    id: 'geo-industries-energie-guinee-9e',
    subjectId: 'geographie',
    gradeLevel: '9e',
    order: 2,
    title: 'Énergie hydroélectrique, artisanat et industrie en Guinée',
    summary:
      'Localiser les grands barrages guinéens (Garafiri, Kaléta, Souapiti) et analyser les potentiels industriels et artisanaux du pays.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Citer les grands aménagements hydroélectriques du bassin du Konkouré.',
      'Distinguer artisanat traditionnel et transformation industrielle.',
      'Identifier les défis de l’industrialisation locale (énergie, transformation sur place).',
    ],
    sections: [
      {
        heading: 'Le potentiel hydroélectrique : le « château d’eau » valorisé',
        body: 'Sur le fleuve Konkouré, les barrages de Garafiri, Kaléta (240 MW) et Souapiti (450 MW) fournissent l’essentiel de l’électricité renouvelable de la Basse-Guinée et alimentent les réseaux nationaux et sous-régionaux.',
      },
      {
        heading: 'Artisanat et filières industrielles',
        body: 'La Guinée possède un artisanat riche (tissage du lépi au Fouta, teinture à l’indigo de Kindia et Mamou, poterie, travail du cuir) et développe l’agro-industrie, les cimenteries et les unités de transformation minière (alumine de Fria).',
      },
    ],
    keyTakeaway:
      'Kaléta et Souapiti sur le Konkouré sont des moteurs clés de l’électrification et de l’industrialisation de la Guinée.',
    sources: ['Programme Géographie 9e année — MEPU-A Guinée'],
  },
  {
    id: 'fr-lettre-article-presse-9e',
    subjectId: 'francais',
    gradeLevel: '9e',
    order: 3,
    title: 'Lettre officielle, article de presse et niveaux de langue',
    summary:
      'Maîtriser les codes de la correspondance administrative, analyser un article de presse et adapter son registre de langue.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Respecter la présentation d’une lettre officielle (lieu, date, objet, formule de politesse).',
      'Repérer les informations essentielles d’un article de presse (Qui ? Quoi ? Où ? Quand ?).',
      'Distinguer les niveaux de langue familier, courant et soutenu.',
    ],
    sections: [
      {
        heading: 'La lettre officielle et les niveaux de langue',
        body: 'Une lettre adressée à un directeur ou à une autorité emploie un registre courant ou soutenu (jamais familier) et comprend : coordonnées de l’expéditeur, lieu et date, destinataire, objet clair, corps argumenté et formule d’appel/salutation respectueuse.',
        example: '« Veuillez agréer, Monsieur le Principal, l’expression de mes salutations respectueuses. »',
      },
      {
        heading: 'Structure de l’article de presse',
        body: 'Un article informatif comporte un surtitre, un titre accrocheur, un chapeau (résumé initial) et un corps répondant aux questions clés : Qui ? Quoi ? Où ? Quand ? Pourquoi ?',
      },
    ],
    keyTakeaway:
      'Lettre officielle = registre soutenu/courant + objet + formule finale adaptée ; article = règle des 5 questions (Qui, Quoi, Où, Quand, Pourquoi).',
    sources: ['Programme Français 9e année — INRAP Guinée'],
  },
  {
    id: 'ang-modals-obligation-advice-9e',
    subjectId: 'anglais',
    gradeLevel: '9e',
    order: 3,
    title: 'Modals (must, have to, should, may) & Daily Situations',
    summary:
      'Exprimer l’obligation, l’interdiction, le conseil et la permission en anglais sans faire d’erreurs de conjugaison.',
    durationMin: 8,
    xpReward: 25,
    objectives: [
      'Construire des phrases avec must, should, can et may (invariables + base verbale).',
      'Utiliser have to / has to au présent et had to au passé.',
      'Donner un conseil ou demander une autorisation polie.',
    ],
    sections: [
      {
        heading: 'Modal Auxiliaries Rules',
        body: 'Les modaux (must, should, can, may) ne prennent jamais -s à la 3e personne et sont toujours suivis de la base verbale sans « to ». Pour exprimer une obligation au passé ou au futur, on remplace « must » par « had to » ou « will have to ».',
        formula: 'You should revise every evening.  |  May I come in?  |  Yesterday, I had to finish my homework.',
      },
    ],
    keyTakeaway:
      'Jamais de « to » ni de « -s » après must, should, can ou may ; au passé, must devient had to.',
    sources: ['Programme Anglais 9e année — MEPU-A Guinée'],
  },

  // ============================================================================
  // 10e ANNÉE (BEPC) — PROGRAMME OFFICIEL COMPLET (9 disciplines)
  // ============================================================================
  {
    id: 'maths-geometrie-espace-section-10e',
    subjectId: 'maths',
    gradeLevel: '10e',
    order: 4,
    title: 'Pyramide, cône, sphère et sections planes (BEPC)',
    summary:
      'Calculer les volumes des solides du programme de 10e année et appliquer les coefficients d’agrandissement/réduction k, k² et k³.',
    durationMin: 11,
    xpReward: 25,
    objectives: [
      'Appliquer les formules d’aire et de volume de la pyramide, du cône et de la boule.',
      'Déterminer le coefficient de réduction k lors d’une section parallèle à la base.',
      'Multiplier les aires par k² et les volumes par k³.',
    ],
    sections: [
      {
        heading: 'Volumes et aires usuels au BEPC',
        body: 'Le volume d’une pyramide ou d’un cône de révolution est égal au tiers du produit de l’aire de sa base par sa hauteur. Pour une sphère de rayon R : Aire = 4πR² et Volume de la boule = (4/3)πR³.',
        formula: 'V_pyramide/cône = (1/3) × B × h   |   V_boule = (4/3) × π × R³',
        example: 'Un cône de rayon r = 3 cm et hauteur h = 7 cm a V = (1/3) × π × 9 × 7 = 21π cm³.',
      },
      {
        heading: 'Sections planes et rapport k',
        body: 'Quand on coupe une pyramide ou un cône par un plan parallèle à la base avec un coefficient de réduction k = h’/h : toutes les longueurs sont multipliées par k, les aires par k² et les volumes par k³.',
        formula: 'A’ = k² × A   |   V’ = k³ × V',
      },
    ],
    keyTakeaway:
      'Longueurs × k · Aires × k² · Volumes × k³. N’oubliez jamais le facteur 1/3 pour cônes et pyramides.',
    sources: ['Annales BEPC Mathématiques — MEPU-A / INRAP Guinée'],
  },
  {
    id: 'physique-optique-dispersion-electricite-10e',
    subjectId: 'physique',
    gradeLevel: '10e',
    order: 4,
    title: 'Miroirs plans, dispersion lumineuse et sécurité électrique (BEPC)',
    summary:
      'Appliquer les lois de la réflexion sur un miroir plan, expliquer le spectre de la lumière blanche et sécuriser une installation domestique.',
    durationMin: 10,
    xpReward: 25,
    objectives: [
      'Énoncer les lois de Descartes pour la réflexion (angle d’incidence = angle de réflexion).',
      'Expliquer la décomposition de la lumière blanche par un prisme (arc-en-ciel).',
      'Décrire le rôle du fusible, du disjoncteur différentiel et du fil de terre.',
    ],
    sections: [
      {
        heading: 'Réflexion et dispersion de la lumière',
        body: 'Sur un miroir plan, le rayon réfléchi reste dans le plan d’incidence et l’angle de réflexion r est égal à l’angle d’incidence i (mesurés par rapport à la normale). Un prisme sépare la lumière blanche en un spectre continu de couleurs (du rouge moins dévié au violet le plus dévié).',
        formula: 'Loi de la réflexion : i = r',
      },
      {
        heading: 'Installation domestique et protection des personnes',
        body: 'Une prise secteur comporte trois bornes : la phase (rouge/marron, dangereuse), le neutre (bleu) et la terre (vert-jaune). Le fusible ou le disjoncteur protège contre les surintensités et courts-circuits ; le disjoncteur différentiel relié à la terre protège les personnes contre l’électrocution.',
      },
    ],
    keyTakeaway:
      'Angle d’incidence = angle de réflexion ; la prise de terre + disjoncteur différentiel protègent les personnes contre l’électrocution.',
    sources: ['Programme Physique 10e année BEPC — INRAP Guinée'],
  },
  {
    id: 'chimie-hydrocarbures-alcanes-10e',
    subjectId: 'chimie',
    gradeLevel: '10e',
    order: 4,
    title: 'Hydrocarbures : alcanes, alcènes, alcynes et combustions (BEPC)',
    summary:
      'Différencier les trois familles d’hydrocarbures aliphatiques et équilibrer leurs équations de combustion complète.',
    durationMin: 11,
    xpReward: 25,
    objectives: [
      'Reconnaître les formules générales CnH2n+2 (alcanes), CnH2n (alcènes) et CnH2n-2 (alcynes).',
      'Nommer les premiers termes (méthane, éthane, propane, butane, éthylène, acétylène).',
      'Équilibrer la combustion complète et reconnaître une combustion incomplète (CO toxique).',
    ],
    sections: [
      {
        heading: 'Alcanes, alcènes et alcynes',
        body: 'Les hydrocarbures ne contiennent que du carbone (C) et de l’hydrogène (H). Les alcanes sont saturés (liaisons simples, formule CnH2n+2 : CH₄ méthane, C₂H₆ éthane, C₃H₈ propane, C₄H₁₀ butane). Les alcènes ont une double liaison (CnH2n : C₂H₄ éthylène) et les alcynes une triple liaison (CnH2n−2 : C₂H₂ acétylène).',
        formula: 'Alcane : CₙH₂ₙ₊₂   |   Alcène : CₙH₂ₙ   |   Alcyne : CₙH₂ₙ₋₂',
      },
      {
        heading: 'Combustion complète vs incomplète',
        body: 'En présence d’un excès de dioxygène (flamme bleue), la combustion complète forme uniquement CO₂ et H₂O. En manque de dioxygène (flamme jaune fuligineuse), la combustion incomplète produit du carbone noir et du monoxyde de carbone (CO), gaz mortel.',
        formula: 'CH₄ + 2 O₂ → CO₂ + 2 H₂O',
      },
    ],
    keyTakeaway:
      'Combustion complète = flamme bleue (CO₂ + H₂O) · Manque d’O₂ = flamme jaune produisant du monoxyde de carbone CO très dangereux.',
    sources: ['Annales BEPC Chimie — MEPU-A Guinée'],
  },
  {
    id: 'bio-ecologie-maladies-endemies-10e',
    subjectId: 'biologie',
    gradeLevel: '10e',
    order: 4,
    title: 'Écosystèmes guinéens, maladies endémiques et biodiversité (BEPC)',
    summary:
      'Comprendre l’équilibre des écosystèmes en Guinée, le cycle de maladies endémiques et les aires protégées nationales.',
    durationMin: 10,
    xpReward: 25,
    objectives: [
      'Définir biotope, biocénose et équilibre écologique.',
      'Identifier les agents et modes de prévention du paludisme, du choléra et de la tuberculose.',
      'Citer les parcs nationaux majeurs de Guinée (Haut-Niger, Badiar, Mont Nimba).',
    ],
    sections: [
      {
        heading: 'Écosystème et protection de la biodiversité guinéenne',
        body: 'Un écosystème réunit le milieu physique (biotope : sol, eau, climat) et l’ensemble des êtres vivants qui l’habitent (biocénose). La Guinée abrite des réserves majeures comme la réserve de biosphère du Mont Nimba (célèbre pour son crapaud vivipare), le parc du Haut-Niger et le parc du Badiar.',
      },
      {
        heading: 'Lutte contre les endémies',
        body: 'La prophylaxie consiste à prévenir l’infection avant qu’elle ne survienne : moustiquaire imprégnée et suppression des eaux stagnantes contre le paludisme ; lavage des mains et eau potable chlorée/bouillie contre le choléra ; vaccination BCG et dépistage précoce contre la tuberculose.',
      },
    ],
    keyTakeaway:
      'Écosystème = Biotope + Biocénose · La prévention (eau potable, moustiquaire, vaccination) reste l’arme la plus efficace contre les endémies.',
    sources: ['Programme Biologie 10e année BEPC — INRAP Guinée'],
  },
  {
    id: 'ecm-integration-africaine-paix-10e',
    subjectId: 'ecm',
    gradeLevel: '10e',
    order: 4,
    title: 'Intégration africaine (CEDEAO, UA) et culture de paix (BEPC)',
    summary:
      'Connaître les missions de la CEDEAO, de l’Union africaine et de l’ONU et le rôle de la Guinée dans les organisations régionales.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Citer les objectifs d’intégration économique et de libre circulation de la CEDEAO.',
      'Présenter les missions de l’Union africaine (UA) et de l’Union du Fleuve Mano.',
      'Expliquer le rôle de la médiation pacifique et du citoyen responsable.',
    ],
    sections: [
      {
        heading: 'La Guinée dans l’intégration sous-régionale et continentale',
        body: 'Fondée en 1975 à Lagos (siège à Abuja), la CEDEAO rassemble les États d’Afrique de l’Ouest pour promouvoir la libre circulation des personnes et des biens, le marché commun et la stabilité. La Guinée est également membre fondateur de l’Union du Fleuve Mano (avec Sierra Leone, Liberia, Côte d’Ivoire) et membre actif de l’Union africaine (siège à Addis-Abeba).',
      },
      {
        heading: 'Coopération internationale et prévention des crises',
        body: 'La diplomatie préventive, l’observation électorale et les missions de maintien de la paix de la CEDEAO, de l’UA et de l’ONU visent à régler les conflits par le dialogue et le respect du droit international.',
      },
    ],
    keyTakeaway:
      'CEDEAO (1975, Abuja) = intégration ouest-africaine · Union africaine (Addis-Abeba) = unité et développement du continent.',
    sources: ['Programme ECM 10e année BEPC — MEPU-A Guinée'],
  },
  {
    id: 'hist-premiere-guerre-crise-10e',
    subjectId: 'histoire',
    gradeLevel: '10e',
    order: 1,
    title: 'Première Guerre mondiale (1914–1918) et crise économique de 1929 (BEPC)',
    summary:
      'Analyser les causes et le déroulement de la Grande Guerre, l’effort de guerre des colonies africaines et le krach de 1929.',
    durationMin: 11,
    xpReward: 25,
    objectives: [
      'Expliquer les causes du conflit (alliances, attentat de Sarajevo en juin 1914).',
      'Décrire la participation des tirailleurs africains et de la Guinée à l’effort de guerre.',
      'Comprendre les causes et répercussions mondiales de la crise de 1929.',
    ],
    sections: [
      {
        heading: 'La Grande Guerre (1914–1918) et l’Afrique',
        body: 'Déclenchée après l’attentat de Sarajevo (28 juin 1914) entre la Triple-Entente (France, Royaume-Uni, Russie puis États-Unis en 1917) et les Empires centraux (Allemagne, Autriche-Hongrie, Empire ottoman), la guerre devient mondiale et totale. Plus de 180 000 tirailleurs d’AOF — dont de nombreux Guinéens — combattent sur le front européen tandis que les populations subissent réquisitions agricoles et impôts de guerre. L’armistice est signé le 11 novembre 1918 et le traité de Versailles en 1919.',
      },
      {
        heading: 'La crise économique de 1929',
        body: 'Partie du krach boursier de Wall Street (« Jeudi noir », octobre 1929), la crise provoque faillites bancaires, chômage massif, effondrement des prix des matières premières coloniales et montée des régimes totalitaires en Europe.',
      },
    ],
    keyTakeaway:
      '1914–1918 : guerre totale marquée par la mobilisation des tirailleurs africains ; 1929 : crise mondiale née à New York fragilisant les économies coloniales.',
    sources: ['Annales BEPC Histoire — MEPU-A / INRAP Guinée'],
  },
  {
    id: 'geo-demographie-urbanisation-10e',
    subjectId: 'geographie',
    gradeLevel: '10e',
    order: 2,
    title: 'Démographie, exode rural et urbanisation de la Guinée (BEPC)',
    summary:
      'Analyser la jeunesse de la population guinéenne, le poids de Conakry et les enjeux d’aménagement du territoire.',
    durationMin: 9,
    xpReward: 25,
    objectives: [
      'Calculer l’accroissement naturel (natalité − mortalité) et interpréter une pyramide des âges.',
      'Expliquer les causes et conséquences de l’exode rural vers Conakry et les villes minières.',
      'Proposer des solutions pour équilibrer le développement régional.',
    ],
    sections: [
      {
        heading: 'Une population jeune en forte croissance',
        body: 'Avec plus de 14 millions d’habitants dont plus de la moitié a moins de 20 ans, la Guinée présente une pyramide des âges à base large. Cette jeunesse constitue un atout majeur si l’on investit dans l’éducation, la santé et la formation professionnelle.',
        formula: 'Taux d’accroissement naturel = Taux de natalité − Taux de mortalité',
      },
      {
        heading: 'Croissance urbaine et désenclavement des régions',
        body: 'L’attrait des emplois et des universités concentre une forte population à Conakry (macrocéphalie urbaine) ainsi que dans les pôles de Kankan, Labé, Kindia, Nzérékoré et Boké. Désenclaver les préfectures par les routes et moderniser l’agriculture freine l’exode rural.',
      },
    ],
    keyTakeaway:
      'La jeunesse de la population guinéenne exige éducation et aménagement équilibré entre Conakry et les métropoles régionales.',
    sources: ['Annales BEPC Géographie — MEPU-A Guinée'],
  },
  {
    id: 'fr-versification-poesie-theatre-10e',
    subjectId: 'francais',
    gradeLevel: '10e',
    order: 4,
    title: 'Poésie, versification, théâtre et méthode de la dictée (BEPC)',
    summary:
      'Identifier mètres et rimes en poésie, lire un texte théâtral et éviter les pièges orthographiques classiques du BEPC.',
    durationMin: 10,
    xpReward: 25,
    objectives: [
      'Compter les syllabes d’un vers (alexandrin, décasyllabe, octosyllabe) et classer les rimes.',
      'Distinguer réplique, monologue, aparté et didascalies au théâtre.',
      'Réussir l’épreuve de dictée et questions au BEPC grâce à une relecture ciblée.',
    ],
    sections: [
      {
        heading: 'Versification et texte théâtral',
        body: 'En poésie, un vers de 12 syllabes s’appelle un alexandrin ; de 10 syllabes, un décasyllabe ; de 8 syllabes, un octosyllabe. Le « e » muet se prononce devant une consonne mais s’élide devant une voyelle ou en fin de vers. Au théâtre, les didascalies (souvent en italique) donnent des indications de mise en scène et de jeu aux acteurs.',
        example: 'Rimes plates (AABB), croisées (ABAB), embrassées (ABBA).',
      },
      {
        heading: 'Protocole de relecture de la dictée BEPC',
        body: 'Relire en trois passes rapides : (1) accords sujets-verbes et participes passés ; (2) accords dans les groupes nominaux (genre et nombre) ; (3) homophones grammaticaux (a/à, on/ont, ses/ces, ce/se, ou/où, tout/tous).',
      },
    ],
    keyTakeaway:
      'Alexandrin = 12 syllabes · Didascalies = indications scéniques · Relire la dictée en vérifiant verbes, GN puis homophones.',
    sources: ['Annales BEPC Français — INRAP Guinée'],
  },
  {
    id: 'ang-phrasal-verbs-tenses-review-10e',
    subjectId: 'anglais',
    gradeLevel: '10e',
    order: 3,
    title: 'Phrasal Verbs, Tenses Review & Passive Voice (BEPC)',
    summary:
      'Réviser la concordance des temps, les phrasal verbs fréquents et la voix passive aux temps simples pour réussir l’épreuve d’anglais du BEPC.',
    durationMin: 10,
    xpReward: 25,
    objectives: [
      'Employer les phrasal verbs usuels (look for, look after, give up, turn on/off, carry on).',
      'Passer de la voix active à la voix passive au présent et au prétérit.',
      'Choisir le temps exact selon les marqueurs temporels d’une phrase à trous.',
    ],
    sections: [
      {
        heading: 'Essential Phrasal Verbs & Passive Voice',
        body: 'Les phrasal verbs combinent un verbe et une particule qui change son sens : look for (chercher), look after (s’occuper de), give up (abandonner), carry on (continuer). À la voix passive, on utilise BE conjugué au temps de la phrase + Past Participle.',
        formula: 'Active: Guinea produces bauxite.  →  Passive: Bauxite is produced by Guinea.',
        example: 'Never give up your revision! The exam was prepared by the teachers.',
      },
    ],
    keyTakeaway:
      'Voix passive = BE (conjugué) + Past Participle · look for (chercher) ≠ look after (prendre soin de).',
    sources: ['Annales BEPC Anglais — MEPU-A Guinée'],
  },
];
