import {AlertCircle, Download, Loader2, Search, Upload} from 'lucide-react';
import {ChangeEvent, useEffect, useMemo, useRef, useState} from 'react';
import {downloadTextFile} from '../data/defaults';
import {
  AdapterValidationReport,
  fetchAdapterValidationReport,
} from '../services/apiClient';
import {AppSettings, DatasetRecord} from '../types';

interface DatasetExplorerViewProps {
  records: DatasetRecord[];
  settings: AppSettings;
  onImportRecords: (records: DatasetRecord[], filename: string) => void;
  onToast: (msg: string) => void;
}

const SCHEMA_EXAMPLE = `{
  "messages": [
    { "role": "user", "content": "Interview question and candidate context" },
    { "role": "assistant", "content": "Situation: ... Task: ... Action: ... Result: ..." }
  ],
  "category": "AI/ML"
}`;

export function DatasetExplorerView({
  records,
  settings,
  onImportRecords,
  onToast,
}: DatasetExplorerViewProps) {
  const [adapterReport, setAdapterReport] = useState<AdapterValidationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [importError, setImportError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('All');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAdapterValidationReport(settings)
      .then((res) => {
        if (active && res.available && res.report) {
          setAdapterReport(res.report);
        }
      })
      .catch(() => {
        /* show unavailable gracefully */
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [settings.customFastApiUrl, settings.groqTransport]);

  const importedRecords = useMemo(
    () => records.filter((r) => !r.isSample),
    [records]
  );

  const topics = useMemo(() => {
    const set = new Set<string>(importedRecords.map((r) => r.topic));
    return ['All', ...Array.from(set).sort()];
  }, [importedRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return importedRecords.filter((rec) => {
      const matchTopic = topicFilter === 'All' || rec.topic === topicFilter;
      const matchText =
        !q ||
        rec.topic.toLowerCase().includes(q) ||
        rec.messages.some((m) => m.content.toLowerCase().includes(q));
      return matchTopic && matchText;
    });
  }, [importedRecords, search, topicFilter]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/);
      const parsed: DatasetRecord[] = [];
      let invalidCount = 0;

      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          const obj = JSON.parse(trimmed) as {
            messages?: Array<{role?: string; content?: string}>;
            category?: string;
            topic?: string;
          };
          if (!Array.isArray(obj.messages) || obj.messages.length === 0) {
            invalidCount += 1;
            return;
          }
          const validMsgs = obj.messages.every(
            (m) =>
              (m.role === 'system' || m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          );
          if (!validMsgs) {
            invalidCount += 1;
            return;
          }
          parsed.push({
            id: `imp-${idx}-${parsed.length}`,
            topic: String(obj.category || obj.topic || 'General'),
            split: parsed.length % 5 === 4 ? 'validation' : 'train',
            messages: obj.messages as DatasetRecord['messages'],
            isSample: false,
          });
        } catch {
          invalidCount += 1;
        }
      });

      if (parsed.length === 0) {
        setImportError(
          'No valid ChatML JSONL records found. Each non-empty line must be a JSON object with a messages array.'
        );
        return;
      }

      onImportRecords(parsed, file.name);
      if (invalidCount > 0) {
        onToast(`Imported ${parsed.length} valid records (${invalidCount} skipped)`);
      }
    } catch {
      setImportError('Failed to read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadReport = () => {
    if (!adapterReport) return;
    downloadTextFile(
      'validation_report.json',
      JSON.stringify(adapterReport, null, 2),
      'application/json;charset=utf-8'
    );
    onToast('Downloaded validation_report.json');
  };

  const handleDownloadDataset = () => {
    if (importedRecords.length === 0) return;
    const jsonl = importedRecords
      .map((r) => JSON.stringify({messages: r.messages, category: r.topic}))
      .join('\n');
    downloadTextFile('star_tune_dataset.jsonl', jsonl, 'application/x-ndjson;charset=utf-8');
    onToast('Downloaded imported JSONL dataset');
  };

  const categoryEntries = adapterReport?.categories
    ? Object.entries(adapterReport.categories).sort((a, b) => b[1] - a[1])
    : [];
  const maxCategoryCount = categoryEntries.reduce((m, [, v]) => Math.max(m, v), 1);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] lg:text-[32px] font-bold tracking-[-0.02em] text-ink">
            Dataset Explorer
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            Verified training dataset metrics and local ChatML JSONL inspection.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jsonl,.json,.txt"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-card text-[13px] font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Load JSONL</span>
          </button>
          {adapterReport && (
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-card text-[13px] font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Validation Report</span>
            </button>
          )}
          {importedRecords.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadDataset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand text-on-brand text-[13px] font-medium hover:bg-brand-container transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download JSONL</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-card border border-line rounded-xl p-10 flex items-center justify-center gap-2.5 text-[14px] text-ink-muted">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading dataset validation report...</span>
        </div>
      ) : adapterReport ? (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="bg-card border border-line rounded-xl p-4 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Total records</p>
              <p className="text-[24px] font-semibold text-ink tabular-nums mt-1">
                {adapterReport.valid_records}
              </p>
            </div>
            <div className="bg-card border border-line rounded-xl p-4 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Training split</p>
              <p className="text-[24px] font-semibold text-ink tabular-nums mt-1">
                {adapterReport.train_count}
              </p>
            </div>
            <div className="bg-card border border-line rounded-xl p-4 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Validation split</p>
              <p className="text-[24px] font-semibold text-ink tabular-nums mt-1">
                {adapterReport.validation_count}
              </p>
            </div>
            <div className="bg-card border border-line rounded-xl p-4 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Format</p>
              <p className="text-[16px] font-semibold text-ink mt-2">ChatML JSONL</p>
            </div>
            <div className="bg-card border border-line rounded-xl p-4 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Validation status</p>
              <p className="text-[16px] font-semibold text-success mt-2">
                {adapterReport.invalid_records === 0 && adapterReport.prompt_leakage_overlap === 0
                  ? 'Passed'
                  : `${adapterReport.invalid_records} invalid`}
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-ink">Category distribution</h2>
                <span className="font-mono text-[12px] text-ink-muted">
                  {adapterReport.star_formatted_records}/{adapterReport.valid_records} STAR formatted
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {categoryEntries.map(([cat, count]) => (
                  <div key={cat} className="flex items-center gap-3 text-[13px]">
                    <span className="w-40 shrink-0 text-ink truncate">{cat}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{width: `${(count / maxCategoryCount) * 100}%`}}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-ink-muted tabular-nums">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-ink">Quality checks</h2>
              <dl className="divide-y divide-line text-[13px]">
                {[
                  ['Source file', adapterReport.source_file],
                  ['Malformed JSON lines', String(adapterReport.malformed_json)],
                  ['Duplicate records', String(adapterReport.duplicate_records)],
                  ['Invalid roles', String(adapterReport.invalid_roles)],
                  ['Prompt leakage overlap', String(adapterReport.prompt_leakage_overlap)],
                ].map(([label, value]) => (
                  <div key={label} className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-ink-muted">{label}</dt>
                    <dd className="font-mono font-medium text-ink truncate">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        </>
      ) : (
        <div className="bg-card border border-line rounded-xl p-5 text-[14px] text-ink-muted">
          No backend validation report found. Load a local ChatML JSONL file to inspect records.
        </div>
      )}

      {importError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-danger-container text-on-danger-container flex items-center gap-2.5 text-[13px]"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{importError}</span>
        </div>
      )}

      {/* Searchable examples (only genuine imported JSONL records) */}
      <section className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">Dataset records</h2>
            <p className="text-[13px] text-ink-muted mt-0.5">
              {importedRecords.length > 0
                ? `Showing ${filteredRecords.length} of ${importedRecords.length} loaded records.`
                : 'The raw .jsonl file (star_tune_ai_training_dataset.jsonl) is not included in the repository. Upload it above to search actual records locally.'}
            </p>
          </div>
        </div>

        {importedRecords.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8 relative flex items-center">
                <Search
                  className="w-4 h-4 text-ink-muted absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search questions or responses..."
                  className="w-full rounded-lg border border-line bg-canvas pl-10 pr-4 py-2 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <select
                  aria-label="Filter by category"
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
                >
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="divide-y divide-line border border-line rounded-lg">
              {filteredRecords.slice(0, 50).map((rec) => {
                const userMsg = rec.messages.find((m) => m.role === 'user')?.content ?? '';
                const assistantMsg = rec.messages.find((m) => m.role === 'assistant')?.content ?? '';
                return (
                  <article key={rec.id} className="p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-[12px] text-ink-muted">
                      <span className="font-medium text-ink">{rec.topic}</span>
                      <span className="font-mono">{rec.split}</span>
                    </div>
                    <p className="text-[13px] font-medium text-ink">{userMsg}</p>
                    <p className="text-[13px] leading-[1.55] text-ink-muted whitespace-pre-wrap">
                      {assistantMsg}
                    </p>
                  </article>
                );
              })}
              {filteredRecords.length === 0 && (
                <p className="p-6 text-center text-[13px] text-ink-muted">
                  No records match your search.
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-lg bg-code-bg text-code-ink p-4 overflow-x-auto">
            <p className="text-[12px] opacity-75 mb-2 font-mono">Expected ChatML JSONL record format</p>
            <pre className="font-mono text-[12px] leading-[1.6]">{SCHEMA_EXAMPLE}</pre>
          </div>
        )}
      </section>
    </div>
  );
}
