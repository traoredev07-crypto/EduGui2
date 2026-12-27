import type { Difficulty, GradeLevel, QuizQuestion, SubjectId } from '../types';

interface RawQuizTuple {
  s: SubjectId;
  g: GradeLevel;
  d: Difficulty;
  q: string;
  c: [string, string, string, string];
  i: 0 | 1 | 2 | 3;
  e: string;
}

const DIFFICULTIES: Difficulty[] = ['Facile', 'Moyen', 'Difficile'];

function makeChoicesNum(correct: number, deltas: [number, number, number], suffix = ''): {
  choices: string[];
  correctIndex: number;
} {
  const vals = [correct, correct + deltas[0], correct + deltas[1], correct + deltas[2]].map(
    (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')) + suffix
  );
  // Deduplicate defensively
  const unique = Array.from(new Set(vals));
  let bump = 1;
  while (unique.length < 4) {
    const cand = (Number.isInteger(correct + bump * 7) ? String(correct + bump * 7) : (correct + bump * 1.5).toFixed(1).replace('.', ',')) + suffix;
    if (!unique.includes(cand)) unique.push(cand);
    bump++;
  }
  const correctLabel = vals[0];
  const rot = Math.abs(Math.round(correct)) % 4;
  const rotated = [...unique.slice(rot), ...unique.slice(0, rot)];
  return { choices: rotated, correctIndex: rotated.indexOf(correctLabel) };
}

function buildStemQuizQuestions(): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  let seq = 1;
  const pushNum = (
    subjectId: SubjectId,
    gradeLevel: GradeLevel,
    difficulty: Difficulty,
    question: string,
    correct: number,
    deltas: [number, number, number],
    suffix: string,
    explanation: string
  ) => {
    const { choices, correctIndex } = makeChoicesNum(correct, deltas, suffix);
    out.push({
      id: `q-gn-${subjectId}-${gradeLevel}-${seq++}`,
      subjectId,
      gradeLevel,
      difficulty,
      question,
      choices,
      correctIndex,
      explanation,
    });
  };

  // --- MATHÉMATIQUES : 10 par niveau (40) ---
  // 7e (10)
  for (let k = 0; k < 4; k++) {
    const a = 4 + k * 2;
    const b = 3 + k;
    const c = 5 + k;
    pushNum(
      'maths', '7e', 'Facile',
      `Calculez en respectant les priorités : ${a} + ${b} × ${c}`,
      a + b * c, [b + c, (a + b) * c - (a + b * c), 4], '',
      `La multiplication est prioritaire : ${b} × ${c} = ${b * c}, puis ${a} + ${b * c} = ${a + b * c}.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const L = 12 + k * 4;
    const l = 5 + k * 2;
    pushNum(
      'maths', '7e', 'Moyen',
      `Un terrain rectangulaire à Kindia mesure ${L} m de long sur ${l} m de large. Quel est son périmètre ?`,
      2 * (L + l), [-(L + l), L * l - 2 * (L + l), 6], ' m',
      `Périmètre = 2 × (${L} + ${l}) = ${2 * (L + l)} m.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const price = 20000 + k * 10000;
    const pct = 10 + k * 5;
    pushNum(
      'maths', '7e', 'Difficile',
      `Un livre coûte ${price} GNF et bénéficie d’une remise de ${pct} %. Quel est le montant de la remise ?`,
      (price * pct) / 100, [1000, -1500, 2500], ' GNF',
      `${pct} % de ${price} = ${price} × ${pct} / 100 = ${(price * pct) / 100} GNF.`
    );
  }

  // 8e (10)
  for (let k = 0; k < 4; k++) {
    const x = -(3 + k * 2);
    const y = -(2 + k);
    pushNum(
      'maths', '8e', 'Facile',
      `Combien vaut le produit (${x}) × (${y}) ?`,
      x * y, [-(x * y) * 2, x + y - x * y, 6], '',
      `Le produit de deux nombres négatifs est positif : (${x}) × (${y}) = ${x * y}.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const n = k + 2;
    const x = k + 3;
    pushNum(
      'maths', '8e', 'Moyen',
      `Résolvez l’équation ${n}x + 4 = ${n * x + 4}. Que vaut x ?`,
      x, [1, -1, 3], '',
      `${n}x = ${n * x}, donc x = ${n * x} / ${n} = ${x}.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const a = 2 + k;
    const b = 3 + k;
    pushNum(
      'maths', '8e', 'Difficile',
      `Réduisez 10^${a} × 10^${b}. Quel est l’exposant final de 10 ?`,
      a + b, [a * b - (a + b), -1, 2], '',
      `10^a × 10^b = 10^(a+b) = 10^(${a}+${b}) = 10^${a + b}.`
    );
  }

  // 9e (10)
  const triples: Array<[number, number, number]> = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15]];
  for (const [ab, ac, bc] of triples) {
    pushNum(
      'maths', '9e', 'Moyen',
      `Dans un triangle ABC rectangle en A, AB = ${ab} cm et AC = ${ac} cm. Combien mesure BC ?`,
      bc, [ab + ac - bc, -1, 2], ' cm',
      `D’après Pythagore, BC² = ${ab}² + ${ac}² = ${bc * bc}, donc BC = ${bc} cm.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const r = 3 + k * 2;
    pushNum(
      'maths', '9e', 'Facile',
      `Simplifiez √(${r * r * 2}) = a√2. Que vaut le nombre entier a ?`,
      r, [r, -1, 3], '',
      `√(${r * r} × 2) = ${r}√2, donc a = ${r}.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const notes = [10 + k, 12 + k, 14 + k, 16 + k];
    const moy = notes.reduce((a, b) => a + b, 0) / 4;
    pushNum(
      'maths', '9e', 'Moyen',
      `Un élève obtient ${notes.join(', ')} sur 20. Quelle est sa moyenne ?`,
      moy, [1, -1, 2], '',
      `Somme = ${notes.reduce((a, b) => a + b, 0)}, divisée par 4 = ${moy}.`
    );
  }

  // 10e BEPC (10)
  for (let k = 0; k < 4; k++) {
    const a = 2 + k;
    const b = 1 + k;
    const x = 3 + k;
    pushNum(
      'maths', '10e', 'Facile',
      `Soit la fonction affine f(x) = ${a}x − ${b}. Calculez l’image f(${x}).`,
      a * x - b, [b * 2, -2, 4], '',
      `f(${x}) = ${a} × ${x} − ${b} = ${a * x - b}.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const am = 2 + k;
    const ab = am * 3;
    const ac = 9 + k * 3;
    const an = (am * ac) / ab;
    pushNum(
      'maths', '10e', 'Difficile',
      `Configuration de Thalès : (MN) // (BC), AM = ${am} cm, AB = ${ab} cm, AC = ${ac} cm. Calculez AN.`,
      an, [1, -1, 3], ' cm',
      `AM/AB = AN/AC ⇒ AN = (${am} × ${ac}) / ${ab} = ${an} cm.`
    );
  }
  for (let k = 0; k < 3; k++) {
    const sum = 14 + k * 2;
    const diff = 4 + k * 2;
    const x = (sum + diff) / 2;
    pushNum(
      'maths', '10e', 'Moyen',
      `Dans le système x + y = ${sum} et x − y = ${diff}, quelle est la valeur de x ?`,
      x, [-2, 2, -4], '',
      `Par addition des deux équations : 2x = ${sum + diff}, donc x = ${x}.`
    );
  }

  // --- PHYSIQUE : 10 par niveau (40) ---
  for (let k = 0; k < 5; k++) {
    const volL = 2 + k * 2;
    pushNum(
      'physique', '7e', 'Facile',
      `Convertissez un volume de ${volL} litres en centimètres cubes (cm³).`,
      volL * 1000, [-volL * 900, volL * 100, -500], ' cm³',
      `1 L = 1 000 cm³, donc ${volL} L = ${volL * 1000} cm³.`
    );
  }
  for (let k = 0; k < 5; k++) {
    const m = (k + 2) * 100;
    const v = 50 + k * 25;
    const rho = Math.round((m / v) * 10) / 10;
    pushNum(
      'physique', '7e', 'Moyen',
      `Un solide de masse m = ${m} g a un volume V = ${v} cm³. Quelle est sa masse volumique en g/cm³ ?`,
      rho, [1, -0.5, 2], ' g/cm³',
      `ρ = m / V = ${m} / ${v} = ${rho} g/cm³.`
    );
  }

  for (let k = 0; k < 5; k++) {
    const d = 120 + k * 30;
    const t = 2 + (k % 2);
    pushNum(
      'physique', '8e', 'Facile',
      `Un véhicule parcourt ${d} km en ${t} h entre Conakry et Mamou. Quelle est sa vitesse moyenne ?`,
      d / t, [10, -10, 20], ' km/h',
      `v = d / t = ${d} / ${t} = ${d / t} km/h.`
    );
  }
  for (let k = 0; k < 5; k++) {
    const f = 100 * (k + 2);
    const s = 2 + (k % 3);
    pushNum(
      'physique', '8e', 'Moyen',
      `Une force pressante de ${f} N s’exerce uniformément sur une surface de ${s} m². Quelle est la pression en Pascals ?`,
      Math.round(f / s), [50, -40, 120], ' Pa',
      `P = F / S = ${f} / ${s} = ${Math.round(f / s)} Pa.`
    );
  }

  for (let k = 0; k < 5; k++) {
    const r = 20 + k * 15;
    const i = 0.5 + (k % 2) * 0.5;
    pushNum(
      'physique', '9e', 'Moyen',
      `Selon la loi d’Ohm, quelle tension U mesure-t-on aux bornes de R = ${r} Ω parcourue par I = ${i} A ?`,
      r * i, [10, -5, 25], ' V',
      `U = R × I = ${r} × ${i} = ${r * i} V.`
    );
  }
  for (let k = 0; k < 5; k++) {
    const fCm = [10, 20, 25, 50, 40][k];
    const vergence = 100 / fCm;
    pushNum(
      'physique', '9e', 'Difficile',
      `Une lentille convergente a une distance focale f’ = ${fCm} cm. Quelle est sa vergence C en dioptries ?`,
      vergence, [2, -1, 5], ' δ',
      `f’ = ${fCm / 100} m, donc C = 1 / f’ = ${vergence} δ.`
    );
  }

  for (let k = 0; k < 5; k++) {
    const m = 10 + k * 5;
    pushNum(
      'physique', '10e', 'Facile',
      `Calculez le poids P d’un objet de masse m = ${m} kg (on prend g = 10 N/kg).`,
      m * 10, [-m * 9, 20, -15], ' N',
      `P = m × g = ${m} × 10 = ${m * 10} N.`
    );
  }
  for (let k = 0; k < 5; k++) {
    const pKw = 1 + k * 0.5;
    const h = 2 + (k % 3);
    pushNum(
      'physique', '10e', 'Moyen',
      `Un appareil de puissance ${pKw} kW fonctionne pendant ${h} h. Quelle énergie électrique consomme-t-il ?`,
      pKw * h, [1, -0.5, 3], ' kWh',
      `E = P × t = ${pKw} × ${h} = ${pKw * h} kWh.`
    );
  }

  // --- CHIMIE : calcul & formule par niveau ---
  for (let k = 0; k < 4; k++) {
    const mSel = 10 + k * 5;
    const mEau = 100 + k * 50;
    pushNum(
      'chimie', '7e', 'Facile',
      `On dissout ${mSel} g de sel dans ${mEau} g d’eau pure. Quelle est la masse de la solution salée obtenue ?`,
      mSel + mEau, [-mSel, 10, -20], ' g',
      `La masse se conserve lors d’une dissolution : ${mSel} + ${mEau} = ${mSel + mEau} g.`
    );
  }
  for (let k = 0; k < 4; k++) {
    const nC = k + 1;
    pushNum(
      'chimie', '10e', 'Moyen',
      `Un alcane saturé contient n = ${nC} atome(s) de carbone (CₙH₂ₙ₊₂). Combien d’atomes d’hydrogène possède-t-il ?`,
      2 * nC + 2, [-2, 2, 4], '',
      `Pour n = ${nC}, 2n + 2 = 2×${nC} + 2 = ${2 * nC + 2} atomes d’hydrogène.`
    );
  }
  for (let k = 0; k < 4; k++) {
    const moles = k + 1;
    pushNum(
      'chimie', '9e', 'Moyen',
      `Sachant que M(H₂O) = 18 g/mol, quelle est la masse de ${moles} mole(s) d’eau ?`,
      moles * 18, [6, -4, 18], ' g',
      `m = n × M = ${moles} × 18 = ${moles * 18} g.`
    );
  }

  return out;
}

const QUALITATIVE_BANK: RawQuizTuple[] = [
  // CHIMIE (7e: +6, 8e: +10, 9e: +6, 10e: +6 -> total 10/niveau avec ci-dessus)
  { s: 'chimie', g: '7e', d: 'Facile', q: 'Quel gaz représente environ 78 % de l’air sec ?', c: ['Diazote', 'Dioxygène', 'Dioxyde de carbone', 'Dihydrogène'], i: 0, e: 'L’air sec contient 78 % de diazote (N₂) et 21 % de dioxygène (O₂).' },
  { s: 'chimie', g: '7e', d: 'Facile', q: 'Quel réactif se trouble en présence de dioxyde de carbone (CO₂) ?', c: ['L’eau de chaux', 'L’eau distillée', 'L’huile végétale', 'L’alcool'], i: 0, e: 'L’eau de chaux forme un précipité blanc de carbonate de calcium avec le CO₂.' },
  { s: 'chimie', g: '7e', d: 'Moyen', q: 'Quel gaz toxique et inodore se forme lors d’une combustion incomplète du charbon de bois ?', c: ['Monoxyde de carbone (CO)', 'Diazote (N₂)', 'Dioxygène (O₂)', 'Hélium (He)'], i: 0, e: 'Le manque d’O₂ produit du monoxyde de carbone (CO), extrêmement dangereux.' },
  { s: 'chimie', g: '7e', d: 'Facile', q: 'Parmi ces métaux, lequel est attiré par un aimant ?', c: ['Le fer', 'L’aluminium', 'Le cuivre', 'L’or'], i: 0, e: 'Le fer est ferromagnétique et attiré par l’aimant.' },
  { s: 'chimie', g: '7e', d: 'Moyen', q: 'Comment appelle-t-on le liquide dans lequel on dissout un solide (soluté) ?', c: ['Le solvant', 'Le précipité', 'Le filtrat', 'Le distillat'], i: 0, e: 'Dans l’eau sucrée, l’eau est le solvant et le sucre est le soluté.' },
  { s: 'chimie', g: '7e', d: 'Difficile', q: 'Quelle étape permet d’éliminer les microbes invisibles après la filtration de l’eau ?', c: ['La désinfection (javellisation)', 'La décantation', 'Le tamisage', 'L’agitation'], i: 0, e: 'La filtration clarifie l’eau, mais seule la désinfection élimine bactéries et virus.' },

  { s: 'chimie', g: '8e', d: 'Facile', q: 'À quelle température l’eau pure gèle-t-elle sous pression normale ?', c: ['0 °C', '10 °C', '100 °C', '−10 °C'], i: 0, e: 'La fusion et la solidification de l’eau pure ont lieu à 0 °C.' },
  { s: 'chimie', g: '8e', d: 'Facile', q: 'Un mélange dont on ne distingue pas les constituants à l’œil nu est :', c: ['Homogène', 'Hétérogène', 'Saturé', 'Combustible'], i: 0, e: 'L’eau salée ou l’air propre sont des mélanges homogènes.' },
  { s: 'chimie', g: '8e', d: 'Moyen', q: 'Quelle technique sépare des particules solides en suspension à travers un papier filtre ?', c: ['La filtration', 'La sublimation', 'La condensation', 'L’électrolyse'], i: 0, e: 'Le filtre retient le résidu solide et laisse passer le filtrat liquide.' },
  { s: 'chimie', g: '8e', d: 'Moyen', q: 'Quel gaz ravive vivement une bûchette incandescente ?', c: ['Le dioxygène (O₂)', 'Le diazote (N₂)', 'Le CO₂', 'La vapeur d’eau'], i: 0, e: 'Le dioxygène est le comburant qui entretient la combustion.' },
  { s: 'chimie', g: '8e', d: 'Moyen', q: 'La fusion de la glace est une transformation :', c: ['Physique', 'Chimique', 'Nucléaire', 'Oxydante'], i: 0, e: 'Les molécules d’eau H₂O restent identiques : c’est un simple changement d’état.' },
  { s: 'chimie', g: '8e', d: 'Facile', q: 'Quelle particule de l’atome porte une charge électrique négative ?', c: ['L’électron', 'Le proton', 'Le neutron', 'Le noyau'], i: 0, e: 'Les électrons portent une charge négative autour du noyau positif.' },
  { s: 'chimie', g: '8e', d: 'Moyen', q: 'Un atome électriquement neutre possède toujours autant de protons que :', c: ['D’électrons', 'D’ions', 'De molécules', 'D’atomes voisins'], i: 0, e: 'Les charges + des protons compensent exactement les charges − des électrons.' },
  { s: 'chimie', g: '8e', d: 'Difficile', q: 'Comment appelle-t-on un ion chargé positivement (comme Na⁺ ou Cu²⁺) ?', c: ['Un cation', 'Un anion', 'Un isotope', 'Un solvant'], i: 0, e: 'Un cation a perdu un ou plusieurs électrons et porte une charge positive.' },
  { s: 'chimie', g: '8e', d: 'Difficile', q: 'Que produit l’ion chlorure Cl⁻ lorsqu’on y verse du nitrate d’argent ?', c: ['Un précipité blanc qui noircit à la lumière', 'Un précipité bleu', 'Un gaz vert', 'Aucune réaction'], i: 0, e: 'Le test au nitrate d’argent donne un précipité blanc de chlorure d’argent AgCl.' },
  { s: 'chimie', g: '8e', d: 'Moyen', q: 'Comment nomme-t-on le passage direct de l’état solide à l’état gazeux ?', c: ['La sublimation', 'La liquéfaction', 'La solidification', 'La décantation'], i: 0, e: 'La sublimation passe de solide à gaz sans passer par l’état liquide.' },

  { s: 'chimie', g: '9e', d: 'Facile', q: 'Quel est le symbole chimique du fer ?', c: ['Fe', 'F', 'Fr', 'Al'], i: 0, e: 'Fe vient du latin ferrum (tandis que F est le fluor).' },
  { s: 'chimie', g: '9e', d: 'Facile', q: 'Qui a énoncé la loi de conservation de la masse au cours d’une réaction chimique ?', c: ['Lavoisier', 'Newton', 'Pasteur', 'Archimède'], i: 0, e: '« Rien ne se perd, rien ne se crée, tout se transforme » (Lavoisier).' },
  { s: 'chimie', g: '9e', d: 'Moyen', q: 'Quel gaz se dégage quand l’acide chlorhydrique réagit avec le zinc ou le fer ?', c: ['Dihydrogène (H₂)', 'Diazote (N₂)', 'Ozone (O₃)', 'Méthane (CH₄)'], i: 0, e: 'Acide + métal réactif produit un sel dissous et du dihydrogène H₂.' },
  { s: 'chimie', g: '9e', d: 'Moyen', q: 'Quel métal n’est PAS attaqué par l’acide chlorhydrique dilué ?', c: ['Le cuivre', 'Le fer', 'Le zinc', 'L’aluminium'], i: 0, e: 'Les métaux nobles comme le cuivre, l’argent et l’or résistent à l’acide chlorhydrique dilué.' },
  { s: 'chimie', g: '9e', d: 'Difficile', q: 'Quels facteurs provoquent ensemble la formation de la rouille sur le fer ?', c: ['Eau et dioxygène', 'Diazote et lumière', 'Sel sec uniquement', 'Hydrogène pur'], i: 0, e: 'La corrosion du fer exige la présence simultanée d’eau et de dioxygène.' },
  { s: 'chimie', g: '9e', d: 'Moyen', q: 'Dans l’équation équilibrée CH₄ + 2 O₂ → CO₂ + ? H₂O, quel coefficient manque ?', c: ['2', '1', '3', '4'], i: 0, e: 'Il y a 4 atomes H dans CH₄, donc il faut 2 molécules H₂O à droite.' },

  { s: 'chimie', g: '10e', d: 'Facile', q: 'Quelle couleur prend le précipité obtenu en ajoutant de la soude (NaOH) à une solution contenant des ions Cu²⁺ ?', c: ['Bleu', 'Vert', 'Rouille', 'Noir'], i: 0, e: 'L’hydroxyde de cuivre(II) forme un précipité bleu caractéristique.' },
  { s: 'chimie', g: '10e', d: 'Moyen', q: 'Une solution contenant majoritairement des ions hydroxyde HO⁻ a un pH :', c: ['Supérieur à 7 (basique)', 'Inférieur à 7 (acide)', 'Égal à 0', 'Toujours égal à 7'], i: 0, e: 'Les ions HO⁻ caractérisent les solutions basiques (pH > 7).' },
  { s: 'chimie', g: '10e', d: 'Moyen', q: 'Quels sont les deux produits de la combustion complète d’un alcane comme le butane ?', c: ['CO₂ et H₂O', 'CO et C', 'H₂ et O₂', 'CH₄ et N₂'], i: 0, e: 'Toute combustion complète d’un hydrocarbure produit du dioxyde de carbone et de l’eau.' },
  { s: 'chimie', g: '10e', d: 'Difficile', q: 'Quel ion donne un précipité couleur rouille avec la soude (NaOH) ?', c: ['Fe³⁺', 'Fe²⁺', 'Cu²⁺', 'Zn²⁺'], i: 0, e: 'Fe³⁺ donne un précipité rouille, alors que Fe²⁺ donne un précipité vert.' },
  { s: 'chimie', g: '10e', d: 'Facile', q: 'Quel appareil sert à mesurer avec précision le pH d’une solution au laboratoire ?', c: ['Un pH-mètre', 'Un voltmètre', 'Un dynamomètre', 'Une éprouvette'], i: 0, e: 'Le pH-mètre donne une valeur numérique précise à 0,1 unité près.' },
  { s: 'chimie', g: '10e', d: 'Moyen', q: 'Quelle forme d’énergie une pile électrochimique convertit-elle en énergie électrique ?', c: ['Énergie chimique', 'Énergie lumineuse', 'Énergie nucléaire', 'Énergie éolienne'], i: 0, e: 'Des réactions d’oxydoréduction spontanées transforment l’énergie chimique en électricité.' },

  // BIOLOGIE (10 par niveau = 40)
  { s: 'biologie', g: '7e', d: 'Facile', q: 'Quelle structure est propre aux cellules végétales et absente chez l’animal ?', c: ['Les chloroplastes et la paroi', 'Le noyau', 'La membrane plasmique', 'Le cytoplasme'], i: 0, e: 'Les chloroplastes assurent la photosynthèse dans la cellule végétale.' },
  { s: 'biologie', g: '7e', d: 'Facile', q: 'Par quel maillon commence toujours une chaîne alimentaire ?', c: ['Un végétal vert (producteur)', 'Un carnivore', 'Un décomposeur', 'Un herbivore'], i: 0, e: 'Seuls les végétaux chlorophylliens produisent de la matière organique à partir d’éléments minéraux.' },
  { s: 'biologie', g: '7e', d: 'Moyen', q: 'Quel gaz les plantes vertes absorbent-elles à la lumière pour la photosynthèse ?', c: ['Dioxyde de carbone (CO₂)', 'Diazote (N₂)', 'Méthane', 'Monoxyde de carbone'], i: 0, e: 'Les feuilles captent le CO₂ atmosphérique par leurs stomates.' },
  { s: 'biologie', g: '7e', d: 'Moyen', q: 'Par quelle partie des racines l’eau et les sels minéraux pénètrent-ils dans la plante ?', c: ['Les poils absorbants', 'Les pétales', 'Les étamines', 'L’écorce'], i: 0, e: 'Les poils absorbants offrent une grande surface d’échange avec le sol.' },
  { s: 'biologie', g: '7e', d: 'Facile', q: 'Parmi ces animaux, lequel est un mammifère protégé dans les monts Nimba ?', c: ['Le chimpanzé', 'Le crocodile', 'La grenouille', 'Le tilapia'], i: 0, e: 'Le chimpanzé est un mammifère primate emblématique de Guinée Forestière.' },
  { s: 'biologie', g: '7e', d: 'Moyen', q: 'Quel instrument permet d’observer une cellule végétale ou animale ?', c: ['Le microscope', 'Le télescope', 'La balance', 'Le baromètre'], i: 0, e: 'Les cellules mesurent quelques micromètres et nécessitent un microscope.' },
  { s: 'biologie', g: '7e', d: 'Moyen', q: 'Quel rôle jouent les champignons et bactéries du sol dans un écosystème ?', c: ['Décomposeurs', 'Producteurs primaires', 'Prédateurs', 'Pollinisateurs'], i: 0, e: 'Ils transforment la matière morte en sels minéraux réutilisables par les plantes.' },
  { s: 'biologie', g: '7e', d: 'Difficile', q: 'Quelle sève transporte les sucres fabriqués par les feuilles vers le reste de la plante ?', c: ['La sève élaborée', 'La sève brute', 'Le plasma', 'La lymphe'], i: 0, e: 'La sève brute apporte l’eau ; la sève élaborée distribue les glucides.' },
  { s: 'biologie', g: '7e', d: 'Facile', q: 'Quel pigment donne leur couleur verte aux feuilles ?', c: ['La chlorophylle', 'L’hémoglobine', 'La mélanine', 'L’amidon'], i: 0, e: 'La chlorophylle capte l’énergie lumineuse.' },
  { s: 'biologie', g: '7e', d: 'Difficile', q: 'Quel réactif colore en bleu-noir l’amidon fabriqué lors de la photosynthèse ?', c: ['L’eau iodée (lugol)', 'L’eau de chaux', 'Le nitrate d’argent', 'La soude'], i: 0, e: 'L’eau iodée met en évidence la présence d’amidon dans une feuille éclairée.' },

  { s: 'biologie', g: '8e', d: 'Facile', q: 'Dans quel organe se termine l’essentiel de la digestion et passe le glucose dans le sang ?', c: ['L’intestin grêle', 'L’œsophage', 'Le gros intestin', 'La trachée'], i: 0, e: 'Les villosités de l’intestin grêle assurent l’absorption des nutriments.' },
  { s: 'biologie', g: '8e', d: 'Facile', q: 'Quel type de moustique transmet le paludisme ?', c: ['L’Anophèle femelle', 'L’Anophèle mâle', 'La mouche domestique', 'Le criquet'], i: 0, e: 'Seule la femelle pique pour nourrir ses œufs et peut transmettre le Plasmodium.' },
  { s: 'biologie', g: '8e', d: 'Moyen', q: 'Quel vaisseau sanguin part toujours du cœur vers les organes ?', c: ['Une artère', 'Une veine', 'Un alvéole', 'Un néphron'], i: 0, e: 'Les artères transportent le sang éjecté par les ventricules du cœur.' },
  { s: 'biologie', g: '8e', d: 'Moyen', q: 'Au niveau de quelle structure pulmonaire le dioxygène passe-t-il dans le sang ?', c: ['Les alvéoles pulmonaires', 'Le larynx', 'Les narines', 'Le diaphragme'], i: 0, e: 'Les parois très fines et riches en capillaires des alvéoles permettent les échanges gazeux.' },
  { s: 'biologie', g: '8e', d: 'Facile', q: 'Quelle protéine des globules rouges fixe le dioxygène ?', c: ['L’hémoglobine', 'L’insuline', 'L’amylase', 'La kératine'], i: 0, e: 'L’hémoglobine donne sa couleur rouge au sang et transporte O₂.' },
  { s: 'biologie', g: '8e', d: 'Moyen', q: 'À quel groupe alimentaire appartiennent le manioc, le riz et le fonio ?', c: ['Glucides (aliments énergétiques)', 'Lipides purs', 'Sels minéraux', 'Vitamines uniquement'], i: 0, e: 'Riches en amidon, les céréales et tubercules fournissent l’énergie (glucides).' },
  { s: 'biologie', g: '8e', d: 'Moyen', q: 'Quelle mesure prévient efficacement le paludisme pendant le sommeil ?', c: ['Dormir sous moustiquaire imprégnée (MILDA)', 'Boire du café le soir', 'Éviter les fruits', 'Fermer les cahiers'], i: 0, e: 'La moustiquaire imprégnée bloque les piqûres nocturnes d’Anophèles.' },
  { s: 'biologie', g: '8e', d: 'Difficile', q: 'En quel nutriment simple l’amylase salivaire et pancréatique découpe-t-elle l’amidon ?', c: ['En glucose', 'En acides gras', 'En urée', 'En cholestérol'], i: 0, e: 'La digestion chimique de l’amidon donne du glucose soluble.' },
  { s: 'biologie', g: '8e', d: 'Facile', q: 'Quelle classe d’aliments sert surtout de bâtisseur pour les muscles et la croissance ?', c: ['Les protides (protéines)', 'Les sucres rapides', 'L’eau gazeuse', 'Les colorants'], i: 0, e: 'Viande, poisson, œufs, haricots et arachide apportent les protéines.' },
  { s: 'biologie', g: '8e', d: 'Difficile', q: 'Quel organe filtre le sang pour éliminer l’urée sous forme d’urine ?', c: ['Les reins', 'L’estomac', 'Le pancréas', 'La rate'], i: 0, e: 'Les reins assurent l’excrétion urinaire des déchets azotés.' },

  { s: 'biologie', g: '9e', d: 'Facile', q: 'Quel centre nerveux commande directement un réflexe médullaire simple ?', c: ['La moelle épinière', 'Le cervelet uniquement', 'L’estomac', 'La rétine'], i: 0, e: 'L’arc réflexe médullaire passe par la moelle épinière pour une réaction ultra-rapide.' },
  { s: 'biologie', g: '9e', d: 'Facile', q: 'Comment appelle-t-on le nerf qui transmet un message de l’organe des sens vers le cerveau ?', c: ['Nerf sensitif', 'Nerf moteur', 'Artère carotide', 'Tendon'], i: 0, e: 'Les nerfs sensitifs conduisent les informations sensorielles vers les centres nerveux.' },
  { s: 'biologie', g: '9e', d: 'Moyen', q: 'Où se produit normalement la fécondation entre spermatozoïde et ovule chez la femme ?', c: ['Dans les trompes', 'Dans l’estomac', 'Dans le vagin', 'Dans la vessie'], i: 0, e: 'La rencontre des gamètes a lieu dans le tiers supérieur de la trompe utérine.' },
  { s: 'biologie', g: '9e', d: 'Moyen', q: 'Comment s’appelle la fixation de l’embryon dans la muqueuse de l’utérus ?', c: ['La nidation', 'L’ovulation', 'La germination', 'La respiration'], i: 0, e: 'Environ une semaine après la fécondation, l’embryon s’implante : c’est la nidation.' },
  { s: 'biologie', g: '9e', d: 'Facile', q: 'Quelle famille de roches provient du refroidissement d’un magma (ex. granite, basalte) ?', c: ['Roches magmatiques', 'Roches sédimentaires', 'Roches organiques', 'Roches glaciaires'], i: 0, e: 'Granite et basalte résultent du refroidissement du magma.' },
  { s: 'biologie', g: '9e', d: 'Moyen', q: 'Quel minerai guinéen se forme par altération tropicale intense de roches riches en aluminium ?', c: ['La bauxite', 'La houille', 'Le sel gemme', 'Le calcaire'], i: 0, e: 'Le lessivage tropical concentre les oxydes d’aluminium en gisements de bauxite.' },
  { s: 'biologie', g: '9e', d: 'Moyen', q: 'Quel moyen de contraception protège en même temps contre les IST et le VIH ?', c: ['Le préservatif', 'La pilule', 'Le stérilet', 'Le thermomètre'], i: 0, e: 'Seul le préservatif crée une barrière efficace contre les infections sexuellement transmissibles.' },
  { s: 'biologie', g: '9e', d: 'Difficile', q: 'Quelle zone de la rétine transmet l’information visuelle vers le cerveau via le nerf optique ?', c: ['Les photorécepteurs (cônes et bâtonnets)', 'La cornée seule', 'Le cristallin', 'L’iris'], i: 0, e: 'La lumière excitée sur la rétine est transformée en influx nerveux optique.' },
  { s: 'biologie', g: '9e', d: 'Moyen', q: 'Quelle pratique agricole détruit la microfaune et favorise l’érosion des collines du Fouta ?', c: ['Les feux de brousse', 'Le compostage', 'Le reboisement', 'La culture en terrasses'], i: 0, e: 'Les feux de brousse dénudent les sols exposés aux pluies tropicales.' },
  { s: 'biologie', g: '9e', d: 'Difficile', q: 'Quelles roches se forment par accumulation et tassement de débris au fond de l’eau ?', c: ['Roches sédimentaires', 'Roches volcaniques', 'Roches basaltiques', 'Roches météoriques'], i: 0, e: 'Grès, argiles et calcaires sont des roches sédimentaires stratifiées.' },

  { s: 'biologie', g: '10e', d: 'Facile', q: 'Combien de chromosomes contient un gamète humain (ovule ou spermatozoïde) ?', c: ['23', '46', '92', '12'], i: 0, e: 'La méiose réduit de moitié le nombre de chromosomes : n = 23.' },
  { s: 'biologie', g: '10e', d: 'Moyen', q: 'Quelle division cellulaire produit deux cellules filles génétiquement identiques pour la croissance ?', c: ['La mitose', 'La méiose', 'La fécondation', 'La phagocytose'], i: 0, e: 'La mitose conserve le nombre 2n = 46 chromosomes.' },
  { s: 'biologie', g: '10e', d: 'Facile', q: 'Contre quel type de microbe les antibiotiques sont-ils efficaces ?', c: ['Les bactéries uniquement', 'Les virus uniquement', 'Les champignons seulement', 'Tous les microbes'], i: 0, e: 'Les antibiotiques ciblent les bactéries et sont inactifs contre les virus.' },
  { s: 'biologie', g: '10e', d: 'Moyen', q: 'Quelle méthode confère une immunité active durable avant de tomber malade ?', c: ['La vaccination', 'La sérothérapie', 'L’antisepsie externe', 'La radiographie'], i: 0, e: 'Le vaccin éduque les lymphocytes mémoire pour une protection durable.' },
  { s: 'biologie', g: '10e', d: 'Moyen', q: 'Dans le sang, comment s’appelle la réaction rapide où certains globules blancs englobent et digèrent un microbe ?', c: ['La phagocytose', 'La coagulation', 'La mitose', 'L’agglutination'], i: 0, e: 'Les phagocytes assurent une défense non spécifique rapide dès l’entrée d’un microbe.' },
  { s: 'biologie', g: '10e', d: 'Difficile', q: 'Quelle molécule constitue le support de l’information héréditaire dans les chromosomes ?', c: ['L’ADN (acide désoxyribonucléique)', 'L’amidon', 'Le glycogène', 'La cellulose'], i: 0, e: 'Chaque chromosome contient une longue molécule d’ADN portant les gènes.' },
  { s: 'biologie', g: '10e', d: 'Moyen', q: 'Que signifie le terme « antisepsie » en hygiène médicale ?', c: ['Éliminer les microbes déjà présents sur une plaie', 'Stériliser un outil neuf', 'Vacciner un nourrisson', 'Injecter du sérum'], i: 0, e: 'L’asepsie prévient toute contamination ; l’antisepsie détruit les microbes sur une zone infectée.' },
  { s: 'biologie', g: '10e', d: 'Difficile', q: 'Si un père transmet Y et la mère X, quel est le sexe génétique de l’enfant ?', c: ['Masculin (XY)', 'Féminin (XX)', 'Indéterminé', 'Triploïde'], i: 0, e: 'C’est le spermatozoïde (X ou Y) qui détermine le sexe de l’embryon.' },
  { s: 'biologie', g: '10e', d: 'Facile', q: 'Quelles cellules sanguines permettent la coagulation lors d’une coupure ?', c: ['Les plaquettes', 'Les globules rouges', 'Les neurones', 'Les ostéocytes'], i: 0, e: 'Les plaquettes forment le clou plaquettaire stoppant l’hémorragie.' },
  { s: 'biologie', g: '10e', d: 'Difficile', q: 'Un allèle récessif s’exprime dans le phénotype uniquement s’il est présent en :', c: ['Deux exemplaires (homozygote)', 'Un seul exemplaire', 'Aucun exemplaire', 'Trois exemplaires'], i: 0, e: 'Face à un allèle dominant, l’allèle récessif reste masqué chez l’hétérozygote.' },

  // ECM (10 par niveau = 40)
  { s: 'ecm', g: '7e', d: 'Facile', q: 'Dans quel ordre apparaissent les trois bandes verticales du drapeau guinéen de la hampe vers l’extérieur ?', c: ['Rouge – Jaune – Vert', 'Vert – Jaune – Rouge', 'Jaune – Rouge – Vert', 'Rouge – Vert – Jaune'], i: 0, e: 'De gauche à droite (à partir du mât) : Rouge, Jaune, Vert.' },
  { s: 'ecm', g: '7e', d: 'Facile', q: 'Quel document officiel prouve l’identité et l’âge d’un enfant dès sa naissance ?', c: ['L’acte de naissance', 'Le bulletin trimestriel', 'Le passeport touristique', 'Le permis de conduire'], i: 0, e: 'La déclaration à l’état civil délivre l’acte de naissance.' },
  { s: 'ecm', g: '7e', d: 'Moyen', q: 'Que signifie un panneau routier triangulaire bordé de rouge ?', c: ['Un danger à anticiper', 'Une interdiction stricte', 'Une obligation', 'Une aire de stationnement'], i: 0, e: 'Triangle = danger · Cercle rouge = interdiction · Cercle bleu = obligation.' },
  { s: 'ecm', g: '7e', d: 'Facile', q: 'Que symbolise la couleur verte du drapeau national guinéen ?', c: ['La végétation et l’agriculture', 'Les minerais du sous-sol', 'Le sang des martyrs', 'Les frontières maritimes'], i: 0, e: 'Le vert rappelle la forêt, la végétation et le travail agricole.' },
  { s: 'ecm', g: '7e', d: 'Moyen', q: 'Qui a adapté l’air musical de l’hymne national guinéen « Liberté » ?', c: ['Keïta Fodéba', 'Camara Laye', 'Alpha Yaya Diallo', 'Sékou Touré'], i: 0, e: 'Keïta Fodéba composa les paroles sur un air célèbre dédié à Alpha Yaya.' },
  { s: 'ecm', g: '7e', d: 'Facile', q: 'Avant de traverser une route en ville, que doit faire le piéton ?', c: ['Regarder à gauche, puis à droite, puis encore à gauche', 'Courir sans regarder', 'Traverser au feu vert des voitures', 'Marcher le dos aux véhicules'], i: 0, e: 'Vérifier les deux sens de circulation sur un passage protégé protège des accidents.' },
  { s: 'ecm', g: '7e', d: 'Moyen', q: 'Parmi ces attitudes, laquelle traduit le respect du bien public au collège ?', c: ['Prendre soin des tables-bancs et des manuels', 'Écrire sur les murs', 'Laisser couler les robinets', 'Casser les vitres'], i: 0, e: 'Le matériel scolaire appartient à toute la communauté éducative.' },
  { s: 'ecm', g: '7e', d: 'Moyen', q: 'Quel mot complète la devise de la Guinée : « Travail – Justice – ___ » ?', c: ['Solidarité', 'Liberté', 'Progrès', 'Fraternité'], i: 0, e: 'La devise officielle est « Travail – Justice – Solidarité ».' },
  { s: 'ecm', g: '7e', d: 'Facile', q: 'Où doit-on déclarer la naissance d’un nouveau-né ?', c: ['À la mairie / centre d’état civil', 'À la gare routière', 'À la pharmacie', 'À la poste'], i: 0, e: 'Le service d’état civil de la commune ou sous-préfecture enregistre les naissances.' },
  { s: 'ecm', g: '7e', d: 'Difficile', q: 'Quel comportement traduit la solidarité de voisinage ?', c: ['Aider une personne âgée ou un camarade en difficulté', 'Se moquer des plus jeunes', 'Refuser le dialogue', 'Dégrader le forage'], i: 0, e: 'La solidarité repose sur l’entraide et le respect mutuel.' },

  { s: 'ecm', g: '8e', d: 'Facile', q: 'Qui dirige l’exécutif d’une commune en République de Guinée ?', c: ['Le maire (président du conseil communal)', 'Le proviseur', 'Le juge d’instruction', 'Le préfet maritime'], i: 0, e: 'Le maire et le conseil communal gèrent les affaires locales de la commune.' },
  { s: 'ecm', g: '8e', d: 'Facile', q: 'Quel est le sens du sigle CIDE adopté en 1989 ?', c: ['Convention internationale des droits de l’enfant', 'Code international du développement économique', 'Comité d’instruction des écoles', 'Charte d’indépendance de l’éducation'], i: 0, e: 'La CIDE protège les droits fondamentaux de chaque enfant.' },
  { s: 'ecm', g: '8e', d: 'Moyen', q: 'Que signifie la règle écologique des 3R ?', c: ['Réduire, Réutiliser, Recycler', 'Ralentir, Réparer, Répéter', 'Ramasser, Rincer, Rejeter', 'Reboiser, Récolter, Répartir'], i: 0, e: 'Réduire les déchets à la source, réutiliser ce qui peut l’être et recycler.' },
  { s: 'ecm', g: '8e', d: 'Moyen', q: 'Quel droit fondamental est garanti à chaque enfant en âge scolaire ?', c: ['Le droit à l’éducation', 'Le travail en mine', 'L’impôt obligatoire', 'Le service militaire à 10 ans'], i: 0, e: 'Tout enfant a droit à l’instruction, à la santé et à la protection.' },
  { s: 'ecm', g: '8e', d: 'Moyen', q: 'Quelle conséquence directe provoquent les déchets plastiques jetés dans les caniveaux ?', c: ['Des inondations et maladies hydriques', 'Une meilleure fertilité', 'De l’eau potable', 'Moins de moustiques'], i: 0, e: 'Les caniveaux bouchés débordent en saison des pluies et favorisent les gîtes larvaires.' },
  { s: 'ecm', g: '8e', d: 'Facile', q: 'À quoi servent principalement les taxes et impôts locaux perçus par la commune ?', c: ['Financer écoles, marchés, forages et propreté', 'Enrichir des particuliers', 'Payer des amendes étrangères', 'Acheter des jeux'], i: 0, e: 'Les recettes communales financent les services publics de proximité.' },
  { s: 'ecm', g: '8e', d: 'Moyen', q: 'Comment appelle-t-on le transfert de certaines compétences de l’État aux collectivités locales ?', c: ['La décentralisation', 'La colonisation', 'La privatisation', 'L’exode rural'], i: 0, e: 'La décentralisation confie la gestion locale aux communes élues.' },
  { s: 'ecm', g: '8e', d: 'Difficile', q: 'Parmi ces échelons territoriaux guinéens, lequel est le plus vaste ?', c: ['La région administrative', 'La préfecture', 'La sous-préfecture', 'Le district'], i: 0, e: 'La région regroupe plusieurs préfectures, divisées en sous-préfectures et communes.' },
  { s: 'ecm', g: '8e', d: 'Facile', q: 'Quelle pratique renforce la lutte contre le réchauffement dans votre collège ?', c: ['Planter et entretenir des arbres', 'Brûler des plastiques dans la cour', 'Couper les jeunes plants', 'Gaspiller le papier'], i: 0, e: 'Les arbres absorbent du CO₂, procurent de l’ombre et protègent les sols.' },
  { s: 'ecm', g: '8e', d: 'Difficile', q: 'Quelle attitude est conforme au règlement face à un désaccord entre élèves ?', c: ['Recourir à la médiation et au dialogue', 'Répondre par la violence', 'Publier des insultes', 'Quitter l’école'], i: 0, e: 'La médiation pacifique préserve le climat scolaire.' },

  { s: 'ecm', g: '9e', d: 'Facile', q: 'En quelle année a été créée l’ONU pour maintenir la paix mondiale ?', c: ['1945', '1918', '1963', '1975'], i: 0, e: 'L’ONU fut fondée le 26 juin 1945 à San Francisco.' },
  { s: 'ecm', g: '9e', d: 'Facile', q: 'Où se trouve le siège de l’Union africaine (UA) ?', c: ['Addis-Abeba (Éthiopie)', 'Abuja', 'Conakry', 'Dakar'], i: 0, e: 'Le siège permanent de l’UA (ex-OUA) est à Addis-Abeba.' },
  { s: 'ecm', g: '9e', d: 'Moyen', q: 'En quelle année l’OUA a-t-elle été remplacée par l’Union africaine (UA) ?', c: ['2002', '1963', '1975', '1990'], i: 0, e: 'Créée en 1963, l’OUA est devenue Union africaine en 2002.' },
  { s: 'ecm', g: '9e', d: 'Facile', q: 'Quelle valeur consiste à accomplir son travail sans tricher ni accepter de pot-de-vin ?', c: ['La probité / l’intégrité', 'La négligence', 'Le favoritisme', 'La fraude'], i: 0, e: 'L’intégrité garantit la justice sociale et le mérite.' },
  { s: 'ecm', g: '9e', d: 'Moyen', q: 'Pourquoi est-il essentiel de maintenir les jeunes filles à l’école jusqu’au bout de leur scolarité ?', c: ['Pour l’égalité des droits et le progrès économique et sanitaire', 'Uniquement pour la cuisine', 'Pour réduire le nombre de classes', 'Aucune importance'], i: 0, e: 'L’éducation des filles améliore la santé familiale, l’économie et la citoyenneté.' },
  { s: 'ecm', g: '9e', d: 'Moyen', q: 'Quelle agence onusienne est spécialement chargée de l’éducation, de la science et de la culture ?', c: ['L’UNESCO', 'L’OMS', 'La FAO', 'L’OIT'], i: 0, e: 'L’UNESCO protège aussi le patrimoine mondial (comme le mont Nimba et Kouroukan Fouga).' },
  { s: 'ecm', g: '9e', d: 'Facile', q: 'En quelle année fut fondée la CEDEAO à Lagos ?', c: ['1975', '1958', '1989', '2000'], i: 0, e: 'La CEDEAO (ECOWAS) a été créée par le traité de Lagos en mai 1975.' },
  { s: 'ecm', g: '9e', d: 'Difficile', q: 'Quel danger représente la fraude lors d’un examen national comme le BEPC ?', c: ['Dévaloriser les diplômes et priver la société de compétences réelles', 'Aider tout le monde', 'Améliorer les notes nationales', 'Aucun effet'], i: 0, e: 'Un diplôme mérité assure des médecins, ingénieurs et enseignants compétents.' },
  { s: 'ecm', g: '9e', d: 'Moyen', q: 'Quel mot désigne le fait d’accepter et de respecter les opinions ou croyances d’autrui ?', c: ['La tolérance', 'L’intolérance', 'L’indifférence', 'L’autoritarisme'], i: 0, e: 'La tolérance rend possible la vie harmonieuse dans la diversité.' },
  { s: 'ecm', g: '9e', d: 'Difficile', q: 'Quelle agence des Nations unies s’occupe prioritairement de la santé mondiale ?', c: ['L’OMS', 'L’UNESCO', 'Le FMI', 'L’OMC'], i: 0, e: 'L’Organisation mondiale de la santé (OMS) coordonne la lutte contre les épidémies.' },

  { s: 'ecm', g: '10e', d: 'Facile', q: 'À quelle date l’ONU a-t-elle proclamé la Déclaration universelle des droits de l’homme (DUDH) ?', c: ['10 décembre 1948', '14 juillet 1789', '2 octobre 1958', '20 novembre 1989'], i: 0, e: 'La DUDH fut adoptée le 10 décembre 1948 au palais de Chaillot à Paris.' },
  { s: 'ecm', g: '10e', d: 'Moyen', q: 'Que signifie la présomption d’innocence ?', c: ['Tout accusé est considéré innocent tant que sa culpabilité n’est pas légalement prouvée', 'Un suspect est toujours coupable', 'Seul le maire juge', 'Pas besoin d’avocat'], i: 0, e: 'C’est une garantie fondamentale de l’État de droit.' },
  { s: 'ecm', g: '10e', d: 'Facile', q: 'Quel pouvoir est exercé par les cours et tribunaux ?', c: ['Le pouvoir judiciaire', 'Le pouvoir législatif', 'Le pouvoir exécutif', 'Le pouvoir communal'], i: 0, e: 'Les juges appliquent la loi et tranchent les litiges en toute indépendance.' },
  { s: 'ecm', g: '10e', d: 'Moyen', q: 'Quel principe garantit qu’un électeur choisisse librement sans pression ?', c: ['Le secret du vote (isoloir)', 'Le vote à main levée public', 'Le tirage au sort', 'Le vote censitaire'], i: 0, e: 'L’isoloir et l’enveloppe assurent le caractère secret du suffrage.' },
  { s: 'ecm', g: '10e', d: 'Moyen', q: 'Parmi ces propositions, laquelle est un devoir fiscal du citoyen ?', c: ['Payer ses impôts et taxes légales', 'Toucher une bourse', 'Voter blanc', 'Créer une association'], i: 0, e: 'L’impôt permet de financer routes, hôpitaux, sécurité et éducation nationale.' },
  { s: 'ecm', g: '10e', d: 'Difficile', q: 'Quel est le contraire d’un État de droit ?', c: ['L’arbitraire (pouvoir sans respect de la loi)', 'La séparation des pouvoirs', 'Le pluralisme', 'La Constitution'], i: 0, e: 'Dans un État de droit, même les dirigeants sont soumis à la Constitution.' },
  { s: 'ecm', g: '10e', d: 'Moyen', q: 'Quelle institution vote le budget annuel de l’État ?', c: ['Le Parlement (pouvoir législatif)', 'Les cours d’appel', 'Les mairies', 'Les chambres de commerce'], i: 0, e: 'Les représentants élus votent la loi de finances et contrôlent son exécution.' },
  { s: 'ecm', g: '10e', d: 'Facile', q: 'Que garantit la liberté d’expression dans une démocratie ?', c: ['Le droit d’exprimer ses idées dans le respect de la loi et d’autrui', 'Le droit de diffamer', 'La censure permanente', 'Le monopole d’un parti'], i: 0, e: 'Elle exclut toutefois l’injure, la diffamation et l’incitation à la haine.' },
  { s: 'ecm', g: '10e', d: 'Difficile', q: 'À quel âge devient-on électeur majeur en République de Guinée ?', c: ['18 ans', '15 ans', '25 ans', '30 ans'], i: 0, e: 'La majorité électorale et civile est fixée à 18 ans.' },
  { s: 'ecm', g: '10e', d: 'Moyen', q: 'Que sanctionne la justice pénale ?', c: ['Les infractions (contraventions, délits, crimes)', 'Uniquement les divorces', 'Les notes scolaires', 'Les contrats commerciaux seuls'], i: 0, e: 'La justice pénale sanctionne les actes troublant l’ordre public.' },

  // HISTOIRE (10 par niveau = 40)
  { s: 'histoire', g: '7e', d: 'Facile', q: 'Quel continent est reconnu par la science comme le berceau de l’humanité ?', c: ['L’Afrique', 'L’Europe', 'L’Amérique', 'L’Océanie'], i: 0, e: 'Les plus anciens fossiles d’hominidés ont été découverts en Afrique.' },
  { s: 'histoire', g: '7e', d: 'Facile', q: 'En Afrique de l’Ouest, quel nom donne-t-on aux détenteurs de la tradition orale ?', c: ['Les griots (djélis)', 'Les pharaons', 'Les scribes romains', 'Les mandarins'], i: 0, e: 'Les griots transmettent récits, généalogies et chants historiques de génération en génération.' },
  { s: 'histoire', g: '7e', d: 'Moyen', q: 'Quelle grande invention marque le passage du Paléolithique au Néolithique ?', c: ['L’agriculture et la sédentarisation', 'La machine à vapeur', 'L’imprimerie', 'La boussole'], i: 0, e: 'La maîtrise de l’agriculture et de l’élevage sédentarise les communautés humaines.' },
  { s: 'histoire', g: '7e', d: 'Facile', q: 'Quel fleuve a permis le développement de l’Égypte pharaonique ?', c: ['Le Nil', 'Le Niger', 'L’Amazone', 'Le Rhin'], i: 0, e: 'Hérodote appelait l’Égypte « un don du Nil » grâce à ses crues fertiles.' },
  { s: 'histoire', g: '7e', d: 'Moyen', q: 'Comment appelle-t-on l’écriture sacrée de l’Égypte antique ?', c: ['Les hiéroglyphes', 'Le cunéiforme', 'L’alphabet latin', 'Le braille'], i: 0, e: 'Les hiéroglyphes étaient gravés sur les temples ou écrits sur papyrus par les scribes.' },
  { s: 'histoire', g: '7e', d: 'Facile', q: 'Quelle était la capitale de l’ancien Empire du Ghana (Wagadou) ?', c: ['Koumbi Saleh', 'Niani', 'Gao', 'Conakry'], i: 0, e: 'Koumbi Saleh (au sud de l’actuelle Mauritanie) était la capitale du Wagadou.' },
  { s: 'histoire', g: '7e', d: 'Moyen', q: 'Quels deux produits majeurs alimentaient le commerce transsaharien sous le Ghana ?', c: ['L’or et le sel', 'Le pétrole et l’acier', 'Le café et le cacao', 'Le maïs et le caoutchouc'], i: 0, e: 'Les caravanes échangeaient le sel du Sahara contre l’or des régions de Bambouk et Bouré.' },
  { s: 'histoire', g: '7e', d: 'Moyen', q: 'Quel titre portait le roi de l’Empire du Ghana ?', c: ['Kaya Maghan (maître de l’or)', 'Pharaon', 'Almamy', 'Empereur'], i: 0, e: 'Le souverain contrôlait les pépites d’or et les routes commerciales.' },
  { s: 'histoire', g: '7e', d: 'Difficile', q: 'Quelle période historique précède l’invention de l’écriture ?', c: ['La Préhistoire', 'Le Moyen Âge', 'Les Temps modernes', 'L’Époque contemporaine'], i: 0, e: 'L’Histoire au sens strict commence avec l’apparition de l’écriture vers 3300 av. J.-C.' },
  { s: 'histoire', g: '7e', d: 'Difficile', q: 'Quelle ville du haut Niger était l’un des principaux bassins aurifères ouest-africains ?', c: ['Le Bouré (Siguiri)', 'Tombouctou', 'Agadès', 'Le Caire'], i: 0, e: 'Les gisements du Bouré (région de Siguiri en Haute-Guinée) alimentèrent Ghana et Mali.' },

  { s: 'histoire', g: '8e', d: 'Facile', q: 'En quelle année Soundiata Keïta a-t-il remporté la bataille décisive de Kirina ?', c: ['1235', '1492', '1789', '1898'], i: 0, e: 'La victoire de Kirina (1235) précède l’assemblée de Kouroukan Fouga (1236).' },
  { s: 'histoire', g: '8e', d: 'Moyen', q: 'Quel empereur du Mali effectua un célèbre pèlerinage à La Mecque en 1324 ?', c: ['Kankou Moussa (Mansa Moussa)', 'Soundiata Keïta', 'Askia Mohamed', 'Sonni Ali Ber'], i: 0, e: 'Son faste fit connaître la richesse du Mali jusqu’en Méditerranée et en Europe.' },
  { s: 'histoire', g: '8e', d: 'Moyen', q: 'Quelle ville du Songhaï abritait la célèbre université de Sankoré ?', c: ['Tombouctou', 'Koumbi Saleh', 'Kankan', 'Bissandougou'], i: 0, e: 'Tombouctou rayonnait par ses savants et ses milliers de manuscrits.' },
  { s: 'histoire', g: '8e', d: 'Moyen', q: 'Quelle était la capitale politique de l’État confédéral du Fouta-Djalon au XVIIIe–XIXe siècle ?', c: ['Timbo', 'Conakry', 'Kindia', 'Siguiri'], i: 0, e: 'Timbo (près de Mamou) était le siège central des almamys et des neuf diwé.' },
  { s: 'histoire', g: '8e', d: 'Facile', q: 'Quels trois continents étaient reliés par le commerce triangulaire ?', c: ['Europe, Afrique, Amériques', 'Asie, Océanie, Afrique', 'Europe, Asie, Australie', 'Afrique, Antarctique, Europe'], i: 0, e: 'Les navires partaient d’Europe vers l’Afrique puis les Amériques avant de rentrer en Europe.' },
  { s: 'histoire', g: '8e', d: 'Moyen', q: 'Quelle île des Antilles proclama son indépendance dès 1804 après la révolte des esclaves ?', c: ['Haïti', 'La Martinique', 'Cuba', 'La Jamaïque'], i: 0, e: 'Toussaint Louverture puis Dessalines menèrent Haïti à l’indépendance en 1804.' },
  { s: 'histoire', g: '8e', d: 'Difficile', q: 'En quelle année la France a-t-elle aboli définitivement l’esclavage sous l’impulsion de Victor Schœlcher ?', c: ['1848', '1789', '1885', '1914'], i: 0, e: 'Le décret du 27 avril 1848 mit officiellement fin à l’esclavage dans les colonies françaises.' },
  { s: 'histoire', g: '8e', d: 'Moyen', q: 'Quelle bataille de 1591 provoqua l’effondrement de l’Empire Songhaï face au Maroc ?', c: ['La bataille de Tondibi', 'La bataille de Kirina', 'La bataille de Porédaka', 'La bataille d’Adoua'], i: 0, e: 'Les troupes armées de mousquets du pacha Djouder battirent l’armée songhaï à Tondibi.' },
  { s: 'histoire', g: '8e', d: 'Facile', q: 'Quelles deux familles exerçaient le pouvoir en alternance au Fouta-Djalon ?', c: ['Alfaya et Soriya', 'Keïta et Kanté', 'Touré et Konaté', 'Sangaré et Sylla'], i: 0, e: 'L’alternance tous les deux ans entre Alfaya et Soriya assurait l’équilibre de la confédération.' },
  { s: 'histoire', g: '8e', d: 'Difficile', q: 'Quel patrimoine de 1236 originaire du haut Niger et du Manden est inscrit à l’UNESCO ?', c: ['La Charte de Kouroukan Fouga', 'Le Code civil de 1804', 'La Magna Carta', 'Le Traité de Versailles'], i: 0, e: 'Proclamée en 1236, la Charte du Manden promeut paix sociale et respect de la vie.' },

  { s: 'histoire', g: '9e', d: 'Facile', q: 'Quelles années encadrent la Conférence de Berlin qui fixa les règles du partage de l’Afrique ?', c: ['1884–1885', '1789–1799', '1914–1918', '1954–1958'], i: 0, e: 'Réunie d’octobre 1884 à février 1885, elle accéléra la conquête coloniale.' },
  { s: 'histoire', g: '9e', d: 'Facile', q: 'En quelle année et où l’Almamy Samory Touré fut-il capturé ?', c: ['1898 à Guélémou', '1911 à Labé', '1882 à Kankan', '1900 à Dakar'], i: 0, e: 'Capturé en septembre 1898 à Guélémou (Côte d’Ivoire), il fut déporté au Gabon.' },
  { s: 'histoire', g: '9e', d: 'Moyen', q: 'Quel héros du Fouta-Djalon combattit à Porédaka en novembre 1896 ?', c: ['Bokar Biro Barry', 'Soundiata Keïta', 'Kankou Moussa', 'Dinah Salifou'], i: 0, e: 'L’Almamy Bokar Biro Barry préféra combattre à Porédaka plutôt que céder sa souveraineté.' },
  { s: 'histoire', g: '9e', d: 'Moyen', q: 'Quel roi de Labé fut déporté au Dahomey puis en Mauritanie par l’administration coloniale ?', c: ['Alpha Yaya Diallo', 'Karamoko Alfa', 'Tiéba Traoré', 'Béhanzin'], i: 0, e: 'Alpha Yaya Diallo resta un symbole de fierté célébré par l’hymne guinéen.' },
  { s: 'histoire', g: '9e', d: 'Facile', q: 'Quelle date célèbre la prise de la Bastille lors de la Révolution française ?', c: ['14 juillet 1789', '26 août 1789', '2 octobre 1958', '11 novembre 1918'], i: 0, e: 'Le peuple parisien prit la forteresse royale de la Bastille le 14 juillet 1789.' },
  { s: 'histoire', g: '9e', d: 'Moyen', q: 'Quelle invention de James Watt a propulsé la première révolution industrielle ?', c: ['La machine à vapeur', 'Internet', 'L’avion à réaction', 'La centrale nucléaire'], i: 0, e: 'Alimentée au charbon, la machine à vapeur transforma usines, locomotives et navires.' },
  { s: 'histoire', g: '9e', d: 'Moyen', q: 'De quel peuple côtier du Rio Nunez Dinah Salifou était-il le roi ?', c: ['Les Nalou', 'Les Mossi', 'Les Haoussa', 'Les Zoulous'], i: 0, e: 'Dinah Salifou défendit les intérêts du Rio Nunez (région de Boké).' },
  { s: 'histoire', g: '9e', d: 'Difficile', q: 'En quelle année fut achevée la ligne de chemin de fer Conakry–Kankan ?', c: ['1914', '1850', '1960', '1995'], i: 0, e: 'Entamée en 1900, la voie ferrée atteignit Kankan (662 km) en 1914.' },
  { s: 'histoire', g: '9e', d: 'Difficile', q: 'Quel texte adopté le 26 août 1789 proclama que les hommes naissent libres et égaux en droits ?', c: ['La Déclaration des droits de l’homme et du citoyen (DDHC)', 'Le Code noir', 'La Charte de l’Atlantique', 'Le Traité de Berlin'], i: 0, e: 'La DDHC de 1789 posa les bases des libertés civiques modernes.' },
  { s: 'histoire', g: '9e', d: 'Moyen', q: 'Que signifie le sigle AOF créé en 1895 pour regrouper huit colonies dont la Guinée ?', c: ['Afrique Occidentale Française', 'Alliance Ouverte Francophone', 'Association Ouest-Africaine des Forêts', 'Assemblée Orientale Fédérale'], i: 0, e: 'Le gouverneur général de l’AOF résidait à Saint-Louis puis à Dakar.' },

  { s: 'histoire', g: '10e', d: 'Facile', q: 'Quelles dates bornent la Seconde Guerre mondiale en Europe et dans le monde ?', c: ['1939–1945', '1914–1918', '1947–1991', '1958–1962'], i: 0, e: 'De septembre 1939 (Pologne) à septembre 1945 (capitulation du Japon).' },
  { s: 'histoire', g: '10e', d: 'Moyen', q: 'Quelle conférence coloniale française s’est tenue en Afrique centrale en janvier 1944 ?', c: ['La conférence de Brazzaville', 'La conférence de Yalta', 'La conférence de Bandung', 'La conférence de Bamako'], i: 0, e: 'En 1944 à Brazzaville, le général de Gaulle reconnut le rôle de l’Afrique et annonça l’abolition du travail forcé.' },
  { s: 'histoire', g: '10e', d: 'Facile', q: 'Quel pays d’Afrique subsaharienne devint indépendant dès 1957 sous la conduite de Kwame Nkrumah ?', c: ['Le Ghana', 'La Guinée', 'Le Sénégal', 'Le Mali'], i: 0, e: 'L’ancienne Gold Coast devint le Ghana indépendant le 6 mars 1957.' },
  { s: 'histoire', g: '10e', d: 'Moyen', q: 'Quel parti dirigea la mobilisation pour le « Non » guinéen au référendum du 28 septembre 1958 ?', c: ['Le PDG-RDA', 'Le FLN', 'Le PCF', 'L’ANC'], i: 0, e: 'Le Parti démocratique de Guinée (section du RDA) porta le vote « Non » à plus de 95 %.' },
  { s: 'histoire', g: '10e', d: 'Moyen', q: 'Quelle loi-cadre de 1956 accorda une autonomie interne accrue aux territoires d’outre-mer ?', c: ['La loi-cadre Defferre', 'La loi Houphouët-Boigny', 'Le plan Marshall', 'Le pacte de Varsovie'], i: 0, e: 'Adoptée en juin 1956, elle instaura le suffrage universel et des conseils de gouvernement.' },
  { s: 'histoire', g: '10e', d: 'Facile', q: 'Combien d’anciennes colonies africaines accédèrent à l’indépendance durant la seule année 1960 ?', c: ['17 pays', '2 pays', '40 pays', '5 pays'], i: 0, e: '1960 est surnommée l’« Année de l’Afrique » avec 17 indépendances.' },
  { s: 'histoire', g: '10e', d: 'Moyen', q: 'Comment appelait-on la confrontation idéologique entre États-Unis et URSS (1947–1991) ?', c: ['La Guerre froide', 'La Guerre de Cent Ans', 'La Première Guerre mondiale', 'La Reconquista'], i: 0, e: 'Les deux superpuissances s’affrontèrent par crises et alliances interposées sans conflit direct.' },
  { s: 'histoire', g: '10e', d: 'Difficile', q: 'Quelle crise d’octobre 1962 amena États-Unis et URSS au bord de la guerre nucléaire ?', c: ['La crise des missiles de Cuba', 'Le blocus de Berlin', 'La guerre du Vietnam', 'La crise de Suez'], i: 0, e: 'La crise de Cuba de 1962 fit prendre conscience de la nécessité d’un téléphone rouge.' },
  { s: 'histoire', g: '10e', d: 'Difficile', q: 'En quelle année l’URSS a-t-elle été dissoute, mettant fin à la Guerre froide ?', c: ['1991', '1989', '1975', '2001'], i: 0, e: 'Après la chute du mur (1989), l’URSS éclata en 15 républiques en décembre 1991.' },
  { s: 'histoire', g: '10e', d: 'Moyen', q: 'Quel dirigeant ouest-africain reçut la Guinée avec Sékou Touré pour former l’Union Ghana-Guinée en novembre 1958 ?', c: ['Kwame Nkrumah', 'Nelson Mandela', 'Patrice Lumumba', 'Jomo Kenyatta'], i: 0, e: 'Le Ghana accorda un prêt et soutint immédiatement la jeune République de Guinée.' },

  // GÉOGRAPHIE (10 par niveau = 40)
  { s: 'geographie', g: '7e', d: 'Facile', q: 'Quelle ligne imaginaire divise la Terre en hémisphère Nord et hémisphère Sud ?', c: ['L’Équateur (0°)', 'Le méridien de Greenwich', 'Le tropique du Cancer', 'Le cercle polaire'], i: 0, e: 'L’Équateur est le parallèle de référence (0° de latitude).' },
  { s: 'geographie', g: '7e', d: 'Facile', q: 'Dans quel fuseau horaire se trouve Conakry toute l’année ?', c: ['GMT +0', 'GMT +3', 'GMT −5', 'GMT +2'], i: 0, e: 'La Guinée est alignée sur le temps universel GMT.' },
  { s: 'geographie', g: '7e', d: 'Moyen', q: 'Quel vent sec chargé de poussière souffle du Sahara vers la Guinée de décembre à avril ?', c: ['L’harmattan', 'La mousson', 'Le mistral', 'Le blizzard'], i: 0, e: 'L’harmattan souffle du nord-est pendant la saison sèche.' },
  { s: 'geographie', g: '7e', d: 'Moyen', q: 'Quel vent humide venu de l’Atlantique apporte les pluies d’hivernage en Guinée ?', c: ['La mousson du Sud-Ouest', 'L’harmattan', 'L’alizé polaire', 'Le sirocco'], i: 0, e: 'La mousson atlantique arrose abondamment le littoral et le massif guinéen de mai à octobre.' },
  { s: 'geographie', g: '7e', d: 'Facile', q: 'Quel est le point culminant de la Moyenne-Guinée (Fouta-Djalon) ?', c: ['Le Mont Loura (1 515 m)', 'Le Mont Nimba', 'Le Mont Kakoulima', 'Le Pic de Fon'], i: 0, e: 'Le Mont Loura (Dame de Mali) culmine à 1 515 m au Fouta-Djalon.' },
  { s: 'geographie', g: '7e', d: 'Moyen', q: 'Quelle région naturelle regroupe Kankan, Siguiri, Kouroussa et Faranah ?', c: ['La Haute-Guinée', 'La Basse-Guinée', 'La Moyenne-Guinée', 'La Guinée Forestière'], i: 0, e: 'La Haute-Guinée est un plateau de savane drainé par le haut bassin du Niger.' },
  { s: 'geographie', g: '7e', d: 'Facile', q: 'Quelle formation végétale pousse sur les vases côtières salées de Basse-Guinée ?', c: ['La mangrove', 'La steppe désertique', 'La toundra', 'La taïga'], i: 0, e: 'Les palétuviers de la mangrove protègent les littoraux de Kamsar à Forécariah.' },
  { s: 'geographie', g: '7e', d: 'Difficile', q: 'Quelle est la superficie officielle de la République de Guinée ?', c: ['245 857 km²', '120 000 km²', '540 000 km²', '85 000 km²'], i: 0, e: 'La Guinée s’étend sur 245 857 km² en Afrique de l’Ouest.' },
  { s: 'geographie', g: '7e', d: 'Moyen', q: 'Dans quelle région naturelle se trouvent N’Zérékoré, Macenta et Guéckédou ?', c: ['La Guinée Forestière', 'La Basse-Guinée', 'La Haute-Guinée', 'La Moyenne-Guinée'], i: 0, e: 'La Guinée Forestière occupe le sud-est montagneux et forestier.' },
  { s: 'geographie', g: '7e', d: 'Difficile', q: 'Quelle grandeur indique la distance angulaire à l’Est ou à l’Ouest du méridien de Greenwich ?', c: ['La longitude', 'La latitude', 'L’altitude', 'L’amplitude thermique'], i: 0, e: 'Latitude = Nord/Sud · Longitude = Est/Ouest.' },

  { s: 'geographie', g: '8e', d: 'Facile', q: 'Quel fleuve prend sa source en Guinée près de Faranah et traverse quatre pays jusqu’au golfe de Guinée ?', c: ['Le fleuve Niger (Djoliba)', 'Le fleuve Congo', 'Le Nil', 'Le Zambèze'], i: 0, e: 'Long de 4 180 km, le Niger prend sa source aux confins guinéo-léonais.' },
  { s: 'geographie', g: '8e', d: 'Moyen', q: 'Quel sommet africain culmine à 5 895 m en Tanzanie ?', c: ['Le Kilimandjaro', 'Le Mont Nimba', 'Le Mont Cameroun', 'Le Toubkal'], i: 0, e: 'Le Kilimandjaro est le point le plus élevé du continent africain.' },
  { s: 'geographie', g: '8e', d: 'Facile', q: 'Quel fleuve est formé par la confluence du Bafing (né en Guinée) et du Bakoye ?', c: ['Le fleuve Sénégal', 'Le fleuve Gambie', 'Le fleuve Mano', 'Le fleuve Volta'], i: 0, e: 'Le Bafing descend du Fouta-Djalon pour former le fleuve Sénégal à Bafoulabé.' },
  { s: 'geographie', g: '8e', d: 'Moyen', q: 'Comment calcule-t-on la densité de population d’un pays ?', c: ['Population totale ÷ Superficie (en hab/km²)', 'Superficie × Natalité', 'Nombre de villes ÷ Population', 'Importations ÷ Exportations'], i: 0, e: 'La densité mesure le nombre moyen d’habitants par kilomètre carré.' },
  { s: 'geographie', g: '8e', d: 'Moyen', q: 'Quels sont les trois piliers du développement durable ?', c: ['Économie, social et environnement', 'Armée, commerce et sport', 'Charbon, pétrole et gaz', 'Urbanisme, route et air'], i: 0, e: 'Un projet durable doit être économiquement viable, socialement équitable et écologiquement sain.' },
  { s: 'geographie', g: '8e', d: 'Facile', q: 'Quel fleuve d’Afrique centrale possède le deuxième plus grand débit au monde après l’Amazone ?', c: ['Le fleuve Congo', 'Le Nil', 'Le Limpopo', 'Le Konkouré'], i: 0, e: 'Le Congo traverse la cuvette équatoriale et l’Équateur deux fois.' },
  { s: 'geographie', g: '8e', d: 'Moyen', q: 'Quel phénomène pousse de nombreux jeunes ruraux vers Conakry ou les zones minières ?', c: ['L’exode rural', 'L’immigration polaire', 'La reforestation', 'La baisse démographique'], i: 0, e: 'La recherche d’emplois et d’études alimente l’urbanisation rapide.' },
  { s: 'geographie', g: '8e', d: 'Difficile', q: 'Quelle structure démographique décrit une population où plus de 60 % des habitants ont moins de 25 ans ?', c: ['Une pyramide des âges à base large', 'Une pyramide inversée vieillissante', 'Une population en déclin', 'Une population nulle'], i: 0, e: 'Une forte natalité élargit la base de la pyramide des âges.' },
  { s: 'geographie', g: '8e', d: 'Difficile', q: 'Comment nomme-t-on l’écart entre le taux de natalité et le taux de mortalité ?', c: ['Le taux d’accroissement naturel', 'La balance commerciale', 'La densité nette', 'Le solde migratoire'], i: 0, e: 'Accroissement naturel = natalité − mortalité.' },
  { s: 'geographie', g: '8e', d: 'Facile', q: 'Quel désert chaud est le plus vaste du monde, au nord du continent africain ?', c: ['Le Sahara', 'Le Kalahari', 'Le Namib', 'L’Atacama'], i: 0, e: 'Le Sahara couvre près de 9 millions de km² au nord de l’Afrique.' },

  { s: 'geographie', g: '9e', d: 'Facile', q: 'Quelle céréale traditionnelle très nutritive est emblématique du Fouta-Djalon ?', c: ['Le fonio', 'Le blé tendre', 'L’orge', 'Le seigle'], i: 0, e: 'Le fonio est une culture vivrière adaptée aux sols légers du Fouta-Djalon.' },
  { s: 'geographie', g: '9e', d: 'Facile', q: 'Quelle race bovine locale robuste est élevée en Moyenne-Guinée ?', c: ['La race N’Dama', 'La Holstein', 'La Charolaise', 'Le Zébu polaire'], i: 0, e: 'La vache N’Dama est réputée pour sa résistance naturelle à la trypanosomiase.' },
  { s: 'geographie', g: '9e', d: 'Moyen', q: 'Quel port minéralier de Basse-Guinée expédie la bauxite du bassin de Boké ?', c: ['Le port de Kamsar', 'Le port de N’Zérékoré', 'Le port de Siguiri', 'Le port de Dabola'], i: 0, e: 'Kamsar et Dapilon exportent la bauxite acheminée par voie ferrée depuis Sangaredi.' },
  { s: 'geographie', g: '9e', d: 'Moyen', q: 'Vers quel port maritime le chemin de fer Transguinéen acheminera-t-il le fer du Simandou ?', c: ['Morebaya (Forécariah)', 'Abidjan', 'Banjul', 'Nouakchott'], i: 0, e: 'Le corridor ferroviaire Transguinéen relie le mont Simandou au port en eau profonde de Morebaya.' },
  { s: 'geographie', g: '9e', d: 'Facile', q: 'Quels deux pays d’Asie dépassent chacun 1,4 milliard d’habitants ?', c: ['La Chine et l’Inde', 'Le Japon et la Corée', 'La Thaïlande et le Laos', 'La Mongolie et le Népal'], i: 0, e: 'L’Inde et la Chine rassemblent à elles seules plus d’un tiers de l’humanité.' },
  { s: 'geographie', g: '9e', d: 'Moyen', q: 'Quelles cultures commerciales dominent en Guinée Forestière ?', c: ['Café, cacao et palmier à huile', 'Dattes et olives', 'Blé et betterave', 'Vigne et pomme de terre'], i: 0, e: 'Le climat chaud et humide du sud-est convient parfaitement au caféier, cacaoyer et hévéa.' },
  { s: 'geographie', g: '9e', d: 'Facile', q: 'Sur quelle presqu’île s’est développé le centre historique et administratif de Conakry ?', c: ['La presqu’île de Kaloum', 'L’île de Gorée', 'Le cap Bon', 'Le delta du Niger'], i: 0, e: 'Conakry s’est étendue de la presqu’île de Kaloum vers Ratoma, Matoto, Matam et Dixinn.' },
  { s: 'geographie', g: '9e', d: 'Difficile', q: 'Que désigne l’expression « cultures vivrières » ?', c: ['Les cultures destinées prioritairement à nourrir la population locale', 'Les fleurs d’ornement', 'Le bois d’ébène exporté', 'Les minerais métalliques'], i: 0, e: 'Riz, fonio, maïs, manioc et arachide assurent l’alimentation de base.' },
  { s: 'geographie', g: '9e', d: 'Moyen', q: 'Quel contraste mondial désigne l’écart de développement entre pays industrialisés et pays en développement ?', c: ['Les inégalités Nord-Sud', 'L’effet de foehn', 'La tectonique des plaques', 'Le fuseau GMT'], i: 0, e: 'On mesure cet écart grâce au PIB par habitant et à l’IDH.' },
  { s: 'geographie', g: '9e', d: 'Difficile', q: 'Quelle région guinéenne fournit la majorité de l’ananas d’exportation ?', c: ['La Basse-Guinée (Kindia, Forécariah, Coyah)', 'Le nord de Siguiri', 'Le plateau de Mali', 'Beyla'], i: 0, e: 'Kindia et Maferinyah sont célèbres pour la culture de l’ananas et des agrumes.' },

  { s: 'geographie', g: '10e', d: 'Facile', q: 'Avec combien de pays la République de Guinée partage-t-elle une frontière terrestre ?', c: ['6 pays', '2 pays', '4 pays', '9 pays'], i: 0, e: 'Guinée-Bissau, Sénégal, Mali, Côte d’Ivoire, Libéria et Sierra Leone.' },
  { s: 'geographie', g: '10e', d: 'Facile', q: 'Quelle ville de Haute-Guinée est le principal pôle d’extraction aurifère industrielle et artisanale ?', c: ['Siguiri', 'Dalaba', 'Boffa', 'Pita'], i: 0, e: 'La préfecture de Siguiri (Bouré) est un haut lieu historique de l’or en Guinée.' },
  { s: 'geographie', g: '10e', d: 'Moyen', q: 'Quel est le principal défi économique de l’industrie minière guinéenne aujourd’hui ?', c: ['Transformer localement bauxite et fer en alumine/aluminium et acier', 'Fermer les ports', 'Exporter moins d’électricité', 'Arrêter l’agriculture'], i: 0, e: 'La transformation locale crée davantage de valeur ajoutée et d’emplois qualifiés.' },
  { s: 'geographie', g: '10e', d: 'Moyen', q: 'Quel pourcentage approximatif de la population mondiale vit désormais en zone urbaine ?', c: ['Plus de 55 %', '10 %', '25 %', '95 %'], i: 0, e: 'Depuis 2007, plus de la moitié de l’humanité vit en ville (plus de 56 % aujourd’hui).' },
  { s: 'geographie', g: '10e', d: 'Moyen', q: 'Quel gaz à effet de serre augmente fortement à cause des énergies fossiles et de la déforestation ?', c: ['Le dioxyde de carbone (CO₂)', 'Le diazote (N₂)', 'L’argon', 'Le néon'], i: 0, e: 'L’accumulation de CO₂ accentue le réchauffement climatique planétaire.' },
  { s: 'geographie', g: '10e', d: 'Difficile', q: 'Quel rôle écologique clé joue la mangrove sur la côte atlantique guinéenne ?', c: ['Freiner l’érosion côtière et abriter la reproduction des poissons', 'Produire du charbon minéral', 'Bloquer la mousson', 'Assécher les rivières'], i: 0, e: 'La mangrove protège les plaines côtières contre la montée des eaux et les vagues.' },
  { s: 'geographie', g: '10e', d: 'Moyen', q: 'Quelle organisation régionale ouest-africaine coordonne l’énergie hydroélectrique autour du bassin du fleuve Gambie ?', c: ['L’OMVG', 'L’OTAN', 'L’ASEAN', 'L’OPEP'], i: 0, e: 'L’OMVG (Guinée, Sénégal, Gambie, Guinée-Bissau) relie barrages et réseaux électriques.' },
  { s: 'geographie', g: '10e', d: 'Facile', q: 'Quel mode de transport assure près de 80 % du volume des échanges commerciaux mondiaux ?', c: ['Le transport maritime (porte-conteneurs et vraquiers)', 'Le transport aérien', 'Le vélo-cargo', 'Le téléphérique'], i: 0, e: 'La conteneurisation maritime domine le commerce international.' },
  { s: 'geographie', g: '10e', d: 'Difficile', q: 'Quel gisement de bauxite est le premier pôle historique exploité depuis les années 1960 avec une usine d’alumine ?', c: ['Fria', 'Simandou', 'Beyla', 'Kouroussa'], i: 0, e: 'Fria fut la première grande cité minière d’alumine en Afrique de l’Ouest.' },
  { s: 'geographie', g: '10e', d: 'Moyen', q: 'Pourquoi la Guinée est-elle stratégique pour l’espace CEDEAO ?', c: ['Elle sert de château d’eau, de réserve minière et de façade atlantique pour les pays enclavés', 'Elle est située au pôle Nord', 'Elle n’a pas de frontières', 'Elle produit uniquement du pétrole'], i: 0, e: 'Ses fleuves, ses ports et ses minerais en font un pivot ouest-africain.' },

  // FRANÇAIS (10 par niveau = 40)
  { s: 'francais', g: '7e', d: 'Facile', q: 'Quelle est la classe grammaticale (nature) du mot « rapidement » ?', c: ['Adverbe (invariable)', 'Nom commun', 'Adjectif qualificatif', 'Pronom personnel'], i: 0, e: 'Les mots en -ment indiquant la manière sont des adverbes invariables.' },
  { s: 'francais', g: '7e', d: 'Facile', q: 'À quel groupe appartient le verbe « finir » ?', c: ['2e groupe', '1er groupe', '3e groupe', 'Auxiliaire'], i: 0, e: 'Infinitif en -ir et participe présent en -issant (« finissant ») = 2e groupe.' },
  { s: 'francais', g: '7e', d: 'Moyen', q: 'Conjuguez « appeler » au présent avec « nous » :', c: ['Nous appelons', 'Nous appellons', 'Nous appelez', 'Nous appelions'], i: 0, e: 'Devant -ons, la consonne reste simple : nous appelons (mais j’appelle).' },
  { s: 'francais', g: '7e', d: 'Moyen', q: 'Quel est le sujet du verbe dans : « Dans la cour résonnent les rires des élèves » ?', c: ['Les rires des élèves', 'Dans la cour', 'Résonnent', 'Les élèves seuls'], i: 0, e: 'Qu’est-ce qui résonnent ? « Les rires des élèves » (sujet inversé au pluriel).' },
  { s: 'francais', g: '7e', d: 'Facile', q: 'Quelle terminaison prend tout verbe conjugué au futur simple avec « tu » ?', c: ['-as', '-a', '-es', '-ais'], i: 0, e: 'Futur simple : -ai, -as, -a, -ons, -ez, -ont.' },
  { s: 'francais', g: '7e', d: 'Moyen', q: 'Dans le schéma narratif d’un conte, quelle étape lance l’aventure après la situation initiale ?', c: ['L’élément perturbateur', 'La morale finale', 'L’épilogue', 'Le glossaire'], i: 0, e: 'L’élément perturbateur rompt l’équilibre initial et déclenche les péripéties.' },
  { s: 'francais', g: '7e', d: 'Moyen', q: 'Complétez : « Les filles sont ___ à Conakry hier. »', c: ['arrivées', 'arrivé', 'arrivée', 'arriver'], i: 0, e: 'Avec l’auxiliaire être, le participe passé s’accorde avec le sujet féminin pluriel « Les filles ».' },
  { s: 'francais', g: '7e', d: 'Difficile', q: 'Dans « Il parle à son professeur », quelle est la fonction de « à son professeur » ?', c: ['COI (complément d’objet indirect)', 'COD', 'Sujet', 'Attribut du sujet'], i: 0, e: 'Il parle à qui ? Introduit par la préposition « à », c’est un COI.' },
  { s: 'francais', g: '7e', d: 'Facile', q: 'Quel verbe en -er appartient malgré tout au 3e groupe ?', c: ['Aller', 'Chanter', 'Manger', 'Parler'], i: 0, e: '« Aller » est irrégulier (je vais, j’irai) et appartient au 3e groupe.' },
  { s: 'francais', g: '7e', d: 'Difficile', q: 'Quel recueil célèbre de contes ouest-africains fut écrit par Birago Diop ?', c: ['Les Contes d’Amadou Koumba', 'Les Fables de La Fontaine', 'Germinal', 'L’Étranger'], i: 0, e: 'Birago Diop et Djibril Tamsir Niane ont magnifié le conte et l’épopée africaine.' },

  { s: 'francais', g: '8e', d: 'Facile', q: 'Choisissez l’orthographe correcte : « Les élèves révisent ___ leçons. »', c: ['leurs', 'leur', 'l’heure', 'leure'], i: 0, e: 'Devant un nom pluriel (« leçons »), le déterminant possessif prend -s : leurs.' },
  { s: 'francais', g: '8e', d: 'Moyen', q: 'Choisissez l’orthographe correcte : « Le maître ___ distribue des copies. »', c: ['leur', 'leurs', 'l’heure', 'l’eurs'], i: 0, e: 'Devant un verbe (= à eux), le pronom « leur » est toujours invariable.' },
  { s: 'francais', g: '8e', d: 'Facile', q: 'Complétez : « C’est le village ___ j’ai grandi. »', c: ['où', 'ou', 'hou', 'oû'], i: 0, e: '« où » avec accent grave désigne un lieu ou un moment.' },
  { s: 'francais', g: '8e', d: 'Moyen', q: 'Transposez au discours indirect : Il affirma : « Je partirai demain. »', c: ['Il affirma qu’il partirait le lendemain.', 'Il affirma qu’il partira demain.', 'Il affirma je partirais demain.', 'Il affirma qu’il est parti hier.'], i: 0, e: 'Au passé : je → il, futur → conditionnel, demain → le lendemain.' },
  { s: 'francais', g: '8e', d: 'Moyen', q: 'Complétez : « ___ les élèves étaient prêts pour le concours. »', c: ['Tous', 'Tout', 'Toute', 'Toutes'], i: 0, e: 'Masculin pluriel devant « les élèves » : Tous.' },
  { s: 'francais', g: '8e', d: 'Facile', q: 'Dans « Ils ___ arrivés à l’heure », quel homophone convient ?', c: ['sont', 'son', 's’en', 'sans'], i: 0, e: 'On peut remplacer par « étaient » : c’est le verbe être « sont ».' },
  { s: 'francais', g: '8e', d: 'Moyen', q: 'Quel signe ouvre généralement la prise de parole d’un nouveau personnage dans un dialogue ?', c: ['Un tiret (—)', 'Une parenthèse', 'Un point d’exclamation', 'Une apostrophe'], i: 0, e: 'À chaque changement d’interlocuteur, on va à la ligne avec un tiret.' },
  { s: 'francais', g: '8e', d: 'Difficile', q: 'Complétez : « Cette robe est ___. » (accord de l’adjectif « bleu clair »)', c: ['bleu clair', 'bleue claire', 'bleus clairs', 'bleues claires'], i: 0, e: 'Les adjectifs de couleur composés (bleu clair, vert pomme) restent invariables.' },
  { s: 'francais', g: '8e', d: 'Difficile', q: 'Quelle phrase est correctement accordée avec « a / à » ?', c: ['Elle a pensé à prendre son compas.', 'Elle à pensé a prendre son compas.', 'Elle a pensé a prendre son compas.', 'Elle à pensé à prendre son compas.'], i: 0, e: '« a » = verbe avoir (avait pensé) ; « à » = préposition.' },
  { s: 'francais', g: '8e', d: 'Moyen', q: 'Quel temps exprime une habitude ou une description en cours dans un récit passé ?', c: ['L’imparfait', 'Le passé simple', 'Le futur antérieur', 'L’impératif'], i: 0, e: 'L’imparfait campe le décor, tandis que le passé simple marque l’action ponctuelle.' },

  { s: 'francais', g: '9e', d: 'Facile', q: 'Comment appelle-t-on deux propositions reliées uniquement par une virgule ou un point-virgule ?', c: ['Juxtaposées', 'Coordonnées', 'Subordonnées', 'Interrogatives'], i: 0, e: 'La juxtaposition relie par la ponctuation sans mot de liaison.' },
  { s: 'francais', g: '9e', d: 'Moyen', q: 'Dans « Le roman que je lis est passionnant », quelle est la nature de « que je lis » ?', c: ['Proposition subordonnée relative', 'Proposition subordonnée complétive', 'Proposition coordonnée', 'Proposition indépendante'], i: 0, e: '« que » suit un nom antécédent (« Le roman ») : c’est une relative.' },
  { s: 'francais', g: '9e', d: 'Moyen', q: 'Mettez à la voix passive : « Le professeur félicite les lauréats. »', c: ['Les lauréats sont félicités par le professeur.', 'Les lauréats ont félicité le professeur.', 'Les lauréats étaient félicités par le professeur.', 'Les lauréats seront félicités.'], i: 0, e: 'Le présent actif (« félicite ») devient présent passif (« sont félicités »).' },
  { s: 'francais', g: '9e', d: 'Facile', q: 'Quelle figure de style compare deux éléments à l’aide d’un mot outil comme « tel » ou « comme » ?', c: ['La comparaison', 'La métaphore', 'L’oxymore', 'L’antithèse'], i: 0, e: 'La présence d’un outil comparatif caractérise la comparaison.' },
  { s: 'francais', g: '9e', d: 'Moyen', q: 'Quel mode est exigé après « Il faut que tu… » ?', c: ['Le subjonctif présent', 'Le futur simple', 'Le passé simple', 'L’infinitif'], i: 0, e: 'Ex : « Il faut que tu saches / fasses / réussisses. »' },
  { s: 'francais', g: '9e', d: 'Moyen', q: 'Quelle figure de style donne des sentiments ou actions humaines à un objet ou élément naturel ?', c: ['La personnification', 'L’hyperbole', 'La litote', 'L’anaphore'], i: 0, e: 'Ex : « Le vent murmure dans les manguiers. »' },
  { s: 'francais', g: '9e', d: 'Difficile', q: 'Dans « Je sais que tu réussiras », que complète la subordonnée « que tu réussiras » ?', c: ['Le verbe « sais » (subordonnée conjonctive complétive)', 'Un nom antécédent', 'Un adjectif', 'Un adverbe'], i: 0, e: 'La complétive occupe la fonction de COD du verbe « sais ».' },
  { s: 'francais', g: '9e', d: 'Facile', q: 'Combien de conjonctions de coordination contient la liste « mais, ou, et, donc, or, ni, car » ?', c: ['7', '5', '9', '4'], i: 0, e: 'Les 7 conjonctions de coordination relient deux éléments de même fonction.' },
  { s: 'francais', g: '9e', d: 'Difficile', q: 'Mettez à la voix passive : « Les élèves ont préparé le concours. »', c: ['Le concours a été préparé par les élèves.', 'Le concours est préparé par les élèves.', 'Le concours fut préparé.', 'Le concours sera préparé.'], i: 0, e: 'Passé composé actif → passé composé passif (« a été préparé »).' },
  { s: 'francais', g: '9e', d: 'Moyen', q: 'Comment appelle-t-on le retour du même mot ou groupe de mots en début de phrase/vers ?', c: ['L’anaphore', 'L’ellipse', 'La périphrase', 'L’allitération'], i: 0, e: 'L’anaphore crée un effet d’insistance et de rythme.' },

  { s: 'francais', g: '10e', d: 'Facile', q: 'Quel écrivain guinéen est l’auteur de « Soundjata ou l’épopée mandingue » ?', c: ['Djibril Tamsir Niane', 'Camara Laye', 'Tierno Monénembo', 'Ousmane Sembène'], i: 0, e: 'Publié en 1960 par l’historien et écrivain guinéen Djibril Tamsir Niane.' },
  { s: 'francais', g: '10e', d: 'Moyen', q: 'Dans quel niveau de langue se situe le mot « ouvrage » par rapport à « bouquin » ?', c: ['Soutenu', 'Familier', 'Argotique', 'Populaire'], i: 0, e: 'bouquin (familier) → livre (courant) → ouvrage (soutenu).' },
  { s: 'francais', g: '10e', d: 'Moyen', q: 'Quel connecteur logique introduit une concession ou opposition ?', c: ['Cependant / Néanmoins', 'Par conséquent', 'En outre', 'D’abord'], i: 0, e: 'Cependant, toutefois et néanmoins marquent l’opposition.' },
  { s: 'francais', g: '10e', d: 'Moyen', q: 'Comment s’appelle l’œuvre de Tierno Monénembo sur l’explorateur Olivier de Sanderval au Fouta-Djalon ?', c: ['Le Roi de Kahel', 'L’Enfant noir', 'Le Cercle des tropiques', 'Ville cruelle'], i: 0, e: 'Tierno Monénembo obtint le prix Renaudot 2008 pour « Le Roi de Kahel ».' },
  { s: 'francais', g: '10e', d: 'Difficile', q: 'Complétez : « Voici les lettres qu’il a ___. »', c: ['écrites', 'écrit', 'écrives', 'écrits'], i: 0, e: 'Le COD « qu’ » (= les lettres, féminin pluriel) est placé avant « a écrites ».' },
  { s: 'francais', g: '10e', d: 'Difficile', q: 'Dans le mot « inoubliable », quel est le préfixe exprimant la négation ?', c: ['in-', 'oubl-', '-able', 'noub-'], i: 0, e: 'Préfixe négatif in- + radical oubli + suffixe -able.' },
  { s: 'francais', g: '10e', d: 'Facile', q: 'Que doit contenir obligatoirement l’introduction d’une rédaction argumentative au BEPC ?', c: ['Amorce du sujet, problématique et annonce du plan', 'Uniquement la conclusion', 'Des abréviations', 'La liste de toutes les dates'], i: 0, e: 'Une introduction soignée situe le sujet, pose la question et annonce les parties.' },
  { s: 'francais', g: '10e', d: 'Moyen', q: 'Quel écrivain guinéen a écrit « Le Cercle des tropiques » ?', c: ['Alioum Fantouré', 'Camara Laye', 'Léopold Sédar Senghor', 'Aimé Césaire'], i: 0, e: 'Alioum Fantouré publia « Le Cercle des tropiques » en 1972.' },
  { s: 'francais', g: '10e', d: 'Difficile', q: 'Complétez : « Elles se sont ___ les mains avant le repas. »', c: ['lavé', 'lavées', 'laver', 'lavés'], i: 0, e: '« se » est ici COI (laver quoi ? les mains, COD placé APRÈS) → invariable !' },
  { s: 'francais', g: '10e', d: 'Moyen', q: 'Comment nomme-t-on l’ensemble des mots se rapportant à un même thème dans un texte ?', c: ['Un champ lexical', 'Une famille de mots', 'Un registre', 'Une strophe'], i: 0, e: 'Le champ lexical réunit noms, verbes et adjectifs liés à une même notion.' },

  // ANGLAIS (10 par niveau = 40)
  { s: 'anglais', g: '7e', d: 'Facile', q: 'Choisissez le bon article indéfini : « She eats ___ orange every morning. »', c: ['an', 'a', 'the a', 'many'], i: 0, e: 'Devant un son voyelle (« orange »), on utilise « an ».' },
  { s: 'anglais', g: '7e', d: 'Facile', q: 'Complétez : « ___ twenty-five students in our 7e class. »', c: ['There are', 'There is', 'It have', 'They has'], i: 0, e: 'Avec un nom pluriel (« students »), on emploie « There are ».' },
  { s: 'anglais', g: '7e', d: 'Moyen', q: 'Quelle préposition précède un jour de la semaine (« ___ Monday ») ?', c: ['on', 'at', 'in', 'to'], i: 0, e: 'ON + jour (« on Monday ») · AT + heure · IN + mois/année.' },
  { s: 'anglais', g: '7e', d: 'Moyen', q: 'Comment dit-on « 8h30 » en anglais britannique classique ?', c: ['half past eight', 'half to eight', 'quarter past eight', 'eight and half'], i: 0, e: '8h30 = half past eight ; 8h15 = quarter past eight.' },
  { s: 'anglais', g: '7e', d: 'Facile', q: 'Choisissez le bon pronom possessif : « Aliou loves ___ school. »', c: ['his', 'her', 'its', 'their'], i: 0, e: 'Le possesseur est masculin singulier (Aliou) → his.' },
  { s: 'anglais', g: '7e', d: 'Moyen', q: 'Corrigez : « Mariama ___ speak French and Pular. »', c: ['can', 'cans', 'can to', 'is can'], i: 0, e: 'CAN est invariable et directement suivi de la base verbale.' },
  { s: 'anglais', g: '7e', d: 'Facile', q: 'Comment traduit-on « Quel âge as-tu ? » ?', c: ['How old are you?', 'How many years you have?', 'What age you are?', 'Who old are you?'], i: 0, e: 'En anglais on utilise BE avec l’âge : How old are you? / I am 13.' },
  { s: 'anglais', g: '7e', d: 'Difficile', q: 'Choisissez : « ___ you got a blue pen? »', c: ['Have', 'Has', 'Do', 'Are'], i: 0, e: '« Have you got…? » à la 2e personne ; « Has she got…? » à la 3e personne.' },
  { s: 'anglais', g: '7e', d: 'Moyen', q: 'Comment donne-t-on un ordre négatif (« N’ouvre pas la porte ! ») ?', c: ['Don’t open the door!', 'Not open the door!', 'Doesn’t open the door!', 'No open the door!'], i: 0, e: 'Impératif négatif = Don’t + base verbale.' },
  { s: 'anglais', g: '7e', d: 'Difficile', q: 'Complétez : « ___ books are on the table? »', c: ['How many', 'How much', 'How long', 'How old'], i: 0, e: '« books » est dénombrable pluriel → How many.' },

  { s: 'anglais', g: '8e', d: 'Facile', q: 'Choisissez le bon comparatif : « Conakry is ___ than Labé. »', c: ['bigger', 'more big', 'biggest', 'more bigger'], i: 0, e: 'Adjectif court (big) → bigger than (double consonne).' },
  { s: 'anglais', g: '8e', d: 'Moyen', q: 'Choisissez le bon comparatif : « Physics is ___ interesting than I thought. »', c: ['more', 'most', '-er', 'very'], i: 0, e: 'Adjectif long (« interesting ») → more interesting than.' },
  { s: 'anglais', g: '8e', d: 'Moyen', q: 'Quel est le superlatif irrégulier de « good » ?', c: ['the best', 'the goodest', 'the better', 'the most good'], i: 0, e: 'good → better → the best.' },
  { s: 'anglais', g: '8e', d: 'Facile', q: 'Complétez au futur proche : « We ___ visit Kindia next Saturday. »', c: ['are going to', 'is going to', 'going to', 'will to'], i: 0, e: 'With « we », use « are going to + verb ».' },
  { s: 'anglais', g: '8e', d: 'Moyen', q: 'Choisissez : « Right now, Fatou ___ her chemistry lesson. »', c: ['is revising', 'revises', 'revised', 'revise'], i: 0, e: '« Right now » demande le présent continu (BE + V-ing).' },
  { s: 'anglais', g: '8e', d: 'Difficile', q: 'Complétez : « When Moussa ___ home, he will call us. »', c: ['arrives', 'will arrive', 'arriving', 'to arrive'], i: 0, e: 'Après « when » à valeur future, on emploie le présent simple.' },
  { s: 'anglais', g: '8e', d: 'Facile', q: 'Quel est le comparatif irrégulier de « bad » ?', c: ['worse', 'badder', 'more bad', 'worst'], i: 0, e: 'bad → worse → the worst.' },
  { s: 'anglais', g: '8e', d: 'Moyen', q: 'Complétez la question au présent simple : « ___ your brother play football? »', c: ['Does', 'Do', 'Is', 'Are'], i: 0, e: '3e personne du singulier au présent simple : auxiliaire DOES.' },
  { s: 'anglais', g: '8e', d: 'Difficile', q: 'Complétez : « Mount Nimba is ___ mountain in Guinea. »', c: ['the highest', 'higher', 'the most high', 'highest than'], i: 0, e: 'Le superlatif court prend « the …-est ».' },
  { s: 'anglais', g: '8e', d: 'Moyen', q: 'Quel adverbe indique généralement le Present Simple ?', c: ['Usually', 'Right now', 'Look!', 'At this moment'], i: 0, e: 'Les adverbes de fréquence (always, usually, often) vont avec le Present Simple.' },

  { s: 'anglais', g: '9e', d: 'Facile', q: 'Choisissez la bonne forme : « Did you ___ the exercise yesterday? »', c: ['finish', 'finished', 'finishing', 'finishes'], i: 0, e: 'Après « did » ou « didn’t », on emploie toujours la base verbale.' },
  { s: 'anglais', g: '9e', d: 'Facile', q: 'Quel est le prétérit du verbe irrégulier « to write » ?', c: ['wrote', 'written', 'writed', 'writing'], i: 0, e: 'write → wrote → written.' },
  { s: 'anglais', g: '9e', d: 'Moyen', q: 'Complétez : « I didn’t buy ___ mangoes at the market. »', c: ['any', 'some', 'a', 'much'], i: 0, e: 'Dans une phrase négative, on utilise « any ».' },
  { s: 'anglais', g: '9e', d: 'Moyen', q: 'Complétez avec un pronom relatif : « The student ___ won the prize is from Boké. »', c: ['who', 'which', 'where', 'whom what'], i: 0, e: 'Pour une personne sujet du verbe suivant, on utilise « who ».' },
  { s: 'anglais', g: '9e', d: 'Moyen', q: 'Mettez au passif : « Camara Laye wrote L’Enfant noir. »', c: ['L’Enfant noir was written by Camara Laye.', 'L’Enfant noir is wrote by Camara Laye.', 'L’Enfant noir were written.', 'L’Enfant noir written Camara Laye.'], i: 0, e: 'Prétérit passif singulier = was + participe passé (written).' },
  { s: 'anglais', g: '9e', d: 'Difficile', q: 'Choisissez : « She gave me ___ useful advice before the exam. »', c: ['some', 'an', 'many', 'a few'], i: 0, e: '« advice » est indénombrable en anglais : jamais de « an » ni de pluriel !' },
  { s: 'anglais', g: '9e', d: 'Facile', q: 'Quel est le prétérit de « to see » ?', c: ['saw', 'seen', 'seed', 'sees'], i: 0, e: 'see → saw → seen.' },
  { s: 'anglais', g: '9e', d: 'Moyen', q: 'Complétez : « Conakry is the city ___ my aunt lives. »', c: ['where', 'who', 'which', 'whose'], i: 0, e: 'Pour un lieu (« the city »), on emploie « where » (= in which).' },
  { s: 'anglais', g: '9e', d: 'Difficile', q: 'Choisissez le bon quantifieur : « There isn’t ___ sugar left in the bowl. »', c: ['much', 'many', 'a few', 'several'], i: 0, e: '« sugar » est indénombrable → much (et non many).' },
  { s: 'anglais', g: '9e', d: 'Moyen', q: 'Quel est le participe passé du verbe irrégulier « to speak » ?', c: ['spoken', 'spoke', 'speaked', 'speaking'], i: 0, e: 'speak → spoke → spoken.' },

  { s: 'anglais', g: '10e', d: 'Facile', q: 'Complétez au Conditionnel Type 1 : « If you study hard, you ___ the BEPC. »', c: ['will pass', 'would pass', 'passed', 'passing'], i: 0, e: 'Type 1 : If + Present Simple → will + base verbale.' },
  { s: 'anglais', g: '10e', d: 'Moyen', q: 'Complétez au Conditionnel Type 2 : « If I ___ more time, I would learn Mandarin. »', c: ['had', 'have', 'will have', 'having'], i: 0, e: 'Type 2 (imaginaire) : If + Past Simple → would + base verbale.' },
  { s: 'anglais', g: '10e', d: 'Moyen', q: 'Complétez : « He ___ me that the contest would start at 9 a.m. »', c: ['told', 'said', 'spoke', 'talked'], i: 0, e: 'Devant un complément de personne direct (« me »), on emploie « told ».' },
  { s: 'anglais', g: '10e', d: 'Moyen', q: 'Que signifie le faux ami « a library » en français ?', c: ['Une bibliothèque', 'Une librairie', 'Une liberté', 'Une balance'], i: 0, e: 'library = bibliothèque (et bookshop = librairie).' },
  { s: 'anglais', g: '10e', d: 'Facile', q: 'Complétez avec For ou Since : « She has lived in Kankan ___ 2019. »', c: ['since', 'for', 'during', 'ago'], i: 0, e: '2019 est un point de départ dans le temps → since.' },
  { s: 'anglais', g: '10e', d: 'Moyen', q: 'Quel connecteur exprime l’opposition suivie d’un groupe nominal ?', c: ['Despite', 'Although', 'However', 'Therefore'], i: 0, e: 'Despite + nom (« Despite the rain »), alors que Although + sujet + verbe.' },
  { s: 'anglais', g: '10e', d: 'Difficile', q: 'Transformez au Present Perfect : « They (finish) their project already. »', c: ['have finished', 'has finished', 'had finishing', 'are finish'], i: 0, e: 'Present Perfect avec « they » = have + participe passé (-ed).' },
  { s: 'anglais', g: '10e', d: 'Difficile', q: 'Quelle phrase signifie « Tu n’es pas obligé de payer » (absence d’obligation) ?', c: ['You don’t have to pay.', 'You mustn’t pay.', 'You must pay.', 'You shouldn’t pay.'], i: 0, e: 'don’t have to = pas obligatoire ; mustn’t = strictement interdit.' },
  { s: 'anglais', g: '10e', d: 'Facile', q: 'Que signifie le verbe « to attend » (« attend a meeting ») ?', c: ['Assister à / être présent à', 'Attendre quelqu’un', 'Entendre un bruit', 'Étendre du linge'], i: 0, e: 'attend = assister à (attendre = wait for).' },
  { s: 'anglais', g: '10e', d: 'Moyen', q: 'Choisissez le bon connecteur de conséquence : « He revised seriously; ___, he got 17/20. »', c: ['therefore', 'although', 'unless', 'meanwhile'], i: 0, e: '« therefore » signifie « par conséquent / donc ».' },
];

export const GUINEA_EXTRA_QUIZZES: QuizQuestion[] = [
  ...buildStemQuizQuestions(),
  ...QUALITATIVE_BANK.map((item, idx) => {
    const shift = (idx * 3 + item.s.length) % 4;
    const rotated = [0, 1, 2, 3].map((pos) => item.c[(pos + 4 - shift) % 4]);
    const nextCorrect = (item.i + shift) % 4;
    return {
      id: `q-gn-qual-${item.s}-${item.g}-${idx + 1}`,
      subjectId: item.s,
      gradeLevel: item.g,
      difficulty: DIFFICULTIES.includes(item.d) ? item.d : 'Moyen',
      question: item.q,
      choices: rotated,
      correctIndex: nextCorrect,
      explanation: item.e,
    };
  }),
];
