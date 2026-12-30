# STAR-Tune AI

**Prepare Smarter. Answer Better.**

STAR-Tune AI is a full-stack interview preparation web application and LLM fine-tuning workbench built around the **STAR methodology** (Situation, Task, Action, Result) and **LoRA (Low-Rank Adaptation)** on `Qwen/Qwen2.5-1.5B-Instruct`.

It separates two distinct model providers:

- **Provider A — Groq API (Optional External Assistant)**: Hosted external LLM accessed strictly server-side through the official Groq API (`https://api.groq.com/openai/v1/chat/completions`) for optional general-purpose interview assistance. Never labeled or reported as custom LoRA fine-tuning output.
- **Provider B — Custom LoRA Fine-Tuned Model (Primary)**: Local or self-hosted `Qwen/Qwen2.5-1.5B-Instruct` base model paired with your trained PEFT LoRA adapter (`./adapter`) for primary STAR answer generation and academic fine-tuning evaluation.

---

## Project Objective

Fine-tune an open-source language model (`Qwen/Qwen2.5-1.5B-Instruct`) using parameter-efficient **LoRA** adapters so it produces grounded, structured interview answers organized cleanly into **Situation**, **Task**, **Action**, and **Result** sections.

## Key Features

- **Overview Dashboard**: Live session counters, dual **Model Provider Status Panel**, dataset status, fine-tuning status, and activity timeline.
- **Interview Workspace**: Explicit provider selection (Custom LoRA primary vs. optional Groq API assistant), domain/style controls, validation, and honest error/unavailable states.
- **Generated STAR Answer View**: Unambiguous provider badge (`Custom LoRA`, `External Groq API`, or `Demo Preview`), Situation/Task/Action/Result panels, copy, save/unsave, TXT export, and printable PDF export.
- **My Answers Library**: Persistent `localStorage` library with search, filters, sorting, and delete confirmation.
- **Model Comparison**:
  - **Official LoRA Comparison**: Compares original `Qwen/Qwen2.5-1.5B-Instruct` base weights vs. trained LoRA adapter on identical prompts and decoding settings (`POST /api/compare`). Returns HTTP `503` honestly until adapter weights are attached.
  - **External Comparison (Groq API)**: Optional reference tab clearly labeled as external hosted inference.
- **Dataset Explorer**: Strict line-by-line ChatML `.jsonl` validator (blank lines, malformed JSON, duplicate detection, invalid roles, missing `messages`, empty text, STAR heading coverage), **leakage-free 80/20 train/validation split** grouped by normalized user prompt, downloadable validation report JSON, downloadable split JSONLs, and live backend `/api/dataset/stats` sync.
- **Training Studio**: Downloadable **`STAR_Tune_AI_LoRA_Training.ipynb`** Google Colab notebook, live backend `/api/training/status` and `/api/training/metrics` sync, manual `trainer_state.json` import, interactive loss curve chart (no fabricated default curves), and planned LoRA hyperparameter snippet generator.
- **Model Information**: Live Groq + Custom LoRA status panel, base model specification, LoRA rank/alpha/dropout and adapter readiness synced from `/api/training/status`, architecture diagram, methodology, and documentation links.
- **Settings**: Theme, text size, default domain/style, default provider, optional remote FastAPI backend URL, live connection testing, and history management.

---

## Dataset Format & Source Notice

### Expected JSONL Format (one JSON object per line)

```json
{"messages":[{"role":"user","content":"Interview question and candidate context"},{"role":"assistant","content":"Situation: ... Task: ... Action: ... Result: ..."}]}
```

An optional `category` or `topic` field is preserved if present. Files must be parsed **line by line as JSONL**, never as a single JSON array.

### Dataset Source Notice (Synthetic Educational Examples)

The accompanying dataset documentation (`public/assets/aistudio/README_STAR_Tune_Dataset_2a2a9f11.txt`) describes a **200-example synthetic educational dataset** covering AI/ML, software development, project experience, problem solving, teamwork, leadership, behavioural interviews, and adaptability.

> **Important:** Those examples are synthetic educational demonstrations designed to teach response structure and grounding—**not** real candidate testimonials. Replace or supplement them with reviewed, authentic, permissioned examples where possible, and never present synthetic scenarios as personal achievements.

### Actual Validation Status in This Repository

- No `.jsonl` dataset file is currently stored in `/dataset/` (only `dataset/README.md` is present).
- `/api/dataset/stats` therefore honestly reports `available: false`, `total_count: 0`.
- Upload your `.jsonl` file in **Dataset Explorer** (or inside Step 3 of `STAR_Tune_AI_LoRA_Training.ipynb`) to generate the real validation counts, `validation_report.json`, and leakage-free `training_data.jsonl` / `validation_data.jsonl` splits.

---

## Base Model & LoRA Configuration

| Parameter | Planned Value | Current Status |
| --- | --- | --- |
| Base Model | `Qwen/Qwen2.5-1.5B-Instruct` | Selected |
| LoRA Rank (`r`) | `8` | Planned (in notebook) |
| LoRA Alpha (`α`) | `16` | Planned (in notebook) |
| LoRA Dropout | `0.05` | Planned (in notebook) |
| Target Modules | `q_proj, k_proj, v_proj, o_proj, gate_proj, up_proj, down_proj` | Planned (in notebook) |
| Learning Rate | `0.0002` (`2e-4`) | Planned (in notebook) |
| Epochs | `3` | Planned (in notebook) |
| Per-Device Batch Size | `2` (>=16 GB VRAM) / `1` (<16 GB VRAM) | Auto-selected in notebook |
| Gradient Accumulation | `8` | Planned (in notebook) |
| Max Sequence Length | `1024` | Planned (in notebook) |
| Precision / QLoRA | BF16/FP16 on GPU; optional 4-bit QLoRA if VRAM < 12 GB | Auto-selected in notebook |

