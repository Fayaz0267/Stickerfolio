// Single source of content for the whole site.
//
// Rules:
//  - '' (empty string) or [] (empty array) switches that feature off. Nothing breaks.
//  - Anything marked TODO is waiting on you.
//  - Images are found automatically from each project's id:
//      public/projects/<id>/cover.png
//      public/projects/<id>/shot-1.png ... shot-3.png (case studies)
//    A missing file shows a placeholder. Set `cover` or `src` only to override.
//    Use lowercase file names (Vercel's servers are case-sensitive).

export interface SiteConfig {
  name: string;
  shortName: string;
  role: string;
  email: string;
  phone: string;
  phoneHref: string;
  location: string;
  githubUser: string;
  githubUrl: string;
  linkedinUrl: string;
  /** Production URL, used for SEO tags. */
  siteUrl: string;
  /** Formspree (or similar) endpoint. Empty = fall back to opening the visitor's email app. */
  formEndpoint: string;
  /** Calendly / Cal.com link. Empty = hide "Book a call". */
  calendlyUrl: string;
  /** PDF in /public. Empty = hide the resume buttons. */
  resumeUrl: string;
  /** Plausible domain, e.g. "yourdomain.dev". Empty = no analytics script. */
  plausibleDomain: string;
}

export const SITE: SiteConfig = {
  name: 'Shaik Mahammad Fayaz',
  shortName: 'SMF',
  role: 'Full-stack developer & UI/UX specialist',
  email: 'shaikfayaz0267@gmail.com',
  phone: '+91 7993639873',
  phoneHref: 'tel:+917993639873',
  location: 'Hyderabad, India',
  githubUser: 'Fayaz0267',
  githubUrl: 'https://github.com/Fayaz0267',
  linkedinUrl: 'https://www.linkedin.com/in/shaik-mahammad-fayaz-1009bb338',
  siteUrl: '', // TODO: your production URL once the domain is decided
  formEndpoint: '', // TODO: Formspree endpoint, e.g. https://formspree.io/f/xxxxxxx
  calendlyUrl: '',
  resumeUrl: '/Shaik_Mahammad_Fayaz_Resume.pdf',
  plausibleDomain: '',
};

// ---------- Case studies ----------
export interface CaseStudyScreen {
  /** Optional override. Default: /projects/<id>/shot-<n>.png */
  src?: string;
  caption: string;
}

export interface CaseStudy {
  id: string;
  title: string;
  tagline: string;
  summary: string;
  problem: string;
  approach: string;
  result: string;
  highlights: string[];
  tags: string[];
    stats: { devTime?: string; lines?: string; difficultyLabel?: string; difficulty?: number };
  demoUrl: string; // '' = hide
  githubUrl: string; // '' = hide
  /** Used only inside this case study, not site-wide. */
  accent: string;
  /** Optional override. Default: /projects/<id>/cover.png */
  cover?: string;
  screens: CaseStudyScreen[];
}

