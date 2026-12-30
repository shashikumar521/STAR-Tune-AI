import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_TIMEOUT_MS = 35_000;
const GROQ_VERIFY_TTL_MS = 60_000;
const GROQ_MAX_TOKENS = Math.max(512, Number(process.env.GROQ_MAX_TOKENS) || 1536);

const PLACEHOLDER_KEYS = new Set(['', 'your_groq_api_key', 'my_groq_api_key', 'replace_me']);
const PLACEHOLDER_MODELS = new Set([
  '',
  'your_supported_groq_model',
  'my_groq_model',
  'replace_me',
]);

app.use(express.json({limit: '1mb'}));

interface GroqVerificationState {
  checkedAt: number;
  connected: boolean;
  available: boolean;
  modelFound: boolean;
  error: string | null;
  keySignature: string;
}

let groqVerifyCache: GroqVerificationState | null = null;

function getGroqConfig() {
  const apiKey = (process.env.GROQ_API_KEY ?? '').trim();
  const model = (process.env.GROQ_MODEL ?? '').trim();
  const keyConfigured = !PLACEHOLDER_KEYS.has(apiKey.toLowerCase());
  const modelConfigured = !PLACEHOLDER_MODELS.has(model.toLowerCase());
  return {
    apiKey,
    model,
    keyConfigured,
    modelConfigured,
    configured: keyConfigured && modelConfigured,
    signature: `${keyConfigured ? apiKey.length : 0}:${model}`,
  };
}

