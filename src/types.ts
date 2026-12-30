export type AppRoute =
  | 'landing'
  | 'overview'
  | 'workspace'
  | 'answer'
  | 'answers'
  | 'comparison'
  | 'dataset'
  | 'training'
  | 'model-info'
  | 'settings';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TextSize = 'small' | 'default' | 'large';
export type ModelProviderId = 'custom-lora' | 'groq';
export type GroqTransportMode = 'fastapi' | 'server';

export type TechnicalDomain =
  | 'AI / Machine Learning'
  | 'Software Development'
  | 'Data Science'
  | 'Behavioural & Leadership'
  | 'Project Experience';

export type AnswerStyle =
  | 'Professional interview answer'
  | 'Concise answer'
  | 'Detailed answer'
  | 'Beginner-friendly answer';

export interface StarAnswer {
  id: string;
  question: string;
  domain: TechnicalDomain | string;
  style: AnswerStyle | string;
  experience?: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  wordCount: number;
  relevanceSummary?: string;
  toneSummary?: string;
  latencyMs?: number;
  provider: 'custom-lora' | 'groq' | 'demo';
  modelUsed: string;
  favorite: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface ComparisonRun {
  id: string;
  prompt: string;
  baseline: {
    text: string;
    latencyMs: number | null;
    wordCount: number;
    starCount: number;
  };
  structured: {
    situation: string;
    task: string;
    action: string;
    result: string;
    latencyMs: number | null;
    wordCount: number;
    starCount: number;
  };
  modelUsed: string;
  isDemo: boolean;
  createdAt: string;
}

export interface ExternalGroqComparisonRun {
  id: string;
  prompt: string;
  experience?: string;
  response: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  latencyMs: number;
  wordCount: number;
  starCount: number;
  modelUsed: string;
  provider: 'groq';
  createdAt: string;
}

export interface ChatMLMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface DatasetRecord {
  id: string;
  topic: string;
  split: 'train' | 'validation';
  messages: ChatMLMessage[];
  isSample: boolean;
}

export interface TrainingConfig {
  baseModel: string;
  loraRank: number;
  loraAlpha: number;
  loraDropout: number;
  learningRate: number;
  epochs: number;
  batchSize: string;
  gradientAccumulation: number;
  maxSeqLength: number;
}

export interface TrainingLogPoint {
  step: number;
  epoch: number;
  loss?: number;
  evalLoss?: number;
  learningRate?: number;
}

export interface TrainingRun {
  sourceName: string;
  isExample: boolean;
  completedEpochs: number;
  totalEpochs: number;
  finalTrainLoss: number | null;
  finalEvalLoss: number | null;
  durationLabel: string;
  points: TrainingLogPoint[];
  importedAt: string;
}

export interface ActivityEvent {
  id: string;
  type: 'generate' | 'save' | 'compare' | 'dataset' | 'training' | 'settings';
  title: string;
  detail: string;
  timestamp: string;
}

export interface AppSettings {
  theme: ThemeMode;
  textSize: TextSize;
  defaultStyle: AnswerStyle;
  defaultDomain: TechnicalDomain;
  activeProvider: ModelProviderId;
  groqTransport: GroqTransportMode;
  customFastApiUrl: string;
}

export interface ProviderStatusItem {
  provider: 'groq' | 'custom-lora';
  provider_name: string;
  model: string;
  connected: boolean;
  available: boolean;
  model_type: string;
  configured: boolean;
  loaded?: boolean;
  last_checked_at?: string | null;
  error?: string | null;
  training_completed?: boolean;
  base_model?: string;
  adapter_path?: string;
  device?: string;
}

export interface ProvidersStatusResponse {
  groq: ProviderStatusItem;
  custom_lora: ProviderStatusItem;
}

export interface ServerHealth {
  ok: boolean;
  groqConfigured: boolean;
  groqModel: string | null;
  baseModel: string;
  adapterAvailable: boolean;
}
