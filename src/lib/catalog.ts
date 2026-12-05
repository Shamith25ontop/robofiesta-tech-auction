import { EnvelopeKind, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  starting_balance: 10000,
  starting_bid: 500,
  min_increment: 100,
  quick_bid_increments: [100, 250, 500],
  lot_timer_seconds: 30,
  anti_snipe_seconds: 10,
  closing_mode: 'manual',
  auto_advance: false,
  max_bid_rate_per_sec: 5,
  prevent_self_outbid: true,
  max_techs_per_team: 0,
  min_techs_per_team: 0,
  reserve_balance_floor: 0,
  envelope_reveal_mode: 'winner_only',
  show_balances_public: true,
  show_queue_public: true,
  show_leaderboard_public: false,
  round3_duration_minutes: 180,
  presentation_duration_seconds: 300,
  score_aggregation: 'average',
  qualifier_count: 12,
  event_start_iso: '2026-11-28T09:30:00+05:30',
  rules_text: [
    '1. Top 12 teams from Round 1 qualify with 10,000 Demi Cash (DC).',
    '2. Technologies start at 500 DC with minimum 100 DC increments.',
    '3. 4 Mystery Envelopes are auctioned blind; winning teams must obey their envelope effect.',
    '4. Round 3 (3 hrs): Teams must meaningfully use EVERY purchased technology as the core of their project.',
    '5. Auctioneer and Admin decisions are final.',
  ].join('\n'),
};

export interface SeedTech {
  name: string;
  category: string;
  description: string;
  base_price: number;
}

export const SEED_TECHNOLOGIES: SeedTech[] = [
  // Programming and Web (10)
  { name: 'Python', category: 'Programming & Web', description: 'General-purpose language for AI, scripting, and backends.', base_price: 500 },
  { name: 'Java', category: 'Programming & Web', description: 'Strongly-typed OOP language for enterprise and Android.', base_price: 500 },
  { name: 'C++', category: 'Programming & Web', description: 'High-performance systems, embedded, and competitive programming.', base_price: 500 },
  { name: 'JavaScript', category: 'Programming & Web', description: 'Ubiquitous web programming language for browser and server.', base_price: 500 },
  { name: 'TypeScript', category: 'Programming & Web', description: 'Statically typed superset of JavaScript for scalable apps.', base_price: 500 },
  { name: 'React.js', category: 'Programming & Web', description: 'Component-based UI library for interactive web apps.', base_price: 500 },
  { name: 'Angular', category: 'Programming & Web', description: 'Full-featured TypeScript web application framework.', base_price: 500 },
  { name: 'Vue.js', category: 'Programming & Web', description: 'Progressive, approachable frontend JavaScript framework.', base_price: 500 },
  { name: 'Node.js', category: 'Programming & Web', description: 'Event-driven JavaScript runtime for server-side apps.', base_price: 500 },
  { name: 'Next.js', category: 'Programming & Web', description: 'Full-stack React framework with SSR and API routes.', base_price: 500 },

  // Backend and Mobile (6)
  { name: 'Django', category: 'Backend & Mobile', description: 'Batteries-included Python web framework with ORM and admin.', base_price: 500 },
  { name: 'Flask', category: 'Backend & Mobile', description: 'Lightweight, flexible Python micro web framework.', base_price: 500 },
  { name: 'Spring Boot', category: 'Backend & Mobile', description: 'Production-grade Java framework for microservices and APIs.', base_price: 500 },
  { name: 'Express.js', category: 'Backend & Mobile', description: 'Minimalist Node.js web framework for REST APIs.', base_price: 500 },
  { name: 'Flutter', category: 'Backend & Mobile', description: 'Cross-platform UI toolkit for mobile, web, and desktop.', base_price: 500 },
  { name: 'React Native', category: 'Backend & Mobile', description: 'Build native iOS and Android apps using React.', base_price: 500 },

  // AI and ML (6)
  { name: 'TensorFlow', category: 'AI & ML', description: 'End-to-end open-source platform for machine learning.', base_price: 500 },
  { name: 'PyTorch', category: 'AI & ML', description: 'Dynamic deep learning framework for research and production.', base_price: 500 },
  { name: 'Scikit-learn', category: 'AI & ML', description: 'Classical ML algorithms for classification, regression, clustering.', base_price: 500 },
  { name: 'OpenCV', category: 'AI & ML', description: 'Real-time computer vision and image processing library.', base_price: 500 },
  { name: 'LangChain', category: 'AI & ML', description: 'Framework for building LLM-powered agents and RAG pipelines.', base_price: 500 },
  { name: 'Hugging Face', category: 'AI & ML', description: 'Transformers, datasets, and pre-trained open-source AI models.', base_price: 500 },

  // Databases and Backend Platforms (6)
  { name: 'MySQL', category: 'Databases & Platforms', description: 'Reliable relational SQL database management system.', base_price: 500 },
  { name: 'PostgreSQL', category: 'Databases & Platforms', description: 'Advanced open-source object-relational SQL database.', base_price: 500 },
  { name: 'MongoDB', category: 'Databases & Platforms', description: 'Flexible NoSQL document database for modern apps.', base_price: 500 },
  { name: 'Redis', category: 'Databases & Platforms', description: 'In-memory key-value store for caching and pub/sub.', base_price: 500 },
  { name: 'Firebase', category: 'Databases & Platforms', description: 'Google BaaS with realtime DB, auth, and cloud functions.', base_price: 500 },
  { name: 'Supabase', category: 'Databases & Platforms', description: 'Open-source Firebase alternative built on PostgreSQL.', base_price: 500 },

  // DevOps, Version Control and Cloud (8)
  { name: 'Docker', category: 'DevOps & Cloud', description: 'Containerization platform for consistent app deployment.', base_price: 500 },
  { name: 'Kubernetes', category: 'DevOps & Cloud', description: 'Container orchestration for automated scaling and management.', base_price: 500 },
  { name: 'Git', category: 'DevOps & Cloud', description: 'Distributed version control system for source code.', base_price: 500 },
  { name: 'GitHub', category: 'DevOps & Cloud', description: 'Code hosting, PRs, Actions CI/CD, and collaboration.', base_price: 500 },
  { name: 'Jenkins', category: 'DevOps & Cloud', description: 'Open-source automation server for CI/CD pipelines.', base_price: 500 },
  { name: 'AWS', category: 'DevOps & Cloud', description: 'Amazon Web Services cloud compute, storage, and AI.', base_price: 500 },
  { name: 'Microsoft Azure', category: 'DevOps & Cloud', description: 'Enterprise cloud platform for apps, AI, and DevOps.', base_price: 500 },
  { name: 'Google Cloud Platform', category: 'DevOps & Cloud', description: 'Google Cloud compute, BigQuery, Vertex AI, and Cloud Run.', base_price: 500 },

  // Blockchain and Game Dev (4)
  { name: 'Solidity', category: 'Blockchain & Game Dev', description: 'Smart contract programming language for EVM chains.', base_price: 500 },
  { name: 'Ethereum', category: 'Blockchain & Game Dev', description: 'Decentralized smart contract and dApp blockchain platform.', base_price: 500 },
  { name: 'Unity', category: 'Blockchain & Game Dev', description: 'Cross-platform 2D/3D game engine and real-time simulation.', base_price: 500 },
  { name: 'Unreal Engine', category: 'Blockchain & Game Dev', description: 'High-fidelity 3D engine for games and visualizations.', base_price: 500 },
];

