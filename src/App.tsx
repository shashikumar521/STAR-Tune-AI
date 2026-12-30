/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppShell} from './components/AppShell';
import {Toast} from './components/Toast';
import {DEFAULT_SETTINGS} from './data/defaults';
import {
  fetchAdapterValidationReport,
  fetchProvidersStatus,
  fetchTrainingMetrics,
  fetchTrainingStatus,
} from './services/apiClient';
import {
  AppRoute,
  AppSettings,
  DatasetRecord,
  ProvidersStatusResponse,
  StarAnswer,
  TrainingRun,
} from './types';
import {DatasetExplorerView} from './views/DatasetExplorerView';
import {GeneratedAnswerView} from './views/GeneratedAnswerView';
import {InterviewWorkspaceView} from './views/InterviewWorkspaceView';
import {LandingPageView} from './views/LandingPageView';
import {ModelComparisonView} from './views/ModelComparisonView';
import {MyAnswersView} from './views/MyAnswersView';
import {OverviewDashboardView} from './views/OverviewDashboardView';
import {SettingsView} from './views/SettingsView';
import {TrainingStudioView} from './views/TrainingStudioView';

const STORAGE_KEYS = {
  settings: 'star_tune_settings_v5',
  savedAnswers: 'star_tune_saved_answers_v2',
  dataset: 'star_tune_dataset_v2',
  stats: 'star_tune_stats_v2',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const VALID_ROUTES: AppRoute[] = [
  'landing',
  'overview',
  'workspace',
  'answer',
  'answers',
  'comparison',
  'dataset',
  'training',
  'model-info',
  'settings',
];

function getInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return 'landing';
  const raw = window.location.hash.replace(/^#\/?/, '').trim() as AppRoute;
  if (raw === 'model-info') return 'training';
  return VALID_ROUTES.includes(raw) ? raw : 'landing';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const stored = readJson<Partial<AppSettings>>(STORAGE_KEYS.settings, {});
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      activeProvider: 'groq',
      groqTransport: stored.groqTransport === 'fastapi' ? 'fastapi' : 'server',
    };
  });
  const [savedAnswers, setSavedAnswers] = useState<StarAnswer[]>(() =>
    readJson<StarAnswer[]>(STORAGE_KEYS.savedAnswers, []).filter((a) => !a.isDemo)
  );
  const [activeAnswer, setActiveAnswer] = useState<StarAnswer | null>(null);
  const [datasetRecords, setDatasetRecords] = useState<DatasetRecord[]>(() =>
    readJson<DatasetRecord[]>(STORAGE_KEYS.dataset, []).filter((r) => !r.isSample)
  );
  const [datasetTotalCount, setDatasetTotalCount] = useState<number | null>(null);
  const [trainingRun, setTrainingRun] = useState<TrainingRun | null>(null);
  const [stats, setStats] = useState<{questionsAttempted: number; answersGenerated: number}>(() =>
    readJson(STORAGE_KEYS.stats, {questionsAttempted: 0, answersGenerated: 0})
  );

  const [providers, setProviders] = useState<ProvidersStatusResponse | null>(null);
  const [providersLoading, setProvidersLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  const refreshProviders = useCallback(
    async (verify = false) => {
      setProvidersLoading(true);
      try {
        const status = await fetchProvidersStatus(settings, verify);
        setProviders(status);
      } catch (err) {
        setProviders({
          groq: {
            provider: 'groq',
            provider_name: 'Groq API',
            model: 'Not configured',
            connected: false,
            available: false,
            model_type: 'Hosted External LLM',
            configured: false,
            error:
              err instanceof Error
                ? err.message
                : 'Backend provider status endpoint could not be reached.',
          },
          custom_lora: {
            provider: 'custom-lora',
            provider_name: 'Custom LoRA Fine-Tuned Model',
            model: 'Qwen/Qwen2.5-1.5B-Instruct',
            base_model: 'Qwen/Qwen2.5-1.5B-Instruct',
            connected: false,
            available: false,
            loaded: false,
            model_type: 'Local / Self-Hosted PEFT LoRA Adapter',
            configured: true,
            error: 'Backend unreachable.',
          },
        });
      } finally {
        setProvidersLoading(false);
      }
    },
    [settings.customFastApiUrl, settings.groqTransport]
  );

  useEffect(() => {
    void refreshProviders(false);
  }, [refreshProviders]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchTrainingStatus(settings),
      fetchTrainingMetrics(settings),
      fetchAdapterValidationReport(settings),
    ])
      .then(([status, metrics, validation]) => {
        if (cancelled) return;
        if (validation.available && validation.report) {
          setDatasetTotalCount(validation.report.valid_records);
        }
        if (metrics.available && metrics.points.length > 0) {
          const m = status.training_metrics;
          const elapsed = status.elapsed_seconds ?? m?.elapsed_seconds ?? null;
          const durationLabel =
            typeof elapsed === 'number'
              ? `${Math.floor(elapsed / 60)}m ${Math.round(elapsed % 60)}s${m?.gpu ? ` · ${m.gpu}` : ''}`
              : 'Recorded';
          setTrainingRun({
            sourceName: metrics.source_file || './adapter/trainer_state.json',
            isExample: false,
            completedEpochs: status.completed_epochs ?? status.planned_config.epochs,
            totalEpochs: status.planned_config.epochs,
            finalTrainLoss: status.final_train_loss,
            finalEvalLoss: status.final_eval_loss,
            durationLabel,
            points: metrics.points.map((p) => ({
              step: p.step,
              epoch: p.epoch,
              loss: typeof p.loss === 'number' ? p.loss : undefined,
              evalLoss: typeof p.eval_loss === 'number' ? p.eval_loss : undefined,
              learningRate: typeof p.learning_rate === 'number' ? p.learning_rate : undefined,
            })),
            importedAt: new Date().toISOString(),
          });
        }
      })
      .catch(() => {
        /* leave state untouched when unreachable */
      });
    return () => {
      cancelled = true;
    };
  }, [settings.customFastApiUrl, settings.groqTransport]);

  // Apply light/dark/system theme
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    applyTheme();
    if (settings.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [settings.theme]);

  // Apply text size
  useEffect(() => {
    const map = {small: '14.5px', default: '16px', large: '17.5px'};
    document.documentElement.style.fontSize = map[settings.textSize] ?? '16px';
  }, [settings.textSize]);

  // Persist user data
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      /* ignore quota */
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.savedAnswers, JSON.stringify(savedAnswers));
    } catch {
      /* ignore */
    }
  }, [savedAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.dataset, JSON.stringify(datasetRecords));
    } catch {
      /* ignore */
    }
  }, [datasetRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
    } catch {
      /* ignore */
    }
  }, [stats]);

  useEffect(() => {
    const onHashChange = () => setRoute(getInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: AppRoute) => {
    const normalized: AppRoute = next === 'model-info' ? 'training' : next;
    setRoute(normalized);
    const nextHash = normalized === 'landing' ? '#/' : `#/${normalized}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({top: 0, behavior: 'auto'});
  };

  const isActiveAnswerSaved = useMemo(
    () => Boolean(activeAnswer && savedAnswers.some((item) => item.id === activeAnswer.id)),
    [savedAnswers, activeAnswer]
  );

  const handleAnswerGenerated = (answer: StarAnswer) => {
    setActiveAnswer(answer);
    setStats((prev) => ({
      questionsAttempted: prev.questionsAttempted + 1,
      answersGenerated: prev.answersGenerated + 1,
    }));
    navigate('answer');
    showToast('STAR answer generated via Groq API');
  };

  const handleSaveToggle = (answer: StarAnswer) => {
    setSavedAnswers((prev) => {
      const exists = prev.some((item) => item.id === answer.id);
      if (exists) {
        showToast('Removed from Saved Answers');
        return prev.filter((item) => item.id !== answer.id);
      }
      showToast('Saved to Saved Answers');
      return [answer, ...prev];
    });
  };

  const handleToggleFavorite = (id: string) => {
    setSavedAnswers((prev) =>
      prev.map((item) => (item.id === id ? {...item, favorite: !item.favorite} : item))
    );
  };

  const handleDeleteAnswer = (id: string) => {
    setSavedAnswers((prev) => prev.filter((item) => item.id !== id));
    showToast('Deleted answer');
  };

  const handleImportDataset = (records: DatasetRecord[], filename: string) => {
    setDatasetRecords(records);
    showToast(`Loaded ${records.length} records from ${filename}`);
  };

  const handleClearAllHistory = () => {
    setSavedAnswers([]);
    setActiveAnswer(null);
    setStats({questionsAttempted: 0, answersGenerated: 0});
    showToast('Cleared all saved answer history');
  };

  if (route === 'landing') {
    return (
      <>
        <LandingPageView onNavigate={navigate} />
        <Toast message={toast} />
      </>
    );
  }

  const pageMeta: Record<
    Exclude<AppRoute, 'landing'>,
    {title: string; backLink?: {label: string; route: AppRoute}}
  > = {
    overview: {title: 'Overview'},
    workspace: {title: 'Interview Workspace'},
    answer: {
      title: 'Generated Answer',
      backLink: {label: 'Back to Interview Workspace', route: 'workspace'},
    },
    answers: {title: 'Saved Answers'},
    comparison: {title: 'Model Comparison'},
    dataset: {title: 'Dataset Explorer'},
    training: {title: 'Training Results'},
    'model-info': {title: 'Training Results'},
    settings: {title: 'Settings'},
  };

  const effectiveRoute: Exclude<AppRoute, 'landing'> =
    route === 'answer' && !activeAnswer ? 'workspace' : route === 'model-info' ? 'training' : route;
  const meta = pageMeta[effectiveRoute];

  return (
    <>
      <AppShell
        route={effectiveRoute}
        onNavigate={navigate}
        title={meta.title}
        backLink={meta.backLink}
      >
        {effectiveRoute === 'overview' && (
          <OverviewDashboardView
            onNavigate={navigate}
            questionsAttempted={stats.questionsAttempted}
            savedAnswersCount={savedAnswers.length}
            datasetTotalCount={datasetTotalCount}
            trainingRun={trainingRun}
            adapterAvailable={Boolean(providers?.custom_lora.available)}
          />
        )}
        {effectiveRoute === 'workspace' && (
          <InterviewWorkspaceView
            settings={settings}
            providers={providers}
            onAnswerGenerated={handleAnswerGenerated}
          />
        )}
        {effectiveRoute === 'answer' && activeAnswer && (
          <GeneratedAnswerView
            answer={activeAnswer}
            isSaved={isActiveAnswerSaved}
            onSaveToggle={handleSaveToggle}
            onNavigate={navigate}
            onToast={showToast}
          />
        )}
        {effectiveRoute === 'answers' && (
          <MyAnswersView
            savedAnswers={savedAnswers}
            onOpenAnswer={(ans) => {
              setActiveAnswer(ans);
              navigate('answer');
            }}
            onToggleFavorite={handleToggleFavorite}
            onDeleteAnswer={handleDeleteAnswer}
            onNavigate={navigate}
            onToast={showToast}
          />
        )}
        {effectiveRoute === 'comparison' && <ModelComparisonView settings={settings} />}
        {effectiveRoute === 'dataset' && (
          <DatasetExplorerView
            records={datasetRecords}
            settings={settings}
            onImportRecords={handleImportDataset}
            onToast={showToast}
          />
        )}
        {effectiveRoute === 'training' && (
          <TrainingStudioView
            trainingRun={trainingRun}
            settings={settings}
            onToast={showToast}
          />
        )}
        {effectiveRoute === 'settings' && (
          <SettingsView
            settings={settings}
            providers={providers}
            providersLoading={providersLoading}
            onRefreshProviders={() => void refreshProviders(true)}
            onUpdateSettings={setSettings}
            onUpdateProvidersFromFastApi={(next) => setProviders(next)}
            onClearAllHistory={handleClearAllHistory}
            onToast={showToast}
          />
        )}
      </AppShell>
      <Toast message={toast} />
    </>
  );
}
