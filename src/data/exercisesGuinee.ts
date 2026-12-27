import type { Difficulty, Exercise, GradeLevel, SubjectId } from '../types';

type CellKey = `${SubjectId}-${GradeLevel}`;

interface QcmTemplate {
  title: string;
  statement: string;
  choices: [string, string, string, string];
  correctAnswer: string;
  hint: string;
  steps: string[];
  difficulty?: Difficulty;
}

interface TextTemplate {
  title: string;
  statement: string;
  correctAnswer: string;
  hint: string;
  steps: string[];
  difficulty?: Difficulty;
}

function makeExId(subjectId: SubjectId, gradeLevel: GradeLevel, index: number): string {
  return `ex-gn-${subjectId}-${gradeLevel}-${index}`;
}

function numEx(
  subjectId: SubjectId,
  gradeLevel: GradeLevel,
  index: number,
  difficulty: Difficulty,
  title: string,
  statement: string,
  correct: number,
  hint: string,
  solutionSteps: string[],
  unit?: string,
  tolerance = 0.05
): Exercise {
  const rounded = Number.isInteger(correct) ? String(correct) : String(Math.round(correct * 100) / 100);
  return {
    id: makeExId(subjectId, gradeLevel, index),
    subjectId,
    gradeLevel,
    difficulty,
    title,
    statement,
    type: 'numeric',
    correctAnswer: rounded,
    unit,
    tolerance,
    hint,
    solutionSteps,
    xpReward: difficulty === 'Difficile' ? 30 : difficulty === 'Moyen' ? 25 : 20,
  };
}

function qcmEx(
  subjectId: SubjectId,
  gradeLevel: GradeLevel,
  index: number,
  tpl: QcmTemplate
): Exercise {
  const shift = (index + subjectId.length) % 4;
  const choices = [0, 1, 2, 3].map((p) => tpl.choices[(p + 4 - shift) % 4]);
  const difficulty = tpl.difficulty ?? (index % 3 === 0 ? 'Difficile' : index % 2 === 0 ? 'Moyen' : 'Facile');
  return {
    id: makeExId(subjectId, gradeLevel, index),
    subjectId,
    gradeLevel,
    difficulty,
    title: tpl.title,
    statement: tpl.statement,
    type: 'qcm',
    choices,
    correctAnswer: tpl.correctAnswer,
    hint: tpl.hint,
    solutionSteps: tpl.steps,
    xpReward: difficulty === 'Difficile' ? 30 : difficulty === 'Moyen' ? 25 : 20,
  };
}

function textEx(
  subjectId: SubjectId,
  gradeLevel: GradeLevel,
  index: number,
  tpl: TextTemplate
): Exercise {
  const difficulty = tpl.difficulty ?? (index % 2 === 0 ? 'Moyen' : 'Facile');
  return {
    id: makeExId(subjectId, gradeLevel, index),
    subjectId,
    gradeLevel,
    difficulty,
    title: tpl.title,
    statement: tpl.statement,
    type: 'text',
    correctAnswer: tpl.correctAnswer,
    hint: tpl.hint,
    solutionSteps: tpl.steps,
    xpReward: difficulty === 'Difficile' ? 30 : difficulty === 'Moyen' ? 25 : 20,
  };
}

function fillCellTo50(
  subjectId: SubjectId,
  gradeLevel: GradeLevel,
  builders: Array<(k: number, seq: number) => Exercise>
): Exercise[] {
  const list: Exercise[] = [];
  for (let i = 0; i < 50; i++) {
    const builder = builders[i % builders.length];
    const k = Math.floor(i / builders.length);
    list.push(builder(k, i + 1));
  }
  return list;
}

function buildMathExercises(): Exercise[] {
  const res: Exercise[] = [];

  // 7e (50)
  res.push(
    ...fillCellTo50('maths', '7e', [
      (k, seq) => {
        const a = 5 + k * 3;
        const b = 2 + (k % 5);
        const c = 4 + (k % 7);
        const ans = a + b * c;
        return numEx(
          'maths', '7e', seq, 'Facile',
          `Priorités opératoires #${k + 1}`,
          `Calculez l’expression A = ${a} + ${b} × ${c} en respectant la priorité des opérations.`,
          ans,
          'Effectuez d’abord la multiplication avant l’addition.',
          [`${b} × ${c} = ${b * c}`, `A = ${a} + ${b * c} = ${ans}.`]
        );
      },
      (k, seq) => {
        const cahiers = 3 + (k % 4);
        const stylos = 2 + (k % 3);
        const pC = 3500 + k * 500;
        const pS = 1500;
        const total = cahiers * pC + stylos * pS;
        return numEx(
          'maths', '7e', seq, 'Moyen',
          `Budget de rentrée en GNF #${k + 1}`,
          `Au marché de Madina, Aminata achète ${cahiers} cahiers à ${pC} GNF l’unité et ${stylos} stylos à ${pS} GNF l’unité. Quel montant total paie-t-elle (en GNF) ?`,
          total,
          'Calculez le prix des cahiers, celui des stylos, puis additionnez.',
          [
            `Cahiers : ${cahiers} × ${pC} = ${cahiers * pC} GNF`,
            `Stylos : ${stylos} × ${pS} = ${stylos * pS} GNF`,
            `Total = ${total} GNF.`,
          ],
          'GNF'
        );
      },
      (k, seq) => {
        const L = 14 + k * 3;
        const l = 6 + (k % 5);
        return numEx(
          'maths', '7e', seq, 'Facile',
          `Périmètre d’un champ rectangulaire #${k + 1}`,
          `Un jardin scolaire à Kindia mesure ${L} m de long et ${l} m de large. Calculez son périmètre en mètres.`,
          2 * (L + l),
          'Périmètre du rectangle = 2 × (Longueur + largeur).',
          [`2 × (${L} + ${l}) = 2 × ${L + l} = ${2 * (L + l)} m.`],
          'm'
        );
      },
      (k, seq) => {
        const base = 8 + k * 2;
        const h = 5 + (k % 4) * 2;
        const aire = (base * h) / 2;
        return numEx(
          'maths', '7e', seq, 'Moyen',
          `Aire d’un triangle #${k + 1}`,
          `Calculez l’aire (en cm²) d’un triangle de base ${base} cm et de hauteur ${h} cm.`,
          aire,
          'Aire du triangle = (base × hauteur) / 2.',
          [`(${base} × ${h}) / 2 = ${base * h} / 2 = ${aire} cm².`],
          'cm²'
        );
      },
      (k, seq) => {
        const a = 35 + k * 4;
        const b = 45 + (k % 5) * 5;
        const c = 180 - a - b;
        return numEx(
          'maths', '7e', seq, 'Moyen',
          `Troisième angle d’un triangle #${k + 1}`,
          `Dans un triangle ABC, l’angle Â mesure ${a}° et l’angle B̂ mesure ${b}°. Calculez la mesure de l’angle Ĉ (en degrés).`,
          c,
          'La somme des trois angles d’un triangle vaut 180°.',
          [`Ĉ = 180 − (${a} + ${b}) = 180 − ${a + b} = ${c}°.`],
          '°'
        );
      },
      (k, seq) => {
        const km = 2 + k;
        const echelleDenom = 100000;
        const cmPlan = (km * 100000) / echelleDenom;
        return numEx(
          'maths', '7e', seq, 'Difficile',
          `Échelle d’une carte routière #${k + 1}`,
          `Sur une carte de la Guinée à l’échelle 1/100 000, quelle longueur (en cm) représente une distance réelle de ${km} km ?`,
          cmPlan,
          '1 km = 100 000 cm. Divisez ensuite par 100 000.',
          [`${km} km = ${km * 100000} cm.`, `Sur la carte : ${km * 100000} / 100 000 = ${cmPlan} cm.`],
          'cm'
        );
      },
      (k, seq) => {
        const prix = 40000 + k * 5000;
        const remisePct = 10 + (k % 3) * 5;
        const net = prix - (prix * remisePct) / 100;
        return numEx(
          'maths', '7e', seq, 'Difficile',
          `Pourcentage et réduction #${k + 1}`,
          `Un dictionnaire affiché à ${prix} GNF bénéficie d’une réduction de ${remisePct} %. Quel est le prix final à payer (en GNF) ?`,
          net,
          'Calculez la remise (prix × t / 100) puis soustrayez-la du prix initial.',
          [`Remise = ${(prix * remisePct) / 100} GNF.`, `Prix final = ${prix} − ${(prix * remisePct) / 100} = ${net} GNF.`],
          'GNF'
        );
      },
    ])
  );

  // 8e (50)
  res.push(
    ...fillCellTo50('maths', '8e', [
      (k, seq) => {
        const a = -(3 + k * 2);
        const b = -(2 + (k % 6));
        return numEx(
          'maths', '8e', seq, 'Facile',
          `Produit de nombres relatifs #${k + 1}`,
          `Calculez le produit P = (${a}) × (${b}).`,
          a * b,
          'Le produit de deux nombres négatifs est toujours positif.',
          [`(−) × (−) = (+)`, `${Math.abs(a)} × ${Math.abs(b)} = ${a * b}.`]
        );
      },
      (k, seq) => {
        const a = 2 + (k % 5);
        const x = 3 + k;
        const b = 5 + (k % 4);
        const rhs = a * x + b;
        return numEx(
          'maths', '8e', seq, 'Moyen',
          `Équation du premier degré #${k + 1}`,
          `Résolvez l’équation ${a}x + ${b} = ${rhs}. Donnez la valeur de x.`,
          x,
          `Soustrayez ${b} des deux côtés puis divisez par ${a}.`,
          [`${a}x = ${rhs} − ${b} = ${a * x}`, `x = ${a * x} / ${a} = ${x}.`]
        );
      },
      (k, seq) => {
        const p1 = 2 + (k % 5);
        const p2 = 3 + k;
        return numEx(
          'maths', '8e', seq, 'Moyen',
          `Puissances de 10 #${k + 1}`,
          `Écrivez 10^${p1} × 10^${p2} sous la forme 10^n. Quelle est la valeur de l’exposant n ?`,
          p1 + p2,
          '10^a × 10^b = 10^(a + b).',
          [`On additionne les exposants : ${p1} + ${p2} = ${p1 + p2}.`]
        );
      },
      (k, seq) => {
        const f = 2 + (k % 4);
        const a = 3 + k;
        const valX = 2 + (k % 3);
        const resVal = f * (valX + a);
        return numEx(
          'maths', '8e', seq, 'Moyen',
          `Distributivité et calcul littéral #${k + 1}`,
          `On pose E = ${f}(x + ${a}). Calculez la valeur numérique de E lorsque x = ${valX}.`,
          resVal,
          'Remplacez x ou développez d’abord en ' + `${f}x + ${f * a}.`,
          [`${f} × (${valX} + ${a}) = ${f} × ${valX + a} = ${resVal}.`]
        );
      },
      (k, seq) => {
        const den = 6 + (k % 4) * 2;
        const n1 = 1;
        const n2 = 2 + (k % 3);
        return numEx(
          'maths', '8e', seq, 'Facile',
          `Somme de fractions de même dénominateur #${k + 1}`,
          `Calculez (${n1}/${den}) + (${n2}/${den}) et donnez uniquement le numérateur de la fraction obtenue avant simplification.`,
          n1 + n2,
          'Additionnez les numérateurs tout en conservant le dénominateur commun.',
          [`${n1} + ${n2} = ${n1 + n2}, soit ${n1 + n2}/${den}.`]
        );
      },
      (k, seq) => {
        const base = 12000 + k * 2000;
        const pct = 25;
        return numEx(
          'maths', '8e', seq, 'Difficile',
          `Partage proportionnel #${k + 1}`,
          `Une prime scolaire de ${base} GNF est partagée et le lauréat en reçoit ${pct} %. Combien reçoit-il (en GNF) ?`,
          (base * pct) / 100,
          '25 % correspond à un quart (÷ 4).',
          [`${base} × 25 / 100 = ${(base * pct) / 100} GNF.`],
          'GNF'
        );
      },
    ])
  );

  // 9e (50)
  const pythPairs: Array<[number, number, number]> = [
    [3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17],
    [12, 16, 20], [15, 20, 25], [7, 24, 25], [10, 24, 26], [18, 24, 30],
  ];
  res.push(
    ...fillCellTo50('maths', '9e', [
      (k, seq) => {
        const [ab, ac, bc] = pythPairs[k % pythPairs.length];
        return numEx(
          'maths', '9e', seq, 'Moyen',
          `Théorème de Pythagore (hypoténuse) #${k + 1}`,
          `Soit un triangle ABC rectangle en A avec AB = ${ab} cm et AC = ${ac} cm. Calculez BC en cm.`,
          bc,
          'BC² = AB² + AC², puis prenez la racine carrée.',
          [`BC² = ${ab}² + ${ac}² = ${ab * ab + ac * ac}`, `BC = √${bc * bc} = ${bc} cm.`],
          'cm'
        );
      },
      (k, seq) => {
        const [ab, ac, bc] = pythPairs[(k + 2) % pythPairs.length];
        return numEx(
          'maths', '9e', seq, 'Difficile',
          `Pythagore (côté de l’angle droit) #${k + 1}`,
          `Le triangle ABC est rectangle en A. On connaît BC = ${bc} cm et AB = ${ab} cm. Calculez AC en cm.`,
          ac,
          'AC² = BC² − AB².',
          [`AC² = ${bc}² − ${ab}² = ${bc * bc - ab * ab}`, `AC = ${ac} cm.`],
          'cm'
        );
      },
      (k, seq) => {
        const a = 3 + k;
        const b = 2 + (k % 4);
        const val = (a + b) * (a + b);
        return numEx(
          'maths', '9e', seq, 'Facile',
          `Identité remarquable (a + b)² #${k + 1}`,
          `Calculez rapidement (${a} + ${b})² grâce à a² + 2ab + b².`,
          val,
          `Appliquez ${a}² + 2×${a}×${b} + ${b}².`,
          [`${a * a} + ${2 * a * b} + ${b * b} = ${val}.`]
        );
      },
      (k, seq) => {
        const x = 12 + k * 2;
        const y = 8 + (k % 5);
        return numEx(
          'maths', '9e', seq, 'Moyen',
          `Factorisation a² − b² #${k + 1}`,
          `Calculez mentalement ${x}² − ${y}² en utilisant (a − b)(a + b).`,
          x * x - y * y,
          `Calculez (${x} − ${y}) × (${x} + ${y}).`,
          [`${x - y} × ${x + y} = ${(x - y) * (x + y)}.`]
        );
      },
      (k, seq) => {
        const a = 2 + k;
        return numEx(
          'maths', '9e', seq, 'Moyen',
          `Simplification de racine carrée #${k + 1}`,
          `On écrit √(${a * a * 3}) = k√3. Quelle est la valeur entière de k ?`,
          a,
          `Décomposez ${a * a * 3} en produit d’un carré parfait par 3.`,
          [`√(${a * a} × 3) = ${a}√3, donc k = ${a}.`]
        );
      },
      (k, seq) => {
        const s = [10 + k, 12 + k, 14 + k, 16 + k, 18 + k];
        const moy = s.reduce((p, c) => p + c, 0) / 5;
        return numEx(
          'maths', '9e', seq, 'Facile',
          `Moyenne arithmétique #${k + 1}`,
          `Calculez la moyenne des 5 notes suivantes : ${s.join(' ; ')}.`,
          moy,
          'Additionnez les 5 notes puis divisez par 5.',
          [`Somme = ${s.reduce((p, c) => p + c, 0)}`, `Moyenne = ${moy}.`]
        );
      },
    ])
  );

  // 10e BEPC (50)
  res.push(
    ...fillCellTo50('maths', '10e', [
      (k, seq) => {
        const a = 2 + (k % 5);
        const b = 1 + (k % 7);
        const x = 3 + k;
        return numEx(
          'maths', '10e', seq, 'Facile',
          `Image par une fonction affine (BEPC) #${k + 1}`,
          `Soit f(x) = ${a}x − ${b}. Calculez f(${x}).`,
          a * x - b,
          `Remplacez x par ${x} dans ${a}x − ${b}.`,
          [`f(${x}) = ${a} × ${x} − ${b} = ${a * x - b}.`]
        );
      },
      (k, seq) => {
        const a = 3 + (k % 4);
        const b = 4 + (k % 5);
        const ans = 2 + k;
        const y = a * ans + b;
        return numEx(
          'maths', '10e', seq, 'Moyen',
          `Antécédent par fonction affine #${k + 1}`,
          `Soit g(x) = ${a}x + ${b}. Quel nombre x a pour image ${y} par g ?`,
          ans,
          `Résolvez ${a}x + ${b} = ${y}.`,
          [`${a}x = ${y - b}`, `x = ${y - b} / ${a} = ${ans}.`]
        );
      },
      (k, seq) => {
        const am = 2 + (k % 5);
        const ratio = 3;
        const ab = am * ratio;
        const mn = 4 + k;
        const bc = mn * ratio;
        return numEx(
          'maths', '10e', seq, 'Difficile',
          `Théorème de Thalès (BEPC) #${k + 1}`,
          `Dans un triangle ABC, M ∈ [AB], N ∈ [AC] et (MN) // (BC). On donne AM = ${am} cm, AB = ${ab} cm et MN = ${mn} cm. Calculez BC en cm.`,
          bc,
          'Écrivez AM / AB = MN / BC puis effectuez le produit en croix.',
          [`${am}/${ab} = ${mn}/BC ⇒ BC = (${ab} × ${mn}) / ${am} = ${bc} cm.`],
          'cm'
        );
      },
      (k, seq) => {
        const xSol = 4 + k;
        const ySol = 2 + (k % 5);
        return numEx(
          'maths', '10e', seq, 'Moyen',
          `Système de deux équations #${k + 1}`,
          `Résolvez le système { x + y = ${xSol + ySol} ; x − y = ${xSol - ySol} }. Donnez la valeur de x.`,
          xSol,
          'Additionnez membre à membre les deux équations pour éliminer y.',
          [`2x = ${(xSol + ySol) + (xSol - ySol)}`, `x = ${xSol}.`]
        );
      },
      (k, seq) => {
        const x1 = 1 + k;
        const x2 = 5 + k;
        const y1 = 2;
        const y2 = 6;
        return numEx(
          'maths', '10e', seq, 'Moyen',
          `Coordonnées du milieu d’un segment #${k + 1}`,
          `Dans un repère, on donne A(${x1} ; ${y1}) et B(${x2} ; ${y2}). Quelle est l’abscisse x_I du milieu I de [AB] ?`,
          (x1 + x2) / 2,
          'x_I = (x_A + x_B) / 2.',
          [`x_I = (${x1} + ${x2}) / 2 = ${(x1 + x2) / 2}.`]
        );
      },
      (k, seq) => {
        const cosVal = 0.6;
        const sinVal = 0.8;
        const hyp = 5 * (k + 1);
        return numEx(
          'maths', '10e', seq, 'Difficile',
          `Trigonométrie au BEPC #${k + 1}`,
          `Dans un triangle ABC rectangle en A, l’hypoténuse BC mesure ${hyp} cm et cos(B̂) = ${cosVal}. Calculez la longueur du côté adjacent AB en cm (sin(B̂) = ${sinVal} inutile ici).`,
          hyp * cosVal,
          'AB = BC × cos(B̂).',
          [`AB = ${hyp} × 0,6 = ${hyp * cosVal} cm.`],
          'cm'
        );
      },
    ])
  );

  return res;
}

