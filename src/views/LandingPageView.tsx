import {
  ArrowRight,
  BadgeCheck,
  BookmarkCheck,
  Braces,
  ClipboardList,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  GitCompareArrows,
  Layers,
  LineChart,
  MapPin,
  Network,
  Server,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {useState} from 'react';
import {BrandLogo} from '../components/BrandLogo';
import {GITHUB_REPO_URL} from '../data/defaults';
import {AppRoute} from '../types';

interface LandingPageViewProps {
  onNavigate: (route: AppRoute) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_neural_star_1798636529419.jpg';

const STAR_STEPS = [
  {
    key: 'situation',
    title: 'Situation',
    description: 'Set the context, environment, and technical problem concisely.',
    icon: MapPin,
  },
  {
    key: 'task',
    title: 'Task',
    description: 'Clarify your specific role, responsibility, and objective.',
    icon: ClipboardList,
  },
  {
    key: 'action',
    title: 'Action',
    description: 'Detail the concrete steps, tools, and engineering decisions taken.',
    icon: Wrench,
  },
  {
    key: 'result',
    title: 'Result',
    description: 'State the grounded outcome without inventing unsupported claims.',
    icon: BadgeCheck,
  },
];

const FEATURES = [
  {
    title: 'Interview Workspace',
    description:
      'Turn project notes into four-part STAR answers with live Groq API generation, copy, save, and export.',
    route: 'workspace' as AppRoute,
    icon: Sparkles,
  },
  {
    title: 'Saved Answers',
    description:
      'Store, search, filter, favourite, and export your prepared interview responses locally in the browser.',
    route: 'answers' as AppRoute,
    icon: BookmarkCheck,
  },
  {
    title: 'Model Comparison',
    description:
      'Inspect recorded base vs. LoRA fine-tuned evaluations run on identical prompts and decoding settings.',
    route: 'comparison' as AppRoute,
    icon: GitCompareArrows,
  },
  {
    title: 'Training Results',
    description:
      'Review verified Colab training metrics, loss curves, adapter configuration, and downloadable notebook.',
    route: 'training' as AppRoute,
    icon: LineChart,
  },
];

const TECH_STACK = [
  {label: 'React & TypeScript', icon: Code2},
  {label: 'FastAPI & Express', icon: Server},
  {label: 'Qwen2.5-1.5B-Instruct', icon: Network},
  {label: 'PEFT (LoRA)', icon: Layers},
  {label: 'TRL SFTTrainer', icon: Cpu},
  {label: 'ChatML JSONL', icon: Braces},
  {label: 'Dataset Validation', icon: Database},
  {label: 'Groq API', icon: Sparkles},
];

export function LandingPageView({onNavigate}: LandingPageViewProps) {
  const [heroError, setHeroError] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-sm border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
            className="flex items-center gap-2.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <BrandLogo size={30} variant="light" />
            <span className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
              STAR-Tune AI
            </span>
          </button>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6">
            <a
              href="#methodology"
              className="text-[14px] font-medium text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              STAR Method
            </a>
            <a
              href="#features"
              className="text-[14px] font-medium text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <a
              href="#lora"
              className="text-[14px] font-medium text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              LoRA Fine-Tuning
            </a>
            <a
              href="#stack"
              className="text-[14px] font-medium text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              Tech Stack
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-line bg-card text-ink text-[14px] font-medium hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-brand text-on-brand text-[14px] font-medium hover:bg-brand-container transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Preparing
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="py-14 lg:py-20 border-b border-line bg-canvas">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <h1 className="text-[36px] leading-[1.15] sm:text-[44px] lg:text-[48px] font-bold tracking-[-0.025em] text-ink text-balance">
                Structured STAR interview answers grounded in your real experience.
              </h1>

              <p className="text-[16px] leading-[1.65] text-ink-muted max-w-[58ch]">
                STAR-Tune AI pairs a clean interview preparation workspace powered by live Groq API
                generation with documented LoRA fine-tuning of{' '}
                <span className="font-mono text-[14px] text-ink">Qwen2.5-1.5B-Instruct</span>.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('workspace')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-brand text-on-brand text-[14px] font-medium hover:bg-brand-container transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Start Preparing</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-line bg-card text-ink text-[14px] font-medium hover:bg-subtle transition-colors whitespace-nowrap"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-line bg-card shadow-sm">
                {!heroError ? (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="Geometric indigo neural network converging into a four-point STAR emblem"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroError(true)}
                    className="w-full aspect-[4/3] object-cover block bg-subtle"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] bg-subtle flex flex-col items-center justify-center p-8 text-center">
                    <BrandLogo size={56} variant="light" />
                    <p className="text-[16px] font-semibold text-ink mt-4">STAR-Tune AI</p>
                    <p className="text-[13px] text-ink-muted mt-1">
                      Situation · Task · Action · Result
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* STAR Methodology */}
        <section id="methodology" className="py-14 lg:py-16 border-b border-line bg-subtle">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl mb-8">
              <h2 className="text-[26px] lg:text-[30px] font-bold tracking-[-0.02em] text-ink">
                The STAR methodology
              </h2>
              <p className="text-[15px] leading-[1.6] text-ink-muted mt-2">
                Every generated response organizes candidate notes into four clear sections.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {STAR_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.key}
                    className="bg-card border border-line rounded-xl p-5 shadow-xs flex flex-col gap-3"
                  >
                    <div className="w-9 h-9 rounded-lg bg-container flex items-center justify-center text-brand">
                      <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                    </div>
                    <h3 className="text-[16px] font-semibold text-ink">{item.title}</h3>
                    <p className="text-[14px] leading-[1.55] text-ink-muted">{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Application Features */}
        <section id="features" className="py-14 lg:py-16 border-b border-line bg-canvas">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl mb-8">
              <h2 className="text-[26px] lg:text-[30px] font-bold tracking-[-0.02em] text-ink">
                Core application features
              </h2>
              <p className="text-[15px] leading-[1.6] text-ink-muted mt-2">
                Focused tools for drafting interview answers and inspecting real LoRA training
                evidence.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <button
                    key={feat.route}
                    type="button"
                    onClick={() => onNavigate(feat.route)}
                    className="bg-card border border-line rounded-xl p-6 shadow-xs text-left hover:border-brand transition-colors cursor-pointer flex items-start gap-4"
                  >
                    <span className="w-10 h-10 rounded-lg bg-container text-brand flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[16px] font-semibold text-ink">{feat.title}</h3>
                      <p className="text-[14px] leading-[1.55] text-ink-muted mt-1">
                        {feat.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* LoRA Fine-Tuning */}
        <section id="lora" className="py-14 lg:py-16 border-b border-line bg-subtle">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col gap-3">
              <h2 className="text-[26px] lg:text-[30px] font-bold tracking-[-0.02em] text-ink">
                Parameter-efficient LoRA fine-tuning
              </h2>
              <p className="text-[15px] leading-[1.65] text-ink-muted max-w-[62ch]">
                Instead of modifying all parameters of{' '}
                <span className="font-mono text-[13px] text-ink">Qwen/Qwen2.5-1.5B-Instruct</span>,
                Low-Rank Adaptation freezes base weights and trains lightweight adapter matrices on
                200 validated ChatML STAR examples. Training ran on a Google Colab Tesla T4 GPU and
                all recorded weights, metrics, and evaluation outputs are preserved in the
                repository.
              </p>
            </div>

            <div className="lg:col-span-5 bg-card border border-line rounded-xl p-6 flex flex-col gap-4 shadow-xs">
              <dl className="grid grid-cols-2 gap-4 text-[13px]">
                <div>
                  <dt className="text-ink-muted">Base model</dt>
                  <dd className="font-mono font-medium text-ink mt-0.5">Qwen2.5-1.5B</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Adapter</dt>
                  <dd className="font-mono font-medium text-ink mt-0.5">r=8, α=16, p=0.05</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Dataset split</dt>
                  <dd className="font-mono font-medium text-ink mt-0.5">160 train / 40 val</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Epochs</dt>
                  <dd className="font-mono font-medium text-ink mt-0.5">3 completed</dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => onNavigate('training')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-line text-[14px] font-medium text-brand hover:bg-subtle transition-colors cursor-pointer"
              >
                <span>View Training Results</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Tech Stack */}
        <section id="stack" className="py-14 lg:py-16 bg-canvas">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-[26px] lg:text-[30px] font-bold tracking-[-0.02em] text-ink mb-8">
              Technology stack
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {TECH_STACK.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="px-4 py-3.5 rounded-xl bg-card border border-line flex items-center gap-3"
                  >
                    <Icon className="w-[18px] h-[18px] text-brand shrink-0" aria-hidden="true" />
                    <span className="text-[13px] font-medium text-ink truncate">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-sidebar text-sidebar-ink py-8 border-t border-sidebar-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={24} variant="dark" />
            <span className="text-[14px] font-medium">STAR-Tune AI</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-[13px]">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="text-sidebar-ink/85 hover:text-sidebar-ink cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => onNavigate('comparison')}
              className="text-sidebar-ink/85 hover:text-sidebar-ink cursor-pointer"
            >
              Model Comparison
            </button>
            <button
              type="button"
              onClick={() => onNavigate('training')}
              className="text-sidebar-ink/85 hover:text-sidebar-ink cursor-pointer"
            >
              Training Results
            </button>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sidebar-ink/85 hover:text-sidebar-ink"
            >
              <span>GitHub</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
