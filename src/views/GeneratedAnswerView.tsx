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
    {key: 'situation', label: 'Situation', text: answer.situation, icon: MapPin},
    {key: 'task', label: 'Task', text: answer.task, icon: ClipboardList},
    {key: 'action', label: 'Action', text: answer.action, icon: Wrench},
    {key: 'result', label: 'Result', text: answer.result, icon: BadgeCheck},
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

  const handleCopyAll = async () => {
    const ok = await copyToClipboard(formatAnswerPlainText(answer));
    onToast(ok ? 'Copied complete STAR answer' : 'Could not access clipboard');
  };

  const handleCopySection = async (label: string, text: string) => {
    const ok = await copyToClipboard(`${label}: ${text}`);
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
      <section className="bg-card border border-line rounded-xl p-6 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-[12px] font-medium text-ink-muted">
            {answer.domain} · {answer.style} ·{' '}
            {answer.provider === 'groq'
              ? `Live Groq API (${answer.modelUsed})`
              : answer.modelUsed}
          </p>
          <h1 className="text-[22px] lg:text-[26px] font-semibold tracking-[-0.015em] text-ink">
            {answer.question}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line no-print">
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand text-on-brand text-[13px] font-medium hover:bg-brand-container transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
            <span>Copy</span>
          </button>
          <button
            type="button"
            onClick={() => onSaveToggle(answer)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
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
                <span>Save</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-medium hover:bg-subtle transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Regenerate</span>
          </button>
          <button
            type="button"
            onClick={handleExportTxt}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-medium hover:bg-subtle transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export TXT</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-medium hover:bg-subtle transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Print / PDF</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 flex flex-col gap-4">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <article
                key={section.key}
                className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-container text-brand flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h2 className="text-[15px] font-semibold text-ink">{section.label}</h2>
                  </div>
                  {section.text.trim() && (
                    <button
                      type="button"
                      onClick={() => handleCopySection(section.label, section.text)}
                      aria-label={`Copy ${section.label}`}
                      className="p-1.5 rounded-lg hover:bg-subtle text-ink-muted hover:text-ink transition-colors cursor-pointer no-print"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-[15px] leading-[1.6] text-ink-muted whitespace-pre-wrap">
                  {section.text.trim() || 'Not provided in generated response.'}
                </p>
              </article>
            );
          })}
        </div>

        <aside className="lg:col-span-4 bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-4">
          <h2 className="text-[15px] font-semibold text-ink">Response details</h2>
          <dl className="flex flex-col gap-3 text-[13px]">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <dt className="text-ink-muted">STAR sections present</dt>
              <dd className="font-mono font-medium text-ink tabular-nums">{presentCount} / 4</dd>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <dt className="text-ink-muted">Word count</dt>
              <dd className="font-mono font-medium text-ink tabular-nums">{wordCount}</dd>
            </div>
            {typeof answer.latencyMs === 'number' && (
              <div className="flex items-center justify-between pb-3 border-b border-line">
                <dt className="text-ink-muted">Generation time</dt>
                <dd className="font-mono font-medium text-ink tabular-nums">
                  {(answer.latencyMs / 1000).toFixed(2)}s
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between">
              <dt className="text-ink-muted">Provider</dt>
              <dd className="font-medium text-ink">
                {answer.provider === 'groq' ? 'Groq API' : answer.provider}
              </dd>
            </div>
          </dl>
          <p className="text-[12px] leading-[1.5] text-ink-muted">
            Always verify factual accuracy against your real experience before using an answer in
            an interview.
          </p>
        </aside>
      </div>
    </div>
  );
}
