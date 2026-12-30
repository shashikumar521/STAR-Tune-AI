import {
  ArrowRight,
  BadgeCheck,
  Braces,
  ClipboardList,
  Cloud,
  Code2,
  Cpu,
  Eye,
  GitCompareArrows,
  Layers,
  MapPin,
  Network,
  PlayCircle,
  Sliders,
  Sparkles,
  Wrench,
  Webhook,
} from 'lucide-react';
import {useState} from 'react';
import {BrandLogo} from '../components/BrandLogo';
import {AppRoute} from '../types';

interface LandingPageViewProps {
  onNavigate: (route: AppRoute) => void;
  onInspectDemoAnswer: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_neural_star_1798636529419.jpg';

const STAR_CARDS = [
  {
    key: 'situation',
    label: 'SITUATION',
    title: 'Situation',
    preview:
      'Our analytics pipeline experienced 4.2s query latency during peak academic dataset ingestion.',
    description:
      'Understand the background. Set the technical context, constraints, and team environment concisely.',
    icon: MapPin,
  },
  {
    key: 'task',
    label: 'TASK',
    title: 'Task',
    preview:
      'I was responsible for reducing p95 response time under 500ms without increasing cluster cost.',
    description:
      'Identify the responsibility. Clarify your specific ownership, goals, and success criteria.',
    icon: ClipboardList,
  },
  {
    key: 'action',
    label: 'ACTION',
    title: 'Action',
    preview:
      'Profiled SQL bottlenecks, added composite indexing, and introduced asynchronous batch caching.',
    description:
      'Describe the steps taken. Detail engineering trade-offs, tools used, and decisions made.',
    icon: Wrench,
  },
  {
    key: 'result',
    label: 'RESULT',
    title: 'Result',
    preview:
      'Cut p95 latency by 84% to 380ms and passed load testing at 3x concurrent traffic.',
    description:
      'Present the outcome. Quantify impact with measurable metrics, reliability gains, or lessons learned.',
    icon: BadgeCheck,
  },
];

const TECH_STACK = [
  {label: 'Python 3.11', icon: Code2},
  {label: 'Transformers', icon: Network},
  {label: 'PEFT (LoRA)', icon: Layers},
  {label: 'TRL SFTTrainer', icon: Sliders},
  {label: 'PyTorch', icon: Cpu},
  {label: 'Google Colab', icon: Cloud},
  {label: 'JSONL Dataset', icon: Braces},
  {label: 'FastAPI Backend', icon: Webhook},
];

export function LandingPageView({onNavigate, onInspectDemoAnswer}: LandingPageViewProps) {
  const [heroError, setHeroError] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-card border-b border-line">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
            className="flex items-center gap-2.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <BrandLogo size={32} variant="light" />
            <span className="font-headline text-[17px] font-bold tracking-tight text-ink">
              STAR-Tune AI
            </span>
          </button>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6">
            <a
              href="#star-methodology"
              className="text-[14px] font-semibold text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              STAR Method
            </a>
            <a
              href="#how-it-works"
              className="text-[14px] font-semibold text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              How It Works
            </a>
            <a
              href="#lora-finetuning"
              className="text-[14px] font-semibold text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              LoRA Fine-Tuning
            </a>
            <a
              href="#tech-stack"
              className="text-[14px] font-semibold text-ink-muted hover:text-brand transition-colors whitespace-nowrap"
            >
              Tech Stack
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg border border-line bg-card text-ink text-[14px] font-semibold hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-brand text-on-brand text-[14px] font-semibold hover:bg-brand-container transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Preparing
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-12 lg:py-16 border-b border-line bg-canvas">
          <div className="max-w-7xl mx-auto px-4 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <p className="text-[13px] font-semibold text-ink-muted">
                Academic AI/ML Milestone <span aria-hidden="true">·</span> LoRA Fine-Tuned LLM
                <span aria-hidden="true"> · </span>Prepare Smarter. Answer Better.
              </p>

              <h1 className="font-headline text-[34px] leading-[1.16] sm:text-[42px] lg:text-[48px] lg:leading-[56px] font-bold tracking-[-0.02em] text-ink text-balance max-w-2xl">
                Turn Your Experience Into Powerful Interview Answers.
              </h1>

              <p className="text-[16px] leading-[26px] text-ink-muted max-w-[60ch] text-pretty">
                Meet STAR-Tune AI, a specialized interview assistant built around an open-source
                language model fine-tuned using LoRA and paired with a live STAR workspace.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('workspace')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-brand text-on-brand text-[14px] font-semibold hover:bg-brand-container transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />
                  <span>Start Preparing</span>
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-card border border-line text-ink text-[14px] font-semibold hover:bg-subtle transition-colors whitespace-nowrap"
                >
                  <PlayCircle className="w-[18px] h-[18px]" aria-hidden="true" />
                  <span>Explore How It Works</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-6 border-t border-line max-w-xl">
                <div>
                  <p className="font-mono text-[15px] sm:text-[16px] font-semibold text-brand tabular-nums">
                    Qwen2.5-1.5B
                  </p>
                  <p className="text-[12px] text-ink-muted mt-0.5">Base Instruct Model</p>
                </div>
                <div>
                  <p className="font-mono text-[15px] sm:text-[16px] font-semibold text-brand tabular-nums">
                    Rank 8 / α 16
                  </p>
                  <p className="text-[12px] text-ink-muted mt-0.5">PEFT LoRA Adapter</p>
                </div>
                <div>
                  <p className="font-mono text-[15px] sm:text-[16px] font-semibold text-brand tabular-nums">
                    4-Part STAR
                  </p>
                  <p className="text-[12px] text-ink-muted mt-0.5">Structured Output</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-line bg-card p-2 shadow-sm">
                {!heroError ? (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="Abstract indigo and violet geometric neural network converging into a four-point STAR emblem"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroError(true)}
                    className="w-full aspect-[4/3] object-cover rounded-xl bg-subtle"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] rounded-xl bg-gradient-to-br from-subtle via-container to-accent-container flex flex-col items-center justify-center p-8 text-center">
                    <BrandLogo size={64} variant="light" />
                    <p className="font-headline text-[20px] font-bold text-ink mt-4">
                      STAR-Tune Neural Adapter
                    </p>
                    <p className="text-[13px] text-ink-muted mt-1">
                      Situation · Task · Action · Result
                    </p>
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between px-3 py-2 rounded-lg bg-subtle">
                  <div className="flex items-center gap-2.5">
                    <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden="true">
                      <line x1="4" y1="10" x2="14" y2="4" stroke="#712EDD" strokeWidth="1.2" />
                      <line x1="4" y1="10" x2="14" y2="16" stroke="#712EDD" strokeWidth="1.2" />
                      <line x1="14" y1="4" x2="24" y2="10" stroke="#1F108E" strokeWidth="1.2" />
                      <line x1="14" y1="16" x2="24" y2="10" stroke="#1F108E" strokeWidth="1.2" />
                      <circle cx="4" cy="10" r="2.5" fill="#1F108E" className="neural-node" />
                      <circle cx="14" cy="4" r="2.5" fill="#712EDD" className="neural-node-delay" />
                      <circle cx="14" cy="16" r="2.5" fill="#712EDD" className="neural-node" />
                      <circle cx="24" cy="10" r="2.5" fill="#1F108E" className="neural-node-delay" />
                    </svg>
                    <span className="font-mono text-[12px] text-ink">LoRA Adapter Architecture</span>
                  </div>
                  <span className="text-[12px] font-semibold text-brand">PEFT Ready</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Product Preview */}
        <section className="py-12 lg:py-16 bg-subtle border-b border-line">
          <div className="max-w-7xl mx-auto px-4 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
                  Structured Interview Output Preview
                </h2>
                <p className="text-[14px] text-ink-muted mt-1">
                  Transform raw project notes into a clear, four-part STAR narrative.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-warning self-start md:self-auto">
                <Eye className="w-4 h-4" aria-hidden="true" />
                <span>Demo Preview</span>
              </span>
            </div>

