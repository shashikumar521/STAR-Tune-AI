import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Database,
  FileEdit,
  GitCompareArrows,
  HelpCircle,
  LineChart,
} from 'lucide-react';
import {AppRoute, TrainingRun} from '../types';

interface OverviewDashboardViewProps {
  onNavigate: (route: AppRoute) => void;
  questionsAttempted: number;
  savedAnswersCount: number;
  datasetTotalCount: number | null;
  trainingRun: TrainingRun | null;
  adapterAvailable: boolean;
}

export function OverviewDashboardView({
  onNavigate,
  questionsAttempted,
  savedAnswersCount,
  datasetTotalCount,
  trainingRun,
  adapterAvailable,
}: OverviewDashboardViewProps) {
  const trainingCompleted = Boolean(
    trainingRun && !trainingRun.isExample && trainingRun.completedEpochs > 0
  );

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] lg:text-[32px] font-bold tracking-[-0.02em] text-ink">
            Welcome to STAR-Tune AI
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            Track your interview preparation and access verified LoRA training results.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand text-on-brand text-[14px] font-medium hover:bg-brand-container transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <FileEdit className="w-4 h-4" aria-hidden="true" />
          <span>Open Interview Workspace</span>
        </button>
      </section>

      <section
        aria-label="Key project statistics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
      >
        <article className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink-muted">Questions attempted</span>
            <HelpCircle className="w-4 h-4 text-brand" aria-hidden="true" />
          </div>
          <p className="text-[30px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
            {questionsAttempted}
          </p>
        </article>

        <article className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink-muted">Saved answers</span>
            <Bookmark className="w-4 h-4 text-brand" aria-hidden="true" />
          </div>
          <p className="text-[30px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
            {savedAnswersCount}
          </p>
        </article>

        <article className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink-muted">Dataset size</span>
            <Database className="w-4 h-4 text-brand" aria-hidden="true" />
          </div>
          <p className="text-[30px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
            {datasetTotalCount !== null ? datasetTotalCount : '—'}
          </p>
        </article>

        <article className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink-muted">Training status</span>
            <CheckCircle2
              className={`w-4 h-4 ${trainingCompleted || adapterAvailable ? 'text-success' : 'text-ink-muted'}`}
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="text-[18px] font-semibold text-ink">
              {trainingCompleted
                ? 'Verified Complete'
                : adapterAvailable
                  ? 'Adapter Verified'
                  : 'Pending'}
            </p>
            {trainingCompleted && trainingRun && (
              <p className="text-[12px] text-ink-muted mt-0.5 font-mono tabular-nums">
                {trainingRun.completedEpochs}/{trainingRun.totalEpochs} epochs
              </p>
            )}
          </div>
        </article>
      </section>

      <section aria-label="Quick access" className="flex flex-col gap-4">
        <h2 className="text-[18px] font-semibold text-ink">Quick access</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              route: 'workspace' as AppRoute,
              title: 'Interview Workspace',
              description: 'Draft structured STAR answers using live Groq API generation.',
              icon: FileEdit,
            },
            {
              route: 'comparison' as AppRoute,
              title: 'Model Comparison',
              description: 'Review recorded base vs. fine-tuned LoRA evaluation outputs.',
              icon: GitCompareArrows,
            },
            {
              route: 'training' as AppRoute,
              title: 'Training Results',
              description: 'Inspect loss curves, hyperparameters, and saved adapter files.',
              icon: LineChart,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className="bg-card border border-line rounded-xl p-5 shadow-xs hover:border-brand transition-colors text-left cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-3">
                  <span className="w-9 h-9 rounded-lg bg-container text-brand flex items-center justify-center">
                    <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-[16px] font-semibold text-ink">{item.title}</h3>
                    <p className="text-[13px] leading-[1.5] text-ink-muted mt-1">
                      {item.description}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand">
                  <span>Open</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