function buildPhysicsExercises(): Exercise[] {
  const res: Exercise[] = [];

  // 7e (50)
  res.push(
    ...fillCellTo50('physique', '7e', [
      (k, seq) => {
        const l = 2 + k;
        return numEx(
          'physique', '7e', seq, 'Facile',
          `Conversion Litres → cm³ #${k + 1}`,
          `Convertissez un volume de ${l} L d’eau en centimètres cubes (cm³).`,
          l * 1000,
          '1 L = 1 dm³ = 1 000 cm³.',
          [`${l} × 1 000 = ${l * 1000} cm³.`],
          'cm³'
        );
      },
      (k, seq) => {
        const rho = 2 + (k % 5);
        const v = 10 + k * 5;
        return numEx(
          'physique', '7e', seq, 'Moyen',
          `Masse à partir de la masse volumique #${k + 1}`,
          `Un bloc métallique de volume V = ${v} cm³ a une masse volumique ρ = ${rho} g/cm³. Calculez sa masse m en grammes.`,
          rho * v,
          'Utilisez m = ρ × V.',
          [`m = ${rho} × ${v} = ${rho * v} g.`],
          'g'
        );
      },
      (k, seq) => {
        const tC = 20 + k * 5;
        return numEx(
          'physique', '7e', seq, 'Facile',
          `Échelle Kelvin #${k + 1}`,
          `La température extérieure à Kankan est de ${tC} °C. Convertissez-la en Kelvin (en prenant T = θ + 273).`,
          tC + 273,
          'Ajoutez 273 à la température en degrés Celsius.',
          [`T = ${tC} + 273 = ${tC + 273} K.`],
          'K'
        );
      },
      (k, seq) =>
        qcmEx('physique', '7e', seq, {
          title: `Circuit série ou dérivation #${k + 1}`,
          statement: 'Dans une guirlande en série de 4 lampes, si une lampe grille, que deviennent les 3 autres ?',
          choices: [
            'Elles s’éteignent toutes car le circuit est ouvert',
            'Elles brillent deux fois plus fort',
            'Seule la dernière reste allumée',
            'La pile explose aussitôt',
          ],
          correctAnswer: 'Elles s’éteignent toutes car le circuit est ouvert',
          hint: 'Un circuit en série forme une seule boucle.',
          steps: ['Lorsque le filament d’une lampe casse en série, la boucle unique est ouverte et le courant ne circule plus.'],
        }),
      (k, seq) =>
        qcmEx('physique', '7e', seq, {
          title: `Conducteurs et isolants #${k + 1}`,
          statement: 'Parmi ces matériaux, lequel est un bon conducteur électrique utilisé dans les fils ?',
          choices: ['Le cuivre', 'Le plastique PVC', 'Le bois sec', 'Le verre'],
          correctAnswer: 'Le cuivre',
          hint: 'Les fils électriques ont une âme métallique entourée d’une gaine isolante.',
          steps: ['Les métaux (cuivre, aluminium) conduisent le courant ; plastique, verre et bois sec sont isolants.'],
        }),
    ])
  );

  // 8e (50)
  const towns = ['Conakry–Kindia', 'Kindia–Mamou', 'Mamou–Labé', 'Mamou–Faranah', 'Kankan–Siguiri', 'Labé–Pita'];
  res.push(
    ...fillCellTo50('physique', '8e', [
      (k, seq) => {
        const v = 45 + k * 5;
        const t = 2 + (k % 3);
        return numEx(
          'physique', '8e', seq, 'Facile',
          `Distance parcourue (${towns[k % towns.length]})`,
          `Un véhicule roule à une vitesse moyenne de ${v} km/h pendant ${t} heures sur l’axe ${towns[k % towns.length]}. Quelle distance parcourt-il (en km) ?`,
          v * t,
          'd = v × t.',
          [`d = ${v} × ${t} = ${v * t} km.`],
          'km'
        );
      },
      (k, seq) => {
        const ms = 5 + k * 5;
        return numEx(
          'physique', '8e', seq, 'Moyen',
          `Conversion m/s → km/h #${k + 1}`,
          `Un coureur ou véhicule avance à ${ms} m/s. Quelle est sa vitesse en km/h ?`,
          ms * 3.6,
          'Multipliez la valeur en m/s par 3,6.',
          [`${ms} × 3,6 = ${ms * 3.6} km/h.`],
          'km/h'
        );
      },
      (k, seq) => {
        const kmh = 36 + k * 18;
        return numEx(
          'physique', '8e', seq, 'Moyen',
          `Conversion km/h → m/s #${k + 1}`,
          `Un train minier de Boké roule à ${kmh} km/h. Exprimez cette vitesse en m/s.`,
          kmh / 3.6,
          'Divisez par 3,6.',
          [`${kmh} / 3,6 = ${kmh / 3.6} m/s.`],
          'm/s'
        );
      },
      (k, seq) => {
        const f = 150 + k * 50;
        const s = 2 + (k % 3);
        const p = Math.round((f / s) * 10) / 10;
        return numEx(
          'physique', '8e', seq, 'Difficile',
          `Calcul de pression P = F / S #${k + 1}`,
          `Une caisse appuie avec une force de ${f} N sur une surface S = ${s} m². Calculez la pression P en Pascals.`,
          p,
          'P = F / S.',
          [`P = ${f} / ${s} = ${p} Pa.`],
          'Pa'
        );
      },
      (k, seq) =>
        qcmEx('physique', '8e', seq, {
          title: `Optique et éclipses #${k + 1}`,
          statement: 'Lors d’une éclipse totale de Soleil, quel astre se place entre le Soleil et la Terre ?',
          choices: ['La Lune', 'Mars', 'Vénus', 'Jupiter'],
          correctAnswer: 'La Lune',
          hint: 'La lumière se propage en ligne droite.',
          steps: ['Dans l’alignement Soleil – Lune – Terre, la Lune intercepte la lumière solaire et projette son ombre sur la Terre.'],
        }),
    ])
  );

  // 9e (50)
  res.push(
    ...fillCellTo50('physique', '9e', [
      (k, seq) => {
        const r = 20 + k * 10;
        const i = 0.5 + (k % 3) * 0.5;
        return numEx(
          'physique', '9e', seq, 'Facile',
          `Loi d’Ohm : calcul de tension U #${k + 1}`,
          `Un dipôle ohmique de résistance R = ${r} Ω est parcouru par un courant I = ${i} A. Calculez la tension U à ses bornes (en V).`,
          r * i,
          'U = R × I.',
          [`U = ${r} × ${i} = ${r * i} V.`],
          'V'
        );
      },
      (k, seq) => {
        const u = 12 + k * 6;
        const r = 6 + (k % 3) * 6;
        const i = Math.round((u / r) * 100) / 100;
        return numEx(
          'physique', '9e', seq, 'Moyen',
          `Loi d’Ohm : calcul d’intensité I #${k + 1}`,
          `On applique U = ${u} V aux bornes d’une résistance R = ${r} Ω. Quelle intensité I (en A) la traverse ?`,
          i,
          'I = U / R.',
          [`I = ${u} / ${r} = ${i} A.`],
          'A'
        );
      },
      (k, seq) => {
        const u = 12 * (1 + (k % 3));
        const i = 0.5 + (k % 4) * 0.5;
        return numEx(
          'physique', '9e', seq, 'Moyen',
          `Puissance électrique P = U × I #${k + 1}`,
          `Une lampe fonctionne sous U = ${u} V et absorbe I = ${i} A. Quelle est sa puissance électrique P (en W) ?`,
          u * i,
          'P = U × I.',
          [`P = ${u} × ${i} = ${u * i} W.`],
          'W'
        );
      },
      (k, seq) => {
        const fCm = [10, 20, 25, 40, 50][k % 5];
        return numEx(
          'physique', '9e', seq, 'Difficile',
          `Vergence d’une lentille #${k + 1}`,
          `Une lentille mince convergente a une distance focale f’ = ${fCm} cm. Calculez sa vergence C en dioptries (δ).`,
          100 / fCm,
          'Convertissez d’abord f’ en mètres, puis calculez C = 1 / f’.',
          [`f’ = ${fCm / 100} m`, `C = 1 / ${fCm / 100} = ${100 / fCm} δ.`],
          'δ'
        );
      },
      (k, seq) => {
        const u1 = 4 + k;
        const u2 = 5 + (k % 4);
        return numEx(
          'physique', '9e', seq, 'Facile',
          `Additivité des tensions en série #${k + 1}`,
          `Deux lampes en série ont respectivement ${u1} V et ${u2} V à leurs bornes. Quelle est la tension U du générateur ?`,
          u1 + u2,
          'En série, U_générateur = U₁ + U₂.',
          [`U = ${u1} + ${u2} = ${u1 + u2} V.`],
          'V'
        );
      },
    ])
  );

  // 10e BEPC (50)
  res.push(
    ...fillCellTo50('physique', '10e', [
      (k, seq) => {
        const m = 15 + k * 5;
        return numEx(
          'physique', '10e', seq, 'Facile',
          `Poids et masse (BEPC) #${k + 1}`,
          `Calculez le poids P (en N) d’un sac de riz de masse m = ${m} kg (on prend g = 10 N/kg).`,
          m * 10,
          'P = m × g.',
          [`P = ${m} × 10 = ${m * 10} N.`],
          'N'
        );
      },
      (k, seq) => {
        const m = 4 + k * 2;
        const v = 5 + (k % 4) * 5;
        return numEx(
          'physique', '10e', seq, 'Difficile',
          `Énergie cinétique #${k + 1}`,
          `Un objet de masse m = ${m} kg se déplace à la vitesse v = ${v} m/s. Calculez son énergie cinétique Ec en Joules.`,
          0.5 * m * v * v,
          'Ec = 0,5 × m × v².',
          [`v² = ${v * v}`, `Ec = 0,5 × ${m} × ${v * v} = ${0.5 * m * v * v} J.`],
          'J'
        );
      },
      (k, seq) => {
        const pKw = 1 + (k % 4) * 0.5;
        const tH = 2 + (k % 5);
        return numEx(
          'physique', '10e', seq, 'Moyen',
          `Consommation électrique EDG #${k + 1}`,
          `Un appareil de puissance ${pKw} kW fonctionne pendant ${tH} heures. Quelle énergie électrique consomme-t-il en kWh ?`,
          pKw * tH,
          'E = P × t avec P en kW et t en h.',
          [`E = ${pKw} × ${tH} = ${pKw * tH} kWh.`],
          'kWh'
        );
      },
      (k, seq) => {
        const r = 10 + (k % 5) * 10;
        const i = 2 + (k % 3);
        const t = 10;
        return numEx(
          'physique', '10e', seq, 'Difficile',
          `Loi de Joule #${k + 1}`,
          `Une résistance R = ${r} Ω est traversée par un courant I = ${i} A pendant t = ${t} s. Calculez l’énergie thermique dissipée W (en J).`,
          r * i * i * t,
          'W = R × I² × t.',
          [`W = ${r} × ${i}² × ${t} = ${r * i * i * t} J.`],
          'J'
        );
      },
      (k, seq) => {
        const f1 = 40 + k * 10;
        const d1 = 2;
        const d2 = 4;
        return numEx(
          'physique', '10e', seq, 'Moyen',
          `Équilibre d’un levier (moments) #${k + 1}`,
          `Un levier est en équilibre avec une force F₁ = ${f1} N appliquée à d₁ = ${d1} m du pivot. Quelle force F₂ (en N) doit-on appliquer de l’autre côté à d₂ = ${d2} m ?`,
          (f1 * d1) / d2,
          'Théorème des moments : F₁ × d₁ = F₂ × d₂.',
          [`F₂ = (${f1} × ${d1}) / ${d2} = ${(f1 * d1) / d2} N.`],
          'N'
        );
      },
    ])
  );

  return res;
}