            <div className="bg-card border border-line rounded-2xl p-6 lg:p-8 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-line mb-6">
                <div>
                  <span className="text-[12px] font-semibold text-brand">Sample Prompt</span>
                  <p className="text-[16px] font-semibold text-ink mt-1">
                    &ldquo;Describe a challenging technical project and how you delivered
                    results.&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onInspectDemoAnswer}
                  className="text-[13px] font-semibold text-brand hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Inspect Full View</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {STAR_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.key}
                      className="p-4 rounded-xl bg-subtle border border-line flex flex-col gap-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Icon className="w-[18px] h-[18px] text-brand" aria-hidden="true" />
                        <span className="text-[13px] font-semibold tracking-wide text-ink">
                          {card.label}
                        </span>
                      </div>
                      <p className="text-[13px] leading-[20px] text-ink-muted">{card.preview}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* STAR Methodology */}
        <section id="star-methodology" className="py-12 lg:py-16 bg-canvas border-b border-line">
          <div className="max-w-7xl mx-auto px-4 lg:px-8">
            <div className="max-w-2xl mb-8">
              <h2 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
                The STAR Methodology
              </h2>
              <p className="text-[15px] leading-[24px] text-ink-muted mt-2">
                Every response follows the four-part behavioral and technical interview standard.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {STAR_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <article
                    key={card.key}
                    className="bg-card border border-line rounded-xl p-6 flex flex-col gap-3"
                  >
                    <div className="w-10 h-10 rounded-lg bg-container flex items-center justify-center text-brand">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-[20px] font-semibold text-ink">{card.title}</h3>
                    <p className="text-[14px] leading-[22px] text-ink-muted">{card.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works & LoRA Fine-Tuning */}
        <section id="how-it-works" className="py-12 lg:py-16 bg-subtle border-b border-line">
          <div className="max-w-7xl mx-auto px-4 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            <div className="lg:col-span-6 flex flex-col gap-6">
              <div>
                <h2 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
                  How STAR-Tune AI Works
                </h2>
                <p className="text-[15px] leading-[24px] text-ink-muted mt-2">
                  Instead of relying on brittle prompt engineering alone, STAR-Tune AI adapts an
                  open-source language model directly on curated STAR interview pairs.
                </p>
              </div>

              <ol className="flex flex-col gap-4">
                {[
                  {
                    step: '1',
                    title: 'Curate Instruction-STAR Dataset',
                    desc: 'Cleaned JSONL conversation pairs mapping interview questions to Situation, Task, Action, and Result responses.',
                  },
                  {
                    step: '2',
                    title: 'Fine-Tune with PEFT LoRA on Colab',
                    desc: 'Freeze base weights of Qwen2.5-1.5B-Instruct and train low-rank adapter matrices (r=8, alpha=16).',
                  },
                  {
                    step: '3',
                    title: 'Evaluate Base vs. Fine-Tuned',
                    desc: 'Run side-by-side comparisons on identical prompts to verify structure, relevance, and format consistency.',
                  },
                ].map((item) => (
                  <li
                    key={item.step}
                    className="flex items-start gap-4 bg-card border border-line rounded-xl p-4"
                  >
                    <span className="w-8 h-8 rounded-full bg-brand text-on-brand font-mono text-[13px] font-semibold flex items-center justify-center shrink-0">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="text-[16px] font-semibold text-ink">{item.title}</h3>
                      <p className="text-[13px] leading-[20px] text-ink-muted mt-1">{item.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div
              id="lora-finetuning"
              className="lg:col-span-6 bg-card border border-line rounded-2xl p-6 lg:p-8 flex flex-col justify-between gap-6"
            >
              <div>
                <span className="text-[12px] font-semibold text-accent">Why LoRA Fine-Tuning?</span>
                <h3 className="font-headline text-[24px] font-semibold text-ink mt-1">
                  Parameter-Efficient Adaptation
                </h3>
                <p className="text-[14px] leading-[22px] text-ink-muted mt-2">
                  Full fine-tuning updates billions of parameters and demands enterprise GPUs.
                  Low-Rank Adaptation (LoRA) injects small, trainable rank-decomposition matrices
                  into attention layers while keeping the base model frozen.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {label: 'Base Model', value: 'Qwen2.5-1.5B-Instruct'},
                  {label: 'Adapter Config', value: 'r=8, alpha=16, p=0.05'},
                  {label: 'Dataset Format', value: 'ChatML JSONL'},
                  {label: 'Inference Stack', value: 'FastAPI + PEFT'},
                ].map((item) => (
                  <div key={item.label} className="p-4 rounded-lg bg-subtle border border-line">
                    <p className="text-[12px] font-semibold text-ink-muted">{item.label}</p>
                    <p className="font-mono text-[13px] font-medium text-ink mt-1">{item.value}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('comparison')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent-container text-on-accent-container text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <span>View Model Comparison</span>
                  <GitCompareArrows className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('training')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-line text-ink text-[13px] font-semibold hover:bg-subtle transition-colors cursor-pointer"
                >
                  <span>Open Training Studio</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Technical Stack */}
        <section id="tech-stack" className="py-12 lg:py-16 bg-canvas">
          <div className="max-w-7xl mx-auto px-4 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <h2 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
                Technical Stack
              </h2>
              <p className="text-[14px] text-ink-muted mt-1">
                Built on open-source ML tooling for reproducible academic training and fast
                inference.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {TECH_STACK.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="p-4 rounded-xl bg-card border border-line flex items-center gap-3"
                  >
                    <Icon className="w-5 h-5 text-brand shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[13px] font-medium text-ink truncate">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-sidebar text-sidebar-ink py-8 border-t border-sidebar-border">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-headline text-[16px] font-bold">STAR-Tune AI</p>
            <p className="text-[12px] opacity-75 mt-1">
              Academic AI/ML LoRA Fine-Tuning Milestone Project · Prepare Smarter. Answer Better.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="text-[13px] font-semibold hover:underline cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dataset')}
              className="text-[13px] font-semibold hover:underline cursor-pointer"
            >
              Dataset
            </button>
            <button
              type="button"
              onClick={() => onNavigate('model-info')}
              className="text-[13px] font-semibold hover:underline cursor-pointer"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => onNavigate('training')}
              className="text-[13px] font-semibold hover:underline cursor-pointer"
            >
              Training Studio
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
