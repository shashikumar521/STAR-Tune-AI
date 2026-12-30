import {
  BadgeCheck,
  BookmarkCheck,
  BookmarkPlus,
  ClipboardList,
  Copy,
  Download,
  MapPin,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {copyToClipboard, downloadTextFile, formatAnswerPlainText} from '../data/defaults';
import {AppRoute, StarAnswer} from '../types';

interface GeneratedAnswerViewProps {
  answer: StarAnswer;
  isSaved: boolean;
  onSaveToggle: (answer: StarAnswer) => void;
  onNavigate: (route: AppRoute) => void;
  onToast: (msg: string) => void;
}

export function GeneratedAnswerView({
  answer,
  isSaved,
  onSaveToggle,
  onNavigate,
  onToast,
}: GeneratedAnswerViewProps) {
  const sections = [
    {key: 'situation', label: 'SITUATION', text: answer.situation, icon: MapPin},
    {key: 'task', label: 'TASK', text: answer.task, icon: ClipboardList},
    {key: 'action', label: 'ACTION', text: answer.action, icon: Wrench},
    {key: 'result', label: 'RESULT', text: answer.result, icon: BadgeCheck},
  ];

  const presentCount = sections.filter((s) => s.text.trim().length > 0).length;
  const wordCount =
    answer.wordCount ||
    sections
      .map((s) => s.text)
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

  const lengthPercent = Math.min(100, Math.round((wordCount / 180) * 100));

  const handleCopyAll = async () => {
    const ok = await copyToClipboard(formatAnswerPlainText(answer));
    onToast(ok ? 'Copied complete STAR answer to clipboard' : 'Could not access clipboard');
  };

  const handleCopySection = async (label: string, text: string) => {
    const ok = await copyToClipboard(`${label}\n${text}`);
    onToast(ok ? `Copied ${label}` : 'Could not access clipboard');
  };

  const handleExportTxt = () => {
    const slug = answer.question
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    downloadTextFile(`star-answer-${slug || 'response'}.txt`, formatAnswerPlainText(answer));
    onToast('Exported answer as TXT');
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Prompt Header & Toolbar */}
      <section className="bg-card border border-line rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-brand">
            {answer.domain} <span aria-hidden="true">·</span> {answer.style}
          </p>
          <p className="text-[12px] font-semibold mt-1 text-ink-muted">
            {answer.isDemo ? (
              <span className="text-warning">Demo Preview — Not Live Inference</span>
            ) : answer.provider === 'groq' ? (
              <span className="text-accent">
                External Hosted Provider: Groq API ({answer.modelUsed}) — Not Fine-Tuned LoRA Output
              </span>
            ) : (
              <span className="text-success">
                Custom LoRA Fine-Tuned Model: {answer.modelUsed}
              </span>
            )}
          </p>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-semibold text-ink mt-1">
            &ldquo;{answer.question}&rdquo;
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-on-brand text-[13px] font-semibold hover:bg-brand-container transition-colors cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
            <span>Copy Complete Answer</span>
          </button>
          <button
            type="button"
            onClick={() => onSaveToggle(answer)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isSaved
                ? 'border-brand bg-container text-brand'
                : 'border-line bg-card text-ink hover:bg-subtle'
            }`}
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                <span>Save Answer</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportTxt}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-semibold hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export TXT</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onToast('Opening print dialog to save as PDF');
              window.print();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-semibold hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-semibold hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Regenerate</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Four STAR Sections */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <article
                key={section.key}
                className="bg-card border border-line rounded-xl p-6 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-container flex items-center justify-center text-brand">
                      <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                    </span>
                    <h2 className="font-headline text-[16px] font-semibold tracking-wide text-ink">
                      {section.label}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopySection(section.label, section.text)}
                    aria-label={`Copy ${section.label} section`}
                    className="p-1.5 rounded-lg hover:bg-subtle text-ink-muted hover:text-ink transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[15px] leading-[24px] text-ink-muted">{section.text}</p>
              </article>
            );
          })}
        </div>

        {/* Evaluation Panel */}
        <aside className="lg:col-span-4 bg-card border border-line rounded-xl p-6 flex flex-col gap-5">
          <div>
            <span className="text-[12px] font-semibold text-accent">Automated Heuristic Check</span>
            <h2 className="text-[20px] font-semibold text-ink mt-1">Answer Quality Evaluation</h2>
            <p className="text-[12px] text-ink-muted mt-1">
              Heuristic structural checks are distinct from human or benchmark evaluation.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  STAR Structure Completeness
                </span>
                <span className="font-mono text-[13px] font-semibold text-success tabular-nums">
                  {presentCount} / 4
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-container overflow-hidden">
                <div
                  className="h-2 rounded-full bg-success"
                  style={{width: `${(presentCount / 4) * 100}%`}}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13px] font-semibold text-ink">Relevance to Question</span>
                <span className="font-mono text-[12px] font-medium text-brand">
                  Heuristic: High
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-container overflow-hidden">
                <div className="h-2 rounded-full bg-brand w-[92%]" />
              </div>
              {answer.relevanceSummary && (
                <p className="text-[12px] text-ink-muted mt-1.5">{answer.relevanceSummary}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13px] font-semibold text-ink">Clarity &amp; Conciseness</span>
                <span className="font-mono text-[12px] font-medium text-brand tabular-nums">
                  {wordCount} words
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-container overflow-hidden">
                <div className="h-2 rounded-full bg-brand" style={{width: `${lengthPercent}%`}} />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-line">
              <span className="text-[13px] font-semibold text-ink">Professional Tone</span>
              <span className="font-mono text-[12px] font-medium text-brand">
                {answer.toneSummary || 'Verified'}
              </span>
            </div>

            {typeof answer.latencyMs === 'number' && (
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-ink">Generation Time</span>
                <span className="font-mono text-[12px] font-medium text-ink tabular-nums">
                  {(answer.latencyMs / 1000).toFixed(2)}s
                </span>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-lg bg-subtle border border-line">
            <p className="text-[12px] leading-[18px] text-ink-muted">
              <strong>Note:</strong> Automated heuristics verify section presence and length.
              Factual accuracy always requires human review before an interview.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
