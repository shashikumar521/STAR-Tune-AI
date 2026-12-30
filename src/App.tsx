/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppShell} from './components/AppShell';
import {Toast} from './components/Toast';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TRAINING_CONFIG,
  DEMO_ANSWERS,
  DEMO_COMPARISON,
  makeActivity,
  SAMPLE_DATASET_RECORDS,
} from './data/defaults';
import {
  ActivityEvent,
  AppRoute,
  AppSettings,
  ComparisonRun,
  DatasetRecord,
  ExternalGroqComparisonRun,
  ModelProviderId,
  ProvidersStatusResponse,
  StarAnswer,
  TrainingConfig,
  TrainingRun,
} from './types';
import {fetchProvidersStatus} from './services/apiClient';
import {DatasetExplorerView} from './views/DatasetExplorerView';
import {GeneratedAnswerView} from './views/GeneratedAnswerView';
import {InterviewWorkspaceView} from './views/InterviewWorkspaceView';
import {LandingPageView} from './views/LandingPageView';
import {ModelComparisonView} from './views/ModelComparisonView';
import {ModelInfoView} from './views/ModelInfoView';
import {MyAnswersView} from './views/MyAnswersView';
import {OverviewDashboardView} from './views/OverviewDashboardView';
import {SettingsView} from './views/SettingsView';
import {TrainingStudioView} from './views/TrainingStudioView';

const STORAGE_KEYS = {
  settings: 'star_tune_settings_v4',
  savedAnswers: 'star_tune_saved_answers_v1',
  comparisons: 'star_tune_comparisons_v1',
  externalComparisons: 'star_tune_external_comparisons_v1',
  dataset: 'star_tune_dataset_v1',
  trainingConfig: 'star_tune_training_config_v1',
  trainingRun: 'star_tune_training_run_v1',
  activities: 'star_tune_activities_v1',
  stats: 'star_tune_stats_v1',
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
  return VALID_ROUTES.includes(raw) ? raw : 'landing';
}