const MAIN_CASE_STUDIES: CaseStudy[] = [
  {
    id: 'payai',
    title: 'PayAI',
    tagline: 'An AI agent that spends money inside the rules you set',
    summary:
      'An autonomous AI agent that reads corporate spending policies and pays for things with micropayments, asking a human whenever a payment goes beyond the rules.',
    problem:
      'Companies want AI agents to handle routine purchases and subscriptions, but nobody wants to hand an agent an unmonitored company card. Every existing "agent payments" demo skipped the governance layer.',
    approach:
      'I built a multi-tenant command center on top of a policy engine: organizations sign up and are gated behind a Super Admin approval queue, and once active, their agents can only spend inside per-tenant rules. Payments run as real micropayments via the x402 protocol and AlgoKit, settling on the Algorand ARC Testnet. Anything outside policy pauses for a human approval instead of failing silently.',
    result:
      'The result is a working demo of policy-governed agent spending: a Super Admin console for onboarding and oversight, a live dashboard tracking wallet balance and settlement velocity in real time, and a full audit trail of every agent transaction.',
    highlights: [
      'Multi-tenant RBAC: organizations register, then wait in an approval queue until a Super Admin verifies them',
      'Super Admin console with a real-time approval queue, tenant registry, and system health view',
      'Live dashboard showing wallet balance, address, and settlement velocity on the Algorand ARC Testnet',
      'Executes micropayments using the x402 protocol and AlgoKit',
      'Requires human approval whenever a transaction exceeds policy rules',
    ],
    tags: ['AI Agent', 'x402 Protocol', 'AlgoKit', 'Algorand', 'Smart Contracts', 'Policy Engine', 'TypeScript', 'RBAC'],
    stats: { devTime: '4 weeks', lines: '7,600', difficultyLabel: 'Expert', difficulty: 5 },
    demoUrl: 'https://pay-pemaxj03m-fayaz0267s-projects.vercel.app/',
    githubUrl: 'https://github.com/Fayaz0267/PayAI',
    accent: '#6C63FF',
    screens: [
      { caption: 'Universal login with gated organization signup and Super Admin access' },
      { caption: 'Agent wallet dashboard: balance, address, and live settlement velocity' },
      { caption: 'Super Admin console: pending organization approval queue and system health' },
    ],
  },
  {
    id: 'campuseats',
    title: 'CampusEats',
    tagline: 'AI-powered food ordering, built for how a campus actually runs',
    summary:
      'A food ordering app for university campuses, with separate flows for students, canteens, and admins.',
    problem:
      'Campus canteens run on queues and guesswork: students wait in line not knowing what is available, and canteens have no early signal of demand until the rush hits.',
    approach:
      'I designed role-based onboarding so students, canteen staff, and admins each land in the right experience, then built a student app around a natural-language "Ask CampusEats" search and a recommendation feed personalized from favorites, order history, and ratings. Menu management and order status update in real time over WebSockets so canteens and students stay in sync.',
    result:
      'A working ordering flow from role selection through checkout, with an AI search bar that understands requests like "something spicy under ₹150" and a home feed that adapts to what each student actually orders.',
    highlights: [
      'Role-based onboarding for students, canteen staff, and admins',
      'Natural-language menu search ("something spicy under ₹150")',
      'Personalized recommendations from favorites, order history, and ratings',
      'Live order tracking and real-time menu management over WebSockets',
    ],
    tags: ['React', 'Express', 'Node.js', 'MongoDB', 'Tailwind CSS', 'WebSockets'],
    stats: { devTime: '3 weeks', lines: '4,200', difficultyLabel: 'Intermediate', difficulty: 3 },
    demoUrl: 'https://campuseats-landing-page.vercel.app/',
    githubUrl: 'https://github.com/Fayaz0267/campuseats-frontend',
    accent: '#FF8A3D',
    screens: [
      { caption: 'Landing page: AI-powered campus food ordering' },
      { caption: 'Role selection: students, canteen staff, and admins each get their own flow' },
      { caption: 'Student home feed with AI search and personalized recommendations' },
    ],
  },
];

// ---------- Project grid (includes projects without screenshots) ----------
export interface Project {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  category: string;
  accent: string;
  /** Optional override. Default: /projects/<id>/cover.png */
  cover?: string;
  githubUrl: string; // '' = hide
  demoUrl: string; // '' = hide
  /** If set, the card links to /work/:id instead of only GitHub/demo. */
  caseStudyId?: string;
}

