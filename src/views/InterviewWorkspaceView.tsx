import {AlertCircle, Loader2, RefreshCw, Sparkles} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {SAMPLE_QUESTIONS} from '../data/defaults';
import {
  AnswerStyle,
  AppSettings,
  ProvidersStatusResponse,
  StarAnswer,
  TechnicalDomain,
} from '../types';
import {getGroqEndpointUrl, parseApiErrorMessage} from '../utils/api';

interface InterviewWorkspaceViewProps {
  settings: AppSettings;
  providers: ProvidersStatusResponse | null;
  onAnswerGenerated: (answer: StarAnswer) => void;
}

const DOMAINS: Array<'' | TechnicalDomain> = [
  '',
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
  onAnswerGenerated,
}: InterviewWorkspaceViewProps) {
  const [question, setQuestion] = useState('');
  const [experience, setExperience] = useState('');
  const [domain, setDomain] = useState<'' | TechnicalDomain>(settings.defaultDomain);
  const [style, setStyle] = useState<AnswerStyle>(settings.defaultStyle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{message: string; retryable: boolean} | null>(null);

  const groqConfigured = Boolean(providers?.groq.available || providers?.groq.configured);
  const groqModelLabel = providers?.groq.model || 'Groq Hosted Model';

  const handleClear = () => {
    setQuestion('');
    setExperience('');
    setError(null);
  };

  const executeGeneration = async () => {
    setError(null);
    if (!question.trim() || !experience.trim()) {
      setError({
        message: 'Enter both an interview question and your project or experience context.',
        retryable: false,
      });
      return;
    }

    setLoading(true);
    try {
      const groqUrl = getGroqEndpointUrl(settings);
      const t0 = Date.now();
      const res = await fetch(groqUrl, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          user_prompt: '',
          question: question.trim(),
          experience: experience.trim(),
          domain: domain || 'General Technical',
          style,
          context: '',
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
        domain: domain || 'General Technical',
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
        modelUsed: data.model || groqModelLabel,
        favorite: false,
        isDemo: false,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setError({
        message:
          err instanceof Error
            ? err.message
            : 'Unable to reach the Groq generation endpoint. Please try again.',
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
      <div>
        <h1 className="text-[28px] lg:text-[32px] font-bold tracking-[-0.02em] text-ink">
          Interview Workspace
        </h1>
        <p className="text-[14px] text-ink-muted mt-1">
          Live generation is powered by <strong className="font-medium text-ink">Groq API</strong>
          {groqConfigured && providers?.groq.model && providers.groq.model !== 'Not configured'
            ? ` (${providers.groq.model})`
            : ''}
          . Responses are separate from the recorded Qwen2.5-1.5B LoRA evaluation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-card border border-line rounded-xl p-6 shadow-xs flex flex-col gap-5"
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink">Interview question</span>
            <input
              type="text"
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., How did you handle choosing between two technical approaches?"
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink placeholder:text-ink-muted/65 focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink">
              Your project or experience context
            </span>
            <textarea
              rows={6}
              required
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="Describe the situation, your role, concrete actions taken, and the real outcome. Only include details you want in the answer."
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink placeholder:text-ink-muted/65 focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none resize-y"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-ink">Technical domain (optional)</span>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as '' | TechnicalDomain)}
                className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
              >
                {DOMAINS.map((d) => (
                  <option key={d || 'none'} value={d}>
                    {d || 'General / Not specified'}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-ink">Answer style</span>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as AnswerStyle)}
                className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-danger-container text-on-danger-container flex flex-col gap-2"
            >
              <div className="flex items-center gap-2 text-[13px] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Generation failed</span>
              </div>
              <p className="text-[13px] leading-[1.5]">{error.message}</p>
              {error.retryable && (
                <button
                  type="button"
                  onClick={() => void executeGeneration()}
                  className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-lg bg-card border border-line text-ink text-[12px] font-medium hover:bg-subtle cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
            <button
              type="button"
              onClick={handleClear}
              disabled={loading}
              className="px-4 py-2 rounded-lg border border-line text-[14px] font-medium text-ink-muted hover:bg-subtle transition-colors cursor-pointer disabled:opacity-60"
            >
              Clear
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-brand text-on-brand text-[14px] font-medium hover:bg-brand-container transition-colors cursor-pointer disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Generate STAR Answer</span>
                </>
              )}
            </button>
          </div>
        </form>

        <aside className="lg:col-span-4 bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-3">
          <h2 className="text-[15px] font-semibold text-ink">Example prompts</h2>
          <div className="flex flex-col gap-2">
            {SAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuestion(q)}
                className="text-left px-3.5 py-2.5 rounded-lg border border-line bg-canvas hover:border-brand hover:bg-subtle text-[13px] leading-[1.45] text-ink transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