function buildChemistryExercises(): Exercise[] {
  const res: Exercise[] = [];

  // 7e (50)
  res.push(
    ...fillCellTo50('chimie', '7e', [
      (k, seq) => {
        const mSel = 12 + k * 4;
        const mEau = 150 + k * 25;
        return numEx(
          'chimie', '7e', seq, 'Facile',
          `Conservation de la masse en dissolution #${k + 1}`,
          `On dissout ${mSel} g de sel dans ${mEau} g d’eau pure. Quelle masse totale (en g) obtient-on pour l’eau salée ?`,
          mSel + mEau,
          'La masse totale reste égale à la somme des masses des constituants.',
          [`m_totale = ${mSel} + ${mEau} = ${mSel + mEau} g.`],
          'g'
        );
      },
      (k, seq) => {
        const m = 20 + k * 10;
        const v = 2 + (k % 3);
        const cm = Math.round((m / v) * 10) / 10;
        return numEx(
          'chimie', '7e', seq, 'Moyen',
          `Concentration massique #${k + 1}`,
          `On dissout ${m} g de sucre dans de l’eau pour obtenir un volume total V = ${v} L de sirop. Calculez la concentration massique Cm en g/L.`,
          cm,
          'Cm = m / V.',
          [`Cm = ${m} / ${v} = ${cm} g/L.`],
          'g/L'
        );
      },
      (k, seq) => {
        const vAir = 100 + k * 50;
        const vO2 = Math.round(vAir * 0.21 * 10) / 10;
        return numEx(
          'chimie', '7e', seq, 'Moyen',
          `Volume de dioxygène dans l’air #${k + 1}`,
          `Une salle contient ${vAir} L d’air sec (21 % de dioxygène). Quel volume (en L) de dioxygène contient-elle ?`,
          vO2,
          'Calculez 21 % de ' + `${vAir} L.`,
          [`${vAir} × 21 / 100 = ${vO2} L.`],
          'L'
        );
      },
      (k, seq) =>
        qcmEx('chimie', '7e', seq, {
          title: `Identification du dioxyde de carbone #${k + 1}`,
          statement: 'Quel test chimique permet de prouver la présence de dioxyde de carbone (CO₂) lors d’une combustion ?',
          choices: [
            'L’eau de chaux se trouble en blanc',
            'Une allumette s’éteint avec un aboiement',
            'Le sulfate de cuivre reste blanc',
            'Le fer est attiré par un aimant',
          ],
          correctAnswer: 'L’eau de chaux se trouble en blanc',
          hint: 'C’est le test caractéristique du gaz carbonique.',
          steps: ['Le CO₂ réagit avec l’eau de chaux pour former un précipité blanc de carbonate de calcium.'],
        }),
      (k, seq) =>
        textEx('chimie', '7e', seq, {
          title: `Métal attiré par l’aimant #${k + 1}`,
          statement: 'Quel métal usuel gris est fortement attiré par un aimant (un mot) ?',
          correctAnswer: 'fer',
          hint: 'Son symbole chimique est Fe.',
          steps: ['Le fer (et ses alliages comme l’acier) est ferromagnétique : il est attiré par l’aimant.'],
        }),
    ])
  );

  // 8e (50)
  const atoms = [
    { name: 'Carbone', z: 6, symbol: 'C' },
    { name: 'Azote', z: 7, symbol: 'N' },
    { name: 'Oxygène', z: 8, symbol: 'O' },
    { name: 'Sodium', z: 11, symbol: 'Na' },
    { name: 'Aluminium', z: 13, symbol: 'Al' },
    { name: 'Chlore', z: 17, symbol: 'Cl' },
    { name: 'Fer', z: 26, symbol: 'Fe' },
    { name: 'Cuivre', z: 29, symbol: 'Cu' },
  ];
  res.push(
    ...fillCellTo50('chimie', '8e', [
      (k, seq) => {
        const at = atoms[k % atoms.length];
        return numEx(
          'chimie', '8e', seq, 'Facile',
          `Neutralité de l’atome de ${at.name} #${k + 1}`,
          `Le noyau de l’atome de ${at.name} (${at.symbol}) contient Z = ${at.z} protons. Combien d’électrons gravitent autour du noyau ?`,
          at.z,
          'Un atome neutre possède autant d’électrons (−) que de protons (+).',
          [`Nombre d’électrons = Z = ${at.z}.`]
        );
      },
      (k, seq) => {
        const charge = 1 + (k % 3);
        const z = 11 + k;
        return numEx(
          'chimie', '8e', seq, 'Moyen',
          `Formation d’un cation #${k + 1}`,
          `Un atome neutre possède ${z} électrons. Il en perd ${charge} pour devenir un cation. Combien d’électrons reste-t-il dans cet ion ?`,
          z - charge,
          'Perdre des électrons diminue le nombre total d’électrons.',
          [`${z} − ${charge} = ${z - charge} électrons.`]
        );
      },
      (k, seq) =>
        qcmEx('chimie', '8e', seq, {
          title: `Changement d’état de l’eau #${k + 1}`,
          statement: 'À pression atmosphérique normale, que fait la température de l’eau pure pendant toute la durée de l’ébullition ?',
          choices: [
            'Elle reste constante à 100 °C (palier)',
            'Elle monte à 150 °C',
            'Elle retombe à 0 °C',
            'Elle oscille entre 40 °C et 90 °C',
          ],
          correctAnswer: 'Elle reste constante à 100 °C (palier)',
          hint: 'Un corps pur présente un palier de température pendant le changement d’état.',
          steps: ['L’ébullition de l’eau pure s’effectue à palier constant à 100 °C.'],
        }),
      (k, seq) =>
        qcmEx('chimie', '8e', seq, {
          title: `Séparation des constituants #${k + 1}`,
          statement: 'Comment sépare-t-on l’eau limpide des grains de sable en suspension ?',
          choices: ['Par décantation puis filtration', 'Par électrolyse', 'Par aimantation', 'Par combustion'],
          correctAnswer: 'Par décantation puis filtration',
          hint: 'Le filtre retient le sable solide et laisse passer le filtrat.',
          steps: ['La décantation laisse déposer les plus grosses particules et la filtration retient les particules fines.'],
        }),
      (k, seq) =>
        textEx('chimie', '8e', seq, {
          title: `Nom de l’ion positif #${k + 1}`,
          statement: 'Comment appelle-t-on un ion chargé positivement (comme Na⁺ ou Cu²⁺) ?',
          correctAnswer: 'cation',
          hint: 'Son opposé négatif est l’anion.',
          steps: ['Un atome ayant perdu un ou plusieurs électrons devient un cation.'],
        }),
    ])
  );

  // 9e (50)
  const mols = [
    { name: 'eau (H₂O)', atoms: 3, molar: 18 },
    { name: 'dioxyde de carbone (CO₂)', atoms: 3, molar: 44 },
    { name: 'méthane (CH₄)', atoms: 5, molar: 16 },
    { name: 'alumine (Al₂O₃)', atoms: 5, molar: 102 },
    { name: 'éthanol (C₂H₆O)', atoms: 9, molar: 46 },
    { name: 'ammoniac (NH₃)', atoms: 4, molar: 17 },
  ];
  res.push(
    ...fillCellTo50('chimie', '9e', [
      (k, seq) => {
        const m = mols[k % mols.length];
        const qty = 2 + (k % 5);
        return numEx(
          'chimie', '9e', seq, 'Facile',
          `Comptage d’atomes dans ${qty} molécule(s) #${k + 1}`,
          `Une entité de ${m.name} contient ${m.atoms} atomes. Combien d’atomes au total comptent ${qty} entités identiques ?`,
          m.atoms * qty,
          `Multipliez ${m.atoms} par ${qty}.`,
          [`${qty} × ${m.atoms} = ${m.atoms * qty} atomes.`]
        );
      },
      (k, seq) => {
        const m = mols[k % mols.length];
        const nMol = 1 + (k % 4);
        return numEx(
          'chimie', '9e', seq, 'Moyen',
          `Masse à partir du nombre de moles #${k + 1}`,
          `La masse molaire de ${m.name} vaut M = ${m.molar} g/mol. Calculez la masse m (en g) de n = ${nMol} mole(s).`,
          nMol * m.molar,
          'm = n × M.',
          [`m = ${nMol} × ${m.molar} = ${nMol * m.molar} g.`],
          'g'
        );
      },
      (k, seq) => {
        const c = 12;
        const o2 = 32;
        const mult = 1 + (k % 5);
        return numEx(
          'chimie', '9e', seq, 'Moyen',
          `Conservation de la masse (Lavoisier) #${k + 1}`,
          `Dans C + O₂ → CO₂, ${c * mult} g de carbone réagissent complètement avec ${o2 * mult} g de dioxygène. Quelle masse (en g) de CO₂ se forme ?`,
          (c + o2) * mult,
          'La masse totale des produits égale la masse totale des réactifs consommés.',
          [`m(CO₂) = ${c * mult} + ${o2 * mult} = ${(c + o2) * mult} g.`],
          'g'
        );
      },
      (k, seq) =>
        qcmEx('chimie', '9e', seq, {
          title: `Action de l’acide chlorhydrique sur le fer #${k + 1}`,
          statement: 'Quel gaz se dégage avec effervescence lorsqu’on verse de l’acide chlorhydrique sur de la limaille de fer ?',
          choices: ['Le dihydrogène (H₂)', 'Le dioxygène (O₂)', 'Le diazote (N₂)', 'Le chlore'],
          correctAnswer: 'Le dihydrogène (H₂)',
          hint: 'Ce gaz produit une petite détonation à l’approche d’une flamme.',
          steps: ['Fe + 2 H⁺ → Fe²⁺ + H₂ : du dihydrogène gazeux se dégage.'],
        }),
      (k, seq) =>
        textEx('chimie', '9e', seq, {
          title: `Savant de la conservation de la masse #${k + 1}`,
          statement: 'Quel chimiste français a démontré que la masse totale se conserve lors d’une réaction chimique ?',
          correctAnswer: 'Lavoisier',
          hint: 'Son nom commence par L.',
          steps: ['Antoine Laurent de Lavoisier a formulé la loi de conservation de la masse.'],
        }),
    ])
  );

  // 10e BEPC (50)
  res.push(
    ...fillCellTo50('chimie', '10e', [
      (k, seq) => {
        const n = 1 + (k % 8);
        return numEx(
          'chimie', '10e', seq, 'Moyen',
          `Hydrogène dans les alcanes (CₙH₂ₙ₊₂) #${k + 1}`,
          `Un alcane saturé contient n = ${n} atome(s) de carbone. Combien d’atomes d’hydrogène possède sa molécule ?`,
          2 * n + 2,
          'Appliquez 2n + 2.',
          [`2 × ${n} + 2 = ${2 * n + 2} atomes d’hydrogène.`]
        );
      },
      (k, seq) => {
        const h = 4 + (k % 6) * 2;
        const n = (h - 2) / 2;
        return numEx(
          'chimie', '10e', seq, 'Difficile',
          `Carbone dans un alcane #${k + 1}`,
          `Un alcane de formule CₙH₂ₙ₊₂ possède ${h} atomes d’hydrogène. Combien d’atomes de carbone n contient-il ?`,
          n,
          `Résolvez 2n + 2 = ${h}.`,
          [`2n = ${h - 2}`, `n = ${n} atomes de carbone.`]
        );
      },
      (k, seq) => {
        const n = 2 + (k % 5);
        return numEx(
          'chimie', '10e', seq, 'Difficile',
          `Combustion d’un alcane (BEPC) #${k + 1}`,
          `Lors de la combustion complète d’une molécule de C_${n}H_${2 * n + 2}, combien de molécules de H₂O se forment ?`,
          n + 1,
          `Il faut la moitié de (${2 * n + 2}) atomes H, soit n + 1 molécules d’eau.`,
          [`(${2 * n + 2}) / 2 = ${n + 1} molécules de H₂O.`]
        );
      },
      (k, seq) =>
        qcmEx('chimie', '10e', seq, {
          title: `Dilution et évolution du pH #${k + 1}`,
          statement: 'On ajoute beaucoup d’eau distillée à un jus de citron de pH = 2,5. Comment évolue le pH ?',
          choices: [
            'Il augmente en se rapprochant de 7',
            'Il diminue vers 0',
            'Il dépasse 11',
            'Il reste figé à 2,5',
          ],
          correctAnswer: 'Il augmente en se rapprochant de 7',
          hint: 'Diluer atténue le caractère acide sans rendre la solution basique.',
          steps: ['Une solution acide diluée voit son pH monter vers 7 sans jamais le dépasser.'],
        }),
      (k, seq) =>
        qcmEx('chimie', '10e', seq, {
          title: `Test des ions métalliques à la soude #${k + 1}`,
          statement: 'Quelle couleur caractérise le précipité obtenu entre les ions ferriques Fe³⁺ et la soude (NaOH) ?',
          choices: ['Rouille', 'Bleu', 'Vert', 'Jaune vif'],
          correctAnswer: 'Rouille',
          hint: 'Fe²⁺ donne vert, Cu²⁺ donne bleu, Fe³⁺ donne la couleur du fer oxydé.',
          steps: ['Fe³⁺ + 3 HO⁻ → Fe(OH)₃ (précipité couleur rouille).'],
        }),
    ])
  );

  return res;
}