export const LIGHT_PROJECTS: Project[] = [
  {
    id: 'payai',
    title: 'PayAI',
    summary: 'Policy-governed AI agent payments on Algorand, with a multi-tenant admin console.',
    tags: ['AI Agent', 'Algorand', 'TypeScript'],
    category: 'AI',
    accent: '#6C63FF',
    githubUrl: 'https://github.com/Fayaz0267/PayAI',
    demoUrl: 'https://pay-pemaxj03m-fayaz0267s-projects.vercel.app/',
    caseStudyId: 'payai',
  },
  {
    id: 'campuseats',
    title: 'CampusEats',
    summary: 'AI-powered campus food ordering with role-based student, canteen, and admin flows.',
    tags: ['React', 'Node.js', 'MongoDB'],
    category: 'Full-stack',
    accent: '#FF8A3D',
    githubUrl: 'https://github.com/Fayaz0267/campuseats-frontend',
    demoUrl: 'https://campuseats-landing-page.vercel.app/',
    caseStudyId: 'campuseats',
  },
  {
    id: 'datamind',
    title: 'DataMind',
    summary: 'An AI-powered analytics platform with semantic query insights and predictive metrics.',
    tags: ['React Native', 'Python', 'GraphQL', 'D3.js'],
    category: 'AI',
    accent: '#22C55E',
    githubUrl: 'https://github.com/Fayaz0267/DataMind',
    demoUrl: '',
  },
  {
    id: 'viatra',
    title: 'VIATRA',
    summary: 'Computer vision traffic management for smart cities, using YOLOv9 to predict and coordinate flow.',
    tags: ['Python', 'OpenCV', 'YOLOv9', 'PostgreSQL'],
    category: 'Computer Vision',
    accent: '#EAB308',
    githubUrl: 'https://github.com/Fayaz0267/VIATRA',
    demoUrl: '',
  },
  {
    id: 'community360',
    title: 'Community360',
    summary:
      'A Flutter and Firebase app for running an apartment community: monthly maintenance bills, payment recording, collection overview, and downloadable PDF reports.',
    tags: ['Flutter', 'Firebase', 'Dart', 'PDF Reports'],
    category: 'Mobile',
    accent: '#14B8A6',
    githubUrl: 'https://github.com/Fayaz0267/Community360', 
    demoUrl: '',
  },
  {
    id: 'ai-invigilation',
    title: 'AI Video Invigilation',
    summary:
      'A browser-based proctoring module that uses MediaPipe for face, gaze, and visible-device detection, then turns events and evidence into a risk score for faculty review.',
    tags: ['React', 'Vite', 'MediaPipe', 'Computer Vision'],
    category: 'Computer Vision',
    accent: '#F43F5E',
    githubUrl: 'https://github.com/Fayaz0267/Cheat-Detect', 
    demoUrl: '',
  },
];

// ---------- Notes (hidden while empty) ----------
export interface Note {
  title: string;
  date: string; // e.g. "2026-09-01"
  summary: string;
  url: string;
  tags?: string[];
}

export const NOTES: Note[] = [];

// ---------- Testimonials (hidden while empty) ----------
export interface Testimonial {
  quote: string;
  name: string;
  role: string;
}

export const TESTIMONIALS: Testimonial[] = [];
// ---------- Tools marquee (hidden while empty) ----------
// TODO: edit to match what you want to show. Keep at least 8 entries.
export const TOOLS: string[] = [
  'React',
  'Next.js',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Express',
  'MongoDB',
  'PostgreSQL',
  'Tailwind CSS',
  'Python',
  'Java',
  'SQL',
  'Flutter',
  'Firebase',
  'Gemini API',
  'CrewAI',
  'OpenCV',
  'MediaPipe',
  'Algorand',
];

// ---------- Expertise (hidden while empty) ----------
// TODO: draft copy. Rewrite in your own words.
// visual: which animated panel the card shows ('ui' | 'stack' | 'ai').
// seenIn: ids of case studies that show this skill, shown as links on the card.
export interface ExpertiseItem {
  title: string;
  text: string;
  tags: string[];
  visual?: 'ui' | 'stack' | 'ai';
  seenIn?: string[];
}

