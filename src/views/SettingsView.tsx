import {CheckCircle2, Loader2, WifiOff} from 'lucide-react';
import {useState} from 'react';
import {ProviderStatusPanel} from '../components/ProviderStatusPanel';
import {fetchProvidersStatus, testGroqConnection} from '../services/apiClient';
import {
  AnswerStyle,
  AppSettings,
  GroqTransportMode,
  ModelProviderId,
  ProvidersStatusResponse,
  TechnicalDomain,
  TextSize,
  ThemeMode,
} from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  providers: ProvidersStatusResponse | null;
  providersLoading: boolean;
  onRefreshProviders: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateProvidersFromFastApi: (next: ProvidersStatusResponse) => void;
  onClearAllHistory: () => void;
  onToast: (msg: string) => void;
}

export function SettingsView({
  settings,
  providers,
  providersLoading,
  onRefreshProviders,
  onUpdateSettings,
  onUpdateProvidersFromFastApi,
  onClearAllHistory,
  onToast,
}: SettingsViewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [pingStatus, setPingStatus] = useState<{ok: boolean; text: string} | null>(null);

  const handleTestEndpoint = async () => {
    setPinging(true);
    setPingStatus(null);
    try {
      if (settings.groqTransport === 'fastapi' && !settings.customFastApiUrl.trim()) {
        throw new Error(
          'Enter a remote FastAPI backend URL first, or switch Backend Route to Same-Origin Server.'
        );
      }
      const data = await fetchProvidersStatus(settings, true);
      onUpdateProvidersFromFastApi(data);

      const groqCheck = await testGroqConnection(settings);
      onUpdateProvidersFromFastApi(groqCheck.providers);

      setPingStatus({
        ok: groqCheck.connected || data.custom_lora.available,
        text: `Backend reachable · Groq API: ${
          groqCheck.connected
            ? groqCheck.available
              ? `Connected (${groqCheck.model})`
              : `Connected, model unavailable (${groqCheck.model})`
            : groqCheck.error || 'Disconnected'
        } · Custom LoRA: ${data.custom_lora.available ? 'Adapter available' : 'Adapter pending'}.`,
      });
    } catch (err) {
      setPingStatus({
        ok: false,
        text:
          err instanceof Error
            ? `Unreachable: ${err.message}`
            : 'Backend endpoint could not be reached.',
      });
    } finally {
      setPinging(false);
    }
  };

  return (
    <div className="max-w-4xl flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
          Application Settings
        </h1>
        <p className="text-[14px] text-ink-muted mt-1">
          Configure appearance, default interview preferences, backend routing, and local history.
        </p>
      </div>

      {/* Live Dual Provider Status */}
      <ProviderStatusPanel
        providers={providers}
        loading={providersLoading}
        onRefresh={onRefreshProviders}
        compact
      />

      {/* Appearance */}
      <section className="bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
        <h2 className="font-headline text-[18px] font-semibold text-ink">Appearance</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Theme</span>
            <select
              value={settings.theme}
              onChange={(e) => {
                onUpdateSettings({...settings, theme: e.target.value as ThemeMode});
                onToast(`Theme switched to ${e.target.value}`);
              }}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Text Size</span>
            <select
              value={settings.textSize}
              onChange={(e) => {
                onUpdateSettings({...settings, textSize: e.target.value as TextSize});
                onToast(`Text size set to ${e.target.value}`);
              }}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="small">Small</option>
              <option value="default">Default</option>
              <option value="large">Large</option>
            </select>
          </label>
        </div>
      </section>

      {/* Workspace & Model Providers */}
      <section className="bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
        <h2 className="font-headline text-[18px] font-semibold text-ink">
          Workspace &amp; Provider Configuration
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Default Answer Style</span>
            <select
              value={settings.defaultStyle}
              onChange={(e) =>
                onUpdateSettings({...settings, defaultStyle: e.target.value as AnswerStyle})
              }
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="Professional interview answer">Professional interview answer</option>
              <option value="Concise answer">Concise answer</option>
              <option value="Detailed answer">Detailed answer</option>
              <option value="Beginner-friendly answer">Beginner-friendly answer</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Default Technical Domain</span>
            <select
              value={settings.defaultDomain}
              onChange={(e) =>
                onUpdateSettings({...settings, defaultDomain: e.target.value as TechnicalDomain})
              }
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="AI / Machine Learning">AI / Machine Learning</option>
              <option value="Software Development">Software Development</option>
              <option value="Data Science">Data Science</option>
              <option value="Behavioural & Leadership">Behavioural &amp; Leadership</option>
              <option value="Project Experience">Project Experience</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Default Workspace Provider</span>
            <select
              value={settings.activeProvider}
              onChange={(e) => {
                onUpdateSettings({
                  ...settings,
                  activeProvider: e.target.value as ModelProviderId,
                });
                onToast('Updated default model provider');
              }}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 font-mono text-[13px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="custom-lora">Custom LoRA Fine-Tuned Model (Primary)</option>
              <option value="groq">Groq API (Optional External Assistant)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Active Backend Routing</span>
            <select
              value={settings.groqTransport}
              onChange={(e) => {
                onUpdateSettings({
                  ...settings,
                  groqTransport: e.target.value as GroqTransportMode,
                });
                onToast('Updated backend routing');
              }}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 font-mono text-[13px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
            >
              <option value="server">Same-Origin Backend (/api/* — Default)</option>
              <option value="fastapi">External FastAPI Server (Custom URL)</option>
            </select>
          </label>

          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label htmlFor="fastapi-url" className="text-[13px] font-semibold text-ink">
              External FastAPI Backend URL (Optional — for self-hosted PyTorch/PEFT GPU server)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="fastapi-url"
                type="url"
                value={settings.customFastApiUrl}
                onChange={(e) =>
                  onUpdateSettings({...settings, customFastApiUrl: e.target.value})
                }
                placeholder="https://your-fastapi-backend.example.com"
                className="flex-1 rounded-lg border border-line bg-canvas px-3.5 py-2.5 font-mono text-[13px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleTestEndpoint()}
                disabled={pinging}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-line bg-card text-[13px] font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer shrink-0 disabled:opacity-60"
              >
                {pinging && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>Test Backend &amp; Groq</span>
              </button>
            </div>
            {pingStatus && (
              <p
                className={`text-[12px] flex items-center gap-1.5 mt-1 ${
                  pingStatus.ok ? 'text-success' : 'text-danger'
                }`}
              >
                {pingStatus.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <WifiOff className="w-4 h-4 shrink-0" />
                )}
                <span>{pingStatus.text}</span>
              </p>
            )}
            <p className="text-[12px] text-ink-muted mt-1">
              By default, all API requests use same-origin <code className="font-mono text-[11px]">/api/*</code>{' '}
              routing on the active deployment so credentials (<code className="font-mono text-[11px]">GROQ_API_KEY</code>,{' '}
              <code className="font-mono text-[11px]">GROQ_MODEL</code>) stay exclusively on the
              server.
            </p>
          </div>
        </div>
      </section>

      {/* Info */}
      <section className="bg-card border border-line rounded-xl p-6 flex flex-col gap-2">
        <h2 className="font-headline text-[18px] font-semibold text-ink">
          Application Information
        </h2>
        <p className="text-[13px] text-ink-muted">
          STAR-Tune AI · Academic AI/ML LoRA Fine-Tuning Milestone. Supports custom Qwen2.5-1.5B
          LoRA inference via FastAPI + PEFT and optional general-purpose assistance through the
          official Groq API.
        </p>
      </section>

      {/* Destructive */}
      <section className="bg-card border border-danger rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-danger">Clear Saved Answer History</h2>
          <p className="text-[13px] text-ink-muted mt-0.5">
            Permanently remove all locally saved STAR answers and session logs from this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-danger text-on-danger text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0"
        >
          Clear History
        </button>
      </section>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setConfirmOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-card border border-line rounded-2xl p-6 max-w-md w-full shadow-xl flex flex-col gap-4">
            <h3 id="clear-dialog-title" className="font-headline text-[20px] font-semibold text-ink">
              Clear Saved Answer History?
            </h3>
            <p className="text-[14px] text-ink-muted">
              This action cannot be undone. All locally stored STAR answers, comparison runs, and
              activity history will be removed.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-line text-[13px] font-semibold text-ink hover:bg-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  onClearAllHistory();
                }}
                className="px-4 py-2 rounded-lg bg-danger text-on-danger text-[13px] font-semibold hover:opacity-90 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
