import type { TechTrack } from '../types';
import {
  TECH_AI_IMAGE,
  TECH_CYBER_IMAGE,
  TECH_DATA_IMAGE,
  TECH_WEB_IMAGE,
} from './subjects';

export const TECH_TRACKS: TechTrack[] = [
  {
    id: 'web-mobile',
    title: 'Développement Web & Mobile',
    subtitle: 'HTML5, CSS Responsive, JavaScript & Design Mobile-First',
    levelLabel: 'Hors programme · Pratique',
    image: TECH_WEB_IMAGE,
    accentHex: '#1D4ED8',
    overview:
      'Apprenez à concevoir des interfaces web et mobiles rapides et accessibles : architecture sémantique HTML, mise en page Flexbox/Grid adaptative sur smartphone, et logique JavaScript interactive.',
    labTitle: 'Bac à sable Web & Mobile en direct',
    labDescription:
      'Modifiez le code HTML/CSS/JS et testez immédiatement le rendu en format bureau ou écran smartphone.',
    modules: [
      {
        id: 'wm-1',
        title: '1. Architecture HTML sémantique & Accessibilité',
        summary: 'Structurer une page claire pour les navigateurs, lecteurs d’écran et moteurs de recherche.',
        theory: [
          'Un document web moderne sépare clairement la structure (HTML), la présentation (CSS) et le comportement (JavaScript). Utilisez des balises sémantiques comme <header>, <main>, <article> et <footer> plutôt que de tout imbriquer dans des <div> anonymes.',
          'Sur mobile, la balise meta viewport garantit que la largeur s’adapte à l’écran du téléphone au lieu d’afficher une page desktop miniature illisible.',
        ],
        keyTakeaway: 'HTML porte le sens du contenu ; les attributs alt et label assurent l’accessibilité.',
        codeExample: `<article class="carte">\n  <h2>Résultat BEPC</h2>\n  <p id="mention">Admis avec mention Bien</p>\n</article>`,
      },
      {
        id: 'wm-2',
        title: '2. CSS Responsive Mobile-First & Flexbox',
        summary: 'Adapter automatiquement l’interface de 360 px (téléphone) à 1440 px (écran large).',
        theory: [
          'Le principe Mobile-First consiste à écrire d’abord des styles compacts pour petit écran (une colonne, boutons tactiles >= 44 px), puis à enrichir la grille sur grand écran grâce aux Media Queries (@media (min-width: 768px)).',
          'Flexbox aligne efficacement les éléments sur un axe (barre de navigation, cartes alignées), tandis que CSS Grid structure les mises en page bidimensionnelles.',
        ],
        keyTakeaway: 'Toujours concevoir d’abord pour le smartphone, puis élargir sur tablette et ordinateur.',
        codeExample: `.grille { display: grid; gap: 12px; grid-template-columns: 1fr; }\n@media (min-width: 768px) { .grille { grid-template-columns: repeat(2, 1fr); } }`,
      },
      {
        id: 'wm-3',
        title: '3. JavaScript DOM & Interactions temps réel',
        summary: 'Manipuler le DOM, écouter les clics utilisateur et mettre à jour l’état sans recharger la page.',
        theory: [
          'En JavaScript navigateur, document.querySelector() cible un élément et addEventListener() réagit aux actions de l’utilisateur (clic, saisie, soumission de formulaire).',
          'Évitez innerHTML avec des données utilisateur non vérifiées pour prévenir les failles XSS : préférez textContent.',
        ],
        keyTakeaway: 'Utilisez textContent plutôt que innerHTML dès qu’une valeur provient d’une saisie.',
      },
    ],
    sources: [
      { title: 'MDN Web Docs — Apprendre le développement web', publisher: 'Mozilla Foundation', url: 'https://developer.mozilla.org/fr/docs/Learn_web_development' },
      { title: 'Web.dev — Responsive Web Design Basics', publisher: 'Google Chrome Developers', url: 'https://web.dev/articles/responsive-web-design-basics' },
    ],
  },
  {
    id: 'cybersecurity',
    title: 'Cybersécurité & Défense Applicative',
    subtitle: 'OWASP Top 10, Injection SQL, XSS, Chiffrement & Audit de Logs',
    levelLabel: 'Hors programme · Sécurité',
    image: TECH_CYBER_IMAGE,
    accentHex: '#B45309',
    overview:
      'Comprenez comment fonctionnent les cyberattaques courantes (injection SQL, phishing, mots de passe faibles, XSS) et apprenez les réflexes d’ingénieur pour sécuriser applications, réseaux et comptes.',
    labTitle: 'Simulateur d’audit sécurité & pare-feu',
    labDescription:
      'Testez une requête vulnérable face à une injection SQL, évaluez l’entropie d’un mot de passe et bloquez des paquets suspects dans un journal réseau.',
    modules: [
      {
        id: 'cy-1',
        title: '1. Injections SQL & Requêtes Paramétrées',
        summary: 'Pourquoi concaténer une saisie utilisateur dans du SQL permet de contourner l’authentification.',
        theory: [
          'Lorsqu’un serveur construit une requête par concaténation directe ("SELECT * FROM users WHERE name = \'" + input + "\'"), un attaquant saisissant « \' OR \'1\'=\'1 » transforme la logique de la requête et accède à toute la table.',
          'La parade absolue consiste à utiliser des requêtes préparées (paramétrées) : le moteur SQL traite toujours l’entrée comme une donnée littérale, jamais comme une instruction.',
        ],
        keyTakeaway: 'Ne jamais concaténer de saisie utilisateur dans une requête SQL : utilisez des requêtes préparées.',
        codeExample: `-- Vulnérable :\nSELECT * FROM eleves WHERE email = '$input';\n-- Sécurisé (paramétré) :\nSELECT * FROM eleves WHERE email = $1;`,
      },
      {
        id: 'cy-2',
        title: '2. Hachage des mots de passe & Entropie',
        summary: 'Pourquoi on ne stocke jamais un mot de passe en clair (ni en MD5) et comment mesurer sa robustesse.',
        theory: [
          'Un mot de passe doit être haché côté serveur avec un algorithme lent et salé (Argon2id ou bcrypt). Contrairement au chiffrement, le hachage est à sens unique : impossible de retrouver le mot de passe d’origine depuis le hash.',
          'La robustesse se mesure par l’entropie en bits : longueur × log₂(taille de l’alphabet). Un mot de passe de 14 caractères variés résiste des milliards de fois mieux aux attaques par force brute qu’un mot court.',
        ],
        keyTakeaway: 'Longueur ≥ 12–14 caractères + hachage Argon2/bcrypt avec sel unique + 2FA.',
      },
      {
        id: 'cy-3',
        title: '3. Failles XSS & Inspection de journaux réseau',
        summary: 'Bloquer l’exécution de scripts malveillants et repérer les scans de ports ou tentatives de brute-force.',
        theory: [
          'Une faille XSS (Cross-Site Scripting) survient lorsqu’une page injecte du code HTML/JS non échappé provenant d’un utilisateur. Les frameworks modernes comme React échappent automatiquement les chaînes dans le JSX.',
          'Un analyste SOC surveille les journaux (logs) pour détecter les rafales d’erreurs 401 (brute-force), les tentatives sur /admin ou /etc/passwd (path traversal) et applique des règles de pare-feu ciblées.',
        ],
        keyTakeaway: 'Échapper toute sortie HTML et bloquer les IPs dépassant un seuil d’échecs.',
      },
    ],
    sources: [
      { title: 'OWASP Top 10 Web Application Security Risks', publisher: 'OWASP Foundation', url: 'https://owasp.org/www-project-top-ten/' },
      { title: 'Guide d’hygiène informatique', publisher: 'ANSSI', url: 'https://cyber.gouv.fr/publications/guide-dhygiene-informatique' },
    ],
  },
  {
    id: 'data-engineering',
    title: 'Data Engineering & Pipelines ETL',
    subtitle: 'Ingestion, Nettoyage de données, SQL analytique & Qualité',
    levelLabel: 'Hors programme · Data',
    image: TECH_DATA_IMAGE,
    accentHex: '#0F766E',
    overview:
      'Découvrez comment les ingénieurs données transforment des fichiers bruts remplis de doublons, formats incohérents et valeurs manquantes en tables analytiques fiables prêtes pour la décision.',
    labTitle: 'Atelier Pipeline ETL interactif (Données Guinée)',
    labDescription:
      'Exécutez étape par étape Extract → Transform → Load sur des relevés scolaires et économiques bruts, puis interrogez la table propre avec du SQL simulé.',
    modules: [
      {
        id: 'de-1',
        title: '1. Architecture ETL vs ELT',
        summary: 'Extraire depuis des sources hétérogènes, transformer selon des règles strictes, charger en entrepôt.',
        theory: [
          'Un pipeline ETL suit trois étapes : Extract (lecture de CSV, API JSON, bases opérationnelles), Transform (normalisation des dates/textes, suppression des doublons, typage numérique, filtrage des valeurs aberrantes), Load (écriture dans un entrepôt comme BigQuery ou PostgreSQL).',
          'Dans l’approche ELT moderne, les données brutes sont d’abord chargées dans un Data Lakehouse (couche Bronze), nettoyées en couche Silver, puis agrégées par métier en couche Gold (architecture Médaillon).',
        ],
        keyTakeaway: 'Architecture Médaillon : Bronze (brut) → Silver (nettoyé/typté) → Gold (agrégé pour l’analyse).',
        codeExample: `SELECT region, ROUND(AVG(score), 2) AS moyenne_bepc\nFROM silver_resultats_guinee\nGROUP BY region\nORDER BY moyenne_bepc DESC;`,
      },
      {
        id: 'de-2',
        title: '2. Qualité des données & Idempotence',
        summary: 'Garantir qu’une relance de pipeline ne crée pas de doublons ni de calculs erronés.',
        theory: [
          'Les erreurs fréquentes dans les jeux de données réels incluent : espaces parasites, casse incohérente (« conakry » vs « CONAKRY »), notes négatives ou > 20, et lignes dupliquées.',
          'Un pipeline est dit idempotent si le fait de l’exécuter 1 fois ou 10 fois sur les mêmes données d’entrée produit exactement le même état final en base.',
        ],
        keyTakeaway: 'Toujours valider les schémas (types, bornes) et dédupliquer par clé primaire avant l’agrégation.',
      },
    ],
    sources: [
      { title: 'PostgreSQL Documentation — SQL & Aggregations', publisher: 'PostgreSQL Global Development Group', url: 'https://www.postgresql.org/docs/current/tutorial-agg.html' },
      { title: 'Google Cloud — What is ETL & Data Pipelines', publisher: 'Google Cloud Architecture', url: 'https://cloud.google.com/learn/what-is-etl' },
    ],
  },
  {
    id: 'ai-ml',
    title: 'Intelligence Artificielle & Machine Learning',
    subtitle: 'Régression linéaire, Descente de gradient, LLM & Prompt Engineering',
    levelLabel: 'Hors programme · IA',
    image: TECH_AI_IMAGE,
    accentHex: '#6D28D9',
    overview:
      'Comprenez les mathématiques accessibles derrière l’apprentissage automatique (fonction de coût MSE, descente de gradient) ainsi que le fonctionnement des grands modèles de langage (tokens, contexte, grounding).',
    labTitle: 'Entraîneur visuel de modèle IA & Labo Prompts',
    labDescription:
      'Ajustez le poids w, le biais b ou lancez une descente de gradient automatique sur des points réels (heures de révision → note BEPC) et observez l’erreur MSE chuter.',
    modules: [
      {
        id: 'ai-1',
        title: '1. Apprentissage supervisé & Régression linéaire',
        summary: 'Comment un algorithme ajuste une droite ŷ = w·x + b pour prédire un résultat à partir d’exemples.',
        theory: [
          'En apprentissage supervisé, on fournit au modèle des paires (entrée x, étiquette réelle y), par exemple (heures d’étude par semaine → note au BEPC).',
          'Le modèle calcule sa prédiction ŷ = w·x + b et mesure son erreur moyenne quadratique (MSE) : plus le MSE est proche de 0, meilleure est la droite d’ajustement.',
        ],
        keyTakeaway: 'L’entraînement consiste à minimiser la fonction de perte MSE via la descente de gradient.',
        codeExample: `ŷ = w * x + b\nMSE = (1/N) * Σ (y_i - ŷ_i)²`,
      },
      {
        id: 'ai-2',
        title: '2. Grands Modèles de Langage (LLM) & Grounding',
        summary: 'Tokens, probabilités conditionnelles, fenêtres de contexte et lutte contre les hallucinations.',
        theory: [
          'Un LLM découpe le texte en sous-mots appelés tokens et prédit le token suivant le plus probable selon le contexte fourni. Il ne « sait » pas tout de manière infaillible : sans sources vérifiées, il peut halluciner.',
          'Le RAG (Retrieval-Augmented Generation) ou « Grounding » (comme dans NotebookLM) consiste à fournir explicitement des fiches sources au modèle et à exiger des citations vérifiables [S1], [S2].',
        ],
        keyTakeaway: 'Donner contexte + rôle + format attendu + sources réduit drastiquement les erreurs d’un LLM.',
      },
    ],
    sources: [
      { title: 'Google Machine Learning Crash Course', publisher: 'Google Developers', url: 'https://developers.google.com/machine-learning/crash-course' },
      { title: 'Prompt Engineering Guide — Gemini API Docs', publisher: 'Google AI for Developers', url: 'https://ai.google.dev/gemini-api/docs/prompting-strategies' },
    ],
  },
];