async function verifyGroqConnection(force = false): Promise<GroqVerificationState> {
  const groq = getGroqConfig();
  if (!groq.keyConfigured) {
    return {
      checkedAt: Date.now(),
      connected: false,
      available: false,
      modelFound: false,
      error: 'GROQ_API_KEY is not configured on the server.',
      keySignature: groq.signature,
    };
  }
  if (!groq.modelConfigured) {
    return {
      checkedAt: Date.now(),
      connected: false,
      available: false,
      modelFound: false,
      error: 'GROQ_MODEL is not configured on the server.',
      keySignature: groq.signature,
    };
  }

  if (
    !force &&
    groqVerifyCache &&
    groqVerifyCache.keySignature === groq.signature &&
    Date.now() - groqVerifyCache.checkedAt < GROQ_VERIFY_TTL_MS
  ) {
    return groqVerifyCache;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(GROQ_MODELS_URL, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${groq.apiKey}`,
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      let errorMsg = `Groq API returned HTTP ${res.status} during connection check.`;
      if (res.status === 401 || res.status === 403) {
        errorMsg = 'Groq API key was rejected (401). Verify GROQ_API_KEY on the server.';
      } else if (res.status === 429) {
        errorMsg = 'Groq API rate limit reached (429) during connection check.';
      }
      groqVerifyCache = {
        checkedAt: Date.now(),
        connected: false,
        available: false,
        modelFound: false,
        error: errorMsg,
        keySignature: groq.signature,
      };
      return groqVerifyCache;
    }

    const payload = (await res.json()) as {data?: Array<{id?: string}>};
    const modelIds = (payload.data ?? []).map((m) => m.id).filter(Boolean) as string[];
    const modelFound = modelIds.length === 0 ? true : modelIds.includes(groq.model);

    groqVerifyCache = {
      checkedAt: Date.now(),
      connected: true,
      available: modelFound,
      modelFound,
      error: modelFound
        ? null
        : `Connected to Groq API, but configured GROQ_MODEL ('${groq.model}') was not found in available models.`,
      keySignature: groq.signature,
    };
    return groqVerifyCache;
  } catch (err) {
    const errorMsg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Connection test to Groq API timed out.'
        : 'Network error while reaching the official Groq API.';
    groqVerifyCache = {
      checkedAt: Date.now(),
      connected: false,
      available: false,
      modelFound: false,
      error: errorMsg,
      keySignature: groq.signature,
    };
    return groqVerifyCache;
  } finally {
    clearTimeout(timeout);
  }
}

function inspectSafetensorsHeader(filePath: string): {
  valid: boolean;
  tensorCount: number;
  dtypes: string[];
  format: string | null;
} | null {
  if (!fs.existsSync(filePath)) return null;
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const lenBuf = Buffer.alloc(8);
    if (fs.readSync(fd, lenBuf, 0, 8, 0) !== 8) return null;
    const headerLen = Number(lenBuf.readBigUInt64LE(0));
    if (!Number.isFinite(headerLen) || headerLen <= 0 || headerLen > 8 * 1024 * 1024) {
      return null;
    }
    const hdrBuf = Buffer.alloc(headerLen);
    if (fs.readSync(fd, hdrBuf, 0, headerLen, 8) !== headerLen) return null;
    const header = JSON.parse(hdrBuf.toString('utf8')) as Record<
      string,
      {dtype?: string; format?: string}
    >;
    const meta = (header.__metadata__ ?? {}) as {format?: string};
    const keys = Object.keys(header).filter((k) => k !== '__metadata__');
    const dtypes = Array.from(
      new Set(keys.map((k) => header[k]?.dtype).filter((d): d is string => Boolean(d)))
    );
    return {
      valid: keys.length > 0,
      tensorCount: keys.length,
      dtypes,
      format: typeof meta.format === 'string' ? meta.format : null,
    };
  } catch {
    return {valid: false, tensorCount: 0, dtypes: [], format: null};
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        /* ignore close error */
      }
    }
  }
}

function readAdapterJson<T>(adapterDir: string | null, filename: string): T | null {
  if (!adapterDir) return null;
  const target = path.join(adapterDir, filename);
  if (!fs.existsSync(target)) return null;
  try {
    return JSON.parse(fs.readFileSync(target, 'utf-8')) as T;
  } catch {
    return null;
  }
}

function listAdapterFiles(adapterDir: string | null) {
  if (!adapterDir || !fs.existsSync(adapterDir)) return [];
  try {
    return fs
      .readdirSync(adapterDir, {withFileTypes: true})
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const stat = fs.statSync(path.join(adapterDir, entry.name));
        return {
          name: entry.name,
          size_bytes: stat.size,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

function getLoraStatus() {
  const baseModel = (process.env.BASE_MODEL_NAME ?? 'Qwen/Qwen2.5-1.5B-Instruct').trim();
  const configuredPath = (process.env.FINE_TUNED_MODEL_PATH ?? './adapter').trim() || './adapter';
  const resolved = path.resolve(__dirname, 'backend', configuredPath);
  const directResolved = path.resolve(__dirname, configuredPath);
  const candidateDirs = [resolved, directResolved];
  const adapterDir =
    candidateDirs.find(
      (dir) =>
        fs.existsSync(dir) &&
        (fs.existsSync(path.join(dir, 'adapter_model.safetensors')) ||
          fs.existsSync(path.join(dir, 'adapter_model.bin')) ||
          fs.existsSync(path.join(dir, 'adapter_config.json')))
    ) ?? null;

  const weightsPath = adapterDir
    ? ['adapter_model.safetensors', 'adapter_model.bin']
        .map((name) => path.join(adapterDir, name))
        .find((p) => fs.existsSync(p)) ?? null
    : null;
  const configAvailable = Boolean(adapterDir && fs.existsSync(path.join(adapterDir, 'adapter_config.json')));
  const weightsAvailable = Boolean(weightsPath);
  const tokenizerAvailable = Boolean(adapterDir && fs.existsSync(path.join(adapterDir, 'tokenizer.json')));
  const adapterAvailable = configAvailable && weightsAvailable;
  const trainerStatePath =
    adapterDir && fs.existsSync(path.join(adapterDir, 'trainer_state.json'))
      ? path.join(adapterDir, 'trainer_state.json')
      : null;
  const lossCurvePath =
    adapterDir && fs.existsSync(path.join(adapterDir, 'loss_curve.png'))
      ? path.join(adapterDir, 'loss_curve.png')
      : null;
  const safetensorsInfo =
    weightsPath && weightsPath.endsWith('.safetensors')
      ? inspectSafetensorsHeader(weightsPath)
      : null;
  const adapterConfig = readAdapterJson<Record<string, unknown>>(adapterDir, 'adapter_config.json');
  const trainingMetrics = readAdapterJson<Record<string, unknown>>(adapterDir, 'training_metrics.json');
  const validationReport = readAdapterJson<Record<string, unknown>>(adapterDir, 'validation_report.json');
  const effectiveBaseModel =
    typeof adapterConfig?.base_model_name_or_path === 'string' &&
    adapterConfig.base_model_name_or_path.trim()
      ? adapterConfig.base_model_name_or_path.trim()
      : baseModel;

  return {
    baseModel: effectiveBaseModel,
    adapterPath: configuredPath,
    adapterDir,
    configAvailable,
    weightsAvailable,
    tokenizerAvailable,
    adapterAvailable,
    trainerStatePath,
    lossCurvePath,
    safetensorsInfo,
    adapterConfig,
    trainingMetrics,
    validationReport,
    files: listAdapterFiles(adapterDir),
  };
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function parseStarSections(rawText: string) {
  const cleanSection = (text: string) =>
    text
      .replace(/^\*+\s*/, '')
      .replace(/\s*(?:#{1,4}\s*|\*+\s*|[-*]\s*\*{0,2})$/, '')
      .trim();

  const grab = (label: string, nextPattern: string) => {
    const regex = new RegExp(
      `(?:^|\\n)\\s*(?:#{1,4}\\s*|[-*]\\s*)?(?:\\*\\*)?${label}(?:\\*\\*)?\\s*:\\s*(?:\\*\\*)?\\s*([\\s\\S]*?)(?=${nextPattern}|$)`,
      'i'
    );
    return cleanSection(rawText.match(regex)?.[1] ?? '');
  };
  const nextLabel = (labels: string[]) =>
    `(?:\\n\\s*(?:#{1,4}\\s*|[-*]\\s*)?(?:\\*\\*)?(?:${labels.join('|')})(?:\\*\\*)?\\s*:)`;

  const situation = grab('situation', nextLabel(['task', 'action', 'result']));
  const task = grab('task', nextLabel(['action', 'result']));
  const action = grab('action', nextLabel(['result']));
  const result = grab('result', '$^');
  if (!situation && !task && !action && !result) {
    return {situation: rawText.trim(), task: '', action: '', result: ''};
  }
  return {situation, task, action, result};
}

const STYLE_GUIDANCE: Record<string, string> = {
  'Professional interview answer':
    'Write in a crisp, polished first-person professional interview tone (~150-190 words total).',
  professional:
    'Write in a crisp, polished first-person professional interview tone (~150-190 words total).',
  'Concise answer':
    'Write tightly and concisely for a quick verbal response (~90-120 words total).',
  concise: 'Write tightly and concisely for a quick verbal response (~90-120 words total).',
  'Detailed answer':
    'Include technical trade-offs, architecture specifics, and measurable impact (~220-270 words total).',
  detailed:
    'Include technical trade-offs, architecture specifics, and measurable impact (~220-270 words total).',
  'Beginner-friendly answer':
    'Explain clearly with accessible terminology suitable for junior or intern technical interviews (~130-165 words total).',
  'beginner-friendly':
    'Explain clearly with accessible terminology suitable for junior or intern technical interviews (~130-165 words total).',
};

const PLANNED_LORA_CONFIG = {
  base_model: 'Qwen/Qwen2.5-1.5B-Instruct',
  lora_rank: 8,
  lora_alpha: 16,
  lora_dropout: 0.05,
  learning_rate: 0.0002,
  epochs: 3,
  batch_size: '1-2 (GPU dependent)',
  gradient_accumulation: 8,
  max_seq_length: 1024,
};

function buildProvidersPayload(verifyState: GroqVerificationState) {
  const groq = getGroqConfig();
  const lora = getLoraStatus();
  return {
    groq: {
      provider: 'groq',
      provider_name: 'Groq API',
      model: groq.modelConfigured ? groq.model : 'Not configured',
      connected: verifyState.connected,
      available: verifyState.available,
      model_type: 'Hosted External LLM (General Assistance)',
      configured: groq.configured,
      last_checked_at: new Date(verifyState.checkedAt).toISOString(),
      error: verifyState.error,
    },
    custom_lora: {
      provider: 'custom-lora',
      provider_name: 'Custom LoRA Fine-Tuned Model',
      model: lora.adapterAvailable ? `${lora.baseModel} + LoRA Adapter` : lora.baseModel,
      connected: false,
      available: lora.adapterAvailable,
      loaded: false,
      model_type: 'Local / Self-Hosted PEFT LoRA Adapter',
      configured: Boolean(lora.baseModel),
      training_completed: lora.adapterAvailable,
      base_model: lora.baseModel,
      adapter_path: lora.adapterPath,
      device: 'Requires Python FastAPI GPU/CPU runtime',
      error: lora.adapterAvailable
        ? `Adapter weights verified on disk${
            lora.safetensorsInfo?.valid ? ` (${lora.safetensorsInfo.tensorCount} tensors, ${lora.safetensorsInfo.dtypes.join('/')})` : ''
          }, but Python FastAPI + PyTorch/PEFT runtime is required for live inference.`
        : lora.configAvailable && !lora.weightsAvailable
          ? 'adapter_config.json found, but adapter_model.safetensors weights are missing.'
          : 'LoRA adapter weights not yet found at configured path. Train in Colab and attach Python FastAPI backend.',
    },
  };
}

app.get('/api/health', async (req, res) => {
  const forceVerify = req.query.verify === 'true';
  const groq = getGroqConfig();
  const lora = getLoraStatus();
  const verify = groq.configured ? await verifyGroqConnection(forceVerify) : null;
  res.json({
    ok: true,
    status: 'ok',
    service: 'star-tune-ai-server',
    groqConfigured: groq.configured,
    groqConnected: Boolean(verify?.connected),
    groqModel: groq.modelConfigured ? groq.model : null,
    baseModel: lora.baseModel,
    adapterAvailable: lora.adapterAvailable,
    weightsAvailable: lora.weightsAvailable,
    tokenizerAvailable: lora.tokenizerAvailable,
    adapterPath: lora.adapterPath,
    pythonBackendActive: false,
  });
});

app.get('/api/model/status', (_req, res) => {
  const groq = getGroqConfig();
  const lora = getLoraStatus();
  res.json({
    base_model: lora.baseModel,
    base_model_loaded: false,
    adapter_name: 'star-tune-qwen2.5-1.5b-lora',
    adapter_path: lora.adapterPath,
    adapter_available: lora.adapterAvailable,
    weights_available: lora.weightsAvailable,
    tokenizer_available: lora.tokenizerAvailable,
    adapter_loaded: false,
    device: 'python-fastapi-required',
    cuda_available: false,
    training_completed: lora.adapterAvailable,
    last_error: lora.adapterAvailable
      ? 'Start the Python FastAPI backend (backend/app/main.py) to load PyTorch/PEFT weights.'
      : 'LoRA adapter weights not found at configured FINE_TUNED_MODEL_PATH.',
    groq_configured: groq.configured,
    groq_model: groq.modelConfigured ? groq.model : null,
  });
});

app.get('/api/providers/status', async (req, res) => {
  const forceVerify = req.query.verify === 'true';
  const verifyState = await verifyGroqConnection(forceVerify);
  res.json(buildProvidersPayload(verifyState));
});

app.post('/api/groq/test', async (_req, res) => {
  const verifyState = await verifyGroqConnection(true);
  const providers = buildProvidersPayload(verifyState);
  res.status(verifyState.available ? 200 : verifyState.connected ? 404 : 503).json({
    success: verifyState.available,
    provider: 'groq',
    configured: providers.groq.configured,
    connected: verifyState.connected,
    available: verifyState.available,
    model: providers.groq.model,
    last_checked_at: providers.groq.last_checked_at,
    error: verifyState.error,
    providers,
  });
});

app.post('/api/generate', (_req, res) => {
  const lora = getLoraStatus();
  res.status(503).json({
    error: lora.adapterAvailable
      ? 'LoRA adapter weights (adapter_model.safetensors) are verified on disk, but live PyTorch/PEFT inference requires running the Python FastAPI backend on a PyTorch host.'
      : `Custom LoRA adapter weights not found at '${lora.adapterPath}'. Complete Colab training and connect the Python FastAPI backend, or switch to the optional Groq API provider.`,
    detail:
      'Custom LoRA model inference is unavailable on the Node.js preview server (no PyTorch/CUDA/PEFT runtime). Run uvicorn app.main:app inside backend/ and configure Settings → FastAPI URL.',
    provider: 'custom-lora',
    retryable: false,
  });
});

app.post('/api/compare', (_req, res) => {
  const lora = getLoraStatus();
  res.status(503).json({
    error: `Live Base vs. Fine-Tuned LoRA comparison requires the Python FastAPI backend with adapter weights at '${lora.adapterPath}'. Recorded Colab outputs from before_after_comparison.json are shown separately below.`,
    detail:
      'Start the Python FastAPI backend (uvicorn app.main:app) with PyTorch/PEFT installed and trained adapter weights attached to run live POST /api/compare.',
    provider: 'custom-lora',
    retryable: false,
  });
});

app.get('/api/training/status', (_req, res) => {
  const lora = getLoraStatus();
  const metrics = lora.trainingMetrics as {
    elapsed_seconds?: number;
    completed_epochs?: number;
    final_train_loss?: number;
    final_eval_loss?: number;
    lora_config?: {r?: number; lora_alpha?: number; lora_dropout?: number};
    training_config?: {
      learning_rate?: number;
      epochs?: number;
      per_device_train_batch_size?: number;
      gradient_accumulation_steps?: number;
      max_seq_length?: number;
    };
  } | null;

  const effectivePlannedConfig = {
    ...PLANNED_LORA_CONFIG,
    base_model: lora.baseModel,
    lora_rank: metrics?.lora_config?.r ?? PLANNED_LORA_CONFIG.lora_rank,
    lora_alpha: metrics?.lora_config?.lora_alpha ?? PLANNED_LORA_CONFIG.lora_alpha,
    lora_dropout: metrics?.lora_config?.lora_dropout ?? PLANNED_LORA_CONFIG.lora_dropout,
    learning_rate: metrics?.training_config?.learning_rate ?? PLANNED_LORA_CONFIG.learning_rate,
    epochs: metrics?.training_config?.epochs ?? PLANNED_LORA_CONFIG.epochs,
    batch_size:
      typeof metrics?.training_config?.per_device_train_batch_size === 'number'
        ? `${metrics.training_config.per_device_train_batch_size} (per device)`
        : PLANNED_LORA_CONFIG.batch_size,
    gradient_accumulation:
      metrics?.training_config?.gradient_accumulation_steps ??
      PLANNED_LORA_CONFIG.gradient_accumulation,
    max_seq_length: metrics?.training_config?.max_seq_length ?? PLANNED_LORA_CONFIG.max_seq_length,
  };

  if (lora.trainerStatePath) {
    try {
      const state = JSON.parse(fs.readFileSync(lora.trainerStatePath, 'utf-8')) as {
        epoch?: number;
        global_step?: number;
        max_steps?: number;
        log_history?: Array<{loss?: number; eval_loss?: number}>;
      };
      const history = Array.isArray(state.log_history) ? state.log_history : [];
      const trainLosses = history.filter((h) => typeof h.loss === 'number').map((h) => h.loss as number);
      const evalLosses = history
        .filter((h) => typeof h.eval_loss === 'number')
        .map((h) => h.eval_loss as number);
      res.json({
        training_completed: true,
        adapter_available: lora.adapterAvailable,
        weights_available: lora.weightsAvailable,
        loss_curve_available: Boolean(lora.lossCurvePath),
        adapter_name: 'star-tune-qwen2.5-1.5b-lora',
        adapter_path: lora.adapterPath,
        planned_config: effectivePlannedConfig,
        completed_config: {
          source: metrics ? 'training_metrics.json + trainer_state.json' : 'trainer_state.json',
          epochs: metrics?.completed_epochs ?? state.epoch ?? null,
          global_step: state.global_step ?? null,
          max_steps: state.max_steps ?? null,
        },
        training_metrics: lora.trainingMetrics,
        validation_report: lora.validationReport,
        final_train_loss:
          typeof metrics?.final_train_loss === 'number'
            ? metrics.final_train_loss
            : trainLosses.length
              ? trainLosses[trainLosses.length - 1]
              : null,
        final_eval_loss:
          typeof metrics?.final_eval_loss === 'number'
            ? metrics.final_eval_loss
            : evalLosses.length
              ? evalLosses[evalLosses.length - 1]
              : null,
        completed_epochs:
          typeof metrics?.completed_epochs === 'number'
            ? metrics.completed_epochs
            : typeof state.epoch === 'number'
              ? state.epoch
              : null,
        elapsed_seconds: typeof metrics?.elapsed_seconds === 'number' ? metrics.elapsed_seconds : null,
        message: lora.weightsAvailable
          ? 'Verified real Colab training artifacts and adapter_model.safetensors weights.'
          : 'Loaded genuine training metadata from trainer_state.json (adapter weights missing).',
      });
      return;
    } catch {
      /* fall through to honest pending state */
    }
  }
  res.json({
    training_completed: false,
    adapter_available: lora.adapterAvailable,
    weights_available: lora.weightsAvailable,
    loss_curve_available: Boolean(lora.lossCurvePath),
    adapter_name: 'star-tune-qwen2.5-1.5b-lora',
    adapter_path: lora.adapterPath,
    planned_config: effectivePlannedConfig,
    completed_config: null,
    training_metrics: lora.trainingMetrics,
    validation_report: lora.validationReport,
    final_train_loss: null,
    final_eval_loss: null,
    completed_epochs: null,
    elapsed_seconds: null,
    message:
      'Training not completed yet. Run notebooks/train_star_lora.py in Google Colab and place trainer_state.json inside FINE_TUNED_MODEL_PATH.',
  });
});

app.get('/api/training/metrics', (_req, res) => {
  const lora = getLoraStatus();
  if (lora.trainerStatePath) {
    try {
      const state = JSON.parse(fs.readFileSync(lora.trainerStatePath, 'utf-8')) as {
        log_history?: Array<{
          step?: number;
          epoch?: number;
          loss?: number;
          eval_loss?: number;
          learning_rate?: number;
        }>;
      };
      const byStep = new Map<
        number,
        {
          step: number;
          epoch: number;
          loss: number | null;
          eval_loss: number | null;
          learning_rate: number | null;
        }
      >();
      (state.log_history ?? []).forEach((e) => {
        if (typeof e.loss !== 'number' && typeof e.eval_loss !== 'number') return;
        const step = Number(e.step ?? 0);
        const prev = byStep.get(step);
        byStep.set(step, {
          step,
          epoch: typeof e.epoch === 'number' ? e.epoch : prev?.epoch ?? 0,
          loss: typeof e.loss === 'number' ? e.loss : prev?.loss ?? null,
          eval_loss: typeof e.eval_loss === 'number' ? e.eval_loss : prev?.eval_loss ?? null,
          learning_rate:
            typeof e.learning_rate === 'number' ? e.learning_rate : prev?.learning_rate ?? null,
        });
      });
      const points = Array.from(byStep.values()).sort((a, b) => a.step - b.step);
      res.json({
        available: points.length > 0,
        source_file: lora.trainerStatePath,
        loss_curve_url: lora.lossCurvePath ? '/api/training/loss-curve' : null,
        training_metrics: lora.trainingMetrics,
        points,
        message:
          points.length > 0
            ? `Loaded ${points.length} genuine log checkpoints from trainer_state.json.`
            : 'trainer_state.json was found but contained no loss metrics.',
      });
      return;
    } catch {
      /* fall through */
    }
  }
  res.json({
    available: false,
    source_file: null,
    loss_curve_url: lora.lossCurvePath ? '/api/training/loss-curve' : null,
    training_metrics: lora.trainingMetrics,
    points: [],
    message: 'No genuine trainer_state.json found yet. Import your Colab log inside Training Studio.',
  });
});

app.get('/api/training/loss-curve', (_req, res) => {
  const lora = getLoraStatus();
  if (!lora.lossCurvePath) {
    res.status(404).json({error: 'loss_curve.png not found in adapter directory.'});
    return;
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(lora.lossCurvePath);
});

app.get('/api/adapter/comparison', (_req, res) => {
  const lora = getLoraStatus();
  const items = readAdapterJson<unknown[]>(lora.adapterDir, 'before_after_comparison.json');
  const compPath = lora.adapterDir ? path.join(lora.adapterDir, 'before_after_comparison.json') : null;
  res.json({
    available: Array.isArray(items) && items.length > 0,
    source_file: compPath && fs.existsSync(compPath) ? compPath : null,
    items: Array.isArray(items) ? items : [],
  });
});

app.get('/api/adapter/validation-report', (_req, res) => {
  const lora = getLoraStatus();
  const reportPath = lora.adapterDir ? path.join(lora.adapterDir, 'validation_report.json') : null;
  res.json({
    available: Boolean(lora.validationReport),
    source_file: reportPath && fs.existsSync(reportPath) ? reportPath : null,
    report: lora.validationReport,
  });
});

app.get('/api/adapter/info', (_req, res) => {
  const lora = getLoraStatus();
  res.json({
    adapter_available: lora.adapterAvailable,
    config_available: lora.configAvailable,
    weights_available: lora.weightsAvailable,
    tokenizer_available: lora.tokenizerAvailable,
    loss_curve_available: Boolean(lora.lossCurvePath),
    runtime: 'node-preview-no-pytorch',
    live_inference_supported: false,
    safetensors: lora.safetensorsInfo,
    adapter_config: lora.adapterConfig,
    training_metrics: lora.trainingMetrics,
    validation_report: lora.validationReport,
    files: lora.files,
  });
});

function validateJsonlFileText(rawText: string, sourceName: string, seen: Set<string>) {
  const allowedRoles = new Set(['system', 'user', 'assistant']);
  const lines = rawText.split(/\r?\n/);
  const records: Array<{messages: Array<{role: string; content: string}>; category?: string; topic?: string}> = [];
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

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = rawLine.trim();
    if (!line) {
      blankLines += 1;
      return;
    }
    nonEmptyLines += 1;

    let obj: Record<string, unknown>;
    try {
      const parsed = JSON.parse(line);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        malformedJson += 1;
        errors.push(`${sourceName} line ${lineNo}: expected one JSON object per line`);
        return;
      }
      obj = parsed as Record<string, unknown>;
    } catch {
      malformedJson += 1;
      errors.push(`${sourceName} line ${lineNo}: malformed JSON syntax`);
      return;
    }

    if (!Array.isArray(obj.messages) || obj.messages.length < 2) {
      missingMessages += 1;
      errors.push(`${sourceName} line ${lineNo}: missing valid messages[] array`);
      return;
    }

    let rowInvalid = false;
    const userParts: string[] = [];
    const assistantParts: string[] = [];
    const cleanMessages: Array<{role: string; content: string}> = [];

    for (const entry of obj.messages) {
      if (!entry || typeof entry !== 'object') {
        invalidRoles += 1;
        rowInvalid = true;
        errors.push(`${sourceName} line ${lineNo}: invalid message object`);
        continue;
      }
      const msg = entry as Record<string, unknown>;
      const role = typeof msg.role === 'string' ? msg.role : '';
      if (!allowedRoles.has(role)) {
        invalidRoles += 1;
        rowInvalid = true;
        errors.push(`${sourceName} line ${lineNo}: invalid role '${role}'`);
        continue;
      }
      if (typeof msg.content !== 'string') {
        rowInvalid = true;
        if (role === 'user') emptyInstructions += 1;
        if (role === 'assistant') emptyResponses += 1;
        errors.push(`${sourceName} line ${lineNo}: non-text content for role '${role}'`);
        continue;
      }
      const content = msg.content.trim();
      if (role === 'user' && content) userParts.push(content);
      if (role === 'assistant' && content) assistantParts.push(content);
      cleanMessages.push({role, content});
    }

    const userText = userParts.join(' ').trim();
    const assistantText = assistantParts.join(' ').trim();
    if (!userText) {
      emptyInstructions += 1;
      rowInvalid = true;
      errors.push(`${sourceName} line ${lineNo}: empty user instruction`);
    }
    if (!assistantText) {
      emptyResponses += 1;
      rowInvalid = true;
      errors.push(`${sourceName} line ${lineNo}: empty assistant response`);
    }
    if (rowInvalid) return;

    const fingerprint = `${userText.toLowerCase().replace(/\s+/g, ' ')}||${assistantText
      .toLowerCase()
      .replace(/\s+/g, ' ')}`;
    if (seen.has(fingerprint)) {
      duplicateRecords += 1;
      errors.push(`${sourceName} line ${lineNo}: duplicate example skipped`);
      return;
    }
    seen.add(fingerprint);

    const lowered = assistantText.toLowerCase();
    if (
      lowered.includes('situation:') &&
      lowered.includes('task:') &&
      lowered.includes('action:') &&
      lowered.includes('result:')
    ) {
      starFormattedRecords += 1;
    }

    records.push({
      messages: cleanMessages,
      category: typeof obj.category === 'string' ? obj.category : undefined,
      topic: typeof obj.topic === 'string' ? obj.topic : undefined,
    });
  });

  return {
    records,
    summary: {
      total_lines: lines.length,
      non_empty_lines: nonEmptyLines,
      blank_lines: blankLines,
      valid_records: records.length,
      invalid_records: nonEmptyLines - records.length,
      malformed_json: malformedJson,
      duplicate_records: duplicateRecords,
      missing_messages: missingMessages,
      invalid_roles: invalidRoles,
      empty_instructions: emptyInstructions,
      empty_responses: emptyResponses,
      star_formatted_records: starFormattedRecords,
      errors: errors.slice(0, 50),
    },
  };
}