function buildBiologyExercises(): Exercise[] {
  const res: Exercise[] = [];

  // 7e (50)
  res.push(
    ...fillCellTo50('biologie', '7e', [
      (k, seq) =>
        qcmEx('biologie', '7e', seq, {
          title: `Organisation de la cellule #${k + 1}`,
          statement: 'Quel organite vert des cellules végétales permet de capter la lumière pour fabriquer de la matière organique ?',
          choices: ['Le chloroplaste', 'La mitochondrie', 'Le noyau', 'La membrane'],
          correctAnswer: 'Le chloroplaste',
          hint: 'Il contient la chlorophylle.',
          steps: ['Les chloroplastes contiennent la chlorophylle indispensable à la photosynthèse.'],
        }),
      (k, seq) =>
        qcmEx('biologie', '7e', seq, {
          title: `Besoins nutritifs des plantes vertes #${k + 1}`,
          statement: 'Quel gaz les feuilles prélèvent-elles dans l’air à la lumière pour réaliser la photosynthèse ?',
          choices: ['Dioxyde de carbone (CO₂)', 'Diazote (N₂)', 'Monoxyde de carbone', 'Hélium'],
          correctAnswer: 'Dioxyde de carbone (CO₂)',
          hint: 'La plante rejette du dioxygène O₂ en retour.',
          steps: ['Eau + sels minéraux + CO₂ + lumière → matière organique + O₂.'],
        }),
      (k, seq) =>
        qcmEx('biologie', '7e', seq, {
          title: `Chaîne alimentaire de savane #${k + 1}`,
          statement: 'Dans la chaîne : Herbe → Gazelle → Lion → Bactéries du sol, quel est le producteur primaire ?',
          choices: ['L’herbe', 'La gazelle', 'Le lion', 'Les bactéries'],
          correctAnswer: 'L’herbe',
          hint: 'Une chaîne alimentaire commence toujours par un végétal vert.',
          steps: ['L’herbe (végétal chlorophyllien) fabrique sa propre matière organique à partir d’éléments minéraux.'],
        }),
      (k, seq) =>
        textEx('biologie', '7e', seq, {
          title: `Instrument d’observation cellulaire #${k + 1}`,
          statement: 'Quel appareil optique utilise-t-on en biologie pour observer les cellules invisibles à l’œil nu ?',
          correctAnswer: 'microscope',
          hint: 'Son nom commence par micro-.',
          steps: ['Le microscope grossit plusieurs centaines de fois les cellules animales et végétales.'],
        }),
      (k, seq) => {
        const massTotal = 1000 * (k + 1);
        const massHerb = massTotal / 10;
        return numEx(
          'biologie', '7e', seq, 'Moyen',
          `Rendement d’une chaîne alimentaire #${k + 1}`,
          `Si ${massTotal} kg d’herbe permettent de produire environ 10 % de leur masse en herbivores, combien de kg d’herbivores obtient-on ?`,
          massHerb,
          'Calculez 10 % (soit diviser par 10).',
          [`${massTotal} × 10 / 100 = ${massHerb} kg.`],
          'kg'
        );
      },
    ])
  );

  // 8e (50)
  res.push(
    ...fillCellTo50('biologie', '8e', [
      (k, seq) => {
        const min = 2 + (k % 5);
        const freq = 72;
        return numEx(
          'biologie', '8e', seq, 'Facile',
          `Rythme cardiaque au repos #${k + 1}`,
          `Le cœur d’un élève bat ${freq} fois par minute. Combien de battements réalise-t-il en ${min} minute(s) ?`,
          freq * min,
          `Multipliez ${freq} par ${min}.`,
          [`${freq} × ${min} = ${freq * min} battements.`]
        );
      },
      (k, seq) => {
        const inspi = 16;
        const min = 3 + (k % 4);
        return numEx(
          'biologie', '8e', seq, 'Moyen',
          `Fréquence respiratoire #${k + 1}`,
          `Au repos, un adolescent réalise ${inspi} mouvements respiratoires par minute. Combien de cycles effectue-t-il en ${min} minutes ?`,
          inspi * min,
          `Multipliez ${inspi} par ${min}.`,
          [`${inspi} × ${min} = ${inspi * min} cycles.`]
        );
      },
      (k, seq) =>
        qcmEx('biologie', '8e', seq, {
          title: `Lutte contre le paludisme #${k + 1}`,
          statement: 'Quel parasite unicellulaire inoculé par l’Anophèle femelle déclenche le paludisme ?',
          choices: ['Le Plasmodium', 'La bactérie E. coli', 'Le virus de la grippe', 'La levure'],
          correctAnswer: 'Le Plasmodium',
          hint: 'Ne pas confondre le vecteur (moustique) et le parasite.',
          steps: ['Le Plasmodium infecte d’abord le foie puis les globules rouges, provoquant accès de fièvre et anémie.'],
        }),
      (k, seq) =>
        qcmEx('biologie', '8e', seq, {
          title: `Absorption des nutriments #${k + 1}`,
          statement: 'À quel endroit précis du tube digestif les nutriments passent-ils dans le sang ?',
          choices: ['L’intestin grêle (villosités)', 'La bouche', 'L’œsophage', 'Le pharynx'],
          correctAnswer: 'L’intestin grêle (villosités)',
          hint: 'Sa paroi est repliée en millions de petites villosités.',
          steps: ['La très grande surface d’échange de l’intestin grêle assure l’absorption intestinale.'],
        }),
      (k, seq) =>
        textEx('biologie', '8e', seq, {
          title: `Pigment transporteur d’oxygène #${k + 1}`,
          statement: 'Quelle protéine rouge contenue dans les globules rouges transporte le dioxygène dans le sang ?',
          correctAnswer: 'hémoglobine',
          hint: 'Son nom commence par hémo-.',
          steps: ['L’hémoglobine fixe le dioxygène dans les poumons et le libère dans les organes.'],
        }),
    ])
  );

  // 9e (50)
  res.push(
    ...fillCellTo50('biologie', '9e', [
      (k, seq) =>
        qcmEx('biologie', '9e', seq, {
          title: `Trajet d’un réflexe médullaire #${k + 1}`,
          statement: 'Quel est le centre nerveux d’un réflexe simple de retrait après contact avec une casserole brûlante ?',
          choices: ['La moelle épinière', 'Le cervelet', 'Le nerf optique', 'La rétine'],
          correctAnswer: 'La moelle épinière',
          hint: 'Ce réflexe protège vite le corps avant même la décision consciente du cerveau.',
          steps: ['Récepteur cutané → nerf sensitif → moelle épinière → nerf moteur → muscle.'],
        }),
      (k, seq) =>
        qcmEx('biologie', '9e', seq, {
          title: `Fécondation et nidation #${k + 1}`,
          statement: 'Comment nomme-t-on l’implantation de l’embryon dans la paroi de l’utérus ?',
          choices: ['La nidation', 'La mitose', 'La photosynthèse', 'L’hématose'],
          correctAnswer: 'La nidation',
          hint: 'Ce mot vient de « nid ».',
          steps: ['Après la fécondation dans la trompe, la cellule-œuf se divise et s’implante dans l’utérus (nidation).'],
        }),
      (k, seq) =>
        qcmEx('biologie', '9e', seq, {
          title: `Roches magmatiques et sédimentaires #${k + 1}`,
          statement: 'À quelle famille géologique appartient le granite abondant dans le socle guinéen ?',
          choices: ['Roche magmatique', 'Roche sédimentaire', 'Roche saline', 'Roche organique'],
          correctAnswer: 'Roche magmatique',
          hint: 'Il résulte du refroidissement lent d’un magma en profondeur.',
          steps: ['Granite et basalte sont des roches magmatiques (plutonique / volcanique).'],
        }),
      (k, seq) =>
        textEx('biologie', '9e', seq, {
          title: `Protection contre les IST et le VIH #${k + 1}`,
          statement: 'Quel moyen de protection mécanique empêche efficacement la transmission du VIH lors d’un rapport ?',
          correctAnswer: 'préservatif',
          hint: 'C’est le seul moyen qui protège à la fois des grossesses non désirées et des IST.',
          steps: ['Le préservatif forme une barrière étanche contre virus et bactéries.'],
        }),
      (k, seq) => {
        const vitMms = 50;
        const distM = 1 + (k % 4);
        const tSec = Math.round(((distM * 1000) / (vitMms * 1000)) * 100) / 100;
        return numEx(
          'biologie', '9e', seq, 'Difficile',
          `Vitesse de l’influx nerveux #${k + 1}`,
          `Un influx nerveux se propage à 50 m/s le long d’un nerf de ${distM} m. Quelle durée (en secondes) met-il pour parcourir cette distance ?`,
          tSec,
          't = d / v.',
          [`t = ${distM} / 50 = ${tSec} s.`],
          's'
        );
      },
    ])
  );

  // 10e BEPC (50)
  res.push(
    ...fillCellTo50('biologie', '10e', [
      (k, seq) => {
        const n = 23;
        const cells = Math.pow(2, 1 + (k % 4));
        return numEx(
          'biologie', '10e', seq, 'Facile',
          `Chromosomes et mitose (BEPC) #${k + 1}`,
          `Une cellule humaine à 46 chromosomes subit une mitose donnant ${cells} cellules par divisions successives. Combien de chromosomes contient chacune des cellules filles obtenues ?`,
          2 * n,
          'La mitose conserve strictement le caryotype 2n = 46.',
          ['La mitose est une division conforme : chaque cellule fille possède toujours 46 chromosomes.']
        );
      },
      (k, seq) =>
        qcmEx('biologie', '10e', seq, {
          title: `Antibiotiques : usage rationnel #${k + 1}`,
          statement: 'Pourquoi un médecin ne prescrit-il jamais d’antibiotique contre une infection purement virale (comme la grippe) ?',
          choices: [
            'Les antibiotiques détruisent uniquement les bactéries, pas les virus',
            'Les antibiotiques nourrissent les globules rouges',
            'Les virus mangent les antibiotiques',
            'Les antibiotiques ne fonctionnent qu’en hiver',
          ],
          correctAnswer: 'Les antibiotiques détruisent uniquement les bactéries, pas les virus',
          hint: 'Ne pas confondre bactérie, virus et vaccin.',
          steps: ['Prendre des antibiotiques inutilement favorise l’antibiorésistance sans soigner les virus.'],
        }),
      (k, seq) =>
        qcmEx('biologie', '10e', seq, {
          title: `Vaccin vs Sérum #${k + 1}`,
          statement: 'Quelle affirmation compare justement la vaccination et la sérothérapie ?',
          choices: [
            'Le vaccin protège durablement (préventif) ; le sérum agit aussitôt mais brièvement (curatif)',
            'Le vaccin agit en 5 secondes ; le sérum dure 20 ans',
            'Tous deux injectent des globules rouges',
            'Le sérum détruit les anticorps du corps',
          ],
          correctAnswer: 'Le vaccin protège durablement (préventif) ; le sérum agit aussitôt mais brièvement (curatif)',
          hint: 'Vaccin = mémoire active · Sérum = apport passif d’anticorps.',
          steps: ['Le vaccin stimule la fabrication de lymphocytes mémoire ; le sérum apporte des anticorps déjà prêts.'],
        }),
      (k, seq) =>
        textEx('biologie', '10e', seq, {
          title: `Molécule de l’hérédité #${k + 1}`,
          statement: 'Quel sigle à 3 lettres désigne la molécule en double hélice support de l’information génétique dans le noyau ?',
          correctAnswer: 'ADN',
          hint: 'Acide DésoxyriboNucléique.',
          steps: ['L’ADN porte les gènes sous forme de séquences chimiques.'],
        }),
      (k, seq) => {
        const div = 2 + (k % 4);
        const result = Math.pow(2, div);
        return numEx(
          'biologie', '10e', seq, 'Difficile',
          `Multiplication cellulaire par mitose #${k + 1}`,
          `À partir d’une seule cellule-œuf effectuant ${div} cycles successifs de mitose (chaque cellule se divise en 2), combien de cellules obtient-on au total ?`,
          result,
          `Calculez 2^${div}.`,
          [`2^${div} = ${result} cellules.`]
        );
      },
    ])
  );

  return res;
}

