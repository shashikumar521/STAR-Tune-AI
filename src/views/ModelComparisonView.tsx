import {AlertCircle, CheckCircle2, Cloud, Cpu, Loader2, Play, RefreshCw} from 'lucide-react';
import {useState} from 'react';
import {formatActivityTime} from '../data/defaults';
import {
  AppSettings,
  ComparisonRun,
  ExternalGroqComparisonRun,
  ProvidersStatusResponse,
} from '../types';
import {buildApiEndpoint, getGroqEndpointUrl, parseApiErrorMessage} from '../utils/api';

interface ModelComparisonViewProps {
  activeComparison: ComparisonRun;
  history: ComparisonRun[];
  externalHistory: ExternalGroqComparisonRun[];
  settings: AppSettings;
  providers: ProvidersStatusResponse | null;
  onRunComplete: (run: ComparisonRun) => void;
  onExternalRunComplete: (run: ExternalGroqComparisonRun) => void;
  onSelectHistory: (run: ComparisonRun) => void;
}

const SAMPLE_PROMPTS = [
  'Describe a technical challenge you faced while building a software project.',
  'Tell me about a time you optimized a slow system or pipeline.',
  'Explain how you handled a disagreement in an engineering team.',
];

function parseStarSimple(text: string): {
  situation: string;
  task: string;
  action: string;
  result: string;
  count: number;
} {
  const cleanSection = (value: string) =>
    value
      .replace(/^\*+\s*/, '')
      .replace(/\s*(?:#{1,4}\s*|\*+\s*|[-*]\s*\*{0,2})$/, '')
      .trim();
  const nextLabel = (labels: string[]) =>
    `(?:\\n\\s*(?:#{1,4}\\s*|[-*]\\s*)?(?:\\*\\*)?(?:${labels.join('|')})(?:\\*\\*)?\\s*:)`;
  const grab = (label: string, nextPattern: string) => {
    const regex = new RegExp(
      `(?:^|\\n)\\s*(?:#{1,4}\\s*|[-*]\\s*)?(?:\\*\\*)?${label}(?:\\*\\*)?\\s*:\\s*(?:\\*\\*)?\\s*([\\s\\S]*?)(?=${nextPattern}|$)`,
      'i'
    );
    return cleanSection(text.match(regex)?.[1] ?? '');
  };
  const situation = grab('situation', nextLabel(['task', 'action', 'result']));
  const task = grab('task', nextLabel(['action', 'result']));
  const action = grab('action', nextLabel(['result']));
  const result = grab('result', '$^');
  const count = [situation, task, action, result].filter(Boolean).length;
  return {
    situation: situation || text,
    task,
    action,
    result,
    count,
  };
}

export function ModelComparisonView({
  activeComparison,
  history,
  externalHistory,
  settings,
  providers,
  onRunComplete,
  onExternalRunComplete,
  onSelectHistory,
}: ModelComparisonViewProps) {
  const [activeTab, setActiveTab] = useState<'official-lora' | 'external-groq'>('official-lora');
  const [prompt, setPrompt] = useState(activeComparison.prompt);
  const [experience, setExperience] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{message: string; retryable: boolean} | null>(null);
  const [groqLoading, setGroqLoading] = useState(false);
  const [groqError, setGroqError] = useState<{message: string; retryable: boolean} | null>(null);
  const [activeExternalRun, setActiveExternalRun] = useState<ExternalGroqComparisonRun | null>(
    externalHistory[0] ?? null
  );

  const runOfficialLoraComparison = async () => {
    if (!prompt.trim()) {
      setError({message: 'Please enter a prompt to compare both models.', retryable: false});
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const compareUrl = buildApiEndpoint(settings, '/compare');
      const res = await fetch(compareUrl, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question: prompt.trim(),
          domain: settings.defaultDomain,
          experience: experience.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.base_model || !data?.fine_tuned_model) {
        throw new Error(parseApiErrorMessage(data, res.status));
      }
      const parsedFt = parseStarSimple(data.fine_tuned_model.answer);
      const run: ComparisonRun = {
        id: `cmp-${Date.now()}`,
        prompt: prompt.trim(),
        baseline: {
          text: data.base_model.answer,
          latencyMs: data.base_model.latency_ms ?? null,
          wordCount: data.base_model.word_count ?? data.base_model.answer.split(/\s+/).length,
          starCount: data.base_model.star_sections_detected ?? 0,
        },
        structured: {
          situation: parsedFt.situation,
          task: parsedFt.task,
          action: parsedFt.action,
          result: parsedFt.result,
          latencyMs: data.fine_tuned_model.latency_ms ?? null,
          wordCount:
            data.fine_tuned_model.word_count ?? data.fine_tuned_model.answer.split(/\s+/).length,
          starCount: data.fine_tuned_model.star_sections_detected ?? parsedFt.count,
        },
        modelUsed: data.fine_tuned_model.model || 'Qwen/Qwen2.5-1.5B-Instruct + LoRA Adapter',
        isDemo: false,
        createdAt: new Date().toISOString(),
      };
      onRunComplete(run);
    } catch (err) {
      setError({
        message:
          err instanceof Error
            ? err.message
            : 'Unable to run official LoRA comparison. Connect Python FastAPI backend with attached adapter.',
        retryable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const runExternalGroqComparison = async () => {
    if (!prompt.trim()) {
      setGroqError({message: 'Please enter a prompt to send to Groq API.', retryable: false});
      return;
    }
    setGroqError(null);
    setGroqLoading(true);
    try {
      const groqUrl = getGroqEndpointUrl(settings);
      const res = await fetch(groqUrl, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          user_prompt: prompt.trim(),
          question: prompt.trim(),
          experience: experience.trim(),
          domain: settings.defaultDomain,
          style: settings.defaultStyle,
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const retryable =
          typeof payload?.retryable === 'boolean'
            ? payload.retryable
            : typeof payload?.detail?.retryable === 'boolean'
              ? payload.detail.retryable
              : res.status === 429 || res.status >= 500;
        setGroqError({message: parseApiErrorMessage(payload, res.status), retryable});
        return;
      }
      const data = payload as {
        model?: string;
        response?: string;
        answer?: {situation: string; task: string; action: string; result: string};
        latency_ms?: number;
        word_count?: number;
      };
      const sections = data.answer ?? parseStarSimple(data.response ?? '');
      const starCount = [sections.situation, sections.task, sections.action, sections.result].filter(
        (s) => s.trim().length > 0
      ).length;
      const run: ExternalGroqComparisonRun = {
        id: `groq-cmp-${Date.now()}`,
        prompt: prompt.trim(),
        experience: experience.trim() || undefined,
        response: data.response ?? '',
        situation: sections.situation,
        task: sections.task,
        action: sections.action,
        result: sections.result,
        latencyMs: typeof data.latency_ms === 'number' ? data.latency_ms : 0,
        wordCount:
          typeof data.word_count === 'number'
            ? data.word_count
            : (data.response ?? '').trim().split(/\s+/).filter(Boolean).length,
        starCount,
        modelUsed: data.model || providers?.groq.model || 'Groq Hosted Model',
        provider: 'groq',
        createdAt: new Date().toISOString(),
      };
      setActiveExternalRun(run);
      onExternalRunComplete(run);
    } catch (err) {
      setGroqError({
        message:
          err instanceof Error
            ? err.message
            : 'Unable to reach Groq API through backend. No simulated output was generated.',
        retryable: true,
      });
    } finally {
      setGroqLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
          See the Difference Fine-Tuning Makes
        </h1>
        <p className="text-[14px] text-ink-muted mt-1">
          Keep official Base vs. Fine-Tuned LoRA evaluation strictly separate from external hosted
          Groq API responses.
        </p>
      </div>

      {/* Evaluation Mode Tabs */}
      <div
        role="tablist"
        aria-label="Comparison modes"
        className="flex flex-wrap gap-2 border-b border-line pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'official-lora'}
          onClick={() => setActiveTab('official-lora')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'official-lora'
              ? 'bg-brand text-on-brand'
              : 'bg-card border border-line text-ink hover:bg-subtle'
          }`}
        >
          <Cpu className="w-4 h-4" aria-hidden="true" />
          <span>Official LoRA Comparison (Base vs. Fine-Tuned)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'external-groq'}
          onClick={() => setActiveTab('external-groq')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'external-groq'
              ? 'bg-accent text-on-brand'
              : 'bg-card border border-line text-ink hover:bg-subtle'
          }`}
        >
          <Cloud className="w-4 h-4" aria-hidden="true" />
          <span>External Model Comparison (Groq API)</span>
        </button>
      </div>

      {/* Shared Prompt Inputs */}
      <section className="bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <label className="md:col-span-4 flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Sample evaluation prompt</span>
            <select
              value={SAMPLE_PROMPTS.includes(prompt) ? prompt : ''}
              onChange={(e) => {
                if (e.target.value) setPrompt(e.target.value);
              }}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="">Select sample prompt...</option>
              {SAMPLE_PROMPTS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-6 flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">
              {activeTab === 'official-lora'
                ? 'Identical prompt sent to Base & Fine-Tuned models'
                : 'Prompt sent to External Groq API'}
            </span>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            />
          </label>
          <div className="md:col-span-2">
            {activeTab === 'official-lora' ? (
              <button
                type="button"
                onClick={() => void runOfficialLoraComparison()}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-brand text-on-brand text-[14px] font-semibold hover:bg-brand-container transition-colors cursor-pointer disabled:opacity-70"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{loading ? 'Running' : 'Compare'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void runExternalGroqComparison()}
                disabled={groqLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-accent text-on-brand text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-70"
              >
                {groqLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{groqLoading ? 'Calling' : 'Run Groq'}</span>
              </button>
            )}
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold text-ink-muted">
            Optional candidate experience notes (sent identically to evaluated model(s))
          </span>
          <input
            type="text"
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            placeholder="Optional short project notes to ground the answer without fabricating metrics..."
            className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2 text-[13px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
          />
        </label>
      </section>

      {activeTab === 'official-lora' ? (
        <>
          {!providers?.custom_lora.available && (
            <div className="p-3.5 rounded-lg bg-warning-container text-on-warning-container text-[13px]">
              <strong>Official LoRA adapter not yet attached.</strong> Showing a clearly marked
              preview below. Both sides of this comparison strictly use the same{' '}
              <span className="font-mono text-[12px]">Qwen/Qwen2.5-1.5B-Instruct</span> base model,
              identical prompts, and equivalent decoding settings via FastAPI{' '}
              <span className="font-mono text-[12px]">POST /api/compare</span>. Groq never replaces
              either model here.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-danger-container text-on-danger-container text-[13px] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error.message}</span>
              </div>
              {error.retryable && (
                <button
                  type="button"
                  onClick={() => void runOfficialLoraComparison()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-card text-ink border border-line text-[12px] font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Side-by-Side Official LoRA Comparison */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <article className="bg-card border border-line rounded-xl p-6 flex flex-col justify-between gap-6">
              <div>
                <header className="flex items-start justify-between gap-3 pb-4 border-b border-line">
                  <div>
                    <span className="text-[11px] font-semibold text-ink-muted">
                      Original Base Weights · Identical Prompt
                    </span>
                    <h2 className="font-headline text-[20px] font-semibold text-ink mt-0.5">
                      BASE MODEL
                    </h2>
                    <p className="font-mono text-[12px] text-ink-muted">
                      Qwen/Qwen2.5-1.5B-Instruct (No Adapter)
                    </p>
                  </div>
                  <span className="text-[12px] font-semibold text-ink-muted shrink-0">
                    {activeComparison.isDemo ? 'Demo Preview' : 'Live Run'}
                  </span>
                </header>

                <div className="mt-4 text-[14px] leading-[22px] text-ink-muted">
                  <p>{activeComparison.baseline.text}</p>
                </div>
              </div>

              <dl className="grid grid-cols-3 gap-3 pt-4 border-t border-line">
                <div>
                  <dt className="text-[11px] font-semibold text-ink-muted">Latency</dt>
                  <dd className="font-mono text-[12px] text-ink tabular-nums mt-0.5">
                    {activeComparison.baseline.latencyMs !== null
                      ? `${(activeComparison.baseline.latencyMs / 1000).toFixed(2)}s`
                      : 'Pending live run'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-ink-muted">Length</dt>
                  <dd className="font-mono text-[12px] text-ink tabular-nums mt-0.5">
                    {activeComparison.baseline.wordCount} words
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-ink-muted">STAR Format</dt>
                  <dd className="text-[12px] font-semibold text-danger mt-0.5">
                    {activeComparison.baseline.starCount} / 4 Sections
                  </dd>
                </div>
              </dl>
            </article>

            <article className="bg-card border-2 border-brand rounded-xl p-6 flex flex-col justify-between gap-6">
              <div>
                <header className="flex items-start justify-between gap-3 pb-4 border-b border-line">
                  <div>
                    <span className="text-[11px] font-semibold text-brand">
                      LoRA Adapter Attached · Identical Prompt
                    </span>
                    <h2 className="font-headline text-[20px] font-semibold text-ink mt-0.5">
                      FINE-TUNED MODEL
                    </h2>
                    <p className="font-mono text-[12px] text-brand">
                      {activeComparison.isDemo
                        ? 'Qwen/Qwen2.5-1.5B-Instruct + STAR-LoRA'
                        : activeComparison.modelUsed}
                    </p>
                  </div>
                  <span className="text-[12px] font-semibold text-accent shrink-0">
                    {activeComparison.isDemo ? 'Demo Preview' : 'Live Run'}
                  </span>
                </header>

                <div className="mt-4 text-[14px] leading-[22px] text-ink flex flex-col gap-2.5">
                  <p>
                    <strong>Situation:</strong> {activeComparison.structured.situation}
                  </p>
                  <p>
                    <strong>Task:</strong> {activeComparison.structured.task}
                  </p>
                  <p>
                    <strong>Action:</strong> {activeComparison.structured.action}
                  </p>
                  <p>
                    <strong>Result:</strong> {activeComparison.structured.result}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-3 gap-3 pt-4 border-t border-line">
                <div>
                  <dt className="text-[11px] font-semibold text-ink-muted">Latency</dt>
                  <dd className="font-mono text-[12px] text-ink tabular-nums mt-0.5">
                    {activeComparison.structured.latencyMs !== null
                      ? `${(activeComparison.structured.latencyMs / 1000).toFixed(2)}s`
                      : 'Pending live run'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-ink-muted">Length</dt>
                  <dd className="font-mono text-[12px] text-ink tabular-nums mt-0.5">
                    {activeComparison.structured.wordCount} words
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-ink-muted">STAR Format</dt>
                  <dd className="text-[12px] font-semibold text-success mt-0.5">
                    {activeComparison.structured.starCount} / 4 Sections
                  </dd>
                </div>
              </dl>
            </article>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-subtle border border-line rounded-xl p-6 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-brand" aria-hidden="true" />
                <h2 className="text-[16px] font-semibold text-ink">Evaluation Integrity</h2>
              </div>
              <p className="text-[13px] leading-[20px] text-ink-muted">
                Both panels execute on the same base architecture with identical prompts and
                decoding parameters. Always verify factual accuracy against candidate notes.
              </p>
            </div>

            <div className="lg:col-span-7 bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-ink">Official Comparison History</h2>
              {history.length === 0 ? (
                <p className="text-[13px] text-ink-muted">
                  No live FastAPI Base vs. LoRA comparisons recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {history.map((item) => (
                    <li key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectHistory(item);
                          setPrompt(item.prompt);
                        }}
                        className="text-left min-w-0 flex-1 hover:text-brand transition-colors cursor-pointer"
                      >
                        <p className="text-[13px] font-semibold text-ink truncate">{item.prompt}</p>
                        <p className="font-mono text-[11px] text-ink-muted tabular-nums mt-0.5">
                          {item.baseline.wordCount}w vs {item.structured.wordCount}w ·{' '}
                          {formatActivityTime(item.createdAt)}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      ) : (
        <section className="flex flex-col gap-6">
          <div className="p-4 rounded-xl border border-line bg-subtle text-ink text-[13px]">
            <strong>External Model Comparison — Hosted Groq API.</strong> This optional reference
            tab sends your prompt to <code className="font-mono text-[12px]">{getGroqEndpointUrl(settings)}</code>.
            Outputs here are from an external hosted model and are <strong>not</strong> part of your
            academic LoRA fine-tuning benchmark.
          </div>

          {groqError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-danger-container text-on-danger-container text-[13px] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{groqError.message}</span>
              </div>
              {groqError.retryable && (
                <button
                  type="button"
                  onClick={() => void runExternalGroqComparison()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-card text-ink border border-line text-[12px] font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {activeExternalRun ? (
            <article className="bg-card border-2 border-accent rounded-xl p-6 flex flex-col gap-5">
              <header className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-line">
                <div>
                  <span className="text-[11px] font-semibold text-accent">
                    External Hosted LLM · Not Custom LoRA Model
                  </span>
                  <h2 className="font-headline text-[20px] font-semibold text-ink mt-0.5">
                    Groq API Response
                  </h2>
                  <p className="font-mono text-[12px] text-ink-muted">{activeExternalRun.modelUsed}</p>
                </div>
                <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                  {(activeExternalRun.latencyMs / 1000).toFixed(2)}s · {activeExternalRun.wordCount} words ·{' '}
                  {activeExternalRun.starCount}/4 STAR sections
                </span>
              </header>

              <div className="text-[14px] leading-[22px] text-ink flex flex-col gap-2.5">
                {activeExternalRun.situation && (
                  <p>
                    <strong>Situation:</strong> {activeExternalRun.situation}
                  </p>
                )}
                {activeExternalRun.task && (
                  <p>
                    <strong>Task:</strong> {activeExternalRun.task}
                  </p>
                )}
                {activeExternalRun.action && (
                  <p>
                    <strong>Action:</strong> {activeExternalRun.action}
                  </p>
                )}
                {activeExternalRun.result && (
                  <p>
                    <strong>Result:</strong> {activeExternalRun.result}
                  </p>
                )}
              </div>
            </article>
          ) : (
            <div className="bg-card border border-dashed border-line rounded-xl p-10 text-center flex flex-col items-center gap-2">
              <Cloud className="w-7 h-7 text-ink-muted" aria-hidden="true" />
              <p className="text-[15px] font-semibold text-ink">No external Groq runs yet</p>
              <p className="text-[13px] text-ink-muted max-w-md">
                Click Run Groq above to test an actual hosted Groq API response for the current
                prompt when <code className="font-mono text-[12px]">GROQ_API_KEY</code> and{' '}
                <code className="font-mono text-[12px]">GROQ_MODEL</code> are configured on the backend.
              </p>
            </div>
          )}

          {externalHistory.length > 0 && (
            <div className="bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-ink">External Groq Run History</h2>
              <ul className="divide-y divide-line">
                {externalHistory.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveExternalRun(item);
                        setPrompt(item.prompt);
                      }}
                      className="text-left min-w-0 flex-1 hover:text-brand transition-colors cursor-pointer"
                    >
                      <p className="text-[13px] font-semibold text-ink truncate">{item.prompt}</p>
                      <p className="font-mono text-[11px] text-ink-muted tabular-nums mt-0.5">
                        {item.modelUsed} · {item.wordCount}w · {formatActivityTime(item.createdAt)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
