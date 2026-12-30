import {
  ActivityEvent,
  AppSettings,
  ComparisonRun,
  DatasetRecord,
  StarAnswer,
  TrainingConfig,
  TrainingRun,
} from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  textSize: 'default',
  defaultStyle: 'Professional interview answer',
  defaultDomain: 'AI / Machine Learning',
  activeProvider: 'custom-lora',
  groqTransport: 'server',
  customFastApiUrl: '',
};

export const DEFAULT_TRAINING_CONFIG: TrainingConfig = {
  baseModel: 'Qwen2.5-1.5B-Instruct',
  loraRank: 8,
  loraAlpha: 16,
  loraDropout: 0.05,
  learningRate: 0.0002,
  epochs: 3,
  batchSize: '1–2 (GPU dependent)',
  gradientAccumulation: 8,
  maxSeqLength: 1024,
};

export const SAMPLE_QUESTIONS: string[] = [
  'Describe a challenging technical project.',
  'Tell me about a problem you solved.',
  'Explain a challenge you faced while developing an AI application.',
  'Describe a situation where you worked in a team.',
  'Tell me about your biggest technical achievement.',
];

export const DEMO_ANSWERS: StarAnswer[] = [
  {
    id: 'demo-rag',
    question: 'Explain a challenge you faced while developing an AI application.',
    domain: 'AI / Machine Learning',
    style: 'Professional interview answer',
    experience:
      'Built a RAG assistant for university course documentation where stale PDF exam policies caused hallucinations.',
    situation:
      'While building a retrieval-augmented generation (RAG) assistant for university course documentation, our prototype frequently hallucinated outdated exam policies when multiple PDF versions existed in the vector store.',
    task: 'I was tasked with eliminating stale-context hallucinations and achieving at least 90% citation accuracy across a 120-question evaluation benchmark before the semester milestone review.',
    action:
      'I implemented metadata-filtered chunking with semantic version tags, added a cross-encoder reranker to prioritize current-term documents, and introduced strict prompt grounding that required inline source IDs or an explicit "insufficient context" fallback.',
    result:
      'Citation accuracy improved from 64% to 93.5% on our benchmark suite, stale-policy hallucinations dropped to zero, and the architecture was adopted as the reference pipeline for our capstone submission.',
    wordCount: 112,
    relevanceSummary: 'High — directly targets retrieval quality and hallucination mitigation.',
    toneSummary: 'Clear & Technical',
    provider: 'demo',
    modelUsed: 'Demo Preview',
    favorite: true,
    isDemo: true,
    createdAt: '2026-12-28T10:15:00.000Z',
  },
  {
    id: 'demo-sql',
    question: 'Describe a challenging technical project.',
    domain: 'Software Development',
    style: 'Professional interview answer',
    experience:
      'Optimized a slow analytics pipeline averaging 4.2s p95 latency during academic dataset ingestion.',
    situation:
      'During our capstone analytics portal rollout, dashboard queries timed out under concurrent ingestion load, averaging 4.2s p95 latency.',
    task: 'I was responsible for diagnosing the bottleneck and reducing p95 response times under 500ms without increasing cluster cost within a one-week sprint.',
    action:
      'I profiled the slow SQL joins using EXPLAIN ANALYZE, added composite B-tree indexes on the filter columns, and introduced a 60-second asynchronous read-through cache.',
    result:
      'Query latency dropped by 84% to 380ms p95, eliminating timeouts and passing load testing at 3x concurrent traffic.',
    wordCount: 83,
    relevanceSummary: 'High — quantifies problem scope, diagnostics, and measured latency reduction.',
    toneSummary: 'Clear & Concise',
    provider: 'demo',
    modelUsed: 'Demo Preview',
    favorite: false,
    isDemo: true,
    createdAt: '2026-12-27T14:30:00.000Z',
  },
  {
    id: 'demo-team',
    question: 'Describe a situation where you worked in a team.',
    domain: 'Behavioural & Leadership',
    style: 'Professional interview answer',
    experience: 'Resolved an API contract disagreement between frontend and backend sub-teams.',
    situation:
      'A cross-functional team of four developers disagreed on the response schema for our shared API contract two weeks before a milestone demo, stalling frontend integration.',
    task: 'I stepped in to align both sub-teams on a single backward-compatible schema so integration work could resume immediately.',
    action:
      'I facilitated a focused 30-minute schema review, documented the agreed OpenAPI contract with sample JSON payloads, and built a shared mock fixture generator so frontend and backend could test in parallel.',
    result:
      'Both teams unblocked the same afternoon, eliminated contract mismatch bugs during QA, and delivered the integration three days ahead of schedule.',
    wordCount: 95,
    relevanceSummary: 'High — balances conflict resolution with concrete engineering enablement.',
    toneSummary: 'Collaborative & Professional',
    provider: 'demo',
    modelUsed: 'Demo Preview',
    favorite: false,
    isDemo: true,
    createdAt: '2026-12-26T09:00:00.000Z',
  },
];

