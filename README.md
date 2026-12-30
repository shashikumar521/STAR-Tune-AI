# STAR-Tune AI

**Structured STAR interview preparation paired with verified LoRA fine-tuning of `Qwen/Qwen2.5-1.5B-Instruct`.**

- **Repository:** [https://github.com/shashikumar521/STAR-Tune-AI](https://github.com/shashikumar521/STAR-Tune-AI)

---

## 1. Project Overview

STAR-Tune AI is a full-stack interview preparation web application and LoRA fine-tuning project built around the **STAR methodology** (**Situation, Task, Action, Result**). It helps candidates turn raw project or work experience notes into clear, grounded four-part interview responses while documenting an end-to-end parameter-efficient fine-tuning run on **`Qwen/Qwen2.5-1.5B-Instruct`**.

This project keeps two inference paths strictly separated:

| Path | Role | Where It Runs |
| --- | --- | --- |
| **Groq API (Live Web Workspace)** | Powers real-time STAR answer generation in the web app (`POST /api/groq/generate`). | Express (`server.ts`) or FastAPI (`backend/`), server-side only via `GROQ_API_KEY`. **Never** labeled as LoRA fine-tuning output. |
| **Custom LoRA Adapter (`backend/adapter/`)** | Academic fine-tuning deliverable trained on Google Colab (Tesla T4 GPU) and evaluated before/after on identical prompts. | Trained weights (`adapter_model.safetensors`, 18.5 MB) and all evaluation artifacts are stored in the repository. Live PEFT inference runs on the Python FastAPI backend (`backend/`), not inside the Node.js AI Studio preview environment. |

---

## 2. Application Structure (8 Dedicated Pages)

1. **Public Homepage** (`#/`) — Overview, STAR methodology, core features, LoRA summary, tech stack, and GitHub repository link.
2. **Overview** (`#/overview`) — Real session counts (`Questions attempted`, `Saved answers`), actual dataset size (`200`), verified training completion status, and quick access links.
3. **Interview Workspace** (`#/workspace`) — Live **Groq API** answer generation with question, experience context, optional technical domain, answer style, loading/error states, and full four-part STAR output view (copy section, copy all, save, regenerate, export TXT, print/PDF).
4. **Saved Answers** (`#/answers`) — Browser-persisted (`localStorage`) library with search, domain filter, sorting, favourites, open, copy, export, delete, and clean empty state.
5. **Model Comparison** (`#/comparison`) — Side-by-side display of actual recorded evaluation outputs from `backend/adapter/before_after_comparison.json` comparing base `Qwen/Qwen2.5-1.5B-Instruct` vs. the fine-tuned LoRA adapter on identical prompts.
6. **Dataset Explorer** (`#/dataset`) — Verified dataset statistics and 8-category distribution from `backend/adapter/validation_report.json`, plus a local ChatML `.jsonl` loader, search, filter, and download tools.
7. **Training Results** (`#/training`) — Completed Colab training metrics, interactive loss curve from `trainer_state.json`, original `loss_curve.png`, hyperparameter table, notebook download (`STAR_Tune_AI_LoRA_Training.ipynb`), and collapsible **Advanced Technical Details** containing merged Model Information, saved artifact inventory, safetensors tensor count, and PEFT loading code.
8. **Settings** (`#/settings`) — Theme (`light` / `dark` / `system`), text size, default answer style, history clearing, application info, and collapsed **Advanced Settings** for backend routing and connection testing.

---

## 3. Problem Statement & Objectives

General-purpose language models often invent unverified metrics, bracketed placeholders (e.g., `[Company]`), or generic filler when asked to turn concise candidate notes into interview answers.

**Objectives:**

1. Fine-tune a lightweight open-source model (`Qwen/Qwen2.5-1.5B-Instruct`) with **LoRA** to reliably produce concise, grounded four-part STAR interview answers.
2. Record real training logs, validation loss, saved adapter weights, and before-vs-after outputs on identical prompts.
3. Deliver a clean, usable web workspace where candidates can draft, save, and export STAR answers via Groq while transparently inspecting the fine-tuning artifacts.

---

## 4. Base Model & LoRA Fine-Tuning Configuration

All values below are read directly from `backend/adapter/adapter_config.json` and `backend/adapter/training_metrics.json`:

| Parameter | Recorded Value |
| --- | --- |
| **Base Model** | `Qwen/Qwen2.5-1.5B-Instruct` |
| **PEFT Type / Version** | `LORA` (`peft 0.22.0`) |
| **Task Type** | `CAUSAL_LM` |
| **LoRA Rank (`r`)** | `8` |
| **LoRA Alpha (`lora_alpha`)** | `16` |
| **LoRA Dropout** | `0.05` |
| **Target Modules** | `q_proj`, `k_proj`, `v_proj`, `o_proj`, `gate_proj`, `up_proj`, `down_proj` |
| **Learning Rate** | `0.0002` (`2e-4`) |
| **Epochs** | `3` (completed `3.0`) |
| **Per-Device Train Batch Size** | `1` |
| **Gradient Accumulation Steps** | `8` |
| **Max Sequence Length** | `1024` |
| **Precision / Quantization** | `fp16: true`, `bf16: false`, `qlora_4bit: false` |
| **Gradient Checkpointing** | `gradient_checkpointing_use_reentrant: false` |
| **Training Hardware** | Google Colab `Tesla T4` (`14.56 GB` VRAM, compute capability `7.5`) |

---

## 5. Dataset Format & Validation Summary

Source file referenced during training: **`star_tune_ai_training_dataset.jsonl`** (ChatML JSONL, one JSON object per line):

```json
{
  "messages": [
    { "role": "user", "content": "Interview question and candidate context" },
    { "role": "assistant", "content": "Situation: ... Task: ... Action: ... Result: ..." }
  ],
  "category": "AI/ML"
}
```

### Verified Validation Metrics (`backend/adapter/validation_report.json`)

| Metric | Value |
| --- | --- |
| Total / non-empty lines | `200` (`0` blank) |
| Valid records | `200` |
| Invalid records | `0` |
| Malformed JSON lines | `0` |
| Duplicate records | `0` |
| Missing `messages` / invalid roles | `0` / `0` |
| Empty instructions / empty responses | `0` / `0` |
| STAR-formatted records | `200 / 200` |
| Train / validation split | `160` train / `40` validation |
| Prompt leakage overlap | `0` |

### Category Distribution

| Category | Count |
| --- | --- |
| AI/ML | 35 |
| Software Development | 35 |
| Project Experience | 35 |
| Problem Solving | 35 |
| Teamwork | 21 |
| Behavioural | 17 |
| Leadership | 14 |
| Adaptability | 8 |

> **Repository note:** The raw `.jsonl` dataset file (`star_tune_ai_training_dataset.jsonl`) is **not** committed to the repository (`dataset/` contains `dataset/README.md`). Users can load a local `.jsonl` file in the **Dataset Explorer** page to search and validate actual records.

---

## 6. Actual Training Results

Source: `backend/adapter/training_metrics.json` and `backend/adapter/trainer_state.json`.

| Metric | Recorded Value |
| --- | --- |
| **Status** | Completed (`3.0 / 3` epochs, `60 / 60` optimizer steps) |
| **Elapsed Time** | `375.86` seconds (`6m 16s`) |
| **Initial Train Loss (step 1)** | `2.9111` (`mean_token_accuracy: 0.5293`) |
| **Final Train Loss (step 60)** | `0.4293` (`mean_token_accuracy: 0.8919`) |
| **Eval Loss — Epoch 1 (step 20)** | `0.7221` (`eval_mean_token_accuracy: 0.8405`) |
| **Eval Loss — Epoch 2 (step 40)** | `0.5355` (`eval_mean_token_accuracy: 0.8699`) |
| **Eval Loss — Epoch 3 (step 60)** | `0.4973` (`eval_mean_token_accuracy: 0.8761`) |

### Training & Validation Loss Curve

![STAR-Tune AI Training and Validation Loss Curve](backend/adapter/loss_curve.png)

*Image exported directly from the Google Colab training run (`backend/adapter/loss_curve.png`, `66,449` bytes).*

---

## 7. Saved LoRA Adapter & Artifact Inventory (`backend/adapter/`)

All 11 training and evaluation files are preserved intact in `backend/adapter/`:

| File | Size | Purpose |
| --- | --- | --- |
| `adapter_model.safetensors` | 18,516,064 B (~17.7 MB) | Trained FP16 LoRA adapter weights (`392` tensors matching `Qwen/Qwen2.5-1.5B-Instruct`). |
| `adapter_config.json` | 1,205 B | PEFT LoRA configuration (`r=8`, `alpha=16`, `dropout=0.05`, 7 target modules). |
| `tokenizer.json` | 11,421,892 B (~10.9 MB) | Saved tokenizer vocabulary (`151,643` tokens). |
| `tokenizer_config.json` | 694 B | Tokenizer configuration. |
| `chat_template.jinja` | 2,507 B | ChatML Jinja prompt template. |
| `trainer_state.json` | 19,422 B | Full 65-entry Hugging Face Trainer log history. |
| `training_metrics.json` | 993 B | Run metadata, hardware, hyperparameters, and final losses. |
| `validation_report.json` | 665 B | Line-by-line dataset quality and split leakage report. |
| `before_after_comparison.json` | 5,867 B | Recorded base vs. fine-tuned responses on 2 identical prompts. |
| `loss_curve.png` | 66,449 B | Plotted training and validation loss curve. |
| `README.md` | 5,218 B | Auto-generated PEFT model card stub from training export. |

---

## 8. Recorded Before-vs-After Evaluation Results

Source: `backend/adapter/before_after_comparison.json` (run in-memory during Step 9 of `STAR_Tune_AI_LoRA_Training.ipynb` comparing base `Qwen/Qwen2.5-1.5B-Instruct` with the trained LoRA adapter on identical prompts).

### Prompt 1 — Choosing Between Two Technical Approaches

> **Prompt:** How did you handle choosing between two technical approaches?
>
> **Candidate context:** The team had to choose between a simple implementation and a more complex architecture. I needed to recommend an approach that matched the project scope. I compared implementation effort, reliability, maintenance, performance needs, and deployment constraints, then explained the trade-offs to the team. The decision was based on project requirements rather than choosing the most complicated technology.

- **Base Model Output (`4/4` STAR headings, 198 words):** Introduces a bracketed placeholder (`[Company]`), refers to a `"flagship product"`, and adds narrative claims not present in the context (e.g., `"budget"`, `"well-received by the team"`, `"overall stability and maintainability"`).
- **Fine-Tuned LoRA Output (`4/4` STAR headings, 54 words):**
  > **Situation:** The team had to choose between a simple implementation and a more complex architecture.
  > **Task:** I needed to recommend an approach that matched the project scope.
  > **Action:** I compared implementation effort, reliability, maintenance, performance needs, and deployment constraints, then explained the trade-offs to the team.
  > **Result:** The decision was based on project requirements rather than choosing the most complicated technology.

### Prompt 2 — Improving Application Error Handling

> **Prompt:** What was your role when you were improving application error handling?
>
> **Candidate context:** Users could not tell whether a failed operation was caused by invalid input or a service outage. I needed to make failures understandable and recoverable. I added input validation, separated expected errors from unexpected exceptions, displayed actionable messages, and added retry behavior only for suitable transient failures. Users received clearer feedback and the application failed more gracefully.

- **Base Model Output (`4/4` STAR headings, 195 words):** Expands with unsupported claims including `"fewer frustrated users and higher satisfaction rates"` and `"fewer instances of abrupt crashes"`.
- **Fine-Tuned LoRA Output (`4/4` STAR headings, 53 words):**
  > **Situation:** Users could not tell whether a failed operation was caused by invalid input or a service outage.
  > **Task:** I needed to make failures understandable and recoverable.
  > **Action:** I added input validation, separated expected errors from unexpected exceptions, displayed actionable messages, and added retry behavior only for suitable transient failures.
  > **Result:** Users received clearer feedback and the application failed more gracefully.

### Honest Evaluation Assessment

- On both recorded prompts, the fine-tuned LoRA adapter produced **concise, strictly grounded** STAR responses with zero invented placeholders or unverified metrics.
- However, these fine-tuned outputs **closely mirror the wording of the supplied candidate notes** (almost verbatim restructuring rather than polished narrative elaboration), and the evaluation covers only **2 prompts** (`n=2`). Broader testing on unseen, open-ended candidate notes is needed before claiming general narrative improvement.

---

## 9. Training Notebook & Verification Status

- **Notebook:** [`STAR_Tune_AI_LoRA_Training.ipynb`](STAR_Tune_AI_LoRA_Training.ipynb) (also downloadable from **Training Results** via `GET /api/notebook/download`).
- **Standalone Script:** [`notebooks/train_star_lora.py`](notebooks/train_star_lora.py).
- **Execution evidence note:** The committed `.ipynb` file has cleared cell outputs (`execution_count: null`), while the actual generated training outputs, weights, and evaluation artifacts are committed under `backend/adapter/`.
- **Adapter reload note:** Step 9 of the notebook evaluates `trainer.model` in-memory immediately after training. An independent fresh-process reload of `backend/adapter/adapter_model.safetensors` with `PeftModel.from_pretrained(...)` has **not** been executed inside this Node.js workspace because PyTorch/`transformers`/`peft` are not installed here.

---

## 10. Repository Structure

```text
STAR-Tune-AI/
├── backend/
│   ├── adapter/                          # Actual trained LoRA weights & evaluation evidence (11 files)
│   │   ├── adapter_config.json
│   │   ├── adapter_model.safetensors
│   │   ├── before_after_comparison.json
│   │   ├── chat_template.jinja
│   │   ├── loss_curve.png
│   │   ├── README.md
│   │   ├── tokenizer.json
│   │   ├── tokenizer_config.json
│   │   ├── trainer_state.json
│   │   ├── training_metrics.json
│   │   └── validation_report.json
│   ├── app/                              # Optional Python FastAPI backend (PEFT + Groq)
│   │   ├── api/routes.py
│   │   ├── core/config.py
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   └── requirements.txt
├── dataset/
│   └── README.md                         # ChatML JSONL format guide (raw .jsonl not committed)
├── notebooks/
│   └── train_star_lora.py
├── src/
│   ├── assets/images/                    # Landing page visual asset
│   ├── components/
│   │   ├── AppShell.tsx
│   │   ├── BrandLogo.tsx
│   │   ├── ProviderStatusPanel.tsx
│   │   └── Toast.tsx
│   ├── data/defaults.ts
│   ├── services/apiClient.ts
│   ├── utils/api.ts
│   ├── views/
│   │   ├── DatasetExplorerView.tsx
│   │   ├── GeneratedAnswerView.tsx
│   │   ├── InterviewWorkspaceView.tsx
│   │   ├── LandingPageView.tsx
│   │   ├── ModelComparisonView.tsx
│   │   ├── MyAnswersView.tsx
│   │   ├── OverviewDashboardView.tsx
│   │   ├── SettingsView.tsx
│   │   └── TrainingStudioView.tsx        # Renders Training Results + merged Model Info
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   └── types.ts
├── .env.example                          # Secret-free environment template
├── .gitignore
├── index.html
├── metadata.json
├── package.json
├── README.md
├── server.ts                             # Express server (Groq proxy + artifact API + Vite middleware)
├── STAR_Tune_AI_LoRA_Training.ipynb
├── tsconfig.json
└── vite.config.ts
```

---

## 11. Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Inter typography.
- **Web Server / Proxy:** Node.js, Express (`server.ts`).
- **ML / Fine-Tuning:** `Qwen/Qwen2.5-1.5B-Instruct`, PyTorch (FP16), Hugging Face `transformers`, `peft` (`0.22.0`), `trl` (`SFTTrainer`), `datasets`, Google Colab Tesla T4 GPU.
- **Optional Python Inference API:** FastAPI, Uvicorn, Pydantic.
- **Live Generation Provider:** Groq API (server-side proxy).

---

## 12. Environment Variables

Copy `.env.example` to `.env` (**never commit real API keys**):

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_BASE_URL=https://api.groq.com/openai/v1
FINE_TUNED_MODEL_PATH=./adapter
BASE_MODEL_NAME=Qwen/Qwen2.5-1.5B-Instruct
ADAPTER_NAME=star-tune-qwen2.5-1.5b-lora
```

*(Only non-secret defaults are pre-populated in `.env.example`.)*

---

## 13. Running Locally (Web App + Groq API)

```bash
npm install
npm run dev
```

Serves on `http://localhost:3000`. All Groq requests route strictly server-side through `/api/groq/generate` and `/api/groq/test`.

To create a production build:

```bash
npm run build
```

---

## 14. Running Live LoRA Inference (Python FastAPI Backend)

Live PEFT inference requires a local or cloud Python environment with PyTorch, `transformers`, and `peft` installed (GPU recommended):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Load snippet (also shown inside **Training Results → Advanced technical details**):

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel
import torch

base_model_id = "Qwen/Qwen2.5-1.5B-Instruct"
adapter_path = "./backend/adapter"

tokenizer = AutoTokenizer.from_pretrained(adapter_path)
base_model = AutoModelForCausalLM.from_pretrained(
    base_model_id,
    torch_dtype=torch.float16,
    device_map="auto",
)
model = PeftModel.from_pretrained(base_model, adapter_path)
model.eval()
```

---

## 15. API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Server health, Groq configuration flag, and adapter presence. |
| `GET` | `/api/providers/status` | Live status for Groq API and Custom LoRA adapter. |
| `POST` | `/api/groq/test` | Connectivity test against configured Groq API. |
| `POST` | `/api/groq/generate` | Generates a structured STAR answer via Groq API. |
| `GET` | `/api/training/status` | Training completion status, hyperparameters, and final losses. |
| `GET` | `/api/training/metrics` | Full `trainer_state.json` log history points. |
| `GET` | `/api/training/loss-curve` | Serves `backend/adapter/loss_curve.png` (`image/png`). |
| `GET` | `/api/adapter/info` | File inventory, `adapter_config.json`, and safetensors header metadata. |
| `GET` | `/api/adapter/comparison` | Serves recorded `before_after_comparison.json`. |
| `GET` | `/api/adapter/validation-report` | Serves recorded `validation_report.json`. |
| `GET` | `/api/notebook/download` | Downloads `STAR_Tune_AI_LoRA_Training.ipynb`. |
| `POST` | `/api/generate` | Live LoRA generation (FastAPI only; returns HTTP `503` on Node.js). |
| `POST` | `/api/compare` | Live base vs. LoRA comparison (FastAPI only; returns HTTP `503` on Node.js). |

---

## 16. Known Limitations & Honest Disclosure

1. **No live PEFT inference in AI Studio preview:** The Node.js preview environment has no GPU, no PyTorch, and no `transformers`/`peft`. Live LoRA inference and live `/api/compare` require running the Python FastAPI backend separately.
2. **Groq vs. LoRA distinction:** Live answers generated in **Interview Workspace** come from the external **Groq API**, not from the fine-tuned `Qwen/Qwen2.5-1.5B-Instruct` LoRA adapter.
3. **Raw dataset omitted from repo:** `dataset/` contains only documentation; the original 200-record `star_tune_ai_training_dataset.jsonl` file is not committed, though its verified validation report is included.
4. **Small evaluation sample:** Recorded before/after evaluation covers `2` prompts (`n=2`), and the fine-tuned model closely paraphrases/reformats supplied candidate context.
5. **Cleared notebook outputs:** `STAR_Tune_AI_LoRA_Training.ipynb` in the repo does not contain inline cell outputs, although all resulting artifacts exist in `backend/adapter/`.
6. **GitHub synchronization:** Changes made in this workspace must be pushed to GitHub manually by the repository owner if remote sync is not connected.

---

## 17. Academic & Data Integrity

- Training metrics, loss curves, and before/after comparisons are served directly from `backend/adapter/` without fabrication.
- No hardcoded accuracy percentages or simulated training results appear anywhere in the application UI.
- Saved answers and session statistics persist locally in browser `localStorage` and are derived solely from real user actions.

---

## 18. License & Credits

Built with open-source tooling including `Qwen/Qwen2.5-1.5B-Instruct`, Hugging Face (`transformers`, `peft`, `trl`, `datasets`), React, Vite, Tailwind CSS, Express, FastAPI, and Groq.