export const EXPERTISE: ExpertiseItem[] = [
  {
    title: 'Interfaces',
    text: 'I design the screens before I write them: layout, type and motion that make a product feel considered, not assembled.',
    tags: ['UI/UX', 'React', 'Tailwind CSS'],
    visual: 'ui',
    seenIn: ['campuseats', 'payai'],
  },
  {
    title: 'Full-stack systems',
    text: 'The APIs, databases and real-time features behind the interface, from the first schema to a live deployment.',
    tags: ['Node.js', 'Express', 'MongoDB', 'PostgreSQL'],
    visual: 'stack',
    seenIn: ['campuseats', 'community360'],
  },
  {
    title: 'AI-powered products',
    text: 'Agents and models wired into real workflows, with guardrails such as policy rules and human approval.',
    tags: ['AI Agents', 'Gemini API', 'Python', 'Computer Vision'],
    visual: 'ai',
    seenIn: ['payai', 'viatra', 'ai-invigilation'],
  },
];
// ---------- How I work: manifesto (hidden while empty) ----------
// TODO: draft statement. Make it yours; around 30 to 45 words works best.
export const MANIFESTO =
  'I believe good software should feel obvious. I design it so it makes sense at a glance, build it so it holds up under real use, and stay honest about what it can and cannot do.';

// ---------- How I work: process steps (hidden while empty) ----------
// TODO: draft steps. Edit, reorder, add or remove freely.
export interface ProcessStep {
  title: string;
  text: string;
}

export const PROCESS: ProcessStep[] = [
  {
    title: 'Understand',
    text: 'Start with the problem and who has it, before any screens or code.',
  },
  {
    title: 'Design',
    text: 'Sketch the flows, pick the type and colour, and settle the motion before building.',
  },
  {
    title: 'Build',
    text: 'Ship in small pieces and check each one in the browser before moving on.',
  },
  {
    title: 'Refine',
    text: 'Tighten performance, accessibility and the small details people notice.',
  },
];
// ---------- Hero badge: rotating text (hidden while empty) ----------
// TODO: edit. Keep it short, 2 to 4 words.
export const HERO_BADGE = 'Open to projects';
// ---------- Photo speech bubble (hidden while empty) ----------
// TODO: edit these lines. Short is better: under 8 words each.
export const PHOTO_LINES: string[] = [
  'Hi, I’m Fayaz.',
  'Based in Hyderabad.',
  'Open to internships and freelance work.',
  'Try dragging the stickers.',
];
// ---------- Case study extras ----------
// Optional per case study, keyed by its id. A missing key or an empty list hides that block.
// Everything below is a DRAFT written from the project descriptions above. Check each line
// against what you actually built, and edit anything that isn't true.

export interface DiagramNode {
  label: string;
  note?: string;
  tone?: 'paper' | 'signal' | 'ink' | 'cobalt';
}

export interface DiagramStage {
  title: string;
  nodes: DiagramNode[];
}

export interface Decision {
  title: string;
  text: string;
  /** What you gave up or what it cost. Leave out unless it is true and specific. */
  tradeoff?: string;
}

export interface StatExtra {
  label: string;
  value: string;
}

export interface CaseStudyExtras {
  diagramCaption?: string;
  diagram?: DiagramStage[];
  decisions?: Decision[];
  /** "What I'd do differently": short honest lines in your own words. */
  reflections?: string[];
  /** Real measured numbers. They join the "Impact in numbers" carousel. */
  extraStats?: StatExtra[];
}

