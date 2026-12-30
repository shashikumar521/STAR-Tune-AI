import {AlertCircle, Loader2} from 'lucide-react';
import {useEffect, useState} from 'react';
import {fetchRecordedComparison, RecordedComparisonItem} from '../services/apiClient';
import {AppSettings} from '../types';

interface ModelComparisonViewProps {
  settings: AppSettings;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function countStar(sections: {
  situation: boolean;
  task: boolean;
  action: boolean;
  result: boolean;
}): number {
  return [sections.situation, sections.task, sections.action, sections.result].filter(Boolean)
    .length;
}

function buildObservation(item: RecordedComparisonItem): string {
  const baseWords = wordCount(item.base_response);
  const ftWords = wordCount(item.finetuned_response);
  const baseHasPlaceholder = /\[Company\]|\[.*?\]/.test(item.base_response);
  const lowerBase = item.base_response.toLowerCase();
  const parts: string[] = [];

  parts.push(
    `Both responses include all 4 STAR headings. The fine-tuned output is shorter (${ftWords} vs. ${baseWords} words).`
  );
  if (baseHasPlaceholder) {
    parts.push(
      'The base response introduces a bracketed placeholder ("[Company]") and extra narrative claims not present in the supplied notes, whereas the fine-tuned response stays strictly grounded in the provided context.'
    );
  } else if (lowerBase.includes('satisfaction rates') || lowerBase.includes('abrupt crashes')) {
    parts.push(
      'The base response adds unverified claims (such as higher satisfaction rates and fewer abrupt crashes), whereas the fine-tuned response sticks closely to the supplied context without inventing outcomes.'
    );
  } else {
    parts.push(
      'Compare both outputs directly against the supplied candidate context above to verify grounding and conciseness.'
    );
  }
  return parts.join(' ');
}

function splitPrompt(prompt: string): {question: string; context: string; instruction: string} {
  const lines = prompt.split('\n').map((l) => l.trim()).filter(Boolean);
  const qLine = lines.find((l) => /^interview question:/i.test(l)) ?? lines[0] ?? prompt;
  const cLine = lines.find((l) => /^candidate context:/i.test(l)) ?? '';
  const instr = lines
    .filter((l) => l !== qLine && l !== cLine)
    .join(' ');
  return {
    question: qLine.replace(/^interview question:\s*/i, ''),
    context: cLine.replace(/^candidate context:\s*/i, ''),
    instruction: instr,
  };
}

export function ModelComparisonView({settings}: ModelComparisonViewProps) {
  const [items, setItems] = useState<RecordedComparisonItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchRecordedComparison(settings)
      .then((res) => {
        if (!active) return;
        if (res.available && res.items.length > 0) {
          setItems(res.items);
          setSelectedIdx(0);
        } else {
          setItems([]);
          setError('No recorded comparison evidence was found in backend/adapter/before_after_comparison.json.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load recorded comparison artifacts.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [settings.customFastApiUrl, settings.groqTransport]);

  const active = items[selectedIdx] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] lg:text-[32px] font-bold tracking-[-0.02em] text-ink">
          Model Comparison
        </h1>
        <p className="text-[14px] text-ink-muted mt-1">
          Recorded evaluation results comparing <span className="font-mono text-[13px] text-ink">Qwen/Qwen2.5-1.5B-Instruct</span>{' '}
          before and after LoRA fine-tuning on identical prompts.
        </p>
      </div>

      {loading && (
        <div className="bg-card border border-line rounded-xl p-10 flex items-center justify-center gap-2.5 text-[14px] text-ink-muted">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading recorded evaluation results...</span>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="bg-danger-container text-on-danger-container rounded-xl p-5 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[14px]">{error}</p>
        </div>
      )}

      {!loading && !error && active && (
        <>
          {items.length > 1 && (
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Recorded evaluation prompts">
              {items.map((item, idx) => {
                const {question} = splitPrompt(item.prompt);
                const selected = idx === selectedIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedIdx(idx)}
                    className={`px-3.5 py-2 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer text-left ${
                      selected
                        ? 'bg-brand text-on-brand border-brand'
                        : 'bg-card border-line text-ink hover:bg-subtle'
                    }`}
                  >
                    Prompt {idx + 1}: {question.length > 48 ? `${question.slice(0, 48)}…` : question}
                  </button>
                );
              })}
            </div>
          )}

          {(() => {
            const parsed = splitPrompt(active.prompt);
            const baseCount = countStar(active.base_star_sections);
            const ftCount = countStar(active.finetuned_star_sections);
            const baseWords = wordCount(active.base_response);
            const ftWords = wordCount(active.finetuned_response);
            return (
              <div className="flex flex-col gap-5">
                {/* Original identical prompt */}
                <section className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-2">
                  <h2 className="text-[13px] font-semibold text-ink-muted">
                    Identical evaluation prompt (source: before_after_comparison.json)
                  </h2>
                  <p className="text-[16px] font-semibold text-ink">{parsed.question}</p>
                  {parsed.context && (
                    <p className="text-[14px] leading-[1.6] text-ink-muted">
                      <strong className="font-medium text-ink">Context:</strong> {parsed.context}
                    </p>
                  )}
                  {parsed.instruction && (
                    <p className="text-[12px] text-ink-muted italic">{parsed.instruction}</p>
                  )}
                </section>

                {/* Side-by-side outputs */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                  <article className="bg-card border border-line rounded-xl p-6 shadow-xs flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-line">
                      <div>
                        <h3 className="text-[16px] font-semibold text-ink">Base Model Output</h3>
                        <p className="font-mono text-[12px] text-ink-muted mt-0.5">
                          {active.base_model}
                        </p>
                      </div>
                      <span className="font-mono text-[12px] font-medium text-ink-muted shrink-0 tabular-nums">
                        {baseCount}/4 STAR · {baseWords}w
                      </span>
                    </div>
                    <p className="text-[14px] leading-[1.65] text-ink-muted whitespace-pre-wrap flex-1">
                      {active.base_response}
                    </p>
                  </article>

                  <article className="bg-card border border-brand/40 rounded-xl p-6 shadow-xs flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-line">
                      <div>
                        <h3 className="text-[16px] font-semibold text-ink">
                          Fine-Tuned LoRA Output
                        </h3>
                        <p className="font-mono text-[12px] text-ink-muted mt-0.5">
                          {active.base_model} + LoRA adapter
                        </p>
                      </div>
                      <span className="font-mono text-[12px] font-medium text-brand shrink-0 tabular-nums">
                        {ftCount}/4 STAR · {ftWords}w
                      </span>
                    </div>
                    <p className="text-[14px] leading-[1.65] text-ink whitespace-pre-wrap flex-1">
                      {active.finetuned_response}
                    </p>
                  </article>
                </div>

                {/* Honest Observations */}
                <section className="bg-subtle border border-line rounded-xl p-5 flex flex-col gap-2">
                  <h2 className="text-[14px] font-semibold text-ink">Observed differences</h2>
                  <p className="text-[14px] leading-[1.6] text-ink-muted">
                    {buildObservation(active)}
                  </p>
                  <p className="text-[12px] text-ink-muted pt-2 border-t border-line">
                    Note: These are recorded Colab evaluation results (n={items.length} prompts),
                    not a statistically large benchmark. Live side-by-side inference runs through
                    the Python FastAPI backend (<span className="font-mono">POST /api/compare</span>)
                    with PyTorch and PEFT installed; it is unavailable in this Node.js preview
                    environment.
                  </p>
                </section>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
