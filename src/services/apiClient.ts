import {AppSettings, ProvidersStatusResponse} from '../types';

const ENV_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export function normalizeApiUrl(baseUrl: string, routePath: string): string {
  const normalizedPath = routePath.startsWith('/') ? routePath : `/${routePath}`;
  const cleaned = baseUrl.trim().replace(/\/+$/, '');
  if (!cleaned) {
    return `/api${normalizedPath}`;
  }
  if (cleaned.endsWith('/api')) {
    return `${cleaned}${normalizedPath}`;
  }
  const apiIdx = cleaned.indexOf('/api/');
  if (apiIdx !== -1) {
    return `${cleaned.slice(0, apiIdx)}/api${normalizedPath}`;
  }
  return `${cleaned}/api${normalizedPath}`;
}

export function resolveBackendBaseUrl(settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>): string {
  if (settings.groqTransport === 'fastapi' && settings.customFastApiUrl.trim()) {
    return settings.customFastApiUrl.trim().replace(/\/+$/, '');
  }
  return ENV_API_BASE_URL;
}

export function buildApiEndpoint(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>,
  routePath: string
): string {
  return normalizeApiUrl(resolveBackendBaseUrl(settings), routePath);
}

export function parseApiErrorMessage(payload: unknown, fallbackStatus: number): string {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.error === 'string' && obj.error.trim()) return obj.error.trim();
    if (typeof obj.detail === 'string' && obj.detail.trim()) return obj.detail.trim();
    if (obj.detail && typeof obj.detail === 'object') {
      const nested = obj.detail as Record<string, unknown>;
      if (typeof nested.error === 'string' && nested.error.trim()) return nested.error.trim();
    }
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message.trim();
  }
  return `Request failed with HTTP ${fallbackStatus}.`;
}

export async function fetchProvidersStatus(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>,
  verify = false
): Promise<ProvidersStatusResponse> {
  const url = `${buildApiEndpoint(settings, '/providers/status')}${verify ? '?verify=true' : ''}`;
  const res = await fetch(url, {method: 'GET'});
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.groq || !payload?.custom_lora) {
    throw new Error(parseApiErrorMessage(payload, res.status));
  }
  return payload as ProvidersStatusResponse;
}

export async function testGroqConnection(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): Promise<{
  success: boolean;
  connected: boolean;
  available: boolean;
  model: string;
  error: string | null;
  providers: ProvidersStatusResponse;
}> {
  const url = buildApiEndpoint(settings, '/groq/test');
  const res = await fetch(url, {method: 'POST'});
  const payload = await res.json().catch(() => null);
  if (!payload?.providers) {
    throw new Error(parseApiErrorMessage(payload, res.status));
  }
  return {
    success: Boolean(payload.success),
    connected: Boolean(payload.connected),
    available: Boolean(payload.available),
    model: String(payload.model || 'Not configured'),
    error: typeof payload.error === 'string' ? payload.error : null,
    providers: payload.providers as ProvidersStatusResponse,
  };
}

export interface TrainingMetricsDetail {
  base_model: string;
  adapter_dir: string;
  gpu?: string;
  compute_capability?: string;
  vram_gb?: number;
  lora_config?: {
    r: number;
    lora_alpha: number;
    lora_dropout: number;
    target_modules: string[];
  };
  training_config?: {
    learning_rate: number;
    epochs: number;
    per_device_train_batch_size: number;
    gradient_accumulation_steps: number;
    max_seq_length: number;
    bf16: boolean;
    fp16: boolean;
    qlora_4bit: boolean;
    gradient_checkpointing_use_reentrant?: boolean;
  };
  dataset?: {
    source_file: string;
    train_count: number;
    validation_count: number;
    valid_records: number;
    invalid_records: number;
  };
  elapsed_seconds?: number;
  completed_epochs?: number;
  final_train_loss?: number;
  final_eval_loss?: number;
}

export interface AdapterValidationReport {
  source_file: string;
  total_lines: number;
  non_empty_lines: number;
  blank_lines: number;
  valid_records: number;
  invalid_records: number;
  malformed_json: number;
  duplicate_records: number;
  missing_messages: number;
  invalid_roles: number;
  empty_instructions: number;
  empty_responses: number;
  star_formatted_records: number;
  categories?: Record<string, number>;
  errors: string[];
  train_count: number;
  validation_count: number;
  prompt_leakage_overlap: number;
}

export interface AdapterFileEntry {
  name: string;
  size_bytes: number;
}

