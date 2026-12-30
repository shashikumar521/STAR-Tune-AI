import {
  ArrowLeft,
  BookmarkCheck,
  Database,
  FileEdit,
  GitCompareArrows,
  Globe,
  LayoutDashboard,
  Menu,
  Network,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {ReactNode, useState} from 'react';
import {AppRoute, AppSettings, ProvidersStatusResponse, TrainingRun} from '../types';
import {BrandLogo} from './BrandLogo';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  title: string;
  settings: AppSettings;
  providers: ProvidersStatusResponse | null;
  trainingRun: TrainingRun | null;
  children: ReactNode;
  headerRight?: ReactNode;
  backLink?: {label: string; route: AppRoute};
}

const NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  {route: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard},
  {route: 'workspace', label: 'Interview Workspace', shortLabel: 'Workspace', icon: FileEdit},
  {route: 'answers', label: 'My Answers', shortLabel: 'Answers', icon: BookmarkCheck},
  {
    route: 'comparison',
    label: 'Model Comparison',
    shortLabel: 'Compare',
    icon: GitCompareArrows,
  },
  {route: 'dataset', label: 'Dataset Explorer', shortLabel: 'Dataset', icon: Database},
  {
    route: 'training',
    label: 'Training Studio',
    shortLabel: 'Training',
    icon: SlidersHorizontal,
  },
  {route: 'model-info', label: 'Model Information', shortLabel: 'Model', icon: Network},
  {route: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings},
];

export function AppShell({
  route,
  onNavigate,
  title,
  settings,
  providers,
  trainingRun,
  children,
  headerRight,
  backLink,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeNavRoute: AppRoute = route === 'answer' ? 'workspace' : route;

  const sidebarStatusLabel =
    route === 'dataset'
      ? {heading: 'Dataset Format', value: 'ChatML JSONL'}
      : route === 'training'
        ? {
            heading: 'Colab Training Status',
            value: trainingRun
              ? trainingRun.isExample
                ? 'Example run preview'
                : `${trainingRun.completedEpochs}/${trainingRun.totalEpochs} epochs imported`
              : 'Training not completed',
          }
        : route === 'model-info'
          ? {heading: 'Base Architecture', value: 'Qwen2.5-1.5B-Instruct'}
          : settings.activeProvider === 'groq'
            ? {
                heading: 'Groq API (External)',
                value: providers?.groq.available
                  ? providers.groq.model
                  : 'Not configured',
              }
            : {
                heading: 'Custom LoRA Model',
                value: providers?.custom_lora.available
                  ? 'Adapter available'
                  : 'Adapter pending',
              };

  const handleSelect = (target: AppRoute) => {
    setDrawerOpen(false);
    onNavigate(target);
  };

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-sidebar text-sidebar-ink min-h-screen justify-between border-r border-sidebar-border sticky top-0 h-screen">
        <div className="flex flex-col min-h-0 overflow-y-auto">
          <button
            type="button"
            onClick={() => handleSelect('landing')}
            className="flex items-center gap-3 px-6 h-16 border-b border-sidebar-border text-left hover:bg-sidebar-surface/60 transition-colors cursor-pointer shrink-0"
          >
            <BrandLogo size={30} variant="dark" />
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-[16px] font-bold leading-tight tracking-tight truncate">
                STAR-Tune AI
              </span>
              <span className="text-[12px] opacity-75 leading-tight truncate">
                LoRA Interview Studio
              </span>
            </div>
          </button>

          <nav aria-label="Main navigation" className="p-4 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNavRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleSelect(item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-[14px] font-semibold transition-colors cursor-pointer whitespace-nowrap text-left ${
                    isActive
                      ? 'bg-brand-container text-on-brand-container'
                      : 'text-sidebar-ink/90 hover:bg-sidebar-surface hover:text-sidebar-ink'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-sidebar-border flex flex-col gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-lg bg-sidebar-surface">
            <p className="text-[11px] font-semibold opacity-70">{sidebarStatusLabel.heading}</p>
            <p className="font-mono text-[12px] mt-1 truncate">{sidebarStatusLabel.value}</p>
          </div>
          <button
            type="button"
            onClick={() => handleSelect('landing')}
            className="flex items-center gap-2 px-4 py-1.5 text-[12px] font-semibold opacity-80 hover:opacity-100 transition-opacity cursor-pointer"
          >
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Public Landing Page</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-sidebar text-sidebar-ink min-h-screen flex flex-col justify-between p-4 shadow-xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-sidebar-border">
                <div className="flex items-center gap-2.5">
                  <BrandLogo size={28} variant="dark" />
                  <span className="font-headline text-[16px] font-bold">STAR-Tune AI</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg hover:bg-sidebar-surface cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav aria-label="Mobile drawer navigation" className="mt-4 flex flex-col gap-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNavRoute === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => handleSelect(item.route)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-[14px] font-semibold transition-colors cursor-pointer text-left ${
                        isActive
                          ? 'bg-brand-container text-on-brand-container'
                          : 'hover:bg-sidebar-surface'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => handleSelect('landing')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sidebar-surface text-[13px] font-semibold cursor-pointer"
            >
              <Globe className="w-4 h-4" aria-hidden="true" />
              <span>Public Landing Page</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <header className="sticky top-0 z-20 h-16 bg-card border-b border-line px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg hover:bg-subtle text-ink cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            {backLink ? (
              <button
                type="button"
                onClick={() => onNavigate(backLink.route)}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{backLink.label}</span>
              </button>
            ) : (
              <span className="text-[16px] font-semibold text-ink truncate">{title}</span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerRight}
            {!backLink && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                aria-label="Settings"
                className="w-9 h-9 rounded-full bg-container text-brand text-[12px] font-semibold flex items-center justify-center hover:bg-container-high transition-colors cursor-pointer"
              >
                ST
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-card border-t border-line grid grid-cols-5 h-16"
      >
        {[
          {route: 'overview' as AppRoute, label: 'Overview', icon: LayoutDashboard},
          {route: 'workspace' as AppRoute, label: 'Workspace', icon: FileEdit},
          {route: 'answers' as AppRoute, label: 'Answers', icon: BookmarkCheck},
          {route: 'comparison' as AppRoute, label: 'Compare', icon: GitCompareArrows},
        ].map((item) => {
          const Icon = item.icon;
          const isActive = activeNavRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                isActive ? 'text-brand' : 'text-ink-muted'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-ink-muted cursor-pointer"
        >
          <Menu className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