const MAIN_EXTRAS: Record<string, CaseStudyExtras> = {
  payai: {
    diagramCaption:
      'How a payment request travels from an agent to settlement, and where a person steps in.',
    // TODO: check every stage matches how PayAI really works.
    diagram: [
      {
        title: 'Request',
        nodes: [
          {
            label: 'AI agent',
            note: 'Asks to pay an invoice over the x402 protocol',
          },
        ],
      },
      {
        title: 'Policy gate',
        nodes: [
          {
            label: 'Spend policy gate',
            note: 'Per-transaction maximum, daily limit and an AI policy review',
            tone: 'ink',
          },
        ],
      },
      {
        title: 'Decision',
        nodes: [
          { label: 'Approve', note: 'Within the rules', tone: 'signal' },
          {
            label: 'Human approval',
            note: 'Outside policy: pauses for a person',
            tone: 'cobalt',
          },
          { label: 'Deny', note: 'Blocked by policy' },
        ],
      },
      {
        title: 'Settle and record',
        nodes: [
          {
            label: 'Algorand ARC Testnet',
            note: 'Micropayment settled with AlgoKit',
          },
          {
            label: 'Audit trail',
            note: 'Every agent transaction, visible in the admin console',
          },
        ],
      },
    ],
    decisions: [
      {
        title: 'Rules first, payments second',
        text: 'A policy gate sits between every agent and the wallet, so spending limits are enforced in one place instead of being trusted to each agent.',
        // tradeoff: 'TODO: what did this cost you? (extra latency? more setup per tenant?)',
      },
      {
        title: 'Pause for a person, don’t fail silently',
        text: 'When a payment goes beyond policy, it waits for a human approval instead of failing without a trace.',
      },
      {
        title: 'Approve organizations before agents can spend',
        text: 'New organizations register into a Super Admin approval queue, and only active tenants can run agents under their own spending rules.',
      },
      {
        title: 'Real settlement on a testnet',
        text: 'Payments run as real micropayments through x402 and AlgoKit on the Algorand ARC Testnet, so the demo exercises the whole payment path.',
      },
    ],
    // TODO: add 2 to 3 honest lines, for example what was hardest, what broke, what you'd change.
    reflections: [],
    // TODO: add any real, measured numbers, for example { label: 'Test transactions settled', value: '120' }
    extraStats: [],
  },

  campuseats: {
    diagramCaption:
      'Three roles share one API, with live updates and the AI features sitting beside the data.',
    // TODO: check every stage matches how CampusEats really works.
    diagram: [
      {
        title: 'Apps',
        nodes: [
          {
            label: 'Student app',
            note: 'AI search, a personalized feed and live order tracking',
          },
          { label: 'Canteen dashboard', note: 'Menu and order management' },
          { label: 'Admin tools', note: 'Their own flow after role selection' },
        ],
      },
      {
        title: 'API',
        nodes: [
          {
            label: 'Express + Node.js API',
            note: 'Menus, orders and the role-based flows',
            tone: 'ink',
          },
        ],
      },
      {
        title: 'Data, live updates and AI',
        nodes: [
          {
            label: 'MongoDB',
            note: 'Users, menus, orders and ratings',
          },
          {
            label: 'WebSockets',
            note: 'Live order status and menu changes',
            tone: 'signal',
          },
          {
            label: 'Search and recommendations',
            note: 'Natural-language queries, and a feed based on favorites, order history and ratings',
            tone: 'cobalt',
          },
        ],
      },
    ],
    decisions: [
      {
        title: 'Three roles, three flows',
        text: 'Students, canteen staff and admins pick a role at the start and land in an experience built for them, instead of sharing one cluttered interface.',
      },
      {
        title: 'Ask in plain language',
        text: 'Search understands requests like “something spicy under ₹150”, so students describe what they want instead of working through filters.',
      },
      {
        title: 'A feed that learns from orders',
        text: 'Recommendations draw on favorites, order history and ratings, so the home screen changes as a student keeps ordering.',
      },
      {
        title: 'Live, not refreshed',
        text: 'Order status and menu changes arrive over WebSockets, so canteens and students see the same state without reloading.',
      },
    ],
    // TODO: add 2 to 3 honest lines, for example what you'd change with more time.
    reflections: [],
    // TODO: add any real, measured numbers, for example { label: 'Test users', value: '25' }
    extraStats: [],
  },
};
// ---------- More case studies (drafts: fill in the TODOs) ----------
// A text field left as '' is hidden, missing stats are skipped, and a case study with an
// empty `screens` list shows no screenshots block. Add things as you have them.
// Screenshots: add { caption: '...' } entries to `screens`, then put shot-1.webp ... in
// public/projects/<id>/ (the cover is cover.webp in the same folder).