export const DEMO_COMPARISON: ComparisonRun = {
  id: 'demo-comparison-1',
  prompt: 'Describe a technical challenge you faced while building a software project.',
  baseline: {
    text: 'In one of my software projects, we had a database performance issue when users queried large datasets. It was taking too long to load, so I looked into the queries and found out that we were missing indexes. I added indexes and also tried caching some results. After doing that, the application became much faster and users were happier with the speed.',
    latencyMs: null,
    wordCount: 62,
    starCount: 0,
  },
  structured: {
    situation:
      'During our capstone analytics portal rollout, dashboard queries timed out under concurrent load, averaging 4.2s p95 latency.',
    task: 'I was responsible for diagnosing the bottleneck and bringing p95 response times under 500ms within a one-week sprint.',
    action:
      'I profiled the slow SQL joins using EXPLAIN ANALYZE, added composite B-tree indexes on the filter columns, and introduced a 60-second Redis read-through cache.',
    result:
      'Query latency dropped by 84% to 380ms p95, eliminating timeouts during our 3x load-test simulation.',
    latencyMs: null,
    wordCount: 73,
    starCount: 4,
  },
  modelUsed: 'Demo Preview (Connect FastAPI + LoRA to Measure)',
  isDemo: true,
  createdAt: '2026-12-28T12:00:00.000Z',
};

export const SAMPLE_DATASET_RECORDS: DatasetRecord[] = [
  {
    id: 'sample-1',
    topic: 'Technical Challenge',
    split: 'train',
    isSample: true,
    messages: [
      {role: 'user', content: 'Describe a technical challenge you faced.'},
      {
        role: 'assistant',
        content:
          'Situation: Our microservice experienced memory leaks during peak batch processing. Task: I was tasked with isolating the leak and stabilizing memory usage under 512MB. Action: I captured heap snapshots, replaced unbounded in-memory queues with streaming iterators, and added automated memory regression tests. Result: Peak RAM dropped by 68% and the service ran 30 days with zero OOM restarts.',
      },
    ],
  },
  {
    id: 'sample-2',
    topic: 'AI/ML Engineering',
    split: 'train',
    isSample: true,
    messages: [
      {
        role: 'user',
        content: 'Explain a challenge you faced while developing an AI application.',
      },
      {
        role: 'assistant',
        content:
          'Situation: Our RAG course assistant retrieved outdated PDF exam policies when multiple syllabus versions lived in the index. Task: Improve citation accuracy above 90% on a 120-question benchmark. Action: Added semantic version metadata filters, a cross-encoder reranker, and strict inline citation grounding with an insufficient-context fallback. Result: Citation accuracy rose from 64% to 93.5% with zero stale-policy errors.',
      },
    ],
  },
  {
    id: 'sample-3',
    topic: 'Team Collaboration',
    split: 'validation',
    isSample: true,
    messages: [
      {role: 'user', content: 'Describe a situation where you worked in a team.'},
      {
        role: 'assistant',
        content:
          'Situation: Frontend and backend teammates disagreed on the REST API payload format ahead of a capstone demo. Task: Align the team quickly so integration stayed on schedule. Action: Hosted a 30-minute OpenAPI review, finalized a versioned contract, and generated shared JSON mock fixtures. Result: Integration unblocked the same day and shipped three days early.',
      },
    ],
  },
];

export const EXAMPLE_TRAINING_RUN: TrainingRun = {
  sourceName: 'example_trainer_state.json (Preview)',
  isExample: true,
  completedEpochs: 3,
  totalEpochs: 3,
  finalTrainLoss: 0.71,
  finalEvalLoss: 0.84,
  durationLabel: '18m 42s (T4 example)',
  importedAt: new Date().toISOString(),
  points: [
    {step: 10, epoch: 0.25, loss: 2.38, learningRate: 0.00018},
    {step: 20, epoch: 0.5, loss: 1.94, evalLoss: 2.02, learningRate: 0.0002},
    {step: 30, epoch: 0.75, loss: 1.62, learningRate: 0.00019},
    {step: 40, epoch: 1.0, loss: 1.38, evalLoss: 1.49, learningRate: 0.00017},
    {step: 50, epoch: 1.25, loss: 1.21, learningRate: 0.00015},
    {step: 60, epoch: 1.5, loss: 1.09, evalLoss: 1.22, learningRate: 0.00013},
    {step: 70, epoch: 1.75, loss: 0.96, learningRate: 0.0001},
    {step: 80, epoch: 2.0, loss: 0.89, evalLoss: 1.04, learningRate: 0.00008},
    {step: 90, epoch: 2.25, loss: 0.81, learningRate: 0.00005},
    {step: 100, epoch: 2.5, loss: 0.77, evalLoss: 0.91, learningRate: 0.00003},
    {step: 110, epoch: 2.75, loss: 0.74, learningRate: 0.000015},
    {step: 120, epoch: 3.0, loss: 0.71, evalLoss: 0.84, learningRate: 0.000005},
  ],
};

export function formatAnswerPlainText(answer: StarAnswer): string {
  return [
    `Interview Question: ${answer.question}`,
    `Domain: ${answer.domain} | Style: ${answer.style}`,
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

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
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

export function makeActivity(
  type: ActivityEvent['type'],
  title: string,
  detail: string
): ActivityEvent {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    title,
    detail,
    timestamp: new Date().toISOString(),
  };
}
