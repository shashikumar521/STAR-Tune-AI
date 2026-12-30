import {AppSettings, StarAnswer, TrainingConfig} from '../types';

export const GITHUB_REPO_URL = 'https://github.com/shashikumar521/STAR-Tune-AI';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  textSize: 'default',
  defaultStyle: 'Professional interview answer',
  defaultDomain: 'AI / Machine Learning',
  activeProvider: 'groq',
  groqTransport: 'server',
  customFastApiUrl: '',
};

export const DEFAULT_TRAINING_CONFIG: TrainingConfig = {
  baseModel: 'Qwen/Qwen2.5-1.5B-Instruct',
  loraRank: 8,
  loraAlpha: 16,
  loraDropout: 0.05,
  learningRate: 0.0002,
  epochs: 3,
  batchSize: '1 (per device)',
  gradientAccumulation: 8,
  maxSeqLength: 1024,
};

export const SAMPLE_QUESTIONS: string[] = [
  'Describe a challenging technical project.',
  'How did you handle choosing between two technical approaches?',
  'Explain a challenge you faced while developing an AI application.',
  'Describe a situation where you worked in a team.',
  'Tell me about a time you improved application reliability.',
];

export function formatAnswerPlainText(answer: StarAnswer): string {
  return [
    `Interview Question: ${answer.question}`,
    `Domain: ${answer.domain} | Style: ${answer.style}`,
    `Provider: ${answer.provider === 'groq' ? `Groq API (${answer.modelUsed})` : answer.modelUsed}`,
    '',
    'SITUATION',
    answer.situation,
    '',
    'TASK',
    answer.task,
    '',
    'ACTION',
    answer.action,
    '',
    'RESULT',
    answer.result,
  ].join('\n');
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8'
) {
  const blob = new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function formatActivityTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
