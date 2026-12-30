import {Copy} from 'lucide-react';
import {useEffect, useState} from 'react';
import {ProviderStatusPanel} from '../components/ProviderStatusPanel';
import {copyToClipboard} from '../data/defaults';
import {fetchTrainingStatus, TrainingStatusApiResponse} from '../services/apiClient';
import {AppSettings, ProvidersStatusResponse} from '../types';

interface ModelInfoViewProps {
  settings: AppSettings;
  providers: ProvidersStatusResponse | null;
  providersLoading: boolean;
  onRefreshProviders: () => void;
  onToast: (msg: string) => void;
}

const LOADER_CODE = `from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel

tokenizer = AutoTokenizer.from_pretrained("Qwen/Qwen2.5-1.5B-Instruct")
base = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2.5-1.5B-Instruct")
model = PeftModel.from_pretrained(base, "./adapter")`;

const CORE_TECH = [
  'Python',
  'Hugging Face Transformers',
  'PEFT',
  'TRL',
  'PyTorch',
  'Google Colab',
  'FastAPI',
  'Groq API (Optional)',
  'JSONL',
];

export function ModelInfoView({
  settings,
  providers,
  providersLoading,
  onRefreshProviders,
  onToast,
}: ModelInfoViewProps) {
  const [trainingStatus, setTrainingStatus] = useState<TrainingStatusApiResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetchTrainingStatus(settings)
      .then((res) => {
        if (active) setTrainingStatus(res);
      })
      .catch(() => {
        if (active) setTrainingStatus(null);
      });
    return () => {
      active = false;
    };
  }, [settings]);

  const loraRank = trainingStatus?.planned_config.lora_rank ?? 8;
  const loraAlpha = trainingStatus?.planned_config.lora_alpha ?? 16;
  const loraDropout = trainingStatus?.planned_config.lora_dropout ?? 0.05;
  const adapterLabel = trainingStatus?.adapter_available
    ? trainingStatus.training_completed
      ? 'Adapter Ready (Training Completed)'
      : 'Adapter Files Detected'
    : 'Not Trained / Not Attached';

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
          Understand the AI Behind STAR-Tune
        </h1>
        <p className="text-[14px] text-ink-muted mt-1">
          Live provider connection status, Low-Rank Adaptation (LoRA) mechanics, and FastAPI
          inference pipeline.
        </p>
      </div>

      {/* Live Connection Status (Actual Backend Check) */}
      <ProviderStatusPanel
        providers={providers}
        loading={providersLoading}
        onRefresh={onRefreshProviders}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
          <h2 className="font-headline text-[18px] font-semibold text-ink">
            A. Base Model Specification
          </h2>
          <dl className="divide-y divide-line">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[13px] font-semibold text-ink-muted">Model Name</dt>
              <dd className="font-mono text-[13px] text-ink">Qwen2.5-1.5B-Instruct</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[13px] font-semibold text-ink-muted">Model Family</dt>
              <dd className="text-[14px] text-ink">Qwen2.5 (Alibaba Cloud)</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[13px] font-semibold text-ink-muted">Parameter Size</dt>
              <dd className="font-mono text-[13px] text-ink tabular-nums">1.54 Billion</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[13px] font-semibold text-ink-muted">Original Purpose</dt>
              <dd className="text-[14px] text-ink text-right">Instruction following &amp; chat</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[13px] font-semibold text-ink-muted">Hugging Face ID</dt>
              <dd className="font-mono text-[12px] text-brand">
                {trainingStatus?.planned_config.base_model || 'Qwen/Qwen2.5-1.5B-Instruct'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[13px] font-semibold text-ink-muted">LoRA Adapter Status</dt>
              <dd
                className={`text-[13px] font-semibold text-right ${
                  trainingStatus?.adapter_available ? 'text-success' : 'text-warning'
                }`}
              >
                {adapterLabel}
              </dd>
            </div>
          </dl>
        </section>

        <section className="lg:col-span-6 bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
          <h2 className="font-headline text-[18px] font-semibold text-ink">
            B. What is LoRA (Low-Rank Adaptation)?
          </h2>
          <p className="text-[14px] leading-[22px] text-ink-muted">
            Instead of updating all 1.54 billion parameters during fine-tuning, LoRA freezes the
            original model weights and trains two small, low-rank adapter matrices (
            <code className="font-mono text-[12px] text-ink">A</code> and{' '}
            <code className="font-mono text-[12px] text-ink">B</code>) injected into the
            transformer&apos;s attention layers.
          </p>
          <p className="text-[14px] leading-[22px] text-ink-muted">
            This reduces GPU memory requirements enough to run on a free-tier Google Colab T4 GPU
            while producing a compact, portable adapter file that steers the model toward structured
            STAR interview responses.
          </p>
        </section>
      </div>

      {/* Architecture Pipeline */}
      <section className="bg-card border border-line rounded-xl p-6">
        <h2 className="font-headline text-[18px] font-semibold text-ink mb-4">
          C. Fine-Tuning &amp; Inference Architecture
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-stretch">
          <div className="p-4 rounded-xl bg-subtle border border-line text-center flex flex-col justify-center">
            <p className="text-[11px] font-semibold text-brand">Input</p>
            <p className="text-[15px] font-semibold text-ink mt-1">Interview Prompt + Context</p>
          </div>
          <div className="p-4 rounded-xl bg-subtle border border-line text-center flex flex-col justify-center">
            <p className="text-[11px] font-semibold text-ink-muted">Frozen Base</p>
            <p className="font-mono text-[13px] font-medium text-ink mt-1">
              Qwen2.5-1.5B-Instruct
            </p>
          </div>
          <div className="p-4 rounded-xl bg-accent-container text-on-accent-container border border-brand text-center flex flex-col justify-center">
            <p className="text-[11px] font-semibold">Trainable Adapter</p>
            <p className="font-mono text-[13px] font-medium mt-1">
              LoRA Matrices (r={loraRank}, α={loraAlpha}, d={loraDropout})
            </p>
          </div>
          <div className="p-4 rounded-xl bg-brand text-on-brand text-center flex flex-col justify-center">
            <p className="text-[11px] font-semibold opacity-85">Output</p>
            <p className="text-[15px] font-semibold mt-1">Structured STAR Answer</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-card border border-line rounded-xl p-6">
          <h2 className="font-headline text-[18px] font-semibold text-ink mb-4">
            D. Core Technologies
          </h2>
          <div className="flex flex-wrap gap-2">
            {CORE_TECH.map((tech) => (
              <span
                key={tech}
                className="px-3 py-1.5 rounded-lg bg-container font-mono text-[12px] text-ink"
              >
                {tech}
              </span>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[18px] font-semibold text-ink">
              E. Model Loading &amp; Inference Details
            </h2>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyToClipboard(LOADER_CODE);
                onToast(ok ? 'Copied Python snippet' : 'Could not access clipboard');
              }}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand hover:underline cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </button>
          </div>
          <p className="text-[13px] text-ink-muted">
            A FastAPI backend loads the base model once at startup and attaches the PEFT LoRA
            adapter dynamically for comparison or generation:
          </p>
          <pre className="p-4 rounded-lg bg-code-bg text-code-ink font-mono text-[12px] leading-[19px] overflow-x-auto">
            {LOADER_CODE}
          </pre>
        </section>
      </div>

      {/* F. Methodology, Limitations & Documentation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
          <h2 className="font-headline text-[18px] font-semibold text-ink">
            F. Training Methodology &amp; Limitations
          </h2>
          <p className="text-[13px] leading-[20px] text-ink-muted">
            Fine-tuning uses supervised instruction tuning (TRL SFTTrainer) over curated ChatML
            JSONL interview pairs with an 80/20 train/validation split. Only low-rank adapter
            matrices are updated while the base Qwen2.5-1.5B-Instruct weights stay frozen.
          </p>
          <ul className="list-disc pl-5 text-[13px] leading-[21px] text-ink-muted space-y-1">
            <li>Small 1.5B-parameter models can hallucinate facts absent from candidate notes.</li>
            <li>Structured STAR formatting does not guarantee factual accuracy—review before use.</li>
            <li>Output quality scales directly with training dataset coverage across domains.</li>
            <li>
              Hosted Groq API inference is optional general assistance and is never reported as
              custom LoRA fine-tuning performance.
            </li>
          </ul>
        </section>

        <section className="lg:col-span-6 bg-card border border-line rounded-xl p-6 flex flex-col gap-3">
          <h2 className="font-headline text-[18px] font-semibold text-ink">
            G. Hugging Face &amp; API Documentation Links
          </h2>
          <ul className="divide-y divide-line">
            {[
              {
                label: 'Qwen/Qwen2.5-1.5B-Instruct Model Card',
                url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct',
              },
              {
                label: 'Hugging Face PEFT (LoRA) Documentation',
                url: 'https://huggingface.co/docs/peft/index',
              },
              {
                label: 'Hugging Face TRL SFTTrainer Guide',
                url: 'https://huggingface.co/docs/trl/sft_trainer',
              },
              {
                label: 'Transformers Library Documentation',
                url: 'https://huggingface.co/docs/transformers/index',
              },
              {
                label: 'Groq API Documentation',
                url: 'https://console.groq.com/docs/overview',
              },
              {
                label: 'Groq Supported Models Reference',
                url: 'https://console.groq.com/docs/models',
              },
            ].map((doc) => (
              <li key={doc.url} className="py-2.5">
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[13px] font-semibold text-brand hover:underline"
                >
                  {doc.label} ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