function findDatasetFiles() {
  const dsDir = path.resolve(__dirname, 'dataset');
  const trainPath = path.join(dsDir, 'training_data.jsonl');
  const valPath = path.join(dsDir, 'validation_data.jsonl');
  const singleCandidates = [
    path.join(dsDir, 'star_tune_ai_training_dataset.jsonl'),
    path.join(dsDir, 'dataset.jsonl'),
  ];
  const singlePath = singleCandidates.find((p) => fs.existsSync(p)) ?? null;
  return {
    dsDir,
    trainPath: fs.existsSync(trainPath) ? trainPath : null,
    valPath: fs.existsSync(valPath) ? valPath : null,
    singlePath,
  };
}

app.get('/api/dataset/stats', (_req, res) => {
  const {dsDir, trainPath, valPath, singlePath} = findDatasetFiles();
  const seen = new Set<string>();

  if (trainPath || valPath) {
    const trainRes = trainPath
      ? validateJsonlFileText(fs.readFileSync(trainPath, 'utf-8'), path.basename(trainPath), seen)
      : {records: [], summary: validateJsonlFileText('', 'training_data.jsonl', seen).summary};
    const valRes = valPath
      ? validateJsonlFileText(fs.readFileSync(valPath, 'utf-8'), path.basename(valPath), seen)
      : {records: [], summary: validateJsonlFileText('', 'validation_data.jsonl', seen).summary};
    res.json({
      available: true,
      dataset_dir: dsDir,
      training_file_exists: Boolean(trainPath),
      validation_file_exists: Boolean(valPath),
      training_count: trainRes.records.length,
      validation_count: valRes.records.length,
      total_count: trainRes.records.length + valRes.records.length,
      validation: {
        total_lines: trainRes.summary.total_lines + valRes.summary.total_lines,
        non_empty_lines: trainRes.summary.non_empty_lines + valRes.summary.non_empty_lines,
        blank_lines: trainRes.summary.blank_lines + valRes.summary.blank_lines,
        valid_records: trainRes.summary.valid_records + valRes.summary.valid_records,
        invalid_records: trainRes.summary.invalid_records + valRes.summary.invalid_records,
        malformed_json: trainRes.summary.malformed_json + valRes.summary.malformed_json,
        duplicate_records: trainRes.summary.duplicate_records + valRes.summary.duplicate_records,
        missing_messages: trainRes.summary.missing_messages + valRes.summary.missing_messages,
        invalid_roles: trainRes.summary.invalid_roles + valRes.summary.invalid_roles,
        empty_instructions: trainRes.summary.empty_instructions + valRes.summary.empty_instructions,
        empty_responses: trainRes.summary.empty_responses + valRes.summary.empty_responses,
        star_formatted_records:
          trainRes.summary.star_formatted_records + valRes.summary.star_formatted_records,
        errors: [...trainRes.summary.errors, ...valRes.summary.errors].slice(0, 50),
      },
    });
    return;
  }

  if (singlePath) {
    const result = validateJsonlFileText(
      fs.readFileSync(singlePath, 'utf-8'),
      path.basename(singlePath),
      seen
    );
    const valCount = result.records.length >= 2 ? Math.max(1, Math.round(result.records.length * 0.2)) : 0;
    res.json({
      available: true,
      dataset_dir: dsDir,
      training_file_exists: true,
      validation_file_exists: false,
      training_count: result.records.length - valCount,
      validation_count: valCount,
      total_count: result.records.length,
      validation: result.summary,
    });
    return;
  }

  res.json({
    available: false,
    dataset_dir: dsDir,
    training_file_exists: false,
    validation_file_exists: false,
    training_count: 0,
    validation_count: 0,
    total_count: 0,
    validation: null,
  });
});