const MORE_CASE_STUDIES: CaseStudy[] = [
  {
    id: 'datamind',
    title: 'DataMind',
    tagline: 'Semantic query insights and predictive metrics in one analytics app',
    summary:
      'An AI-powered analytics platform with semantic query insights and predictive metrics.',
    problem: '', // TODO: 1 to 2 sentences. Who needs this, and what was painful before it?
    // TODO: check this matches your build.
    approach:
      'A React Native app talks to a Python analytics backend through GraphQL, and D3.js turns the results into charts.',
    result: '', // TODO: what works today? What can a user actually do?
    highlights: [
      'Semantic query insights',
      'Predictive metrics',
      'Data visualizations built with D3.js',
    ],
    tags: ['React Native', 'Python', 'GraphQL', 'D3.js'],
    stats: {}, // TODO: devTime: '3 weeks', lines: '5,000', difficultyLabel: 'Advanced', difficulty: 4
    demoUrl: '',
    githubUrl: 'https://github.com/Fayaz0267/DataMind',
    accent: '#22C55E',
    screens: [],
  },
  {
    id: 'viatra',
    title: 'VIATRA',
    tagline: 'Computer vision that predicts and coordinates traffic flow',
    summary:
      'Computer vision traffic management for smart cities, using YOLOv9 to predict and coordinate flow.',
    problem: '', // TODO: 1 to 2 sentences about the traffic problem you set out to solve.
    // TODO: check this matches your build.
    approach:
      'YOLOv9 detects vehicles in video, OpenCV handles the frames, and PostgreSQL stores the results used to predict and coordinate traffic flow.',
    result: '', // TODO: what did you measure or demonstrate (accuracy, speed, a demo video)?
    highlights: [
      'Object detection with YOLOv9',
      'Video processing with OpenCV',
      'Flow prediction and coordination for smart-city traffic',
      'Detections stored in PostgreSQL',
    ],
    tags: ['Python', 'OpenCV', 'YOLOv9', 'PostgreSQL'],
    stats: {},
    demoUrl: '',
    githubUrl: 'https://github.com/Fayaz0267/VIATRA',
    accent: '#EAB308',
    screens: [],
  },
  {
    id: 'community360',
    title: 'Community360',
    tagline: 'Running an apartment community, from monthly bills to PDF reports',
    summary:
      'A Flutter and Firebase app for running an apartment community: monthly maintenance bills, payment recording, collection overview, and downloadable PDF reports.',
    problem: '', // TODO: how were bills and payments tracked before this app?
    approach:
      'A Flutter app backed by Firebase lets a community generate monthly maintenance bills, record payments and see what has been collected, with downloadable PDF reports.',
    result: '', // TODO: who uses it, and what does it replace?
    highlights: [
      'Monthly maintenance bills',
      'Payment recording',
      'Collection overview',
      'Downloadable PDF reports',
    ],
    tags: ['Flutter', 'Firebase', 'Dart', 'PDF Reports'],
    stats: {},
    demoUrl: '',
    githubUrl: '', // TODO: add repo URL once pushed
    accent: '#14B8A6',
    screens: [],
  },
  {
    id: 'ai-invigilation',
    title: 'AI Video Invigilation',
    tagline: 'Turning proctoring events into a risk score faculty can review',
    summary:
      'A browser-based proctoring module that uses MediaPipe for face, gaze, and visible-device detection, then turns events and evidence into a risk score for faculty review.',
    problem: '', // TODO: what makes remote exams hard to supervise?
    approach:
      'A browser-based module uses MediaPipe to detect faces, gaze and visible devices, then turns the detected events and their evidence into a risk score.',
    result: '', // TODO: how well does it work? Any test sessions or accuracy you can state?
    highlights: [
      'Face detection',
      'Gaze detection',
      'Visible-device detection',
      'Events and evidence turned into a risk score',
      'Built for faculty review',
    ],
    tags: ['React', 'Vite', 'MediaPipe', 'Computer Vision'],
    stats: {},
    demoUrl: '',
    githubUrl: '', // TODO: add repo URL once pushed
    accent: '#F43F5E',
    screens: [],
  },
];