function normalizeAnswers(raw: StarAnswer[]): StarAnswer[] {
  return raw.map((item) => ({
    ...item,
    provider: item.provider ?? (item.isDemo ? 'demo' : 'custom-lora'),
  }));
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const stored = readJson<Partial<AppSettings>>(STORAGE_KEYS.settings, {});
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      activeProvider: stored.activeProvider === 'groq' ? 'groq' : 'custom-lora',
      groqTransport: stored.groqTransport === 'fastapi' ? 'fastapi' : 'server',
    };
  });
  const [savedAnswers, setSavedAnswers] = useState<StarAnswer[]>(() =>
    normalizeAnswers(readJson<StarAnswer[]>(STORAGE_KEYS.savedAnswers, DEMO_ANSWERS))
  );
  const [activeAnswer, setActiveAnswer] = useState<StarAnswer>(DEMO_ANSWERS[0]);
  const [showEmptyAnswersPreview, setShowEmptyAnswersPreview] = useState(false);

  const [comparisonHistory, setComparisonHistory] = useState<ComparisonRun[]>(() =>
    readJson<ComparisonRun[]>(STORAGE_KEYS.comparisons, [])
  );
  const [externalComparisonHistory, setExternalComparisonHistory] = useState<
    ExternalGroqComparisonRun[]
  >(() => readJson<ExternalGroqComparisonRun[]>(STORAGE_KEYS.externalComparisons, []));
  const [activeComparison, setActiveComparison] = useState<ComparisonRun>(
    () => comparisonHistory[0] ?? DEMO_COMPARISON
  );

  const [datasetRecords, setDatasetRecords] = useState<DatasetRecord[]>(() =>
    readJson<DatasetRecord[]>(STORAGE_KEYS.dataset, SAMPLE_DATASET_RECORDS)
  );
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>(() => ({
    ...DEFAULT_TRAINING_CONFIG,
    ...readJson<Partial<TrainingConfig>>(STORAGE_KEYS.trainingConfig, {}),
  }));
  const [trainingRun, setTrainingRun] = useState<TrainingRun | null>(() =>
    readJson<TrainingRun | null>(STORAGE_KEYS.trainingRun, null)
  );
  const [activities, setActivities] = useState<ActivityEvent[]>(() =>
    readJson<ActivityEvent[]>(STORAGE_KEYS.activities, [])
  );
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
            model_type: 'Hosted External LLM (General Assistance)',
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

  // Apply light/dark theme to <html>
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

  // Apply text size scaling
  useEffect(() => {
    const map = {small: '14.5px', default: '16px', large: '17.5px'};
    document.documentElement.style.fontSize = map[settings.textSize] ?? '16px';
  }, [settings.textSize]);

  // Persist to localStorage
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
      localStorage.setItem(STORAGE_KEYS.comparisons, JSON.stringify(comparisonHistory));
    } catch {
      /* ignore */
    }
  }, [comparisonHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.externalComparisons,
        JSON.stringify(externalComparisonHistory)
      );
    } catch {
      /* ignore */
    }
  }, [externalComparisonHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.dataset, JSON.stringify(datasetRecords));
    } catch {
      /* ignore */
    }
  }, [datasetRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.trainingConfig, JSON.stringify(trainingConfig));
    } catch {
      /* ignore */
    }
  }, [trainingConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.trainingRun, JSON.stringify(trainingRun));
    } catch {
      /* ignore */
    }
  }, [trainingRun]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(activities.slice(0, 30)));
    } catch {
      /* ignore */
    }
  }, [activities]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
    } catch {
      /* ignore */
    }
  }, [stats]);

  const logActivity = (
    type: ActivityEvent['type'],
    title: string,
    detail: string
  ) => {
    setActivities((prev) => [makeActivity(type, title, detail), ...prev].slice(0, 30));
  };

  useEffect(() => {
    const onHashChange = () => setRoute(getInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    const nextHash = next === 'landing' ? '#/' : `#/${next}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({top: 0, behavior: 'auto'});
  };

  const isActiveAnswerSaved = useMemo(
    () => savedAnswers.some((item) => item.id === activeAnswer.id),
    [savedAnswers, activeAnswer.id]
  );

  const nonDemoSavedCount = savedAnswers.filter((a) => !a.isDemo).length;

  const handleAnswerGenerated = (answer: StarAnswer) => {
    setActiveAnswer(answer);
    setStats((prev) => ({
      questionsAttempted: prev.questionsAttempted + 1,
      answersGenerated: prev.answersGenerated + 1,
    }));
    logActivity(
      'generate',
      answer.provider === 'groq' ? 'Generated via Groq API (External)' : 'Generated via Custom LoRA Model',
      answer.question
    );
    navigate('answer');
    showToast(
      answer.provider === 'groq'
        ? 'Generated via Groq API (External)'
        : 'Generated via Custom LoRA Model'
    );
  };

  const handleUpdateProvider = (provider: ModelProviderId) => {
    setSettings((prev) => ({...prev, activeProvider: provider}));
  };

  const handleSaveToggle = (answer: StarAnswer) => {
    setSavedAnswers((prev) => {
      const exists = prev.some((item) => item.id === answer.id);
      if (exists) {
        showToast('Removed from My Answers');
        return prev.filter((item) => item.id !== answer.id);
      }
      setShowEmptyAnswersPreview(false);
      logActivity('save', 'Saved STAR answer', answer.question);
      showToast('Saved to My Answers');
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

  const handleComparisonComplete = (run: ComparisonRun) => {
    setActiveComparison(run);
    setComparisonHistory((prev) => [run, ...prev].slice(0, 20));
    logActivity('compare', 'Ran Base vs. LoRA comparison', run.prompt);
    showToast('Official LoRA comparison complete');
  };

  const handleExternalComparisonComplete = (run: ExternalGroqComparisonRun) => {
    setExternalComparisonHistory((prev) => [run, ...prev].slice(0, 20));
    logActivity('compare', 'Ran external Groq comparison', run.prompt);
    showToast('External Groq run complete');
  };

  const handleImportDataset = (records: DatasetRecord[], filename: string) => {
    setDatasetRecords(records);
    logActivity('dataset', 'Imported JSONL dataset', `${records.length} records from ${filename}`);
    showToast(`Imported ${records.length} records from ${filename}`);
  };

  const handleImportTrainingRun = (run: TrainingRun | null) => {
    setTrainingRun(run);
    if (run && !run.isExample) {
      logActivity('training', 'Imported Colab training log', run.sourceName);
    }
  };

  const handleClearAllHistory = () => {
    setSavedAnswers([]);
    setComparisonHistory([]);
    setExternalComparisonHistory([]);
    setActiveComparison(DEMO_COMPARISON);
    setActivities([]);
    setStats({questionsAttempted: 0, answersGenerated: 0});
    showToast('Cleared all saved answer history');
  };

  if (route === 'landing') {
    return (
      <>
        <LandingPageView
          onNavigate={navigate}
          onInspectDemoAnswer={() => {
            setActiveAnswer(DEMO_ANSWERS[0]);
            navigate('answer');
          }}
        />
        <Toast message={toast} />
      </>
    );
  }

  const pageMeta: Record<
    Exclude<AppRoute, 'landing'>,
    {title: string; headerRight?: React.ReactNode; backLink?: {label: string; route: AppRoute}}
  > = {
    overview: {
      title: 'Overview',
      headerRight: (
        <span
          className={`hidden sm:inline-flex items-center text-[12px] font-semibold ${
            providers?.custom_lora.available ? 'text-success' : 'text-warning'
          }`}
        >
          {providers?.custom_lora.available
            ? 'LoRA Adapter Available'
            : providers?.groq.available
              ? 'Groq API Ready (LoRA Pending)'
              : 'Awaiting Backend Setup'}
        </span>
      ),
    },
    workspace: {
      title: 'Interview Workspace',
      headerRight: (
        <span
          className={`hidden sm:inline-flex items-center text-[12px] font-semibold ${
            settings.activeProvider === 'groq'
              ? providers?.groq.available
                ? 'text-accent'
                : 'text-warning'
              : providers?.custom_lora.available
                ? 'text-success'
                : 'text-warning'
          }`}
        >
          {settings.activeProvider === 'groq'
            ? providers?.groq.available
              ? 'Groq API (External)'
              : 'Groq Not Configured'
            : providers?.custom_lora.available
              ? 'Custom LoRA Active'
              : 'LoRA Adapter Pending'}
        </span>
      ),
    },
    answer: {
      title: 'Generated STAR Answer',
      backLink: {label: 'Back to Workspace', route: 'workspace'},
      headerRight: activeAnswer.isDemo ? (
        <span className="text-[12px] font-semibold text-warning">
          Demo Preview — Not Live Inference
        </span>
      ) : activeAnswer.provider === 'groq' ? (
        <span className="text-[12px] font-semibold text-accent">
          External Groq API Output
        </span>
      ) : (
        <span className="text-[12px] font-semibold text-success">Custom LoRA Output</span>
      ),
    },
    answers: {
      title: 'My Answers',
    },
    comparison: {
      title: 'Model Comparison',
      headerRight: (
        <span className="hidden sm:inline text-[12px] font-semibold text-ink-muted">
          {providers?.custom_lora.available
            ? 'Official Base vs. LoRA Ready'
            : 'Adapter Pending — External Groq Tab Available'}
        </span>
      ),
    },
    dataset: {
      title: 'Dataset Explorer',
    },
    training: {
      title: 'Training Studio',
      headerRight: (
        <span
          className={`hidden sm:inline text-[12px] font-semibold ${
            trainingRun && !trainingRun.isExample ? 'text-success' : 'text-warning'
          }`}
        >
          {trainingRun
            ? trainingRun.isExample
              ? 'Example Run Preview'
              : 'Colab Log Imported'
            : 'Training not completed'}
        </span>
      ),
    },
    'model-info': {
      title: 'Model Information',
    },
    settings: {
      title: 'Settings',
      headerRight: (
        <span className="hidden sm:inline text-[12px] font-semibold text-ink-muted">
          Providers &amp; Backend Config
        </span>
      ),
    },
  };

  const meta = pageMeta[route];

  return (
    <>
      <AppShell
        route={route}
        onNavigate={navigate}
        title={meta.title}
        settings={settings}
        providers={providers}
        trainingRun={trainingRun}
        headerRight={meta.headerRight}
        backLink={meta.backLink}
      >
        {route === 'overview' && (
          <OverviewDashboardView
            onNavigate={navigate}
            questionsAttempted={stats.questionsAttempted}
            answersGenerated={stats.answersGenerated}
            savedAnswersCount={nonDemoSavedCount}
            settings={settings}
            providers={providers}
            providersLoading={providersLoading}
            onRefreshProviders={() => void refreshProviders(true)}
            trainingConfig={trainingConfig}
            trainingRun={trainingRun}
            datasetRecords={datasetRecords}
            activities={activities}
          />
        )}
        {route === 'workspace' && (
          <InterviewWorkspaceView
            settings={settings}
            providers={providers}
            onUpdateProvider={handleUpdateProvider}
            onNavigate={navigate}
            onViewDemoOutput={() => {
              setActiveAnswer(DEMO_ANSWERS[0]);
              navigate('answer');
            }}
            onAnswerGenerated={handleAnswerGenerated}
          />
        )}
        {route === 'answer' && (
          <GeneratedAnswerView
            answer={activeAnswer}
            isSaved={isActiveAnswerSaved}
            onSaveToggle={handleSaveToggle}
            onNavigate={navigate}
            onToast={showToast}
          />
        )}
        {route === 'answers' && (
          <MyAnswersView
            savedAnswers={savedAnswers}
            showDemoFallback={showEmptyAnswersPreview}
            onToggleDemoFallback={() => setShowEmptyAnswersPreview((v) => !v)}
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
        {route === 'comparison' && (
          <ModelComparisonView
            activeComparison={activeComparison}
            history={comparisonHistory}
            externalHistory={externalComparisonHistory}
            settings={settings}
            providers={providers}
            onRunComplete={handleComparisonComplete}
            onExternalRunComplete={handleExternalComparisonComplete}
            onSelectHistory={(run) => setActiveComparison(run)}
          />
        )}
        {route === 'dataset' && (
          <DatasetExplorerView
            records={datasetRecords}
            settings={settings}
            onImportRecords={handleImportDataset}
            onToast={showToast}
          />
        )}
        {route === 'training' && (
          <TrainingStudioView
            config={trainingConfig}
            trainingRun={trainingRun}
            settings={settings}
            onUpdateConfig={setTrainingConfig}
            onImportTrainingRun={handleImportTrainingRun}
            onToast={showToast}
          />
        )}
        {route === 'model-info' && (
          <ModelInfoView
            settings={settings}
            providers={providers}
            providersLoading={providersLoading}
            onRefreshProviders={() => void refreshProviders(true)}
            onToast={showToast}
          />
        )}
        {route === 'settings' && (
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