app.get('/api/dataset/examples', (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const {trainPath, valPath, singlePath} = findDatasetFiles();
  const seen = new Set<string>();
  const examples: Array<Record<string, unknown>> = [];

  if (trainPath) {
    const trainRes = validateJsonlFileText(fs.readFileSync(trainPath, 'utf-8'), path.basename(trainPath), seen);
    trainRes.records.forEach((rec, i) => examples.push({id: `train-${i}`, split: 'train', ...rec}));
  }
  if (valPath) {
    const valRes = validateJsonlFileText(fs.readFileSync(valPath, 'utf-8'), path.basename(valPath), seen);
    valRes.records.forEach((rec, i) => examples.push({id: `val-${i}`, split: 'validation', ...rec}));
  }
  if (!trainPath && !valPath && singlePath) {
    const allRes = validateJsonlFileText(fs.readFileSync(singlePath, 'utf-8'), path.basename(singlePath), seen);
    allRes.records.forEach((rec, i) =>
      examples.push({id: `ds-${i}`, split: i % 5 === 4 ? 'validation' : 'train', ...rec})
    );
  }

  res.json({available: examples.length > 0, count: examples.length, examples: examples.slice(0, limit)});
});

app.get('/api/notebook/download', (_req, res) => {
  const nbPath = path.resolve(__dirname, 'STAR_Tune_AI_LoRA_Training.ipynb');
  if (!fs.existsSync(nbPath)) {
    res.status(404).json({error: 'Training notebook not found.'});
    return;
  }
  res.setHeader('Content-Type', 'application/x-ipynb+json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="STAR_Tune_AI_LoRA_Training.ipynb"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(nbPath);
});

app.post('/api/groq/generate', async (req, res) => {
  const groq = getGroqConfig();
  if (!groq.keyConfigured) {
    res.status(503).json({
      error:
        'GROQ_API_KEY is not configured on the server. Add it to Studio AI environment secrets or backend/.env.',
      retryable: false,
      provider: 'groq',
    });
    return;
  }
  if (!groq.modelConfigured) {
    res.status(503).json({
      error:
        'GROQ_MODEL is not configured on the server. Set GROQ_MODEL to a supported Groq model identifier.',
      retryable: false,
      provider: 'groq',
    });
    return;
  }

  const {
    user_prompt = '',
    prompt = '',
    question = '',
    experience = '',
    domain = 'AI / Machine Learning',
    context = '',
    style = 'Professional interview answer',
  } = (req.body ?? {}) as Record<string, unknown>;

  const qStr = typeof question === 'string' ? question.trim() : '';
  const pStr =
    typeof user_prompt === 'string' && user_prompt.trim()
      ? user_prompt.trim()
      : typeof prompt === 'string'
        ? prompt.trim()
        : '';
  const eStr = typeof experience === 'string' ? experience.trim() : '';
  const dStr = typeof domain === 'string' ? domain.trim() : 'AI / Machine Learning';
  const cStr = typeof context === 'string' ? context.trim() : '';
  const sStr = typeof style === 'string' ? style.trim() : 'Professional interview answer';

  if (!qStr && !pStr) {
    res.status(400).json({
      error: 'Please enter an interview question or prompt.',
      retryable: false,
      provider: 'groq',
    });
    return;
  }

  const isInterviewMode = Boolean(qStr);
  const parts: string[] = [];
  if (isInterviewMode) {
    parts.push(`Interview Question: ${qStr}`);
    if (dStr) parts.push(`Technical Domain: ${dStr}`);
    if (eStr) parts.push(`Candidate Experience Notes: ${eStr}`);
    if (pStr && pStr !== qStr) parts.push(`Additional Request: ${pStr}`);
    if (cStr) parts.push(`Additional Context: ${cStr}`);
    parts.push(STYLE_GUIDANCE[sStr] ?? STYLE_GUIDANCE['Professional interview answer']);
    parts.push(
      'Respond honestly using exactly these four plain labeled headings: Situation:, Task:, Action:, and Result:. Do not invent numbers or metrics missing from the user notes.'
    );
  } else {
    parts.push(pStr);
    if (cStr) parts.push(`Additional Context: ${cStr}`);
  }

  const systemContent = isInterviewMode
    ? 'You are an interview preparation assistant running on the hosted Groq API. Structure responses clearly with Situation:, Task:, Action:, and Result: headings. Never fabricate metrics missing from the user notes.'
    : 'You are a concise, accurate technical AI assistant running on the hosted Groq API. Give clear, truthful explanations.';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);
  const start = Date.now();

  try {
    const upstream = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groq.apiKey}`,
      },
      body: JSON.stringify({
        model: groq.model,
        messages: [
          {role: 'system', content: systemContent},
          {role: 'user', content: parts.join('\n')},
        ],
        temperature: 0.4,
        top_p: 0.9,
        max_tokens: GROQ_MAX_TOKENS,
      }),
      signal: controller.signal,
    });

    if (!upstream.ok) {
      let message = `Groq API returned HTTP ${upstream.status}.`;
      let retryable = upstream.status >= 500;
      if (upstream.status === 401 || upstream.status === 403) {
        message =
          'Groq API key was rejected or lacks permission. Verify GROQ_API_KEY on the server.';
        retryable = false;
        groqVerifyCache = {
          checkedAt: Date.now(),
          connected: false,
          available: false,
          modelFound: false,
          error: message,
          keySignature: groq.signature,
        };
      } else if (upstream.status === 404) {
        message = `Configured GROQ_MODEL ('${groq.model}') was not found or is unsupported by Groq API.`;
        retryable = false;
        groqVerifyCache = {
          checkedAt: Date.now(),
          connected: true,
          available: false,
          modelFound: false,
          error: message,
          keySignature: groq.signature,
        };
      } else if (upstream.status === 429) {
        message = 'Groq API rate limit reached (429). Please wait briefly and retry.';
        retryable = true;
      }
      res.status(upstream.status).json({
        error: message,
        retryable,
        provider: 'groq',
      });
      return;
    }

    const payload = (await upstream.json()) as {
      model?: string;
      choices?: Array<{finish_reason?: string; message?: {content?: string}}>;
    };
    const choice = payload.choices?.[0];
    const rawText = choice?.message?.content?.trim() ?? '';
    if (!rawText) {
      const errorMessage =
        choice?.finish_reason === 'length'
          ? 'Groq model reached the token limit before producing a final answer. Try a more concise prompt or increase GROQ_MAX_TOKENS.'
          : 'Groq API returned an empty completion. Please retry.';
      res.status(502).json({
        error: errorMessage,
        retryable: true,
        provider: 'groq',
      });
      return;
    }

    groqVerifyCache = {
      checkedAt: Date.now(),
      connected: true,
      available: true,
      modelFound: true,
      error: null,
      keySignature: groq.signature,
    };

    res.json({
      success: true,
      provider: 'groq',
      model: payload.model || groq.model,
      response: rawText,
      answer: parseStarSections(rawText),
      latency_ms: Date.now() - start,
      word_count: countWords(rawText),
      notice:
        'Generated by the external hosted Groq API for general assistance. This is not output from the custom LoRA fine-tuned model.',
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({
        error: `Groq API request timed out after ${GROQ_TIMEOUT_MS / 1000}s. Please retry.`,
        retryable: true,
        provider: 'groq',
      });
      return;
    }
    res.status(503).json({
      error: 'Network error while contacting the official Groq API. Check connectivity and retry.',
      retryable: true,
      provider: 'groq',
    });
  } finally {
    clearTimeout(timeout);
  }
});

async function startServer() {
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    const groq = getGroqConfig();
    console.log(
      `STAR-Tune AI server running on http://localhost:${PORT} (Groq configured: ${groq.configured}, model: ${groq.modelConfigured ? groq.model : 'unset'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
