import {CheckCircle2, ChevronDown, ExternalLink, Loader2, WifiOff} from 'lucide-react';
import {useState} from 'react';
import {ProviderStatusPanel} from '../components/ProviderStatusPanel';
import {GITHUB_REPO_URL} from '../data/defaults';
import {fetchProvidersStatus, testGroqConnection} from '../services/apiClient';
import {
  AnswerStyle,
  AppSettings,
  GroqTransportMode,
  ProvidersStatusResponse,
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
          'Enter a FastAPI backend URL first, or switch Backend Routing to Same-Origin.'
        );
      }
      const data = await fetchProvidersStatus(settings, true);
      onUpdateProvidersFromFastApi(data);

      const groqCheck = await testGroqConnection(settings);
      onUpdateProvidersFromFastApi(groqCheck.providers);

      setPingStatus({
        ok: groqCheck.connected || data.custom_lora.available,
        text: `Backend reachable · Groq: ${
          groqCheck.connected
            ? groqCheck.available
              ? `Connected (${groqCheck.model})`
              : `Model unavailable (${groqCheck.model})`
            : groqCheck.error || 'Disconnected'
        }`,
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
    <div className="max-w-3xl flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] lg:text-[32px] font-bold tracking-[-0.02em] text-ink">
          Settings
        </h1>
        <p className="text-[14px] text-ink-muted mt-1">
          Manage appearance, default answer style, and saved local history.
        </p>
      </div>

      {/* Appearance & Defaults */}
      <section className="bg-card border border-line rounded-xl p-6 shadow-xs flex flex-col gap-5">
        <h2 className="text-[16px] font-semibold text-ink">Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink">Theme</span>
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
            <span className="text-[13px] font-medium text-ink">Text size</span>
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

          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[13px] font-medium text-ink">Default answer style</span>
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
        </div>
      </section>

      {/* Application Info */}
      <section className="bg-card border border-line rounded-xl p-6 shadow-xs flex flex-col gap-2.5">
        <h2 className="text-[16px] font-semibold text-ink">Application information</h2>
        <p className="text-[13px] leading-[1.6] text-ink-muted">
          STAR-Tune AI combines a live Groq-powered STAR interview workspace with documented LoRA
          fine-tuning artifacts for <span className="font-mono text-ink">Qwen/Qwen2.5-1.5B-Instruct</span>.
        </p>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand hover:underline self-start"
        >
          <span>View repository on GitHub</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </section>

      {/* Clear History */}
      <section className="bg-card border border-danger/40 rounded-xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold text-danger">Clear saved answer history</h2>
          <p className="text-[13px] text-ink-muted mt-0.5">
            Remove all locally stored STAR answers and session counts from this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-danger text-on-danger text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer shrink-0"
        >
          Clear History
        </button>
      </section>

      {/* Collapsed Advanced Settings */}
      <details className="bg-card border border-line rounded-xl shadow-xs group">
        <summary className="px-6 py-4 flex items-center justify-between gap-3 cursor-pointer list-none font-semibold text-[15px] text-ink select-none">
          <span>Advanced settings (backend connection)</span>
          <ChevronDown
            className="w-4 h-4 text-ink-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="px-6 pb-6 pt-4 border-t border-line flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-ink">Backend routing</span>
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
                <option value="server">Same-Origin Server (/api/*)</option>
                <option value="fastapi">External FastAPI Server (Custom URL)</option>
              </select>
            </label>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="fastapi-url" className="text-[13px] font-medium text-ink">
                External FastAPI backend URL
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
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-line bg-card text-[13px] font-medium text-ink hover:bg-subtle transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {pinging && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>Test connection</span>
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
            </div>
          </div>

          <ProviderStatusPanel
            providers={providers}
            loading={providersLoading}
            onRefresh={onRefreshProviders}
            compact
          />
        </div>
      </details>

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
            <h3 id="clear-dialog-title" className="text-[18px] font-semibold text-ink">
              Clear saved answer history?
            </h3>
            <p className="text-[14px] text-ink-muted">
              This permanently removes all locally saved STAR answers and session counters from this
              browser.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-line text-[13px] font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  onClearAllHistory();
                }}
                className="px-4 py-2 rounded-lg bg-danger text-on-danger text-[13px] font-medium hover:opacity-90 cursor-pointer"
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
