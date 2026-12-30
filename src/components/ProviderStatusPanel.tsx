import {Cloud, Cpu, RefreshCw} from 'lucide-react';
import {formatActivityTime} from '../data/defaults';
import {ProvidersStatusResponse, ProviderStatusItem} from '../types';

interface ProviderStatusPanelProps {
  providers: ProvidersStatusResponse | null;
  loading?: boolean;
  onRefresh?: () => void;
  compact?: boolean;
}

function GroqStatusCard({item}: {item: ProviderStatusItem}) {
  const statusTone =
    item.connected && item.available
      ? 'text-success'
      : item.configured
        ? 'text-warning'
        : 'text-danger';

  return (
    <article className="bg-canvas border border-line rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-subtle text-accent">
            <Cloud className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-ink truncate">{item.provider_name}</h3>
            <p className="text-[11px] font-medium text-ink-muted truncate">{item.model_type}</p>
          </div>
        </div>
        <span className={`text-[12px] font-semibold shrink-0 ${statusTone}`}>
          {item.connected ? 'Connected' : 'Disconnected'}
        </span>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
        <div className="p-2.5 rounded-lg bg-card border border-line/70">
          <dt className="text-[11px] font-semibold text-ink-muted">Configuration</dt>
          <dd className={`font-semibold mt-0.5 ${item.configured ? 'text-success' : 'text-danger'}`}>
            {item.configured ? 'Configured' : 'Not Configured'}
          </dd>
        </div>
        <div className="p-2.5 rounded-lg bg-card border border-line/70">
          <dt className="text-[11px] font-semibold text-ink-muted">Connection</dt>
          <dd className={`font-semibold mt-0.5 ${item.connected ? 'text-success' : 'text-warning'}`}>
            {item.connected ? 'Connected' : 'Disconnected'}
          </dd>
        </div>
        <div className="p-2.5 rounded-lg bg-card border border-line/70">
          <dt className="text-[11px] font-semibold text-ink-muted">Model Identifier</dt>
          <dd className="font-mono text-[12px] text-ink mt-0.5 break-all">{item.model}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted border-t border-line/70 pt-2">
        <span className="min-w-0 flex-1">
          {item.error
            ? item.error
            : item.available
              ? 'Verified live against official Groq API.'
              : 'Awaiting live verification.'}
        </span>
        {item.last_checked_at && (
          <span className="font-mono shrink-0">
            Checked {formatActivityTime(item.last_checked_at)}
          </span>
        )}
      </div>
    </article>
  );
}

function LoraStatusCard({item}: {item: ProviderStatusItem}) {
  const baseModel = item.base_model || item.model || 'Qwen/Qwen2.5-1.5B-Instruct';
  return (
    <article className="bg-canvas border border-line rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-container text-brand">
            <Cpu className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-ink truncate">{item.provider_name}</h3>
            <p className="text-[11px] font-medium text-ink-muted truncate">{item.model_type}</p>
          </div>
        </div>
        <span className={`text-[12px] font-semibold shrink-0 ${item.available ? 'text-success' : 'text-warning'}`}>
          {item.available ? 'Adapter Found' : 'Adapter Pending'}
        </span>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
        <div className="p-2.5 rounded-lg bg-card border border-line/70">
          <dt className="text-[11px] font-semibold text-ink-muted">Adapter Availability</dt>
          <dd className={`font-semibold mt-0.5 ${item.available ? 'text-success' : 'text-warning'}`}>
            {item.available ? 'Available' : 'Not Found'}
          </dd>
        </div>
        <div className="p-2.5 rounded-lg bg-card border border-line/70">
          <dt className="text-[11px] font-semibold text-ink-muted">Loading Status</dt>
          <dd className={`font-semibold mt-0.5 ${item.loaded ? 'text-success' : 'text-ink-muted'}`}>
            {item.loaded ? 'Loaded in Memory' : 'Not Loaded'}
          </dd>
        </div>
        <div className="p-2.5 rounded-lg bg-card border border-line/70">
          <dt className="text-[11px] font-semibold text-ink-muted">Base Model Name</dt>
          <dd className="font-mono text-[12px] text-ink mt-0.5 break-all">{baseModel}</dd>
        </div>
      </dl>

      {item.error && (
        <p className="text-[11px] text-ink-muted leading-[16px] border-t border-line/70 pt-2">
          {item.error}
        </p>
      )}
    </article>
  );
}

export function ProviderStatusPanel({
  providers,
  loading = false,
  onRefresh,
  compact = false,
}: ProviderStatusPanelProps) {
  const groq: ProviderStatusItem = providers?.groq ?? {
    provider: 'groq',
    provider_name: 'Groq API',
    model: 'Not configured',
    connected: false,
    available: false,
    model_type: 'Hosted External LLM (General Assistance)',
    configured: false,
    error: 'Awaiting live server verification.',
  };

  const lora: ProviderStatusItem = providers?.custom_lora ?? {
    provider: 'custom-lora',
    provider_name: 'Custom LoRA Fine-Tuned Model',
    model: 'Qwen/Qwen2.5-1.5B-Instruct',
    base_model: 'Qwen/Qwen2.5-1.5B-Instruct',
    connected: false,
    available: false,
    loaded: false,
    model_type: 'Local / Self-Hosted PEFT LoRA Adapter',
    configured: true,
    error: 'Adapter status not yet fetched.',
  };

  return (
    <section
      aria-label="Model provider status panel"
      className={`bg-card border border-line rounded-xl ${compact ? 'p-4' : 'p-6'} flex flex-col gap-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={`font-headline font-semibold text-ink ${compact ? 'text-[16px]' : 'text-[20px]'}`}>
            Model Provider Status
          </h2>
          <p className="text-[12px] text-ink-muted mt-0.5">
            Groq only reports Connected after a live check against the official API. Hosted Groq
            remains strictly separate from your custom LoRA model.
          </p>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-canvas text-[12px] font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Testing...' : 'Test Connection'}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <LoraStatusCard item={lora} />
        <GroqStatusCard item={groq} />
      </div>
    </section>
  );
}
