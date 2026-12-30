import {Download, FileText, RefreshCw, Upload} from 'lucide-react';
import {ChangeEvent, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {downloadTextFile} from '../data/defaults';
import {DatasetStatsApiResponse, fetchDatasetStats} from '../services/apiClient';
import {AppSettings, DatasetRecord} from '../types';

interface DatasetExplorerViewProps {
  records: DatasetRecord[];
  settings: AppSettings;
  onImportRecords: (records: DatasetRecord[], filename: string) => void;
  onToast: (msg: string) => void;
}

interface ClientValidationReport {
  filename: string;
  validatedAt: string;
  totalLines: number;
  nonEmptyLines: number;
  blankLines: number;
  validRecords: number;
  invalidRecords: number;
  malformedJson: number;
  duplicateRecords: number;
  missingMessages: number;
  invalidRoles: number;
  emptyInstructions: number;
  emptyResponses: number;
  starFormattedRecords: number;
  trainCount: number;
  validationCount: number;
  promptLeakageOverlap: number;
  errors: string[];
}

const SCHEMA_EXAMPLE = `{
  "messages": [
    {
      "role": "user",
      "content": "Describe a technical challenge you faced."
    },
    {
      "role": "assistant",
      "content": "Situation: ... Task: ... Action: ... Result: ..."
    }
  ]
}`;

const STAR_PATTERNS = [
  /\b\*{0,2}situation\*{0,2}\s*:/i,
  /\b\*{0,2}task\*{0,2}\s*:/i,
  /\b\*{0,2}action\*{0,2}\s*:/i,
  /\b\*{0,2}result\*{0,2}\s*:/i,
];

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function splitWithoutLeakage(
  items: Array<{record: Omit<DatasetRecord, 'split'>; userKey: string}>,
  valRatio = 0.2
): DatasetRecord[] {
  const groups = new Map<string, Array<Omit<DatasetRecord, 'split'>>>();
  for (const item of items) {
    const existing = groups.get(item.userKey) ?? [];
    existing.push(item.record);
    groups.set(item.userKey, existing);
  }

  // Deterministic ordering by prompt key hash-like sort
  const keys = Array.from(groups.keys()).sort();
  // Interleave deterministically so topics remain balanced without random jitter
  const orderedKeys: string[] = [];
  const step = Math.max(1, Math.floor(Math.sqrt(keys.length)));
  for (let offset = 0; offset < step; offset += 1) {
    for (let i = offset; i < keys.length; i += step) {
      orderedKeys.push(keys[i]);
    }
  }

  const targetVal =
    items.length >= 5 ? Math.max(1, Math.round(items.length * valRatio)) : items.length >= 2 ? 1 : 0;

  const train: DatasetRecord[] = [];
  const val: DatasetRecord[] = [];

  for (const key of orderedKeys) {
    const group = groups.get(key) ?? [];
    if (val.length < targetVal && (train.length >= 1 || orderedKeys.length > 1)) {
      for (const rec of group) val.push({...rec, split: 'validation'});
    } else {
      for (const rec of group) train.push({...rec, split: 'train'});
    }
  }

  if (train.length === 0 && val.length > 0) {
    const moved = val.pop()!;
    train.push({...moved, split: 'train'});
  }

  return [...train, ...val];
}

export function DatasetExplorerView({
  records,
  settings,
  onImportRecords,
  onToast,
}: DatasetExplorerViewProps) {
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('All Topics');
  const [importError, setImportError] = useState<string | null>(null);
  const [validationReport, setValidationReport] = useState<ClientValidationReport | null>(null);
  const [serverStats, setServerStats] = useState<DatasetStatsApiResponse | null>(null);
  const [serverLoading, setServerLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadServerStats = useCallback(async () => {
    setServerLoading(true);
    setServerError(null);
    try {
      const data = await fetchDatasetStats(settings);
      setServerStats(data);
    } catch (err) {
      setServerStats(null);
      setServerError(
        err instanceof Error ? err.message : 'Unable to fetch server dataset status.'
      );
    } finally {
      setServerLoading(false);
    }
  }, [settings]);

  useEffect(() => {
    void loadServerStats();
  }, [loadServerStats]);

  const hasImported = records.some((r) => !r.isSample);
  const trainRecords = useMemo(() => records.filter((r) => r.split === 'train'), [records]);
  const valRecords = useMemo(() => records.filter((r) => r.split === 'validation'), [records]);
  const topics = useMemo(
    () => Array.from(new Set(records.map((r) => r.topic))),
    [records]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const matchesTopic = topicFilter === 'All Topics' || r.topic === topicFilter;
      const text = r.messages.map((m) => m.content).join(' ').toLowerCase();
      return matchesTopic && (!q || text.includes(q));
    });
  }, [records, search, topicFilter]);

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const rawText = (await file.text()).replace(/^\uFEFF/, '');
      const rawLines = rawText.split(/\r?\n/);
      if (rawLines.every((l) => !l.trim())) {
        throw new Error('The uploaded file is empty.');
      }

      const validCandidates: Array<{record: Omit<DatasetRecord, 'split'>; userKey: string}> = [];
      const seenFingerprints = new Set<string>();
      const errors: string[] = [];

      let nonEmptyLines = 0;
      let blankLines = 0;
      let malformedJson = 0;
      let duplicateRecords = 0;
      let missingMessages = 0;
      let invalidRoles = 0;
      let emptyInstructions = 0;
      let emptyResponses = 0;
      let starFormattedRecords = 0;
      let invalidRecords = 0;

      const allowedRoles = new Set(['system', 'user', 'assistant']);

      rawLines.forEach((rawLine, idx) => {
        const lineNo = idx + 1;
        const line = rawLine.trim();
        if (!line) {
          blankLines += 1;
          return;
        }
        nonEmptyLines += 1;

        let obj: unknown;
        try {
          obj = JSON.parse(line);
        } catch {
          malformedJson += 1;
          invalidRecords += 1;
          errors.push(`Line ${lineNo}: malformed JSON syntax (JSONL requires one JSON object per line)`);
          return;
        }

        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
          malformedJson += 1;
          invalidRecords += 1;
          errors.push(`Line ${lineNo}: expected a JSON object per line`);
          return;
        }

        const recordObj = obj as {
          messages?: unknown;
          topic?: unknown;
          category?: unknown;
        };

        if (!Array.isArray(recordObj.messages) || recordObj.messages.length < 2) {
          missingMessages += 1;
          invalidRecords += 1;
          errors.push(`Line ${lineNo}: missing valid messages[] array with at least 2 entries`);
          return;
        }

        let rowInvalid = false;
        const cleanedMessages: DatasetRecord['messages'] = [];
        const userParts: string[] = [];
        const assistantParts: string[] = [];

        recordObj.messages.forEach((entry, msgIdx) => {
          if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            invalidRoles += 1;
            rowInvalid = true;
            errors.push(`Line ${lineNo} msg ${msgIdx + 1}: message entry must be an object`);
            return;
          }
          const msg = entry as {role?: unknown; content?: unknown};
          const role = typeof msg.role === 'string' ? msg.role.trim().toLowerCase() : '';
          if (!allowedRoles.has(role)) {
            invalidRoles += 1;
            rowInvalid = true;
            errors.push(`Line ${lineNo} msg ${msgIdx + 1}: invalid role "${String(msg.role ?? '')}"`);
            return;
          }
          if (typeof msg.content !== 'string') {
            rowInvalid = true;
            if (role === 'user') emptyInstructions += 1;
            if (role === 'assistant') emptyResponses += 1;
            errors.push(`Line ${lineNo} msg ${msgIdx + 1}: content must be text`);
            return;
          }
          const content = msg.content.trim();
          if (role === 'user' && content) userParts.push(content);
          if (role === 'assistant' && content) assistantParts.push(content);
          cleanedMessages.push({
            role: role === 'assistant' || role === 'system' ? role : 'user',
            content,
          });
        });

        if (userParts.length === 0) {
          emptyInstructions += 1;
          rowInvalid = true;
          errors.push(`Line ${lineNo}: empty or missing user message`);
        }
        if (assistantParts.length === 0) {
          emptyResponses += 1;
          rowInvalid = true;
          errors.push(`Line ${lineNo}: empty or missing assistant message`);
        }

        if (rowInvalid) {
          invalidRecords += 1;
          return;
        }

        const userKey = normalizeText(userParts.join('\n'));
        const assistantKey = normalizeText(assistantParts.join('\n'));
        const fingerprint = `${userKey}|||${assistantKey}`;
        if (seenFingerprints.has(fingerprint)) {
          duplicateRecords += 1;
          invalidRecords += 1;
          errors.push(`Line ${lineNo}: duplicate example skipped`);
          return;
        }
        seenFingerprints.add(fingerprint);

        if (STAR_PATTERNS.every((pat) => pat.test(assistantParts.join('\n')))) {
          starFormattedRecords += 1;
        }

        const topicRaw =
          typeof recordObj.category === 'string'
            ? recordObj.category
            : typeof recordObj.topic === 'string'
              ? recordObj.topic
              : 'Imported Record';

        validCandidates.push({
          userKey,
          record: {
            id: `imp-${Date.now()}-${idx}`,
            topic: topicRaw.trim() || 'Imported Record',
            isSample: false,
            messages: cleanedMessages,
          },
        });
      });

      const splitRecords = splitWithoutLeakage(validCandidates, 0.2);
      const tPrompts = new Set(
        splitRecords
          .filter((r) => r.split === 'train')
          .map((r) =>
            normalizeText(
              r.messages
                .filter((m) => m.role === 'user')
                .map((m) => m.content)
                .join('\n')
            )
          )
      );
      const vPrompts = new Set(
        splitRecords
          .filter((r) => r.split === 'validation')
          .map((r) =>
            normalizeText(
              r.messages
                .filter((m) => m.role === 'user')
                .map((m) => m.content)
                .join('\n')
            )
          )
      );
      let leakageCount = 0;
      vPrompts.forEach((p) => {
        if (tPrompts.has(p)) leakageCount += 1;
      });

      setValidationReport({
        filename: file.name,
        validatedAt: new Date().toISOString(),
        totalLines: rawLines.length,
        nonEmptyLines,
        blankLines,
        validRecords: splitRecords.length,
        invalidRecords,
        malformedJson,
        duplicateRecords,
        missingMessages,
        invalidRoles,
        emptyInstructions,
        emptyResponses,
        starFormattedRecords,
        trainCount: splitRecords.filter((r) => r.split === 'train').length,
        validationCount: splitRecords.filter((r) => r.split === 'validation').length,
        promptLeakageOverlap: leakageCount,
        errors: errors.slice(0, 50),
      });

      if (splitRecords.length === 0) {
        throw new Error('No valid ChatML JSONL records were found in the uploaded file.');
      }

      onImportRecords(splitRecords, file.name);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse JSONL file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadJsonl = (subset: DatasetRecord[], filename: string, label: string) => {
    const jsonl = subset
      .map((r) => JSON.stringify({messages: r.messages, category: r.topic, split: r.split}))
      .join('\n');
    downloadTextFile(filename, jsonl, 'application/jsonl');
    onToast(`Downloaded ${label} (${subset.length} records)`);
  };

  const handleDownloadValidationReport = () => {
    const report = validationReport ?? serverStats?.validation;
    if (!report) return;
    downloadTextFile(
      'dataset_validation_report.json',
      JSON.stringify(report, null, 2),
      'application/json'
    );
    onToast('Downloaded dataset_validation_report.json');
  };

  const activeServerCount = serverStats?.available ? serverStats.total_count : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
            Explore the Training Dataset
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            Validate ChatML <code className="font-mono text-[12px]">.jsonl</code> files line-by-line,
            detect duplicates, and create leakage-free train/validation splits for LoRA fine-tuning.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jsonl,.txt"
            className="hidden"
            onChange={handleFileImport}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-on-brand text-[13px] font-semibold hover:bg-brand-container transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Import &amp; Validate JSONL</span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleDownloadJsonl(
                records,
                hasImported ? 'star_tune_dataset.jsonl' : 'star_tune_sample.jsonl',
                hasImported ? 'full dataset' : 'sample JSONL'
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-semibold hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{hasImported ? 'Download Full JSONL' : 'Download Sample JSONL'}</span>
          </button>
        </div>
      </div>

      {/* Server Dataset Status Banner */}
      <section className="bg-card border border-line rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] font-semibold text-ink">Server Dataset Directory Status</h2>
            <span
              className={`text-[12px] font-semibold ${
                serverLoading
                  ? 'text-ink-muted'
                  : serverStats?.available
                    ? 'text-success'
                    : 'text-warning'
              }`}
            >
              {serverLoading
                ? 'Checking server...'
                : serverStats?.available
                  ? `${activeServerCount} valid records found`
                  : 'No JSONL dataset uploaded to server'}
            </span>
          </div>
          <p className="text-[12px] text-ink-muted">
            {serverError
              ? serverError
              : serverStats?.available
                ? `Detected in ${serverStats.dataset_dir}: ${serverStats.training_count} train / ${serverStats.validation_count} validation records.`
                : 'No dataset file exists in /dataset/ yet. Import your .jsonl file above to validate locally or place training_data.jsonl in /dataset/ for backend inspection.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadServerStats()}
          disabled={serverLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-canvas text-[12px] font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${serverLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </section>

      {importError && (
        <div role="alert" className="p-3.5 rounded-lg bg-danger-container text-on-danger-container text-[13px]">
          {importError}
        </div>
      )}

      {validationReport && (
        <section className="bg-card border border-line rounded-xl p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">
                Validation Report · <span className="font-mono text-[13px]">{validationReport.filename}</span>
              </h2>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Strict line-by-line JSONL parse · SHA-style normalized duplicate check ·{' '}
                {validationReport.promptLeakageOverlap === 0
                  ? '0 prompt leakage overlap'
                  : `${validationReport.promptLeakageOverlap} overlapping prompt(s)`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[12px] font-semibold mr-1 ${
                  validationReport.invalidRecords === 0 ? 'text-success' : 'text-warning'
                }`}
              >
                {validationReport.validRecords} valid / {validationReport.invalidRecords} invalid
              </span>
              <button
                type="button"
                onClick={handleDownloadValidationReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-canvas text-[12px] font-semibold text-ink hover:bg-subtle cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Report</span>
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-[12px]">
            <div className="p-2.5 rounded-lg bg-subtle">
              <dt className="text-ink-muted">Non-empty / Blank</dt>
              <dd className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                {validationReport.nonEmptyLines} / {validationReport.blankLines}
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-subtle">
              <dt className="text-ink-muted">Malformed JSON</dt>
              <dd className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                {validationReport.malformedJson}
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-subtle">
              <dt className="text-ink-muted">Duplicates skipped</dt>
              <dd className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                {validationReport.duplicateRecords}
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-subtle">
              <dt className="text-ink-muted">Missing messages</dt>
              <dd className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                {validationReport.missingMessages}
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-subtle">
              <dt className="text-ink-muted">Invalid roles</dt>
              <dd className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                {validationReport.invalidRoles}
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-subtle">
              <dt className="text-ink-muted">STAR headings found</dt>
              <dd className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                {validationReport.starFormattedRecords} / {validationReport.validRecords}
              </dd>
            </div>
          </dl>

          {hasImported && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() =>
                  handleDownloadJsonl(trainRecords, 'training_data.jsonl', 'train split')
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-line text-[12px] font-semibold text-ink hover:bg-container cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Train JSONL ({trainRecords.length})</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleDownloadJsonl(valRecords, 'validation_data.jsonl', 'validation split')
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-line text-[12px] font-semibold text-ink hover:bg-container cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Val JSONL ({valRecords.length})</span>
              </button>
            </div>
          )}

          {validationReport.errors.length > 0 && (
            <ul className="text-[12px] font-mono text-danger space-y-1 pt-2 border-t border-line max-h-48 overflow-y-auto">
              {validationReport.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <article className="bg-card border border-line rounded-xl p-6">
          <p className="text-[12px] font-semibold text-ink-muted">Total Validated Examples</p>
          <p className="font-headline text-[20px] font-semibold text-ink mt-1 tabular-nums">
            {hasImported
              ? `${records.length} records`
              : serverStats?.available
                ? `${serverStats.total_count} records`
                : 'Awaiting Dataset Import'}
          </p>
          <p className="text-[12px] text-ink-muted mt-1">
            {hasImported
              ? 'Validated in browser from uploaded JSONL'
              : serverStats?.available
                ? 'Loaded from backend /dataset/'
                : `${records.length} schema preview examples only`}
          </p>
        </article>
        <article className="bg-card border border-line rounded-xl p-6">
          <p className="text-[12px] font-semibold text-ink-muted">Train / Validation Split</p>
          <p className="font-mono text-[18px] font-semibold text-ink mt-1 tabular-nums">
            {hasImported
              ? `${trainRecords.length} / ${valRecords.length}`
              : serverStats?.available
                ? `${serverStats.training_count} / ${serverStats.validation_count}`
                : '80% / 20% Target'}
          </p>
          <p className="text-[12px] text-ink-muted mt-1">
            Grouped by normalized user prompt (no leakage)
          </p>
        </article>
        <article className="bg-card border border-line rounded-xl p-6">
          <p className="text-[12px] font-semibold text-ink-muted">Dataset Format</p>
          <p className="font-mono text-[18px] font-semibold text-ink mt-1">ChatML JSONL</p>
          <p className="text-[12px] text-ink-muted mt-1">One JSON object per line</p>
        </article>
        <article className="bg-card border border-line rounded-xl p-6">
          <p className="text-[12px] font-semibold text-ink-muted">Validation Status</p>
          <p
            className={`text-[18px] font-semibold mt-1 ${
              hasImported || serverStats?.available ? 'text-success' : 'text-warning'
            }`}
          >
            {hasImported || serverStats?.available ? 'Validated' : 'Pending Import'}
          </p>
          <p className="text-[12px] text-ink-muted mt-1">TRL SFTTrainer compatible</p>
        </article>
      </section>

      {/* Synthetic Dataset Notice */}
      <section className="p-4 rounded-xl border border-line bg-subtle text-[12px] leading-[19px] text-ink-muted">
        <span className="font-semibold text-ink">Source Notice:</span> The accompanying dataset
        documentation describes synthetic educational examples (not real candidate testimonials)
        meant to teach grounded STAR response structure. Replace or supplement with authentic,
        permissioned interview examples before academic evaluation, and never present synthetic
        scenarios as personal achievements.
      </section>

      {/* Schema & Pipeline */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[18px] font-semibold text-ink">
              JSONL Format Specification
            </h2>
            <span className="text-[12px] font-semibold text-accent">Schema Example</span>
          </div>
          <p className="text-[13px] text-ink-muted">
            Each line in the training and validation JSONL files represents one conversation object:
          </p>
          <pre className="p-4 rounded-lg bg-code-bg text-code-ink font-mono text-[12px] leading-[19px] overflow-x-auto">
            {SCHEMA_EXAMPLE}
          </pre>
        </div>

        <div className="lg:col-span-6 bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
          <h2 className="font-headline text-[18px] font-semibold text-ink">Data Pipeline Stages</h2>
          <dl className="flex flex-col gap-2.5">
            <div className="p-3.5 rounded-lg bg-subtle">
              <dt className="text-[13px] font-semibold text-ink">1. Line-by-Line Parsing &amp; Deduplication</dt>
              <dd className="text-[12px] text-ink-muted mt-0.5">
                Reads one JSON object per line, skips blank lines, flags malformed JSON, and removes
                normalized user/assistant duplicates.
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-subtle">
              <dt className="text-[13px] font-semibold text-ink">2. Schema &amp; STAR Verification</dt>
              <dd className="text-[12px] text-ink-muted mt-0.5">
                Confirms <code className="font-mono">messages[]</code> roles and text content, and
                counts records containing Situation, Task, Action, and Result headings.
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-subtle">
              <dt className="text-[13px] font-semibold text-ink">3. Leakage-Free 80/20 Split</dt>
              <dd className="text-[12px] text-ink-muted mt-0.5">
                Groups records by normalized user prompt before splitting so identical questions
                never appear in both training and validation sets.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Records Explorer */}
      <section className="bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-headline text-[18px] font-semibold text-ink">
            {hasImported ? 'Imported Instruction Records' : 'Schema Preview Examples (Not Training Count)'}
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search examples..."
              className="rounded-lg border border-line bg-canvas px-3.5 py-1.5 text-[13px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            />
            <select
              aria-label="Filter by topic"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="rounded-lg border border-line bg-canvas px-3.5 py-1.5 text-[13px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="All Topics">All Topics</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {filtered.length === 0 ? (
            <p className="text-[13px] text-ink-muted py-6 text-center">
              No records match your search filter.
            </p>
          ) : (
            filtered.slice(0, 30).map((rec) => {
              const userMsg = rec.messages.find((m) => m.role === 'user')?.content ?? '';
              const assistantMsg = rec.messages.find((m) => m.role === 'assistant')?.content ?? '';
              return (
                <article
                  key={rec.id}
                  className="p-4 rounded-lg border border-line bg-canvas flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-brand">
                      Instruction (User) · {rec.topic} · {rec.split}
                    </span>
                    <span className="text-[11px] font-semibold text-ink-muted">
                      {rec.isSample ? 'Schema Preview' : 'Imported'}
                    </span>
                  </div>
                  <p className="text-[15px] font-semibold text-ink">&ldquo;{userMsg}&rdquo;</p>
                  <div className="pt-2.5 border-t border-line">
                    <span className="text-[11px] font-semibold text-accent">
                      Structured Response (Assistant)
                    </span>
                    <p className="text-[13px] leading-[21px] text-ink-muted mt-1">{assistantMsg}</p>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
