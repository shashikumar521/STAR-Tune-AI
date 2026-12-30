import {
  ArrowRight,
  Bookmark,
  Brain,
  Clock,
  Database,
  FileEdit,
  GitCompareArrows,
  HelpCircle,
  History,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {ProviderStatusPanel} from '../components/ProviderStatusPanel';
import {formatActivityTime} from '../data/defaults';
import {
  ActivityEvent,
  AppRoute,
  AppSettings,
  DatasetRecord,
  ProvidersStatusResponse,
  TrainingConfig,
  TrainingRun,
} from '../types';

interface OverviewDashboardViewProps {
  onNavigate: (route: AppRoute) => void;
  questionsAttempted: number;
  answersGenerated: number;
  savedAnswersCount: number;
  settings: AppSettings;
  providers: ProvidersStatusResponse | null;
  providersLoading: boolean;
  onRefreshProviders: () => void;
  trainingConfig: TrainingConfig;
  trainingRun: TrainingRun | null;
  datasetRecords: DatasetRecord[];
  activities: ActivityEvent[];
}

export function OverviewDashboardView({
  onNavigate,
  questionsAttempted,
  answersGenerated,
  savedAnswersCount,
  settings,
  providers,
  providersLoading,
  onRefreshProviders,
  trainingConfig,
  trainingRun,
  datasetRecords,
  activities,
}: OverviewDashboardViewProps) {
  const realDatasetCount = datasetRecords.filter((r) => !r.isSample).length;
  const fineTuningLabel = trainingRun
    ? trainingRun.isExample
      ? 'Example log loaded'
      : 'Colab run imported'
    : 'Training not completed';
  const fineTuningSub = trainingRun
    ? trainingRun.finalTrainLoss !== null
      ? `Final loss ${trainingRun.finalTrainLoss.toFixed(2)}`
      : `${trainingRun.completedEpochs}/${trainingRun.totalEpochs} epochs`
    : 'Awaiting Colab run import';

  const activeProviderLabel =
    settings.activeProvider === 'groq'
      ? providers?.groq.available
        ? 'Groq API (External)'
        : 'Groq API unavailable'
      : providers?.custom_lora.available
        ? 'Custom LoRA ready'
        : 'LoRA adapter pending';

  return (
    <div className="flex flex-col gap-8">
      {/* Page Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
            Welcome to STAR-Tune AI
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            Monitor your LoRA fine-tuning milestone, separate model providers, and interview
            preparation activity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[40px] rounded-lg bg-brand text-on-brand text-[14px] font-semibold hover:bg-brand-container transition-colors cursor-pointer self-start whitespace-nowrap"
        >
          <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Generate an Answer</span>
        </button>
      </section>

      {/* Metrics */}
      <section
        aria-label="Preparation and model metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch"
      >
        <article className="bg-card border border-line rounded-xl p-6 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted">Questions Attempted</span>
            <HelpCircle className="w-5 h-5 text-brand" aria-hidden="true" />
          </div>
          <div>
            <p className="font-headline text-[28px] font-semibold text-ink tabular-nums leading-tight">
              {questionsAttempted}
            </p>
            <p className="text-[12px] text-ink-muted mt-1">
              {questionsAttempted > 0 ? 'Recorded this session' : 'Ready for live session'}
            </p>
          </div>
        </article>

        <article className="bg-card border border-line rounded-xl p-6 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted">Answers Generated</span>
            <Brain className="w-5 h-5 text-brand" aria-hidden="true" />
          </div>
          <div>
            <p className="font-headline text-[28px] font-semibold text-ink tabular-nums leading-tight">
              {answersGenerated}
            </p>
            <p className="text-[12px] text-ink-muted mt-1">
              {answersGenerated > 0 ? 'Structured STAR outputs' : activeProviderLabel}
            </p>
          </div>
        </article>

        <article className="bg-card border border-line rounded-xl p-6 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted">Saved Answers</span>
            <Bookmark className="w-5 h-5 text-brand" aria-hidden="true" />
          </div>
          <div>
            <p className="font-headline text-[28px] font-semibold text-ink tabular-nums leading-tight">
              {savedAnswersCount}
            </p>
            <p className="text-[12px] text-ink-muted mt-1">
              {savedAnswersCount > 0 ? 'Stored locally in browser' : 'No saved responses yet'}
            </p>
          </div>
        </article>

        <article className="bg-card border border-line rounded-xl p-6 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted">Fine-Tuning Status</span>
            <Clock
              className={`w-5 h-5 ${trainingRun && !trainingRun.isExample ? 'text-success' : 'text-warning'}`}
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="text-[16px] font-semibold text-ink leading-snug">{fineTuningLabel}</p>
            <p className="text-[12px] text-ink-muted mt-1">{fineTuningSub}</p>
          </div>
        </article>
      </section>

      {/* Dual Model Provider Status Panel */}
      <ProviderStatusPanel
        providers={providers}
        loading={providersLoading}
        onRefresh={onRefreshProviders}
      />

      {/* LoRA Config Summary & Quick Access */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-card border border-line rounded-xl p-6 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
            <div>
              <h2 className="font-headline text-[20px] font-semibold text-ink">
                LoRA Milestone Overview
              </h2>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Primary academic fine-tuning target &amp; dataset summary
              </p>
            </div>
            <span
              className={`text-[12px] font-semibold ${
                providers?.custom_lora.available ? 'text-success' : 'text-warning'
              }`}
            >
              {providers?.custom_lora.available ? 'Adapter Available' : 'Adapter Pending'}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-subtle">
              <dt className="text-[12px] font-semibold text-ink-muted">Target Base Model</dt>
              <dd className="font-mono text-[13px] font-medium text-ink mt-1">
                {trainingConfig.baseModel}
              </dd>
            </div>
            <div className="p-4 rounded-lg bg-subtle">
              <dt className="text-[12px] font-semibold text-ink-muted">LoRA Configuration</dt>
              <dd className="font-mono text-[13px] font-medium text-ink mt-1 tabular-nums">
                r={trainingConfig.loraRank}, alpha={trainingConfig.loraAlpha}, dropout=
                {trainingConfig.loraDropout}
              </dd>
            </div>
            <div className="p-4 rounded-lg bg-subtle">
              <dt className="text-[12px] font-semibold text-ink-muted">
                Training Completion Status
              </dt>
              <dd
                className={`text-[14px] font-semibold mt-1 ${
                  trainingRun && !trainingRun.isExample ? 'text-success' : 'text-warning'
                }`}
              >
                {fineTuningLabel}
              </dd>
            </div>
            <div className="p-4 rounded-lg bg-subtle">
              <dt className="text-[12px] font-semibold text-ink-muted">Active Workspace Provider</dt>
              <dd className="font-mono text-[13px] font-medium text-ink mt-1">
                {settings.activeProvider === 'groq'
                  ? 'Groq API (External)'
                  : 'Custom LoRA Model'}
              </dd>
            </div>
          </dl>

          <div className="p-4 rounded-lg border border-line bg-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-ink">Dataset Information</p>
              <p className="text-[12px] text-ink-muted mt-0.5">
                {realDatasetCount > 0
                  ? `${realDatasetCount} imported ChatML JSONL records ready`
                  : 'ChatML JSONL format · Ready for Colab SFTTrainer'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dataset')}
              className="text-[13px] font-semibold text-brand hover:underline cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              Inspect Dataset →
            </button>
          </div>
        </div>

        {/* Quick Access */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-ink">Quick Access</h2>
          <div className="flex flex-col gap-2.5">
            {[
              {
                route: 'workspace' as AppRoute,
                title: 'Generate an answer',
                desc: 'Structure your experience with LoRA or optional Groq',
                icon: FileEdit,
              },
              {
                route: 'comparison' as AppRoute,
                title: 'Compare models',
                desc: 'Official Base vs. LoRA + External Groq tab',
                icon: GitCompareArrows,
              },
              {
                route: 'dataset' as AppRoute,
                title: 'Explore dataset',
                desc: 'Inspect or import instruction-following JSONL records',
                icon: Database,
              },
              {
                route: 'training' as AppRoute,
                title: 'View training results',
                desc: 'Review LoRA hyperparameters & Colab logs',
                icon: SlidersHorizontal,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="bg-card border border-line rounded-xl p-4 hover:border-brand hover:bg-subtle transition-colors flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-10 h-10 rounded-lg bg-container flex items-center justify-center text-brand shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-ink truncate">{item.title}</h3>
                      <p className="text-[12px] text-ink-muted truncate">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-[18px] h-[18px] text-ink-muted shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Activity */}
      <section className="bg-card border border-line rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-headline text-[20px] font-semibold text-ink">Recent Activity</h2>
          <span className="text-[12px] font-semibold text-ink-muted">Live Session Log</span>
        </div>

        {activities.length === 0 ? (
          <div className="py-10 px-4 text-center flex flex-col items-center gap-2 border border-dashed border-line rounded-lg bg-canvas">
            <History className="w-7 h-7 text-ink-muted" aria-hidden="true" />
            <p className="text-[15px] font-semibold text-ink">
              No inference or training events recorded yet
            </p>
            <p className="text-[13px] text-ink-muted max-w-md">
              Generate a STAR answer, run a side-by-side comparison, or import a JSONL dataset or
              Colab log to populate this timeline.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {activities.slice(0, 8).map((ev) => (
              <li
                key={ev.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-ink truncate">{ev.title}</p>
                  <p className="text-[12px] text-ink-muted truncate">{ev.detail}</p>
                </div>
                <span className="font-mono text-[11px] text-ink-muted shrink-0 tabular-nums">
                  {formatActivityTime(ev.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