const MORE_EXTRAS: Record<string, CaseStudyExtras> = {
  datamind: {
    // TODO: check every stage matches how DataMind really works.
    diagram: [
      {
        title: 'App',
        nodes: [{ label: 'React Native app', note: 'Where users explore their data' }],
      },
      {
        title: 'API',
        nodes: [{ label: 'GraphQL API', tone: 'ink' }],
      },
      {
        title: 'Analytics',
        nodes: [
          {
            label: 'Python services',
            note: 'Semantic query insights and predictive metrics',
          },
        ],
      },
      {
        title: 'Views',
        nodes: [
          { label: 'D3.js charts', note: 'Results drawn as visualizations', tone: 'signal' },
        ],
      },
    ],
    decisions: [],
    reflections: [],
    extraStats: [],
  },

  viatra: {
    // TODO: check every stage matches how VIATRA really works.
    diagram: [
      {
        title: 'Capture',
        nodes: [{ label: 'Traffic video', note: 'Frames handled with OpenCV' }],
      },
      {
        title: 'Detect',
        nodes: [{ label: 'YOLOv9', note: 'Finds vehicles in each frame', tone: 'ink' }],
      },
      {
        title: 'Store',
        nodes: [{ label: 'PostgreSQL', note: 'Keeps the detections and counts' }],
      },
      {
        title: 'Act',
        nodes: [
          {
            label: 'Flow prediction and coordination',
            note: 'Predicts traffic flow and coordinates it',
            tone: 'signal',
          },
        ],
      },
    ],
    decisions: [],
    reflections: [],
    extraStats: [],
  },

  community360: {
    // TODO: check every stage matches how Community360 really works.
    diagram: [
      {
        title: 'App',
        nodes: [
          { label: 'Flutter app', note: 'Bills, payments and collections in one place' },
        ],
      },
      {
        title: 'Backend',
        nodes: [
          { label: 'Firebase', note: 'Stores the community’s data', tone: 'ink' },
        ],
      },
      {
        title: 'Outputs',
        nodes: [
          { label: 'Collection overview', note: 'What has been paid and what is pending' },
          { label: 'PDF reports', note: 'Downloadable from the app', tone: 'signal' },
        ],
      },
    ],
    decisions: [],
    reflections: [],
    extraStats: [],
  },

  'ai-invigilation': {
    // TODO: check every stage matches how the module really works.
    diagram: [
      {
        title: 'Capture',
        nodes: [{ label: 'Webcam', note: 'Everything runs in the browser' }],
      },
      {
        title: 'Detect',
        nodes: [
          { label: 'Face detection', tone: 'ink' },
          { label: 'Gaze detection', tone: 'ink' },
          { label: 'Visible devices', tone: 'ink' },
        ],
      },
      {
        title: 'Score',
        nodes: [
          { label: 'Events and evidence', note: 'Flagged moments recorded with proof' },
          { label: 'Risk score', tone: 'signal' },
        ],
      },
      {
        title: 'Review',
        nodes: [{ label: 'Faculty review', note: 'A person decides', tone: 'cobalt' }],
      },
    ],
    decisions: [],
    reflections: [],
    extraStats: [],
  },
};

export const CASE_STUDIES: CaseStudy[] = [...MAIN_CASE_STUDIES, ...MORE_CASE_STUDIES];