export interface SeedEnvelope {
  name: string;
  kind: EnvelopeKind;
  effect_title: string;
  effect_text: string;
  base_price: number;
  queue_position: number;
}

export const SEED_ENVELOPES: SeedEnvelope[] = [
  {
    name: 'Mystery Envelope #1',
    kind: 'advantage',
    effect_title: 'Wildcard Tech Pass',
    effect_text: 'You may add ANY ONE unpurchased technology from the catalogue to your stack for free (0 DC)!',
    base_price: 500,
    queue_position: 11,
  },
  {
    name: 'Mystery Envelope #2',
    kind: 'disadvantage',
    effect_title: 'No AI Assistant Freeze',
    effect_text: 'Your team cannot use external AI coding assistants for the first 45 minutes of Round 3.',
    base_price: 500,
    queue_position: 21,
  },
  {
    name: 'Mystery Envelope #3',
    kind: 'advantage',
    effect_title: 'Mentor Lifeline (+5 Bonus)',
    effect_text: 'Gain 15 minutes of dedicated mentor debugging in Round 3 and +5 bonus points on Effective Tech Usage (capped at 40).',
    base_price: 500,
    queue_position: 31,
  },
  {
    name: 'Mystery Envelope #4',
    kind: 'disadvantage',
    effect_title: 'Mandatory Offline Demo',
    effect_text: 'Your final Round 4 demo must run completely offline on localhost (no live cloud API calls during the 5-min demo).',
    base_price: 500,
    queue_position: 41,
  },
];

export const DEMO_TEAMS = [
  { name: 'ByteBandits', code: 'T01', pin: '1101', leader_name: 'Aarav Sharma', members: 'Aarav, Diya, Rohan', quiz_score: 94 },
  { name: 'NullPointers', code: 'T02', pin: '1102', leader_name: 'Sneha Nair', members: 'Sneha, Karthik, Meera', quiz_score: 91 },
  { name: 'QuantumForge', code: 'T03', pin: '1103', leader_name: 'Vikram Rao', members: 'Vikram, Ananya, Siddharth', quiz_score: 89 },
  { name: 'CyberPulse', code: 'T04', pin: '1104', leader_name: 'Priya Menon', members: 'Priya, Arjun, Nisha', quiz_score: 87 },
  { name: 'StackOverlords', code: 'T05', pin: '1105', leader_name: 'Rahul Verma', members: 'Rahul, Kavya, Aditya', quiz_score: 85 },
  { name: 'KernelPanic', code: 'T06', pin: '1106', leader_name: 'Ishaan Kulkarni', members: 'Ishaan, Tanya, Dev', quiz_score: 84 },
  { name: 'NeuralNinjas', code: 'T07', pin: '1107', leader_name: 'Riya Kapoor', members: 'Riya, Pranav, Shreya', quiz_score: 82 },
  { name: 'DockerDucks', code: 'T08', pin: '1108', leader_name: 'Harshith Gowda', members: 'Harshith, Pooja, Varun', quiz_score: 80 },
  { name: 'BitWizards', code: 'T09', pin: '1109', leader_name: 'Nandini Iyer', members: 'Nandini, Akash, Ritika', quiz_score: 79 },
  { name: 'GitPushers', code: 'T10', pin: '1110', leader_name: 'Samarth Joshi', members: 'Samarth, Kriti, Manav', quiz_score: 77 },
  { name: 'LambdaSquad', code: 'T11', pin: '1111', leader_name: 'Aditi Hegde', members: 'Aditi, Nikhil, Swati', quiz_score: 75 },
  { name: 'RootAccess', code: 'T12', pin: '1112', leader_name: 'Tejas Shetty', members: 'Tejas, Bhavna, Yash', quiz_score: 74 },
];
