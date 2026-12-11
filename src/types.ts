export type MentorLanguage = 'hinglish' | 'english';

export type AIProvider = 'proxy' | 'offline' | 'gemini' | 'openai' | 'groq' | 'custom';

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  customEndpoint: string;
  language: MentorLanguage;
}

export interface ComponentItem {
  id: string;
  name: string;
  qty: string;
  purpose: string;
  category: 'core' | 'addon';
  estimatedCostInr?: string;
}

export interface SubstituteTip {
  missingPart: string;
  useInstead: string;
  howToAdapt: string;
}

export interface WiringConnection {
  fromModule: string;
  fromPin: string;
  toModule: string;
  toPin: string;
  wireColor: 'red' | 'black' | 'blue' | 'green' | 'amber';
  note?: string;
}

export interface DiagramModule {
  id: string;
  label: string;
  role: 'input' | 'mcu' | 'output' | 'power';
  pins: string[];
}

export interface UpgradeTier {
  level: string;
  title: string;
  details: string;
}

export interface VivaQA {
  question: string;
  answer: string;
}

export interface ProjectBlueprint {
  title: string;
  tagline: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedTime: string;
  components: ComponentItem[];
  substitutes: SubstituteTip[];
  safetyWarnings: string[];
  wiring: WiringConnection[];
  diagramModules: DiagramModule[];
  codeLanguage: string;
  code: string;
  setupSteps: string[];
  optimizationTips: string[];
  upgrades: UpgradeTier[];
  dataStorage: string;
  realLifeUses: string[];
  projectBrief: string;
  vivaQA: VivaQA[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  modeLabel?: string;
}

export interface ProjectThread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  blueprint: ProjectBlueprint | null;
}
