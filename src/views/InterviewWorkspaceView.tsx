import {AlertCircle, Bot, Cloud, Cpu, Eye, Loader2, RefreshCw, Sparkles} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {SAMPLE_QUESTIONS} from '../data/defaults';
import {
  AnswerStyle,
  AppRoute,
  AppSettings,
  ModelProviderId,
  ProvidersStatusResponse,
  StarAnswer,
  TechnicalDomain,
} from '../types';
import {buildApiEndpoint, getGroqEndpointUrl, parseApiErrorMessage} from '../utils/api';

interface InterviewWorkspaceViewProps {
  settings: AppSettings;
  providers: ProvidersStatusResponse | null;
  onUpdateProvider: (provider: ModelProviderId) => void;
  onNavigate: (route: AppRoute) => void;
  onViewDemoOutput: () => void;
  onAnswerGenerated: (answer: StarAnswer) => void;
}

const DOMAINS: TechnicalDomain[] = [
  'AI / Machine Learning',
  'Software Development',
  'Data Science',
  'Behavioural & Leadership',
  'Project Experience',
];

const STYLES: AnswerStyle[] = [
  'Professional interview answer',
  'Concise answer',
  'Detailed answer',
  'Beginner-friendly answer',
];

export function InterviewWorkspaceView({
  settings,
  providers,
  onUpdateProvider,
  onNavigate,
  onViewDemoOutput,
  onAnswerGenerated,
}: InterviewWorkspaceViewProps) {
  const [question, setQuestion] = useState('');
  const [experience, setExperience] = useState('');
  const [domain, setDomain] = useState<TechnicalDomain>(settings.defaultDomain);
  const [style, setStyle] = useState<AnswerStyle>(settings.defaultStyle);
  const [context, setContext] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<ModelProviderId>(
    settings.activeProvider
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{message: string; retryable: boolean} | null>(null);

  const loraAvailable = Boolean(providers?.custom_lora.available);
  const groqAvailable = Boolean(providers?.groq.available);

  const handleProviderChange = (next: ModelProviderId) => {
    setSelectedProvider(next);
    onUpdateProvider(next);
    setError(null);
  };

  const handleClear = () => {
    setQuestion('');
    setExperience('');
    setContext('');
    setError(null);
  };

  const executeGeneration = async () => {
    setError(null);
    if (!question.trim() || !experience.trim()) {
      setError({
        message: 'Please provide both an interview question and your project or experience notes.',
        retryable: false,
      });
      return;
    }

    setLoading(true);
    try {
      if (selectedProvider === 'custom-lora') {
        const generateUrl = buildApiEndpoint(settings, '/generate');
        const t0 = Date.now();
        const res = await fetch(generateUrl, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            question: question.trim(),
            experience: experience.trim(),
            domain,
            style,
            context: context.trim(),
            mode: 'fine-tuned',
          }),
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(parseApiErrorMessage(payload, res.status));
        }
        const data = (payload ?? {}) as {
          model?: string;
          latency_ms?: number;
          answer?: {situation: string; task: string; action: string; result: string};
          situation?: string;
          task?: string;
          action?: string;
          result?: string;
        };
        const sections = data.answer ?? {
          situation: data.situation ?? '',
          task: data.task ?? '',
          action: data.action ?? '',
          result: data.result ?? '',
        };
        const combined = `${sections.situation} ${sections.task} ${sections.action} ${sections.result}`;
        onAnswerGenerated({
          id: `ans-${Date.now()}`,
          question: question.trim(),
          domain,
          style,
          experience: experience.trim(),
          situation: sections.situation,
          task: sections.task,
          action: sections.action,
          result: sections.result,
          wordCount: combined.trim().split(/\s+/).filter(Boolean).length,
          latencyMs: typeof data.latency_ms === 'number' ? data.latency_ms : Date.now() - t0,
          provider: 'custom-lora',
          modelUsed: data.model || 'Qwen/Qwen2.5-1.5B-Instruct + LoRA Adapter',
          favorite: false,
          isDemo: false,
          createdAt: new Date().toISOString(),
        });
        return;
      }

      // Optional Hosted Groq API provider
      const groqUrl = getGroqEndpointUrl(settings);
      const t0 = Date.now();
      const res = await fetch(groqUrl, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          user_prompt: '',
          question: question.trim(),
          experience: experience.trim(),
          domain,
          style,
          context: context.trim(),
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = parseApiErrorMessage(payload, res.status);
        const retryable =
          typeof payload?.retryable === 'boolean'
            ? payload.retryable
            : typeof payload?.detail?.retryable === 'boolean'
              ? payload.detail.retryable
              : res.status === 429 || res.status >= 500;
        setError({message: msg, retryable});
        return;
      }

      const data = payload as {
        model?: string;
        response?: string;
        answer?: {situation: string; task: string; action: string; result: string};
        latency_ms?: number;
        word_count?: number;
      };
      const sections = data.answer ?? {
        situation: data.response ?? '',
        task: '',
        action: '',
        result: '',
      };
      onAnswerGenerated({
        id: `ans-${Date.now()}`,
        question: question.trim(),
        domain,
        style,
        experience: experience.trim(),
        situation: sections.situation,
        task: sections.task,
        action: sections.action,
        result: sections.result,
        wordCount:
          typeof data.word_count === 'number'
            ? data.word_count
            : (data.response ?? '').trim().split(/\s+/).filter(Boolean).length,
        latencyMs: typeof data.latency_ms === 'number' ? data.latency_ms : Date.now() - t0,
        provider: 'groq',
        modelUsed: data.model || providers?.groq.model || 'Groq Hosted Model',
        favorite: false,
        isDemo: false,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setError({
        message:
          err instanceof Error
            ? err.message
            : 'Unable to reach the selected backend provider. No simulated answer was generated.',
        retryable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeGeneration();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
            Generate Your STAR Answer
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            Use your custom LoRA fine-tuned model as the primary engine, or optionally switch to the
            hosted Groq API for general-purpose assistance.
          </p>
        </div>
        <button
          type="button"
          onClick={onViewDemoOutput}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-line bg-card text-[13px] font-semibold text-brand hover:bg-subtle transition-colors cursor-pointer self-start whitespace-nowrap"
        >
          <Eye className="w-4 h-4" aria-hidden="true" />
          <span>View Demo Output Layout</span>
        </button>
      </div>

      {/* Provider Selector Banner */}
      <section
        aria-label="Generation provider selection"
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        <button
          type="button"
          onClick={() => handleProviderChange('custom-lora')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
            selectedProvider === 'custom-lora'
              ? 'border-brand bg-container/40'
              : 'border-line bg-card hover:bg-subtle'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-container text-brand flex items-center justify-center shrink-0 mt-0.5">
              <Cpu className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-ink">
                Custom LoRA Fine-Tuned Model (Primary)
              </p>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Local / FastAPI PEFT adapter for Qwen2.5-1.5B-Instruct
              </p>
            </div>
          </div>
          <span
            className={`text-[11px] font-semibold shrink-0 ${
              loraAvailable ? 'text-success' : 'text-warning'
            }`}
          >
            {loraAvailable ? 'Available' : 'Unavailable'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleProviderChange('groq')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
            selectedProvider === 'groq'
              ? 'border-accent bg-subtle'
              : 'border-line bg-card hover:bg-subtle'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-subtle text-accent flex items-center justify-center shrink-0 mt-0.5">
              <Cloud className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-ink">
                Groq API (Optional External Assistant)
              </p>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Hosted external LLM — never labeled as fine-tuned LoRA output
              </p>
            </div>
          </div>
          <span
            className={`text-[11px] font-semibold shrink-0 ${
              groqAvailable ? 'text-success' : 'text-warning'
            }`}
          >
            {groqAvailable ? 'Available' : 'Not Configured'}
          </span>
        </button>
      </section>

      {selectedProvider === 'custom-lora' && !loraAvailable && (
        <div
          role="status"
          className="p-4 rounded-xl border bg-warning-container border-warning/30 text-on-warning-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-[13px]">
            <strong>Custom LoRA adapter is not currently available.</strong> Train in Google Colab
            and attach your adapter to the FastAPI backend, or switch to the optional{' '}
            <strong>Groq API</strong> provider above for general-purpose assistance.
          </p>
          <button
            type="button"
            onClick={() => handleProviderChange('groq')}
            className="text-[13px] font-semibold underline shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Switch to Groq
          </button>
        </div>
      )}

      {selectedProvider === 'groq' && (
        <div
          role="status"
          className="p-4 rounded-xl border border-line bg-subtle text-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-[13px]">
            <strong>External Hosted Provider Selected: Groq API</strong>
            {providers?.groq.available
              ? ` (${providers.groq.model})`
              : ' — GROQ_API_KEY and GROQ_MODEL must be configured on the backend.'}{' '}
            Requests route via{' '}
            <code className="font-mono text-[12px]">{getGroqEndpointUrl(settings)}</code>.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-[13px] font-semibold text-brand underline shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Configure
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-card border border-line rounded-xl p-6 flex flex-col gap-5"
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">A. Interview question</span>
            <input
              type="text"
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Describe a challenging technical project."
              className="w-full rounded-lg border border-line bg-canvas px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-muted/70 focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">
              B. Your project or experience
            </span>
            <textarea
              rows={5}
              required
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="Summarize what you built, your role, key technical decisions, and measurable results..."
              className="w-full rounded-lg border border-line bg-canvas px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-muted/70 focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none resize-y"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink">C. Technical domain</span>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as TechnicalDomain)}
                className="w-full rounded-lg border border-line bg-canvas px-4 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
              >
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink">Generation style</span>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as AnswerStyle)}
                className="w-full rounded-lg border border-line bg-canvas px-4 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">
              D. Additional context (optional)
            </span>
            <input
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Target role, company focus, or specific metrics to emphasize"
              className="w-full rounded-lg border border-line bg-canvas px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-muted/70 focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
            <button
              type="button"
              onClick={handleClear}
              disabled={loading}
              className="px-4 py-2.5 rounded-lg border border-line text-ink-muted text-[14px] font-semibold hover:bg-subtle transition-colors cursor-pointer disabled:opacity-60"
            >
              Clear input
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[42px] rounded-lg bg-brand text-on-brand text-[14px] font-semibold hover:bg-brand-container transition-colors cursor-pointer disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="w-[18px] h-[18px] animate-spin" aria-hidden="true" />
                  <span>Generating STAR Answer...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />
                  <span>
                    {selectedProvider === 'groq'
                      ? 'Generate via Groq API'
                      : 'Generate via LoRA Model'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Column */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <section className="bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-ink">Sample Question Suggestions</h2>
              <span className="text-[12px] font-semibold text-brand">Click to fill</span>
            </div>
            <div className="flex flex-col gap-2">
              {SAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuestion(q)}
                  className="text-left px-3.5 py-2.5 rounded-lg border border-line bg-canvas hover:border-brand hover:bg-subtle text-[13px] text-ink transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>

          <section className="bg-card border border-line rounded-xl p-6 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-container flex items-center justify-center text-brand">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
              ) : (
                <Bot className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <h2 className="text-[16px] font-semibold text-ink">
              {loading
                ? 'Sending Request to Provider'
                : selectedProvider === 'groq'
                  ? 'Groq API Selected (External)'
                  : 'Custom LoRA Model Selected'}
            </h2>
            <p className="text-[13px] leading-[20px] text-ink-muted">
              {loading
                ? 'Waiting for a real server-side completion. No simulated or fabricated output will be returned on error.'
                : 'Fill in your interview question and project experience, then click generate.'}
            </p>

            {error && (
              <div
                role="alert"
                className="w-full mt-2 p-4 rounded-lg bg-danger-container text-on-danger-container text-left"
              >
                <div className="flex items-center gap-2 font-semibold text-[13px]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Inference Request Failed</span>
                </div>
                <p className="text-[12px] mt-1.5 leading-[18px]">{error.message}</p>
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  {error.retryable && (
                    <button
                      type="button"
                      onClick={() => void executeGeneration()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card text-ink border border-line text-[12px] font-semibold hover:bg-subtle cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onViewDemoOutput}
                    className="text-[12px] font-semibold underline cursor-pointer"
                  >
                    Inspect Demo Layout
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