export interface AdapterInfoApiResponse {
  adapter_available: boolean;
  config_available: boolean;
  weights_available: boolean;
  tokenizer_available: boolean;
  loss_curve_available?: boolean;
  runtime?: string;
  live_inference_supported?: boolean;
  safetensors?: {
    valid: boolean;
    tensorCount: number;
    dtypes: string[];
    format: string | null;
  } | null;
  adapter_config: {
    base_model_name_or_path?: string;
    peft_type?: string;
    peft_version?: string;
    r?: number;
    lora_alpha?: number;
    lora_dropout?: number;
    target_modules?: string[];
    task_type?: string;
    inference_mode?: boolean;
  } | null;
  training_metrics: TrainingMetricsDetail | null;
  validation_report: AdapterValidationReport | null;
  files: AdapterFileEntry[];
}

export interface RecordedComparisonItem {
  prompt: string;
  base_model: string;
  base_response: string;
  finetuned_response: string;
  base_star_sections: {
    situation: boolean;
    task: boolean;
    action: boolean;
    result: boolean;
  };
  finetuned_star_sections: {
    situation: boolean;
    task: boolean;
    action: boolean;
    result: boolean;
  };
}

export interface RecordedComparisonApiResponse {
  available: boolean;
  source_file: string | null;
  items: RecordedComparisonItem[];
}

export interface TrainingStatusApiResponse {
  training_completed: boolean;
  adapter_available: boolean;
  weights_available?: boolean;
  loss_curve_available?: boolean;
  adapter_name: string;
  adapter_path: string;
  planned_config: {
    base_model: string;
    lora_rank: number;
    lora_alpha: number;
    lora_dropout: number;
    learning_rate: number;
    epochs: number;
    batch_size: string;
    gradient_accumulation: number;
    max_seq_length: number;
  };
  completed_config: Record<string, unknown> | null;
  training_metrics?: TrainingMetricsDetail | null;
  validation_report?: AdapterValidationReport | null;
  final_train_loss: number | null;
  final_eval_loss: number | null;
  completed_epochs: number | null;
  elapsed_seconds?: number | null;
  message: string;
}

export interface TrainingMetricsApiResponse {
  available: boolean;
  source_file: string | null;
  loss_curve_url?: string | null;
  training_metrics?: TrainingMetricsDetail | null;
  points: Array<{
    step: number;
    epoch: number;
    loss: number | null;
    eval_loss: number | null;
    learning_rate: number | null;
  }>;
  message: string;
}

export interface DatasetValidationApiSummary {
  total_lines: number;
  non_empty_lines: number;
  blank_lines: number;
  valid_records: number;
  invalid_records: number;
  malformed_json: number;
  duplicate_records: number;
  missing_messages: number;
  invalid_roles: number;
  empty_instructions: number;
  empty_responses: number;
  star_formatted_records: number;
  errors: string[];
}

export interface DatasetStatsApiResponse {
  available: boolean;
  dataset_dir: string;
  training_file_exists: boolean;
  validation_file_exists: boolean;
  training_count: number;
  validation_count: number;
  total_count: number;
  validation: DatasetValidationApiSummary | null;
}

export async function fetchTrainingStatus(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): Promise<TrainingStatusApiResponse> {
  const res = await fetch(buildApiEndpoint(settings, '/training/status'), {method: 'GET'});
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(parseApiErrorMessage(payload, res.status));
  return payload as TrainingStatusApiResponse;
}

export async function fetchTrainingMetrics(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): Promise<TrainingMetricsApiResponse> {
  const res = await fetch(buildApiEndpoint(settings, '/training/metrics'), {method: 'GET'});
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(parseApiErrorMessage(payload, res.status));
  return payload as TrainingMetricsApiResponse;
}

export async function fetchDatasetStats(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): Promise<DatasetStatsApiResponse> {
  const res = await fetch(buildApiEndpoint(settings, '/dataset/stats'), {method: 'GET'});
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(parseApiErrorMessage(payload, res.status));
  return payload as DatasetStatsApiResponse;
}

export async function fetchAdapterInfo(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): Promise<AdapterInfoApiResponse> {
  const res = await fetch(buildApiEndpoint(settings, '/adapter/info'), {method: 'GET'});
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(parseApiErrorMessage(payload, res.status));
  return payload as AdapterInfoApiResponse;
}

export async function fetchRecordedComparison(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): Promise<RecordedComparisonApiResponse> {
  const res = await fetch(buildApiEndpoint(settings, '/adapter/comparison'), {method: 'GET'});
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(parseApiErrorMessage(payload, res.status));
  return payload as RecordedComparisonApiResponse;
}

export async function fetchAdapterValidationReport(
  settings: Pick<AppSettings, 'groqTransport' | 'customFastApiUrl'>
): Promise<{available: boolean; source_file: string | null; report: AdapterValidationReport | null}> {
  const res = await fetch(buildApiEndpoint(settings, '/adapter/validation-report'), {method: 'GET'});
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(parseApiErrorMessage(payload, res.status));
  return payload as {
    available: boolean;
    source_file: string | null;
    report: AdapterValidationReport | null;
  };
}
