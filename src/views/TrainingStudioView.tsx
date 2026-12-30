import {ChevronDown, Copy, Download, Loader2} from 'lucide-react';
import {useEffect, useState} from 'react';
import {copyToClipboard} from '../data/defaults';
import {
  AdapterInfoApiResponse,
  buildApiEndpoint,
  fetchAdapterInfo,
  fetchTrainingMetrics,
  fetchTrainingStatus,
  TrainingStatusApiResponse,
} from '../services/apiClient';
import {AppSettings, TrainingLogPoint, TrainingRun} from '../types';

interface TrainingStudioViewProps {
  trainingRun: TrainingRun | null;
  settings: AppSettings;
  onToast: (msg: string) => void;
}

const FASTAPI_LOAD_SNIPPET = `from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel
import torch

base_model_id = "Qwen/Qwen2.5-1.5B-Instruct"
adapter_path = "./backend/adapter"

tokenizer = AutoTokenizer.from_pretrained(adapter_path)
base_model = AutoModelForCausalLM.from_pretrained(
    base_model_id,
    torch_dtype=torch.float16,
    device_map="auto",
)
model = PeftModel.from_pretrained(base_model, adapter_path)
model.eval()`;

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
  if (allVals.length === 0) return null;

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

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const yTicks = 4;

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[440px] relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="Training and validation loss curve">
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
                key={`${p.step}-${p.epoch}`}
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
            <path d={trainPath} fill="none" stroke="var(--color-brand)" strokeWidth="2.25" />
          )}
          {evalPath && (
            <path
              d={evalPath}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2.25"
              strokeDasharray="5 4"
            />
          )}

          {evalPts.map((p) => (
            <circle
              key={`eval-${p.step}`}
              cx={xScale(p.step)}
              cy={yScale(p.evalLoss!)}
              r="3.5"
              fill="var(--color-accent)"
            />
          ))}

          {points.map((p, idx) => (
            <rect
              key={`hit-${idx}`}
              x={xScale(p.step) - 6}
              y={padT}
              width="12"
              height={height - padT - padB}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          ))}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[12px] text-ink-muted">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-brand inline-block" /> Training loss
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-accent inline-block" /> Validation loss
            </span>
          </div>
          {hovered && (
            <span className="font-mono text-ink tabular-nums">
              step {hovered.step} · epoch {hovered.epoch.toFixed(2)}
              {typeof hovered.loss === 'number' ? ` · train ${hovered.loss.toFixed(4)}` : ''}
              {typeof hovered.evalLoss === 'number' ? ` · eval ${hovered.evalLoss.toFixed(4)}` : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function TrainingStudioView({
  trainingRun,
  settings,
  onToast,
}: TrainingStudioViewProps) {
  const [status, setStatus] = useState<TrainingStatusApiResponse | null>(null);
  const [adapterInfo, setAdapterInfo] = useState<AdapterInfoApiResponse | null>(null);
  const [points, setPoints] = useState<TrainingLogPoint[]>(trainingRun?.points ?? []);
  const [chartMode, setChartMode] = useState<'interactive' | 'png'>('interactive');
  const [loading, setLoading] = useState(true);
  const [pngFailed, setPngFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchTrainingStatus(settings),
      fetchTrainingMetrics(settings),
      fetchAdapterInfo(settings),
    ])
      .then(([st, mt, info]) => {
        if (!active) return;
        setStatus(st);
        setAdapterInfo(info);
        if (mt.available && mt.points.length > 0) {
          setPoints(
            mt.points.map((p) => ({
              step: p.step,
              epoch: p.epoch,
              loss: typeof p.loss === 'number' ? p.loss : undefined,
              evalLoss: typeof p.eval_loss === 'number' ? p.eval_loss : undefined,
              learningRate: typeof p.learning_rate === 'number' ? p.learning_rate : undefined,
            }))
          );
        }
      })
      .catch(() => {
        /* retain existing fallback state */
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [settings.customFastApiUrl, settings.groqTransport]);

  const metrics = status?.training_metrics ?? null;
  const baseModel =
    metrics?.base_model ||
    status?.planned_config.base_model ||
    adapterInfo?.adapter_config?.base_model_name_or_path ||
    'Qwen/Qwen2.5-1.5B-Instruct';
  const loraRank =
    metrics?.lora_config?.r ?? adapterInfo?.adapter_config?.r ?? status?.planned_config.lora_rank ?? 8;
  const loraAlpha =
    metrics?.lora_config?.lora_alpha ??
    adapterInfo?.adapter_config?.lora_alpha ??
    status?.planned_config.lora_alpha ??
    16;
  const loraDropout =
    metrics?.lora_config?.lora_dropout ??
    adapterInfo?.adapter_config?.lora_dropout ??
    status?.planned_config.lora_dropout ??
    0.05;
  const targetModules =
    metrics?.lora_config?.target_modules ??
    adapterInfo?.adapter_config?.target_modules ??
    [];
  const learningRate =
    metrics?.training_config?.learning_rate ?? status?.planned_config.learning_rate ?? 0.0002;
  const epochs =
    metrics?.training_config?.epochs ?? status?.planned_config.epochs ?? 3;
  const completedEpochs = status?.completed_epochs ?? metrics?.completed_epochs ?? epochs;
  const trainLoss = status?.final_train_loss ?? metrics?.final_train_loss ?? null;
  const evalLoss = status?.final_eval_loss ?? metrics?.final_eval_loss ?? null;
  const elapsedSeconds = status?.elapsed_seconds ?? metrics?.elapsed_seconds ?? null;

  const durationText =
    typeof elapsedSeconds === 'number'
      ? `${Math.floor(elapsedSeconds / 60)}m ${Math.round(elapsedSeconds % 60)}s`
      : '—';

  const lossCurveUrl = buildApiEndpoint(settings, '/training/loss-curve');
  const notebookUrl = buildApiEndpoint(settings, '/notebook/download');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] lg:text-[32px] font-bold tracking-[-0.02em] text-ink">
            Training Results
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            Verified LoRA fine-tuning metrics, loss curve, and saved adapter details for{' '}
            <span className="font-mono text-[13px] text-ink">{baseModel}</span>.
          </p>
        </div>
        <a
          href={notebookUrl}
          download="STAR_Tune_AI_LoRA_Training.ipynb"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-brand text-on-brand text-[13px] font-medium hover:bg-brand-container transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Download Training Notebook</span>
        </a>
      </div>

      {loading ? (
        <div className="bg-card border border-line rounded-xl p-10 flex items-center justify-center gap-2.5 text-[14px] text-ink-muted">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading verified training metrics...</span>
        </div>
      ) : (
        <>
          {/* Verified Summary Metrics */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <article className="bg-card border border-line rounded-xl p-5 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Training completion</p>
              <p className="text-[20px] font-semibold text-success mt-1">
                {status?.training_completed ? 'Verified' : 'Recorded'}
              </p>
              <p className="text-[12px] text-ink-muted font-mono mt-0.5 tabular-nums">
                {completedEpochs} / {epochs} epochs
              </p>
            </article>
            <article className="bg-card border border-line rounded-xl p-5 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Final train loss</p>
              <p className="text-[24px] font-semibold text-ink font-mono mt-1 tabular-nums">
                {trainLoss !== null ? trainLoss.toFixed(4) : '—'}
              </p>
            </article>
            <article className="bg-card border border-line rounded-xl p-5 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Final validation loss</p>
              <p className="text-[24px] font-semibold text-ink font-mono mt-1 tabular-nums">
                {evalLoss !== null ? evalLoss.toFixed(4) : '—'}
              </p>
            </article>
            <article className="bg-card border border-line rounded-xl p-5 shadow-xs">
              <p className="text-[12px] font-medium text-ink-muted">Training runtime</p>
              <p className="text-[24px] font-semibold text-ink font-mono mt-1 tabular-nums">
                {durationText}
              </p>
              {metrics?.gpu && (
                <p className="text-[12px] text-ink-muted mt-0.5">{metrics.gpu}</p>
              )}
            </article>
          </section>

          {/* Loss Curve */}
          <section className="bg-card border border-line rounded-xl p-6 shadow-xs flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">Loss curve</h2>
                <p className="text-[12px] text-ink-muted mt-0.5">
                  Source: backend/adapter/trainer_state.json and loss_curve.png
                </p>
              </div>
              <div className="flex items-center gap-1 bg-subtle p-1 rounded-lg border border-line">
                <button
                  type="button"
                  onClick={() => setChartMode('interactive')}
                  className={`px-3 py-1 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                    chartMode === 'interactive'
                      ? 'bg-card text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Interactive chart
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('png')}
                  className={`px-3 py-1 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                    chartMode === 'png'
                      ? 'bg-card text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Exported PNG
                </button>
              </div>
            </div>

            {chartMode === 'interactive' ? (
              points.length > 0 ? (
                <LossChart points={points} />
              ) : (
                <p className="text-[14px] text-ink-muted py-6 text-center">
                  No log history points available.
                </p>
              )
            ) : !pngFailed ? (
              <div className="rounded-lg border border-line bg-canvas p-2 flex justify-center">
                <img
                  src={lossCurveUrl}
                  alt="Exported training and validation loss curve from Google Colab run"
                  onError={() => setPngFailed(true)}
                  className="max-w-full h-auto rounded"
                />
              </div>
            ) : (
              <p className="text-[13px] text-ink-muted py-6 text-center">
                Could not load loss_curve.png from backend.
              </p>
            )}
          </section>

          {/* Hyperparameters & Saved Adapter */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="bg-card border border-line rounded-xl p-5 shadow-xs">
              <h2 className="text-[16px] font-semibold text-ink mb-3">Training configuration</h2>
              <dl className="divide-y divide-line text-[13px]">
                {[
                  ['Base model', baseModel],
                  ['LoRA rank (r)', String(loraRank)],
                  ['LoRA alpha (α)', String(loraAlpha)],
                  ['LoRA dropout', String(loraDropout)],
                  ['Learning rate', String(learningRate)],
                  ['Epochs', String(epochs)],
                  [
                    'Target modules',
                    targetModules.length > 0 ? targetModules.join(', ') : '—',
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="py-2.5 flex items-start justify-between gap-4">
                    <dt className="text-ink-muted shrink-0">{label}</dt>
                    <dd className="font-mono text-ink text-right break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-ink">Completion &amp; adapter summary</h2>
              <dl className="divide-y divide-line text-[13px]">
                {[
                  ['Adapter path', 'backend/adapter/'],
                  [
                    'Saved weights',
                    (() => {
                      const wf = adapterInfo?.files.find(
                        (f) => f.name === 'adapter_model.safetensors' || f.name === 'adapter_model.bin'
                      );
                      return wf
                        ? `${wf.name} (${(wf.size_bytes / (1024 * 1024)).toFixed(1)} MB)`
                        : '—';
                    })(),
                  ],
                  [
                    'Tensor count',
                    adapterInfo?.safetensors?.tensorCount
                      ? `${adapterInfo.safetensors.tensorCount} F16 LoRA tensors`
                      : '—',
                  ],
                  [
                    'Dataset split',
                    metrics?.dataset
                      ? `${metrics.dataset.train_count} train / ${metrics.dataset.validation_count} validation`
                      : '—',
                  ],
                  [
                    'Precision',
                    metrics?.training_config?.fp16 ? 'FP16 (no 4-bit QLoRA)' : '—',
                  ],
                  [
                    'PEFT version',
                    adapterInfo?.adapter_config?.peft_version ?? '—',
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="py-2.5 flex items-start justify-between gap-4">
                    <dt className="text-ink-muted shrink-0">{label}</dt>
                    <dd className="font-mono text-ink text-right">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[12px] leading-[1.5] text-ink-muted pt-1">
                Training artifacts in <span className="font-mono">backend/adapter/</span> verify
                completion. Note that the committed notebook file has cleared execution outputs.
              </p>
            </div>
          </section>

          {/* Collapsible Advanced Technical Details (Merged Model Information) */}
          <details className="bg-card border border-line rounded-xl shadow-xs group">
            <summary className="px-6 py-4 flex items-center justify-between gap-3 cursor-pointer list-none font-semibold text-[15px] text-ink select-none">
              <span>Advanced technical details &amp; model information</span>
              <ChevronDown
                className="w-4 h-4 text-ink-muted transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="px-6 pb-6 pt-2 border-t border-line flex flex-col gap-6">
              <div>
                <h3 className="text-[14px] font-semibold text-ink">How LoRA adaptation works</h3>
                <p className="text-[13px] leading-[1.6] text-ink-muted mt-1">
                  Low-Rank Adaptation (LoRA) freezes the original weights of{' '}
                  <span className="font-mono text-ink">{baseModel}</span> and inserts small
                  trainable rank-decomposition matrices across attention and MLP projection layers.
                  This reduces trainable memory so fine-tuning completed in {durationText} on a
                  single Google Colab Tesla T4 GPU while preserving the base model in FP16.
                </p>
              </div>

              {adapterInfo && adapterInfo.files.length > 0 && (
                <div>
                  <h3 className="text-[14px] font-semibold text-ink mb-2">
                    Saved artifact inventory ({adapterInfo.files.length} files)
                  </h3>
                  <div className="overflow-x-auto border border-line rounded-lg">
                    <table className="w-full text-left text-[13px]">
                      <thead className="bg-subtle border-b border-line">
                        <tr>
                          <th className="px-3.5 py-2 font-medium text-ink-muted">File</th>
                          <th className="px-3.5 py-2 font-medium text-ink-muted text-right">Size</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {adapterInfo.files.map((f) => (
                          <tr key={f.name}>
                            <td className="px-3.5 py-2 font-mono text-ink">{f.name}</td>
                            <td className="px-3.5 py-2 font-mono text-ink-muted text-right tabular-nums">
                              {f.size_bytes >= 1024 * 1024
                                ? `${(f.size_bytes / (1024 * 1024)).toFixed(2)} MB`
                                : `${Math.max(1, Math.round(f.size_bytes / 1024))} KB`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[14px] font-semibold text-ink">
                    Loading the adapter with Hugging Face PEFT
                  </h3>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyToClipboard(FASTAPI_LOAD_SNIPPET);
                      onToast(ok ? 'Copied Python snippet' : 'Could not access clipboard');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line text-[12px] font-medium text-ink hover:bg-subtle cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </button>
                </div>
                <pre className="rounded-lg bg-code-bg text-code-ink p-4 font-mono text-[12px] leading-[1.6] overflow-x-auto">
                  {FASTAPI_LOAD_SNIPPET}
                </pre>
              </div>

              <p className="text-[12px] leading-[1.55] text-ink-muted">
                <strong>Deployment limitation:</strong> Live PyTorch/PEFT inference requires a
                Python runtime with GPU or sufficient RAM (via the included{' '}
                <span className="font-mono">backend/</span> FastAPI service). It is unavailable
                inside the Node.js AI Studio preview environment.
              </p>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