export const CASE_STUDY_EXTRAS: Record<string, CaseStudyExtras> = {
  ...MAIN_EXTRAS,
  ...MORE_EXTRAS,
};
// ---------- About (hidden while empty) ----------
// TODO: this is a DRAFT. Rewrite it in your own voice. The first paragraph is shown large.
export interface AboutFact {
  label: string;
  value: string;
}

export interface AboutContent {
  paragraphs: string[];
  /** A phrase inside the first paragraph that gets a highlighter swipe. Leave '' for none. */
  highlight: string;
  facts: AboutFact[];
}

export const ABOUT: AboutContent = {
  paragraphs: [
    'I’m Fayaz, a full-stack developer and UI/UX specialist from Hyderabad. I design the interface and build the system behind it, because the best products feel considered on both sides of the screen.',
    'My work ranges from AI agents that spend money under strict rules (PayAI) to an app that helps students order food on campus (CampusEats), a traffic-management vision system (VIATRA) and billing software for apartment communities (Community360). The tools change. The approach doesn’t: start with who will use it, then make it clear, fast and hard to break.',
    'Right now I’m going deeper on AI agents and the safeguards around them, and learning smart contracts on Algorand. I’m open to internships and freelance projects, so if something here caught your eye, say hello.',
  ],
  highlight: 'design the interface',
  facts: [
    { label: 'Based in', value: 'Hyderabad, India' },
    { label: 'Works across', value: 'Interfaces, web and mobile apps, APIs and AI agents' },
    {
      label: 'Built so far',
      value: `${LIGHT_PROJECTS.length} projects, from AI payment agents to apartment billing`,
    },
    { label: 'Open to', value: 'Internships and freelance projects' },
    // TODO: add one personal line only you can write, e.g. { label: 'Away from the screen', value: '...' }
  ],
};
// ---------- "Now" board (hidden while empty) ----------
export interface NowItem {
  label: string;
  text: string;
  tags?: string[];
  /** Adds a "Say hello" button that jumps to the contact TV. */
  cta?: boolean;
}

// TODO: change this whenever you edit the notes below.
export const NOW_UPDATED = 'November 2026';

// TODO: keep these true. The Shipping note is about this site: reword it once it is live.
export const NOW: NowItem[] = [
  {
    label: 'Building',
    text: 'AI agents that make payments under policy rules, following on from PayAI.',
    tags: ['PayAI', 'x402', 'Policy engine'],
  },
  {
    label: 'Learning',
    text: 'Smart contracts on Algorand and deeper TypeScript patterns.',
    tags: ['Algorand', 'TypeScript'],
  },
  {
    label: 'Shipping',
    text: 'This portfolio, rebuilt from scratch with motion at the centre.',
    tags: ['React', 'GSAP', 'Lenis'],
  },
  {
    label: 'Open to',
    text: 'Internships in software, full-stack and AI engineering, and remote freelance projects in full-stack web and interactive UI.',
    cta: true,
  },
];
// ---------- How I work: key phrase that gets the highlighter ----------
// A short phrase taken from MANIFESTO above (letter case is ignored). '' for none.
export const MANIFESTO_HIGHLIGHT = 'feel obvious';
// ---------- Contact: topic chips on the message form (hidden while empty) ----------
export const CONTACT_TOPICS: string[] = ['Internship', 'Freelance project', 'Just saying hi'];

// ---------- Contact: the scrolling line along the bottom of the TV (hidden while empty) ----------
// TODO: keep these true.
export const TV_TICKER: string[] = [
  'Open to internships',
  'Freelance projects welcome',
  'Full-stack + UI/UX',
  'Hyderabad, India',
];
// ---------- About: the big keyword band (hidden while empty) ----------
// TODO: edit. 4 to 8 short words or phrases work best.
export const ABOUT_WORDS: string[] = [
  'Designer',
  'Builder',
  'Learner',
  'Hyderabad',
  'AI agents',
  'Open to internships',
];