---

## Training Environment & Actual Loss Status

- **Target Training Environment**: Google Colab with a CUDA GPU (recommended: **T4 GPU**, 15 GB VRAM).
- **Notebook**: `STAR_Tune_AI_LoRA_Training.ipynb` (also downloadable from **Training Studio** via `/api/notebook/download`).
- **Actual Training Status**: **Not yet executed on GPU.** No trained adapter weights or `trainer_state.json` exist in `./adapter` yet.
- **Actual Loss Curve**: *Pending Google Colab training run.* No fabricated loss values are shown.
- **Before vs. After Comparison**: *Pending adapter integration.* `/api/compare` returns HTTP `503` honestly until `./adapter` is attached.

---

## Step-by-Step Google Colab Training Instructions

1. Open [Google Colab](https://colab.research.google.com/) and upload **`STAR_Tune_AI_LoRA_Training.ipynb`** (from the repo root or via the **Download Colab Notebook** button in **Training Studio**).
2. In Colab, select **Runtime → Change runtime type → T4 GPU** (or a larger GPU) and click **Save**.
3. Run cells from **Step 1 to Step 10** in order:
   - **Step 1**: Verifies CUDA GPU & VRAM, selects batch size and precision.
   - **Step 2**: Installs compatible `transformers`, `datasets`, `peft`, `trl`, `accelerate`, `huggingface_hub`, `matplotlib` (and `bitsandbytes` on CUDA).
   - **Step 3**: Prompts you to upload your `.jsonl` dataset.
   - **Step 4**: Validates every line, removes duplicates, saves `validation_report.json`, and performs a leakage-free 80/20 split into `training_data.jsonl` and `validation_data.jsonl`.
   - **Step 5**: Checks `Qwen/Qwen2.5-1.5B-Instruct` accessibility on Hugging Face Hub and prepares chat-template text.
   - **Step 6**: Loads the base model with memory-efficient settings and attaches LoRA config (`r=8`, `alpha=16`, `dropout=0.05`).
   - **Step 7**: Runs genuine `SFTTrainer` training with epoch-level validation evaluation and real progress/loss output.
   - **Step 8**: Saves adapter weights, tokenizer, `trainer_state.json`, `training_metrics.json`, and `loss_curve.png` to `./adapter`.
   - **Step 9**: Runs genuine before-vs-after inference (adapter disabled vs. adapter enabled) on identical held-out validation prompts and saves `before_after_comparison.json`.
   - **Step 10**: Packages `./adapter` into **`star_tune_ai_lora_adapter.zip`** and downloads it to your computer.
4. Unzip `star_tune_ai_lora_adapter.zip` into **`backend/adapter/`** in your local project.

### Expected Adapter Files (`backend/adapter/`)

```
backend/adapter/
├── adapter_config.json
├── adapter_model.safetensors   # (or adapter_model.bin)
├── tokenizer.json
├── tokenizer_config.json
├── trainer_state.json
├── training_metrics.json
├── validation_report.json
├── before_after_comparison.json
└── loss_curve.png
```

---

## Running Locally & Connecting the Adapter

### Environment Variables

Copy `.env.example` to `.env` and `backend/.env.example` to `backend/.env` (**never commit secrets**):

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
FINE_TUNED_MODEL_PATH=./adapter
BASE_MODEL_NAME=Qwen/Qwen2.5-1.5B-Instruct
```

### Frontend + Express Server (Groq Proxy & UI)

```bash
npm install
npm run dev
```

Serves on `http://localhost:3000`. All Groq requests route strictly server-side through `POST /api/groq/generate` and `POST /api/groq/test` using `GROQ_API_KEY` and `GROQ_MODEL`.

### Python FastAPI Backend (LoRA Inference + Groq API)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

In the web app under **Settings**, you can optionally switch the backend target to your running FastAPI URL (e.g., `http://localhost:8000`) and click **Refresh Status**.

### Key API Endpoints

- `GET /api/health`
- `GET /api/providers/status` (`?verify=true` forces live Groq check)
- `POST /api/groq/test` — Live Groq API connectivity check
- `POST /api/groq/generate` — Optional hosted Groq API generation
- `GET /api/model/status` — Base model & LoRA adapter availability
- `POST /api/generate` — Primary LoRA STAR answer generation (returns HTTP `503` if adapter missing)
- `POST /api/compare` — Official Base vs. LoRA comparison on identical prompts (returns HTTP `503` if adapter missing)
- `GET /api/dataset/stats` — Real line-by-line JSONL validation counts from `/dataset/`
- `GET /api/dataset/examples` — Sample records from `/dataset/`
- `GET /api/training/status` — Adapter presence, planned LoRA config, and completion state
- `GET /api/training/metrics` — Real `trainer_state.json` log history points
- `GET /api/notebook/download` — Downloads `STAR_Tune_AI_LoRA_Training.ipynb`

---

## Limitations & Academic Integrity Notes

- **Small Model Size**: A 1.5B-parameter model can hallucinate details absent from candidate notes—always verify factual accuracy before using generated answers in an interview.
- **Synthetic Training Data**: Synthetic examples teach structure, not personal history; evaluate on authentic permissioned examples for stronger generalization.
- **Strict Provider Separation**: Hosted Groq API output is optional general-purpose assistance and is **never** presented as fine-tuned LoRA model performance or evaluation results.
- **Hardware Requirements**: Training `Qwen/Qwen2.5-1.5B-Instruct` requires a CUDA GPU (such as Google Colab T4). This web container runs Node.js + Python 3.11 without PyTorch/CUDA/pip, so training and GPU LoRA inference must execute in Colab or a local GPU environment.