function buildEcmExercises(): Exercise[] {
  const res: Exercise[] = [];
  res.push(
    ...fillCellTo50('ecm', '7e', [
      (k, seq) =>
        qcmEx('ecm', '7e', seq, {
          title: `Symboles de la République de Guinée #${k + 1}`,
          statement: 'Que symbolise la bande rouge du drapeau national guinéen ?',
          choices: [
            'Le sang versé par les martyrs et le travail du peuple',
            'L’océan Atlantique',
            'Les forêts du Mont Nimba',
            'La neige du Fouta',
          ],
          correctAnswer: 'Le sang versé par les martyrs et le travail du peuple',
          hint: 'Rouge : sacrifice/travail · Jaune : soleil/sous-sol · Vert : végétation.',
          steps: ['Le rouge honore les martyrs de la liberté et l’effort national.'],
        }),
      (k, seq) =>
        textEx('ecm', '7e', seq, {
          title: `Hymne national guinéen #${k + 1}`,
          statement: 'Quel est le titre en un mot de l’hymne national de la République de Guinée ?',
          correctAnswer: 'Liberté',
          hint: 'Adapté par Keïta Fodéba en 1958.',
          steps: ['L’hymne national s’intitule « Liberté ».'],
        }),
      (k, seq) =>
        qcmEx('ecm', '7e', seq, {
          title: `Sécurité routière #${k + 1}`,
          statement: 'Quelle forme possède un panneau routier annonçant un danger (ex. passage d’écoliers) ?',
          choices: ['Triangulaire bordé de rouge', 'Carré bleu', 'Rond vert', 'Octogonal jaune'],
          correctAnswer: 'Triangulaire bordé de rouge',
          hint: 'Triangle = danger · Cercle rouge = interdiction.',
          steps: ['Un triangle pointe en haut signale toujours un danger à anticiper.'],
        }),
      (k, seq) =>
        qcmEx('ecm', '7e', seq, {
          title: `Importance de l’état civil #${k + 1}`,
          statement: 'Pourquoi l’acte de naissance est-il indispensable pour un collégien ?',
          choices: [
            'Il prouve l’identité légale et permet de s’inscrire aux examens officiels',
            'Il remplace le cahier de mathématiques',
            'Il sert uniquement aux voyages en avion',
            'Il n’a aucune utilité avant 40 ans',
          ],
          correctAnswer: 'Il prouve l’identité légale et permet de s’inscrire aux examens officiels',
          hint: 'Indispensable dès l’entrée en 7e et pour le BEPC.',
          steps: ['L’enregistrement à l’état civil protège la citoyenneté et le parcours scolaire.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('ecm', '8e', [
      (k, seq) =>
        numEx(
          'ecm', '8e', seq, 'Moyen',
          `Adoption de la CIDE #${k + 1}`,
          'En quelle année l’ONU a-t-elle adopté la Convention internationale des droits de l’enfant (CIDE) ?',
          1989,
          'Le 20 novembre de cette année historique (même année que la chute du mur de Berlin).',
          ['La CIDE a été adoptée par l’ONU le 20 novembre 1989.']
        ),
      (k, seq) =>
        qcmEx('ecm', '8e', seq, {
          title: `Administration communale #${k + 1}`,
          statement: 'Quelle collectivité locale gère directement les écoles primaires publiques, marchés et l’état civil de proximité ?',
          choices: ['La commune (dirigée par le maire)', 'Le tribunal pénal', 'L’ambassade', 'Le ministère des Mines seul'],
          correctAnswer: 'La commune (dirigée par le maire)',
          hint: 'C’est l’échelon de base de la décentralisation.',
          steps: ['La commune urbaine ou rurale assure les services publics locaux.'],
        }),
      (k, seq) =>
        qcmEx('ecm', '8e', seq, {
          title: `Éco-citoyenneté et règle des 3R #${k + 1}`,
          statement: 'Que signifient les « 3R » en gestion écologique des déchets ?',
          choices: [
            'Réduire, Réutiliser, Recycler',
            'Ramasser, Rincer, Refuser',
            'Ralentir, Réparer, Rejeter',
            'Reboiser, Récolter, Répéter',
          ],
          correctAnswer: 'Réduire, Réutiliser, Recycler',
          hint: 'Trois verbes commençant par Ré-.',
          steps: ['Réduire les déchets à la source est la première étape, suivie de la réutilisation et du recyclage.'],
        }),
      (k, seq) =>
        textEx('ecm', '8e', seq, {
          title: `Droits de l’enfant #${k + 1}`,
          statement: 'Quelle organisation internationale a adopté la CIDE en 1989 (sigle en 3 lettres) ?',
          correctAnswer: 'ONU',
          hint: 'Organisation des Nations unies.',
          steps: ['L’ONU a adopté la CIDE en 1989, ratifiée par la Guinée dès 1990.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('ecm', '9e', [
      (k, seq) =>
        numEx(
          'ecm', '9e', seq, 'Facile',
          `Création de la CEDEAO #${k + 1}`,
          'En quelle année la Communauté économique des États de l’Afrique de l’Ouest (CEDEAO) a-t-elle été créée à Lagos ?',
          1975,
          'Au milieu des années 1970 (28 mai).',
          ['La CEDEAO fut fondée le 28 mai 1975 par le traité de Lagos.']
        ),
      (k, seq) =>
        qcmEx('ecm', '9e', seq, {
          title: `Siège de l’Union africaine #${k + 1}`,
          statement: 'Dans quelle capitale africaine se trouve le siège de l’Union africaine (UA) ?',
          choices: ['Addis-Abeba', 'Conakry', 'Abuja', 'Nairobi'],
          correctAnswer: 'Addis-Abeba',
          hint: 'Capitale de l’Éthiopie.',
          steps: ['Addis-Abeba accueille le siège de l’OUA (1963) devenue UA (2002).'],
        }),
      (k, seq) =>
        qcmEx('ecm', '9e', seq, {
          title: `Intégrité scolaire #${k + 1}`,
          statement: 'Pourquoi la lutte contre la tricherie aux examens est-elle une règle morale et civique essentielle ?',
          choices: [
            'Elle garantit l’égalité des chances et la valeur réelle des diplômes',
            'Elle rend les cours plus longs',
            'Elle supprime les mathématiques',
            'Elle réduit le nombre de livres',
          ],
          correctAnswer: 'Elle garantit l’égalité des chances et la valeur réelle des diplômes',
          hint: 'Le mérite récompense l’effort personnel honnête.',
          steps: ['Des diplômes mérités assurent des citoyens et professionnels compétents.'],
        }),
      (k, seq) =>
        textEx('ecm', '9e', seq, {
          title: `Agence ONU pour l’éducation #${k + 1}`,
          statement: 'Quel sigle désigne l’organisation de l’ONU chargée de l’éducation, de la science et du patrimoine mondial ?',
          correctAnswer: 'UNESCO',
          hint: 'Son nom commence par UN-.',
          steps: ['L’UNESCO a inscrit le mont Nimba et la Charte de Kouroukan Fouga au patrimoine mondial.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('ecm', '10e', [
      (k, seq) =>
        numEx(
          'ecm', '10e', seq, 'Facile',
          `Année de la DUDH (BEPC) #${k + 1}`,
          'En quelle année l’ONU a-t-elle proclamé la Déclaration universelle des droits de l’homme (DUDH) ?',
          1948,
          'Trois ans après la fin de la Seconde Guerre mondiale (10 décembre).',
          ['La DUDH fut adoptée le 10 décembre 1948.']
        ),
      (k, seq) =>
        numEx(
          'ecm', '10e', seq, 'Moyen',
          `Âge de la majorité électorale #${k + 1}`,
          'À quel âge (en années) un citoyen guinéen atteint-il la majorité électorale pour voter ?',
          18,
          'C’est l’âge légal de la majorité civile et électorale.',
          ['Tout citoyen âgé d’au moins 18 ans inscrit sur les listes électorales peut voter.'],
          'ans'
        ),
      (k, seq) =>
        qcmEx('ecm', '10e', seq, {
          title: `Séparation des pouvoirs #${k + 1}`,
          statement: 'Quel pouvoir est chargé d’exécuter et d’appliquer les lois votées par le Parlement ?',
          choices: ['Le pouvoir exécutif', 'Le pouvoir législatif', 'Le pouvoir judiciaire', 'Le pouvoir associatif'],
          correctAnswer: 'Le pouvoir exécutif',
          hint: 'Il est exercé par le Président et le Gouvernement.',
          steps: ['Exécutif = applique la loi · Législatif = vote la loi · Judiciaire = juge.'],
        }),
      (k, seq) =>
        textEx('ecm', '10e', seq, {
          title: `Loi suprême d’un État #${k + 1}`,
          statement: 'Comment s’appelle le texte juridique suprême qui organise les pouvoirs et garantit les droits des citoyens ?',
          correctAnswer: 'Constitution',
          hint: 'Aucune loi ordinaire ne peut la contredire.',
          steps: ['La Constitution est la norme fondamentale au sommet de la hiérarchie des lois.'],
        }),
    ])
  );

  return res;
}

function buildHistoryExercises(): Exercise[] {
  const res: Exercise[] = [];

  res.push(
    ...fillCellTo50('histoire', '7e', [
      (k, seq) =>
        qcmEx('histoire', '7e', seq, {
          title: `Sources de l’histoire africaine #${k + 1}`,
          statement: 'Dans les sociétés ouest-africaines, qui assure principalement la conservation et la transmission orale de l’histoire ?',
          choices: ['Les griots (djélis)', 'Les pharaons', 'Les astronomes grecs', 'Les marchands romains'],
          correctAnswer: 'Les griots (djélis)',
          hint: 'Mémoire vivante des royaumes du Manden et du Wagadou.',
          steps: ['La tradition orale transmise par les griots complète les fouilles archéologiques et écrits arabes.'],
        }),
      (k, seq) =>
        textEx('histoire', '7e', seq, {
          title: `Capitale du Wagadou #${k + 1}`,
          statement: 'Comment s’appelait la capitale de l’ancien Empire du Ghana (Wagadou) ?',
          correctAnswer: 'Koumbi Saleh',
          hint: 'Deux mots commençant par K et S.',
          steps: ['Koumbi Saleh était le grand carrefour du commerce de l’or et du sel.'],
        }),
      (k, seq) =>
        qcmEx('histoire', '7e', seq, {
          title: `Égypte antique #${k + 1}`,
          statement: 'Quel fleuve permettait l’agriculture fertile en Égypte grâce à ses crues annuelles ?',
          choices: ['Le Nil', 'Le Niger', 'La Seine', 'Le Congo'],
          correctAnswer: 'Le Nil',
          hint: 'L’Égypte est appelée « un don du ___ ».',
          steps: ['Le limon déposé par les crues du Nil nourrissait tout le royaume pharaonique.'],
        }),
      (k, seq) =>
        qcmEx('histoire', '7e', seq, {
          title: `Néolithique vs Paléolithique #${k + 1}`,
          statement: 'Quelle transformation caractérise la révolution néolithique ?',
          choices: [
            'L’invention de l’agriculture, de l’élevage et la sédentarisation',
            'L’invention du moteur électrique',
            'La découverte de l’Amérique',
            'La fondation de l’ONU',
          ],
          correctAnswer: 'L’invention de l’agriculture, de l’élevage et la sédentarisation',
          hint: 'Les humains passent de chasseurs nomades à paysans villageois.',
          steps: ['Agriculture, élevage, poterie et villages apparaissent au Néolithique.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('histoire', '8e', [
      (k, seq) =>
        numEx(
          'histoire', '8e', seq, 'Facile',
          `Bataille de Kirina #${k + 1}`,
          'En quelle année Soundiata Keïta a-t-il battu Soumaoro Kanté à la bataille de Kirina ?',
          1235,
          'Un an avant la Charte de Kouroukan Fouga (1236).',
          ['La bataille de Kirina eut lieu en 1235, ouvrant la fondation de l’Empire du Mali.']
        ),
      (k, seq) =>
        numEx(
          'histoire', '8e', seq, 'Difficile',
          `Abolition française de l’esclavage #${k + 1}`,
          'En quelle année le décret définitif d’abolition de l’esclavage dans les colonies françaises a-t-il été signé ?',
          1848,
          'Au XIXe siècle, sous l’impulsion de Victor Schœlcher.',
          ['Le décret fut adopté le 27 avril 1848.']
        ),
      (k, seq) =>
        textEx('histoire', '8e', seq, {
          title: `Capitale du Fouta-Djalon #${k + 1}`,
          statement: 'Quelle ville était la capitale politique de l’État confédéral du Fouta-Djalon aux XVIIIe et XIXe siècles ?',
          correctAnswer: 'Timbo',
          hint: 'Située dans l’actuelle préfecture de Mamou.',
          steps: ['Timbo réunissait le conseil central de la confédération du Fouta-Djalon.'],
        }),
      (k, seq) =>
        qcmEx('histoire', '8e', seq, {
          title: `Rayonnement du Mali sous Kankou Moussa #${k + 1}`,
          statement: 'En quelle année l’empereur du Mali Kankou Moussa a-t-il accompli son célèbre pèlerinage à La Mecque ?',
          choices: ['1324', '1066', '1789', '1958'],
          correctAnswer: '1324',
          hint: 'Au XIVe siècle.',
          steps: ['En 1324, la traversée du Caire par Kankou Moussa impressionna chroniqueurs et cartographes.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('histoire', '9e', [
      (k, seq) =>
        numEx(
          'histoire', '9e', seq, 'Facile',
          `Capture de Samory Touré #${k + 1}`,
          'En quelle année l’Almamy Samory Touré a-t-il été capturé à Guélémou ?',
          1898,
          'Tout à la fin du XIXe siècle (29 septembre).',
          ['Samory Touré résista seize ans avant d’être capturé en 1898.']
        ),
      (k, seq) =>
        numEx(
          'histoire', '9e', seq, 'Moyen',
          `Révolution française #${k + 1}`,
          'En quelle année ont eu lieu la prise de la Bastille (14 juillet) et la DDHC (26 août) ?',
          1789,
          'À la fin du XVIIIe siècle.',
          ['1789 marque le début de la Révolution française.']
        ),
      (k, seq) =>
        qcmEx('histoire', '9e', seq, {
          title: `Résistance en Guinée (Porédaka 1896) #${k + 1}`,
          statement: 'Quel Almamy du Fouta-Djalon livra la bataille héroïque de Porédaka en novembre 1896 ?',
          choices: ['Bokar Biro Barry', 'Soundiata Keïta', 'Kankou Moussa', 'Nkrumah'],
          correctAnswer: 'Bokar Biro Barry',
          hint: 'Il préféra mourir au combat plutôt que d’accepter le protectorat.',
          steps: ['Bokar Biro Barry symbolise la résistance du Fouta-Djalon face à la conquête coloniale.'],
        }),
      (k, seq) =>
        textEx('histoire', '9e', seq, {
          title: `Peuple côtier de Dinah Salifou #${k + 1}`,
          statement: 'Dans quelle grande fédération coloniale créée en 1895 la Guinée fut-elle intégrée (sigle en 3 lettres) ?',
          correctAnswer: 'AOF',
          hint: 'Afrique Occidentale Française.',
          steps: ['L’AOF regroupait huit colonies d’Afrique de l’Ouest autour de Dakar.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('histoire', '10e', [
      (k, seq) =>
        numEx(
          'histoire', '10e', seq, 'Facile',
          `Année de l’indépendance guinéenne #${k + 1}`,
          'En quelle année la République de Guinée a-t-elle accédé à l’indépendance ?',
          1958,
          'Vote « Non » le 28 septembre et proclamation le 2 octobre.',
          ['La Guinée proclama son indépendance le 2 octobre 1958.']
        ),
      (k, seq) =>
        numEx(
          'histoire', '10e', seq, 'Moyen',
          `Conférence de Bandung #${k + 1}`,
          'En quelle année s’est tenue en Indonésie la conférence de Bandung réunissant pays d’Asie et d’Afrique ?',
          1955,
          'Trois ans avant l’indépendance de la Guinée.',
          ['La conférence afro-asiatique de Bandung eut lieu en avril 1955.']
        ),
      (k, seq) =>
        numEx(
          'histoire', '10e', seq, 'Moyen',
          `Fin de la Guerre froide #${k + 1}`,
          'En quelle année est tombé le mur de Berlin (9 novembre) ?',
          1989,
          'Deux ans avant la dissolution de l’URSS (1991).',
          ['La chute du mur de Berlin le 9 novembre 1989 annonce la fin de la division Est-Ouest.']
        ),
      (k, seq) =>
        qcmEx('histoire', '10e', seq, {
          title: `Référendum historique de 1958 (BEPC) #${k + 1}`,
          statement: 'Que s’est-il passé exactement le 28 septembre 1958 en Guinée ?',
          choices: [
            'Le peuple guinéen a voté massivement « Non » au référendum',
            'La Première Guerre mondiale a commencé',
            'La Guinée a rejoint la CEDEAO',
            'La conférence de Berlin s’est ouverte',
          ],
          correctAnswer: 'Le peuple guinéen a voté massivement « Non » au référendum',
          hint: 'Ce vote a conduit à l’indépendance proclamée quatre jours plus tard.',
          steps: ['28 septembre 1958 : vote « Non » ; 2 octobre 1958 : proclamation officielle de l’indépendance.'],
        }),
    ])
  );

  return res;
}

function buildGeographyExercises(): Exercise[] {
  const res: Exercise[] = [];

  res.push(
    ...fillCellTo50('geographie', '7e', [
      (k, seq) =>
        numEx(
          'geographie', '7e', seq, 'Facile',
          `Altitude du Mont Loura #${k + 1}`,
          'Quelle est l’altitude (en mètres) du Mont Loura (« Dame de Mali »), point culminant du Fouta-Djalon ?',
          1515,
          'Un peu au-dessus de 1 500 mètres.',
          ['Le Mont Loura culmine à 1 515 m en Moyenne-Guinée.'],
          'm'
        ),
      (k, seq) =>
        qcmEx('geographie', '7e', seq, {
          title: `Vents et saisons de Guinée #${k + 1}`,
          statement: 'Quel vent sec venu du Sahara rafraîchit et assèche l’air en Guinée de décembre à avril ?',
          choices: ['L’harmattan', 'La mousson', 'Le blizzard', 'Le cyclone'],
          correctAnswer: 'L’harmattan',
          hint: 'Il souffle du Nord-Est pendant la saison sèche.',
          steps: ['Harmattan = vent sec d’hiver · Mousson = vent humide des pluies (mai–octobre).'],
        }),
      (k, seq) =>
        textEx('geographie', '7e', seq, {
          title: `Ligne de latitude 0° #${k + 1}`,
          statement: 'Comment s’appelle le grand cercle parallèle à 0° de latitude séparant hémisphères Nord et Sud ?',
          correctAnswer: 'Équateur',
          hint: 'La Guinée est située juste au nord de cette ligne (entre 7° N et 13° N).',
          steps: ['L’Équateur sert de référence 0° pour mesurer les latitudes.'],
        }),
      (k, seq) =>
        qcmEx('geographie', '7e', seq, {
          title: `Les 4 régions naturelles de Guinée #${k + 1}`,
          statement: 'Quelle région naturelle guinéenne correspond à une plaine littorale bordant l’océan Atlantique (Conakry, Boké, Kindia) ?',
          choices: ['La Basse-Guinée', 'La Haute-Guinée', 'La Moyenne-Guinée', 'La Guinée Forestière'],
          correctAnswer: 'La Basse-Guinée',
          hint: 'Aussi appelée Guinée Maritime.',
          steps: ['La Basse-Guinée longe l’Atlantique et reçoit de fortes précipitations.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('geographie', '8e', [
      (k, seq) => {
        const area = 100 + k * 25;
        const pop = area * (40 + (k % 5) * 10);
        return numEx(
          'geographie', '8e', seq, 'Moyen',
          `Densité de population #${k + 1}`,
          `Une sous-préfecture compte ${pop} habitants sur une superficie de ${area} km². Calculez sa densité de population (en hab/km²).`,
          pop / area,
          'Densité = Population ÷ Superficie.',
          [`${pop} / ${area} = ${pop / area} hab/km².`],
          'hab/km²'
        );
      },
      (k, seq) => {
        const nat = 32 + (k % 5);
        const mort = 10 + (k % 4);
        return numEx(
          'geographie', '8e', seq, 'Moyen',
          `Taux d’accroissement naturel #${k + 1}`,
          `Une région enregistre un taux de natalité de ${nat} ‰ et un taux de mortalité de ${mort} ‰. Calculez le taux d’accroissement naturel (en ‰).`,
          nat - mort,
          'Soustrayez la mortalité de la natalité.',
          [`${nat} − ${mort} = ${nat - mort} ‰.`],
          '‰'
        );
      },
      (k, seq) =>
        qcmEx('geographie', '8e', seq, {
          title: `Hydrographie guinéenne et africaine #${k + 1}`,
          statement: 'Dans quelle région de Guinée le grand fleuve Niger (Djoliba) prend-il sa source ?',
          choices: ['Aux confins de Faranah (haut Niger)', 'À Kamsar sur la côte', 'Dans le Sahara', 'Au mont Loura'],
          correctAnswer: 'Aux confins de Faranah (haut Niger)',
          hint: 'Entre Faranah et la frontière de la Sierra Leone.',
          steps: ['Le Niger naît en Guinée avant de traverser le Mali, le Niger et le Nigeria.'],
        }),
      (k, seq) =>
        textEx('geographie', '8e', seq, {
          title: `Fleuve des barrages Kaléta et Souapiti #${k + 1}`,
          statement: 'Sur quel fleuve guinéen sont construits les barrages hydroélectriques de Garafiri, Kaléta et Souapiti ?',
          correctAnswer: 'Konkouré',
          hint: 'Ce fleuve prend sa source au Fouta-Djalon et se jette en Basse-Guinée.',
          steps: ['Le bassin du Konkouré fournit une part majeure de l’électricité renouvelable guinéenne.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('geographie', '9e', [
      (k, seq) =>
        textEx('geographie', '9e', seq, {
          title: `Port minéralier de bauxite #${k + 1}`,
          statement: 'Quel port de Basse-Guinée assure principalement l’exportation maritime de la bauxite de Sangaredi et Boké ?',
          correctAnswer: 'Kamsar',
          hint: 'Situé à l’embouchure du Rio Nunez.',
          steps: ['Kamsar est relié par chemin de fer minier aux plateaux bauxitiques de Sangaredi.'],
        }),
      (k, seq) =>
        qcmEx('geographie', '9e', seq, {
          title: `Élevage en Moyenne-Guinée #${k + 1}`,
          statement: 'Quelle race bovine locale du Fouta-Djalon est célèbre pour sa résistance climatique et sanitaire ?',
          choices: ['La race N’Dama', 'La race Holstein', 'La race Angus', 'Le Yak'],
          correctAnswer: 'La race N’Dama',
          hint: 'C’est une fierté de l’élevage guinéen.',
          steps: ['La N’Dama est naturellement trypanotolérante et adaptée aux plateaux du Fouta.'],
        }),
      (k, seq) =>
        qcmEx('geographie', '9e', seq, {
          title: `Transports et désenclavement #${k + 1}`,
          statement: 'Vers quel port maritime le futur chemin de fer Transguinéen acheminera-t-il le fer du Simandou ?',
          choices: ['Morebaya (Forécariah)', 'Dakar', 'Tombouctou', 'Lagos'],
          correctAnswer: 'Morebaya (Forécariah)',
          hint: 'Port en eau profonde sur la côte atlantique sud de Guinée.',
          steps: ['Long de plus de 600 km, ce corridor relie le Simandou (Beyla/Kérouané) à Morebaya.'],
        }),
      (k, seq) =>
        textEx('geographie', '9e', seq, {
          title: `Céréale traditionnelle du Fouta #${k + 1}`,
          statement: 'Quelle petite céréale sans gluten très cultivée au Fouta-Djalon porte un nom en 5 lettres ?',
          correctAnswer: 'fonio',
          hint: 'Commence par f-.',
          steps: ['Le fonio est une culture vivrière ancienne très appréciée en Guinée.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('geographie', '10e', [
      (k, seq) =>
        numEx(
          'geographie', '10e', seq, 'Facile',
          `Voisins terrestres de la Guinée (BEPC) #${k + 1}`,
          'Avec combien de pays voisins la République de Guinée partage-t-elle des frontières terrestres ?',
          6,
          'Comptez : Guinée-Bissau, Sénégal, Mali, Côte d’Ivoire, Libéria, Sierra Leone.',
          ['La Guinée possède exactement 6 frontières terrestres en Afrique de l’Ouest.']
        ),
      (k, seq) =>
        textEx('geographie', '10e', seq, {
          title: `Pôle aurifère de Haute-Guinée #${k + 1}`,
          statement: 'Quelle préfecture de Haute-Guinée (ancien bassin du Bouré) est la capitale de l’or en Guinée ?',
          correctAnswer: 'Siguiri',
          hint: 'Au nord-est de Kankan.',
          steps: ['Siguiri concentre d’importantes mines d’or industrielles et artisanales.'],
        }),
      (k, seq) =>
        qcmEx('geographie', '10e', seq, {
          title: `Climat et protection du littoral #${k + 1}`,
          statement: 'Quel écosystème côtier protège efficacement les plaines guinéennes contre l’érosion marine ?',
          choices: ['La mangrove', 'Le désert de sable', 'La toundra', 'Les glaciers'],
          correctAnswer: 'La mangrove',
          hint: 'Forêt de palétuviers en bord de mer.',
          steps: ['Les racines des palétuviers retiennent la vase et amortissent les vagues.'],
        }),
      (k, seq) =>
        textEx('geographie', '10e', seq, {
          title: `Gisement de fer géant #${k + 1}`,
          statement: 'Quelle chaîne montagneuse du sud-est guinéen renferme l’un des plus riches gisements de fer au monde ?',
          correctAnswer: 'Simandou',
          hint: 'Entre Kérouané et Beyla.',
          steps: ['Le massif du Simandou renferme des milliards de tonnes de minerai de fer de haute teneur.'],
        }),
    ])
  );

  return res;
}

function buildFrenchExercises(): Exercise[] {
  const res: Exercise[] = [];

  res.push(
    ...fillCellTo50('francais', '7e', [
      (k, seq) =>
        qcmEx('francais', '7e', seq, {
          title: `Nature vs Fonction grammaticale #${k + 1}`,
          statement: 'Dans « Le jeune élève écoute attentivement son maître », quelle est la nature du mot « attentivement » ?',
          choices: ['Adverbe (invariable)', 'Adjectif qualificatif', 'Nom commun', 'Préposition'],
          correctAnswer: 'Adverbe (invariable)',
          hint: 'Les mots formés en -ment qui précisent un verbe sont invariables.',
          steps: ['« attentivement » modifie le verbe « écoute » : c’est un adverbe de manière.'],
        }),
      (k, seq) =>
        qcmEx('francais', '7e', seq, {
          title: `Classification des verbes #${k + 1}`,
          statement: 'À quel groupe appartient le verbe « choisir » (participe présent : choisissant) ?',
          choices: ['2e groupe', '1er groupe', '3e groupe', 'Verbe impersonnel'],
          correctAnswer: '2e groupe',
          hint: 'Infinitif en -ir + participe présent en -issant.',
          steps: ['Tous les verbes en -ir dont le participe présent est en -issant appartiennent au 2e groupe.'],
        }),
      (k, seq) =>
        numEx(
          'francais', '7e', seq, 'Moyen',
          `Étapes du schéma narratif #${k + 1}`,
          'Combien d’étapes classiques comporte le schéma narratif d’un conte ?',
          5,
          'Situation initiale, élément perturbateur, péripéties, résolution, situation finale.',
          ['Le schéma narratif complet compte 5 grandes étapes.']
        ),
      (k, seq) =>
        textEx('francais', '7e', seq, {
          title: `Accord avec être #${k + 1}`,
          statement: 'Accordez correctement le participe passé : « Elles sont (partir) tôt vers Labé. » Écrivez uniquement le mot accordé.',
          correctAnswer: 'parties',
          hint: 'Féminin pluriel car le sujet est « Elles » avec l’auxiliaire être.',
          steps: ['Avec l’auxiliaire être, le participe passé s’accorde en genre et en nombre avec le sujet : parties.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('francais', '8e', [
      (k, seq) =>
        qcmEx('francais', '8e', seq, {
          title: `Homophones leur / leurs #${k + 1}`,
          statement: 'Complétez sans faute : « Le directeur ___ remet les prix d’excellence. »',
          choices: ['leur', 'leurs', 'l’heure', 'l’eurs'],
          correctAnswer: 'leur',
          hint: 'Placé devant un verbe (= à eux), il reste toujours invariable.',
          steps: ['« leur » est ici pronom personnel COI (= aux élèves) : jamais de -s.'],
        }),
      (k, seq) =>
        qcmEx('francais', '8e', seq, {
          title: `Homophones ou / où #${k + 1}`,
          statement: 'Complétez : « Connaissez-vous l’école ___ étudie Mariama ? »',
          choices: ['où', 'ou', 'hou', 'oû'],
          correctAnswer: 'où',
          hint: 'Indique un lieu et ne peut pas être remplacé par « ou bien ».',
          steps: ['On écrit « où » avec accent grave pour marquer le lieu ou le temps.'],
        }),
      (k, seq) =>
        qcmEx('francais', '8e', seq, {
          title: `Discours indirect au passé #${k + 1}`,
          statement: 'Transformez : Le professeur annonça : « Vous aurez une dictée demain. »',
          choices: [
            'Le professeur annonça qu’ils auraient une dictée le lendemain.',
            'Le professeur annonça qu’ils auront une dictée demain.',
            'Le professeur annonça qu’ils ont une dictée hier.',
            'Le professeur annonça vous aurez une dictée.',
          ],
          correctAnswer: 'Le professeur annonça qu’ils auraient une dictée le lendemain.',
          hint: 'Après un verbe au passé : futur → conditionnel ; demain → le lendemain.',
          steps: ['Suppression des guillemets, « aurez » devient « auraient » et « demain » devient « le lendemain ».'],
        }),
      (k, seq) =>
        textEx('francais', '8e', seq, {
          title: `Temps du récit au passé #${k + 1}`,
          statement: 'Quel temps exprime l’action brève et soudaine qui fait avancer un récit au passé (deux mots) ?',
          correctAnswer: 'passé simple',
          hint: 'S’oppose à l’imparfait qui décrit le décor.',
          steps: ['Imparfait (décor/habitude) + passé simple (action soudaine) forment le couple du récit passé.'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('francais', '9e', [
      (k, seq) =>
        qcmEx('francais', '9e', seq, {
          title: `Subordonnée relative vs complétive #${k + 1}`,
          statement: 'Dans « J’ai relu la fiche que tu m’as prêtée », quelle est la nature de « que tu m’as prêtée » ?',
          choices: [
            'Proposition subordonnée relative',
            'Proposition subordonnée conjonctive complétive',
            'Proposition coordonnée',
            'Proposition indépendante',
          ],
          correctAnswer: 'Proposition subordonnée relative',
          hint: '« que » suit le nom antécédent « la fiche ».',
          steps: ['« que » est ici pronom relatif complétant le nom « fiche » : c’est une subordonnée relative.'],
        }),
      (k, seq) =>
        qcmEx('francais', '9e', seq, {
          title: `Voix passive #${k + 1}`,
          statement: 'Passez à la voix passive : « Les collégiens plantent des manguiers. »',
          choices: [
            'Des manguiers sont plantés par les collégiens.',
            'Des manguiers ont planté les collégiens.',
            'Des manguiers furent plantés par les collégiens.',
            'Des manguiers seront plantés.',
          ],
          correctAnswer: 'Des manguiers sont plantés par les collégiens.',
          hint: 'Le verbe « plantent » est au présent : être doit être au présent.',
          steps: ['Présent actif → « sont plantés » (présent passif) + accord masculin pluriel.'],
        }),
      (k, seq) =>
        textEx('francais', '9e', seq, {
          title: `Figure d’exagération #${k + 1}`,
          statement: 'Comment appelle-t-on la figure de style qui consiste à exagérer fortement (« attendre une éternité ») ?',
          correctAnswer: 'hyperbole',
          hint: 'Mot d’origine grecque commençant par hyper-.',
          steps: ['L’hyperbole amplifie une idée pour produire un effet expressif fort.'],
        }),
      (k, seq) =>
        numEx(
          'francais', '9e', seq, 'Facile',
          `Année de parution de L’Enfant noir #${k + 1}`,
          'En quelle année l’écrivain guinéen Camara Laye a-t-il publié « L’Enfant noir » ?',
          1953,
          'Cinq ans avant l’indépendance de la Guinée (1958).',
          ['L’Enfant noir est paru en 1953 et reste un pilier de la littérature guinéenne.']
        ),
    ])
  );

  res.push(
    ...fillCellTo50('francais', '10e', [
      (k, seq) =>
        textEx('francais', '10e', seq, {
          title: `Accord du participe passé avec avoir (BEPC) #${k + 1}`,
          statement: 'Accordez correctement : « Voici les réponses qu’il a (donner) au jury. » Écrivez uniquement le mot accordé.',
          correctAnswer: 'données',
          hint: 'Le COD « les réponses » (féminin pluriel) est placé avant l’auxiliaire avoir.',
          steps: ['« qu’ » reprend « les réponses » (f. pl.) placé avant « a données » → données.'],
        }),
      (k, seq) =>
        qcmEx('francais', '10e', seq, {
          title: `Littérature guinéenne #${k + 1}`,
          statement: 'Qui a écrit « Soundjata ou l’épopée mandingue » en 1960 ?',
          choices: ['Djibril Tamsir Niane', 'Camara Laye', 'Tierno Monénembo', 'Birago Diop'],
          correctAnswer: 'Djibril Tamsir Niane',
          hint: 'Historien et écrivain guinéen.',
          steps: ['Djibril Tamsir Niane transmit par écrit l’épopée orale du griot Djéli Mamoudou Kouyaté.'],
        }),
      (k, seq) =>
        qcmEx('francais', '10e', seq, {
          title: `Piège des verbes pronominaux #${k + 1}`,
          statement: 'Accordez justement : « Elles se sont ___ des exercices difficiles. »',
          choices: ['donné', 'données', 'donnés', 'donner'],
          correctAnswer: 'donné',
          hint: 'Elles ont donné quoi ? « des exercices » (COD placé APRÈS le verbe).',
          steps: ['Lorsque le COD suit le verbe pronominal réfléchi, le participe passé reste invariable : donné.'],
        }),
      (k, seq) =>
        textEx('francais', '10e', seq, {
          title: `Niveaux de langue #${k + 1}`,
          statement: 'Quel adjectif qualifie le registre de langue le plus élevé (« ouvrage », « demeure ») par opposition à familier ?',
          correctAnswer: 'soutenu',
          hint: 'Les trois registres sont familier, courant et ...',
          steps: ['Familier → courant → soutenu.'],
        }),
    ])
  );

  return res;
}

function buildEnglishExercises(): Exercise[] {
  const res: Exercise[] = [];

  res.push(
    ...fillCellTo50('anglais', '7e', [
      (k, seq) =>
        qcmEx('anglais', '7e', seq, {
          title: `Article a vs an #${k + 1}`,
          statement: 'Choose the right article: « My sister bought ___ umbrella and a notebook. »',
          choices: ['an', 'a', 'two', 'many'],
          correctAnswer: 'an',
          hint: '« umbrella » starts with a vowel sound (/ʌ/).',
          steps: ['Before a vowel sound, use « an » (« an umbrella »).'],
        }),
      (k, seq) =>
        qcmEx('anglais', '7e', seq, {
          title: `Prepositions at / on / in #${k + 1}`,
          statement: 'Complete: « Our English contest starts ___ Friday morning ___ 9 o’clock. »',
          choices: ['on / at', 'at / on', 'in / at', 'on / in'],
          correctAnswer: 'on / at',
          hint: 'ON + day of the week ; AT + clock time.',
          steps: ['Days take « on » (on Friday) and exact times take « at » (at 9 o’clock).'],
        }),
      (k, seq) =>
        textEx('anglais', '7e', seq, {
          title: `Telling the time #${k + 1}`,
          statement: 'Write the missing word for 8:30: « It is ___ past eight. »',
          correctAnswer: 'half',
          hint: 'Means 30 minutes (une demi-heure).',
          steps: ['30 minutes past the hour is always « half past … ».'],
        }),
      (k, seq) =>
        qcmEx('anglais', '7e', seq, {
          title: `Modal Can #${k + 1}`,
          statement: 'Pick the correct sentence:',
          choices: [
            'Moussa can solve maths problems.',
            'Moussa cans solve maths problems.',
            'Moussa can to solve maths problems.',
            'Moussa is can solving maths problems.',
          ],
          correctAnswer: 'Moussa can solve maths problems.',
          hint: 'CAN never takes -s and never takes « to ».',
          steps: ['Modal CAN + bare infinitive (« can solve »).'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('anglais', '8e', [
      (k, seq) =>
        qcmEx('anglais', '8e', seq, {
          title: `Comparatives (short & long) #${k + 1}`,
          statement: 'Complete: « The Niger river is ___ than the Konkouré river. »',
          choices: ['longer', 'more long', 'longest', 'more longer'],
          correctAnswer: 'longer',
          hint: '« long » is a 1-syllable adjective.',
          steps: ['Short adjectives add -er before « than » : longer than.'],
        }),
      (k, seq) =>
        qcmEx('anglais', '8e', seq, {
          title: `Present Simple vs Continuous #${k + 1}`,
          statement: 'Complete: « Look! Aïssatou ___ a science diagram on the board. »',
          choices: ['is drawing', 'draws', 'drew', 'draw'],
          correctAnswer: 'is drawing',
          hint: '« Look! » signals an action happening right now.',
          steps: ['Action in progress right now = BE + V-ing (« is drawing »).'],
        }),
      (k, seq) =>
        textEx('anglais', '8e', seq, {
          title: `Irregular superlative #${k + 1}`,
          statement: 'Write the irregular comparative of « good » (one word).',
          correctAnswer: 'better',
          hint: 'good → ___ → the best.',
          steps: ['The comparative form of « good » is « better ».'],
        }),
      (k, seq) =>
        qcmEx('anglais', '8e', seq, {
          title: `Future with when #${k + 1}`,
          statement: 'Choose the correct verb: « When she ___ in Mamou tomorrow, she will text us. »',
          choices: ['arrives', 'will arrive', 'arriving', 'to arrive'],
          correctAnswer: 'arrives',
          hint: 'Never use « will » right after « when » in a time clause.',
          steps: ['In English future time clauses after « when », use the Present Simple (« arrives »).'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('anglais', '9e', [
      (k, seq) =>
        qcmEx('anglais', '9e', seq, {
          title: `Preterit with did / didn’t #${k + 1}`,
          statement: 'Complete: « They ___ to Fria last week because the road was closed. »',
          choices: ['didn’t go', 'didn’t went', 'not went', 'don’t went'],
          correctAnswer: 'didn’t go',
          hint: 'After didn’t, use the base verb.',
          steps: ['didn’t + base verb → « didn’t go ».'],
        }),
      (k, seq) =>
        textEx('anglais', '9e', seq, {
          title: `Irregular preterit #${k + 1}`,
          statement: 'Give the simple past (preterit) form of the irregular verb « to write ».',
          correctAnswer: 'wrote',
          hint: 'write → ___ → written.',
          steps: ['« wrote » is the preterit form of « to write ».'],
        }),
      (k, seq) =>
        qcmEx('anglais', '9e', seq, {
          title: `Relative pronouns #${k + 1}`,
          statement: 'Complete: « Dalaba is a cool town ___ many tourists spend the holidays. »',
          choices: ['where', 'who', 'which', 'what'],
          correctAnswer: 'where',
          hint: '« town » is a place.',
          steps: ['Use « where » for places, « who » for people and « which » for things.'],
        }),
      (k, seq) =>
        qcmEx('anglais', '9e', seq, {
          title: `Uncountable nouns #${k + 1}`,
          statement: 'Pick the grammatically correct sentence:',
          choices: [
            'The teacher gave us good advice.',
            'The teacher gave us an advice.',
            'The teacher gave us many advices.',
            'The teacher gave us three advices.',
          ],
          correctAnswer: 'The teacher gave us good advice.',
          hint: '« advice » is uncountable in English (never plural, never « an »).',
          steps: ['Say « good advice » or « a piece of advice ».'],
        }),
    ])
  );

  res.push(
    ...fillCellTo50('anglais', '10e', [
      (k, seq) =>
        qcmEx('anglais', '10e', seq, {
          title: `Conditionals Type 1 & 2 (BEPC) #${k + 1}`,
          statement: 'Complete Type 2 conditional: « If I ___ the director, I would build a digital lab. »',
          choices: ['were', 'am', 'will be', 'be'],
          correctAnswer: 'were',
          hint: 'Type 2 uses Past Simple in the if-clause (« were / was »).',
          steps: ['If + Past Simple (were), subject + would + bare verb.'],
        }),
      (k, seq) =>
        textEx('anglais', '10e', seq, {
          title: `For vs Since #${k + 1}`,
          statement: 'Fill in the blank (one word): « Our team has trained ___ two hours. »',
          correctAnswer: 'for',
          hint: '« two hours » is a duration, not a starting point.',
          steps: ['FOR + duration (two hours) · SINCE + starting point (9 a.m., 2021).'],
        }),
      (k, seq) =>
        qcmEx('anglais', '10e', seq, {
          title: `Modals mustn’t vs don’t have to #${k + 1}`,
          statement: 'Which sentence expresses a strict prohibition in the exam room?',
          choices: [
            'Candidates mustn’t bring phones.',
            'Candidates don’t have to bring phones.',
            'Candidates should bring phones.',
            'Candidates can bring phones.',
          ],
          correctAnswer: 'Candidates mustn’t bring phones.',
          hint: '« mustn’t » = interdiction stricte.',
          steps: ['« mustn’t » forbids an action; « don’t have to » means optional.'],
        }),
      (k, seq) =>
        qcmEx('anglais', '10e', seq, {
          title: `Say vs Tell #${k + 1}`,
          statement: 'Choose the right verb: « He ___ us that the BEPC schedule had arrived. »',
          choices: ['told', 'said', 'spoke', 'explained'],
          correctAnswer: 'told',
          hint: 'Look at the object « us » right after the verb.',
          steps: ['TELL + person (« told us »), whereas SAY takes « that » directly or « to us ».'],
        }),
    ])
  );

  return res;
}

export const GUINEA_EXTRA_EXERCISES: Exercise[] = [
  ...buildMathExercises(),
  ...buildPhysicsExercises(),
  ...buildChemistryExercises(),
  ...buildBiologyExercises(),
  ...buildEcmExercises(),
  ...buildHistoryExercises(),
  ...buildGeographyExercises(),
  ...buildFrenchExercises(),
  ...buildEnglishExercises(),
];

// Keep type reference used by consumers clean
export type GuineaExerciseCellKey = CellKey;
