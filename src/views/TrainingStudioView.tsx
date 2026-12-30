import {Copy, Download, LineChart, RefreshCw, RotateCcw, Upload} from 'lucide-react';
import {ChangeEvent, useCallback, useEffect, useRef, useState} from 'react';
import {copyToClipboard, EXAMPLE_TRAINING_RUN} from '../data/defaults';
import {
  buildApiEndpoint,
  fetchTrainingMetrics,
  fetchTrainingStatus,
  TrainingStatusApiResponse,
} from '../services/apiClient';
import {AppSettings, TrainingConfig, TrainingLogPoint, TrainingRun} from '../types';

interface TrainingStudioViewProps {
  config: TrainingConfig;
  trainingRun: TrainingRun | null;
  settings: AppSettings;
  onUpdateConfig: (next: TrainingConfig) => void;
  onImportTrainingRun: (run: TrainingRun | null) => void;
  onToast: (msg: string) => void;
}

const WORKFLOW_STEPS = [
  'Load base model',
  'Prepare dataset',
  'Configure LoRA',
  'Train the model',
  'Monitor loss',
  'Save adapter',
  'Evaluate model',
];

function LossChart({points}: {points: TrainingLogPoint[]}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (points.length === 0) return null;

  const width = 680;
  const height = 240;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 34;

  const steps = points.map((p) => p.step);
  const allVals = points.flatMap((p) =>
    [p.loss, p.evalLoss].filter((v): v is number => typeof v === 'number')
  );
  const minStep = Math.min(...steps);
  const maxStep = Math.max(...steps, minStep + 1);
  const minLoss = Math.max(0, Math.floor((Math.min(...allVals) - 0.1) * 10) / 10);
  const maxLoss = Math.ceil((Math.max(...allVals) + 0.1) * 10) / 10;

  const xScale = (s: number) =>
    padL + ((s - minStep) / (maxStep - minStep)) * (width - padL - padR);
  const yScale = (v: number) =>
    height - padB - ((v - minLoss) / Math.max(0.01, maxLoss - minLoss)) * (height - padT - padB);

  const trainPts = points.filter((p) => typeof p.loss === 'number');
  const evalPts = points.filter((p) => typeof p.evalLoss === 'number');

  const trainPath = trainPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.step).toFixed(1)} ${yScale(p.loss!).toFixed(1)}`)
    .join(' ');
  const evalPath = evalPts
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xScale(p.step).toFixed(1)} ${yScale(p.evalLoss!).toFixed(1)}`
    )
    .join(' ');

  const yTicks = 4;
  const hovered = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[460px] relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block">
          {Array.from({length: yTicks + 1}).map((_, i) => {
            const val = minLoss + ((maxLoss - minLoss) * i) / yTicks;
            const y = yScale(val);
            return (
              <g key={i}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  stroke="var(--color-line)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="var(--color-ink-muted)"
                  className="font-mono"
                >
                  {val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {points
            .filter((_, i) => i === 0 || i === Math.floor(points.length / 2) || i === points.length - 1)
            .map((p) => (
              <text
                key={p.step}
                x={xScale(p.step)}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fill="var(--color-ink-muted)"
                className="font-mono"
              >
                step {p.step}
              </text>
            ))}

          {trainPath && (
            <path
              d={trainPath}
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {evalPath && (
            <path
              d={evalPath}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {points.map((p, idx) => (
            <g key={p.step}>
              {typeof p.loss === 'number' && (
                <circle
                  cx={xScale(p.step)}
                  cy={yScale(p.loss)}
                  r={hoverIdx === idx ? 5 : 3}
                  fill="var(--color-brand)"
                />
              )}
              {typeof p.evalLoss === 'number' && (
                <circle
                  cx={xScale(p.step)}
                  cy={yScale(p.evalLoss)}
                  r={hoverIdx === idx ? 5 : 3}
                  fill="var(--color-accent)"
                />
              )}
              <rect
                x={xScale(p.step) - 16}
                y={padT}
                width={32}
                height={height - padT - padB}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          ))}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-2 text-[12px]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <span className="w-3 h-0.5 bg-brand inline-block" />
              Train Loss
            </span>
            {evalPts.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span className="w-3 h-0.5 bg-accent inline-block border-t border-dashed border-accent" />
                Validation Loss
              </span>
            )}
          </div>
          {hovered && (
            <span className="font-mono text-[11px] text-ink-muted tabular-nums">
              step {hovered.step} · epoch {hovered.epoch.toFixed(2)}
              {typeof hovered.loss === 'number' ? ` · loss ${hovered.loss.toFixed(3)}` : ''}
              {typeof hovered.evalLoss === 'number'
                ? ` · eval ${hovered.evalLoss.toFixed(3)}`
                : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function TrainingStudioView({
  config,
  trainingRun,
  settings,
  onUpdateConfig,
  onImportTrainingRun,
  onToast,
}: TrainingStudioViewProps) {
  const [importError, setImportError] = useState<string | null>(null);
  const [downloadingNotebook, setDownloadingNotebook] = useState(false);
  const [backendStatus, setBackendStatus] = useState<TrainingStatusApiResponse | null>(null);
  const [backendLoading, setBackendLoading] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const notebookDownloadUrl = buildApiEndpoint(settings, '/notebook/download');

  const handleDownloadNotebook = async () => {
    setDownloadingNotebook(true);
    setImportError(null);
    try {
      const res = await fetch(notebookDownloadUrl, {method: 'GET'});
      if (!res.ok) {
        throw new Error(`Notebook download failed (HTTP ${res.status}).`);
      }
      const raw = await res.blob();
      const nbBlob = new Blob([raw], {type: 'application/x-ipynb+json'});
      const objectUrl = URL.createObjectURL(nbBlob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'STAR_Tune_AI_LoRA_Training.ipynb';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      onToast('Downloaded STAR_Tune_AI_LoRA_Training.ipynb');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Unable to download the Colab notebook.'
      );
    } finally {
      setDownloadingNotebook(false);
    }
  };

  const syncFromBackend = useCallback(async () => {
    setBackendLoading(true);
    setBackendError(null);
    try {
      const [status, metrics] = await Promise.all([
        fetchTrainingStatus(settings),
        fetchTrainingMetrics(settings),
      ]);
      setBackendStatus(status);
      if (metrics.available && metrics.points.length > 0) {
        const mappedPoints: TrainingLogPoint[] = metrics.points.map((p) => ({
          step: p.step,
          epoch: p.epoch,
          loss: typeof p.loss === 'number' ? p.loss : undefined,
          evalLoss: typeof p.eval_loss === 'number' ? p.eval_loss : undefined,
          learningRate: typeof p.learning_rate === 'number' ? p.learning_rate : undefined,
        }));
        const lastTrain =
          status.final_train_loss ??
          [...mappedPoints].reverse().find((p) => typeof p.loss === 'number')?.loss ??
          null;
        const lastEval =
          status.final_eval_loss ??
          [...mappedPoints].reverse().find((p) => typeof p.evalLoss === 'number')?.evalLoss ??
          null;
        onImportTrainingRun({
          sourceName: metrics.source_file || './adapter/trainer_state.json',
          isExample: false,
          completedEpochs: status.completed_epochs ?? config.epochs,
          totalEpochs: config.epochs,
          finalTrainLoss: lastTrain,
          finalEvalLoss: lastEval,
          durationLabel: 'Loaded from backend',
          points: mappedPoints,
          importedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      setBackendError(
        err instanceof Error ? err.message : 'Unable to reach training status endpoint.'
      );
    } finally {
      setBackendLoading(false);
    }
  }, [config.epochs, onImportTrainingRun, settings]);

  useEffect(() => {
    void syncFromBackend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.customFastApiUrl, settings.groqTransport]);

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const json = JSON.parse(await file.text()) as {
        epoch?: number;
        num_train_epochs?: number;
        log_history?: Array<{
          step?: number;
          epoch?: number;
          loss?: number;
          eval_loss?: number;
          learning_rate?: number;
        }>;
      };
      if (!Array.isArray(json.log_history) || json.log_history.length === 0) {
        throw new Error('JSON file does not contain a non-empty log_history array.');
      }

      const byStep = new Map<number, TrainingLogPoint>();
      json.log_history.forEach((row) => {
        if (typeof row.step !== 'number') return;
        const prev = byStep.get(row.step) ?? {step: row.step, epoch: row.epoch ?? 0};
        byStep.set(row.step, {
          step: row.step,
          epoch: row.epoch ?? prev.epoch,
          loss: typeof row.loss === 'number' ? row.loss : prev.loss,
          evalLoss: typeof row.eval_loss === 'number' ? row.eval_loss : prev.evalLoss,
          learningRate:
            typeof row.learning_rate === 'number' ? row.learning_rate : prev.learningRate,
        });
      });

      const points = Array.from(byStep.values()).sort((a, b) => a.step - b.step);
      const lastTrain = [...points].reverse().find((p) => typeof p.loss === 'number')?.loss ?? null;
      const lastEval =
        [...points].reverse().find((p) => typeof p.evalLoss === 'number')?.evalLoss ?? null;

      onImportTrainingRun({
        sourceName: file.name,
        isExample: false,
        completedEpochs: Math.round((json.epoch ?? config.epochs) * 10) / 10,
        totalEpochs: json.num_train_epochs ?? config.epochs,
        finalTrainLoss: lastTrain,
        finalEvalLoss: lastEval,
        durationLabel: 'Recorded in Colab',
        points,
        importedAt: new Date().toISOString(),
      });
      onToast(`Imported ${file.name}`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid trainer_state.json format.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyConfigSnippet = async () => {
    const snippet = `from peft import LoraConfig
from trl import SFTConfig

lora_config = LoraConfig(
    r=${config.loraRank},
    lora_alpha=${config.loraAlpha},
    lora_dropout=${config.loraDropout},
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    task_type="CAUSAL_LM",
)

sft_config = SFTConfig(
    learning_rate=${config.learningRate},
    num_train_epochs=${config.epochs},
    gradient_accumulation_steps=${config.gradientAccumulation},
    max_length=${config.maxSeqLength},
    output_dir="./adapter",
)`;
    const ok = await copyToClipboard(snippet);
    onToast(ok ? 'Copied Colab LoRA config snippet' : 'Could not access clipboard');
  };

  const adapterReady = Boolean(backendStatus?.adapter_available);
  const trainingDone = Boolean(backendStatus?.training_completed);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
            Fine-Tuning Studio
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            LoRA fine-tuning workflow executed on Google Colab, with real training evidence synced
            from <code className="font-mono text-[12px]">./adapter</code> or imported manually.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleDownloadNotebook()}
            disabled={downloadingNotebook}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-on-brand text-[13px] font-semibold hover:bg-brand-container transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>
              {downloadingNotebook ? 'Downloading...' : 'Download Colab Notebook'}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImport}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-semibold hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Import trainer_state.json</span>
          </button>
          <button
            type="button"
            onClick={handleCopyConfigSnippet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-card text-ink text-[13px] font-semibold hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
            <span>Copy Config</span>
          </button>
        </div>
      </div>

      {/* Live Backend Training Status Banner */}
      <section className="bg-card border border-line rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] font-semibold text-ink">Backend Adapter &amp; Training Status</h2>
            <span
              className={`text-[12px] font-semibold ${
                backendLoading
                  ? 'text-ink-muted'
                  : trainingDone && adapterReady
                    ? 'text-success'
                    : 'text-warning'
              }`}
            >
              {backendLoading
                ? 'Checking backend...'
                : trainingDone && adapterReady
                  ? 'Training completed · Adapter found'
                  : adapterReady
                    ? 'Adapter files present · Awaiting metrics'
                    : 'Training not completed yet'}
            </span>
          </div>
          <p className="text-[12px] text-ink-muted">
            {backendError
              ? backendError
              : backendStatus?.message ||
                'Run STAR_Tune_AI_LoRA_Training.ipynb on a Google Colab T4 GPU, then unzip the adapter into backend/adapter/.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void syncFromBackend()}
          disabled={backendLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-canvas text-[12px] font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${backendLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </section>

      {importError && (
        <div role="alert" className="p-3.5 rounded-lg bg-danger-container text-on-danger-container text-[13px]">
          {importError}
        </div>
      )}

      {/* 7-Step Workflow */}
      <section className="bg-card border border-line rounded-xl p-6">
        <h2 className="font-headline text-[18px] font-semibold text-ink mb-4">
          LoRA Fine-Tuning Workflow
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {WORKFLOW_STEPS.map((label, idx) => (
            <div key={label} className="p-3 rounded-lg bg-subtle border border-line">
              <span className="font-mono text-[12px] font-semibold text-brand tabular-nums">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <p className="text-[12px] font-semibold text-ink mt-1 leading-snug">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Editable Hyperparameters */}
        <section className="lg:col-span-5 bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-[18px] font-semibold text-ink">
              Training Configuration
            </h2>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Planned Colab LoRA hyperparameters matching <code className="font-mono">STAR_Tune_AI_LoRA_Training.ipynb</code>.
            </p>
          </div>
          <div className="divide-y divide-line">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label className="text-[13px] font-semibold text-ink-muted">Base Model</label>
              <span className="font-mono text-[13px] text-ink">
                {backendStatus?.planned_config.base_model || config.baseModel}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label htmlFor="cfg-r" className="text-[13px] font-semibold text-ink-muted">
                LoRA Rank (r)
              </label>
              <input
                id="cfg-r"
                type="number"
                min={2}
                max={64}
                value={config.loraRank}
                onChange={(e) =>
                  onUpdateConfig({...config, loraRank: Math.max(2, Number(e.target.value) || 8)})
                }
                className="w-24 text-right rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[13px] text-ink tabular-nums"
              />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label htmlFor="cfg-alpha" className="text-[13px] font-semibold text-ink-muted">
                LoRA Alpha
              </label>
              <input
                id="cfg-alpha"
                type="number"
                min={4}
                max={128}
                value={config.loraAlpha}
                onChange={(e) =>
                  onUpdateConfig({...config, loraAlpha: Math.max(4, Number(e.target.value) || 16)})
                }
                className="w-24 text-right rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[13px] text-ink tabular-nums"
              />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label htmlFor="cfg-dropout" className="text-[13px] font-semibold text-ink-muted">
                LoRA Dropout
              </label>
              <input
                id="cfg-dropout"
                type="number"
                step={0.01}
                min={0}
                max={0.5}
                value={config.loraDropout}
                onChange={(e) =>
                  onUpdateConfig({...config, loraDropout: Number(e.target.value) || 0})
                }
                className="w-24 text-right rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[13px] text-ink tabular-nums"
              />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label htmlFor="cfg-lr" className="text-[13px] font-semibold text-ink-muted">
                Learning Rate
              </label>
              <input
                id="cfg-lr"
                type="number"
                step={0.00005}
                min={0.00001}
                max={0.01}
                value={config.learningRate}
                onChange={(e) =>
                  onUpdateConfig({...config, learningRate: Number(e.target.value) || 0.0002})
                }
                className="w-28 text-right rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[13px] text-ink tabular-nums"
              />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label htmlFor="cfg-epochs" className="text-[13px] font-semibold text-ink-muted">
                Epochs
              </label>
              <input
                id="cfg-epochs"
                type="number"
                min={1}
                max={20}
                value={config.epochs}
                onChange={(e) =>
                  onUpdateConfig({...config, epochs: Math.max(1, Number(e.target.value) || 3)})
                }
                className="w-24 text-right rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[13px] text-ink tabular-nums"
              />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-ink-muted">Batch Size</span>
              <span className="font-mono text-[13px] text-ink">{config.batchSize}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label htmlFor="cfg-ga" className="text-[13px] font-semibold text-ink-muted">
                Gradient Accumulation
              </label>
              <input
                id="cfg-ga"
                type="number"
                min={1}
                max={64}
                value={config.gradientAccumulation}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    gradientAccumulation: Math.max(1, Number(e.target.value) || 8),
                  })
                }
                className="w-24 text-right rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[13px] text-ink tabular-nums"
              />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <label htmlFor="cfg-seq" className="text-[13px] font-semibold text-ink-muted">
                Max Sequence Length
              </label>
              <input
                id="cfg-seq"
                type="number"
                step={128}
                min={256}
                max={4096}
                value={config.maxSeqLength}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    maxSeqLength: Math.max(256, Number(e.target.value) || 1024),
                  })
                }
                className="w-24 text-right rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[13px] text-ink tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Evidence & Loss Chart */}
        <section className="lg:col-span-7 bg-card border border-line rounded-xl p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[18px] font-semibold text-ink">
                Training Evidence &amp; Loss Curve
              </h2>
              <p className="text-[12px] text-ink-muted mt-0.5">
                {trainingRun
                  ? `Showing: ${trainingRun.sourceName}`
                  : 'Displays only genuine recorded values from backend ./adapter or imported trainer_state.json.'}
              </p>
            </div>
            {trainingRun ? (
              <button
                type="button"
                onClick={() => onImportTrainingRun(null)}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-muted hover:text-ink cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Log</span>
              </button>
            ) : (
              <span className="text-[12px] font-semibold text-warning">Training not completed</span>
            )}
          </div>

          {trainingRun ? (
            <div className="p-4 rounded-xl border border-line bg-canvas">
              <LossChart points={trainingRun.points} />
            </div>
          ) : (
            <div className="border border-dashed border-line rounded-xl bg-canvas p-8 flex flex-col items-center justify-center text-center min-h-[240px] gap-3">
              <LineChart className="w-8 h-8 text-ink-muted" aria-hidden="true" />
              <p className="text-[16px] font-semibold text-ink">
                Awaiting Colab Training Loss History
              </p>
              <p className="text-[13px] text-ink-muted max-w-md">
                No fabricated loss curves are displayed by default. Download{' '}
                <code className="font-mono text-[12px]">STAR_Tune_AI_LoRA_Training.ipynb</code>,
                run it on Google Colab, then import{' '}
                <code className="font-mono text-[12px]">trainer_state.json</code> (or unzip into{' '}
                <code className="font-mono text-[12px]">backend/adapter/</code>).
              </p>
              <button
                type="button"
                onClick={() => onImportTrainingRun(EXAMPLE_TRAINING_RUN)}
                className="mt-1 px-4 py-2 rounded-lg border border-line bg-card text-[13px] font-semibold text-brand hover:bg-subtle transition-colors cursor-pointer"
              >
                Preview Example Chart Layout
              </button>
            </div>
          )}

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-subtle">
              <dt className="text-[11px] font-semibold text-ink-muted">Epoch Progress</dt>
              <dd className="font-mono text-[13px] font-medium text-ink mt-1 tabular-nums">
                {trainingRun
                  ? `${trainingRun.completedEpochs} / ${trainingRun.totalEpochs}`
                  : `0 / ${config.epochs}`}
              </dd>
            </div>
            <div className="p-3 rounded-lg bg-subtle">
              <dt className="text-[11px] font-semibold text-ink-muted">Final Train Loss</dt>
              <dd className="font-mono text-[13px] font-medium text-ink mt-1 tabular-nums">
                {trainingRun && trainingRun.finalTrainLoss !== null
                  ? trainingRun.finalTrainLoss.toFixed(3)
                  : 'Not recorded'}
              </dd>
            </div>
            <div className="p-3 rounded-lg bg-subtle">
              <dt className="text-[11px] font-semibold text-ink-muted">Validation Loss</dt>
              <dd className="font-mono text-[13px] font-medium text-ink mt-1 tabular-nums">
                {trainingRun && trainingRun.finalEvalLoss !== null
                  ? trainingRun.finalEvalLoss.toFixed(3)
                  : 'Not recorded'}
              </dd>
            </div>
            <div className="p-3 rounded-lg bg-subtle">
              <dt className="text-[11px] font-semibold text-ink-muted">Duration</dt>
              <dd className="font-mono text-[13px] font-medium text-ink mt-1">
                {trainingRun ? trainingRun.durationLabel : 'Not recorded'}
              </dd>
            </div>
          </dl>

          <div className="p-4 rounded-lg bg-subtle border border-line flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-ink">Adapter Information &amp; Status</p>
              <span
                className={`text-[12px] font-semibold ${
                  adapterReady
                    ? 'text-success'
                    : trainingRun && !trainingRun.isExample
                      ? 'text-success'
                      : 'text-warning'
                }`}
              >
                {adapterReady
                  ? 'Adapter Ready on Backend'
                  : trainingRun
                    ? trainingRun.isExample
                      ? 'Example Preview Only'
                      : 'Log Imported — Verify Weights'
                    : 'Adapter Not Trained Yet'}
              </span>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div>
                <dt className="text-ink-muted">Adapter Name</dt>
                <dd className="font-mono text-ink mt-0.5">
                  {backendStatus?.adapter_name || 'star-tune-qwen2.5-1.5b-lora'}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Base Model</dt>
                <dd className="font-mono text-ink mt-0.5">
                  {backendStatus?.planned_config.base_model || config.baseModel}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-ink-muted">Target Adapter Path</dt>
                <dd className="font-mono text-ink mt-0.5 break-all">
                  {backendStatus?.adapter_path || './adapter'}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}
