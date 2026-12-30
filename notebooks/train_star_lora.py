"""
STAR-Tune AI — Google Colab LoRA Fine-Tuning Script
Base model: Qwen/Qwen2.5-1.5B-Instruct
Dataset format: ChatML JSONL (dataset/training_data.jsonl, dataset/validation_data.jsonl)
Output: ./adapters/star-tune-qwen2.5-1.5b-lora (+ trainer_state.json for Training Studio import)
"""

import torch
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer
from trl import SFTConfig, SFTTrainer

BASE_MODEL = "Qwen/Qwen2.5-1.5B-Instruct"
OUTPUT_DIR = "./adapters/star-tune-qwen2.5-1.5b-lora"
TRAIN_FILE = "dataset/training_data.jsonl"
VAL_FILE = "dataset/validation_data.jsonl"


def main() -> None:
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    dtype = torch.float16 if torch.cuda.is_available() else torch.float32
    model = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL,
        torch_dtype=dtype,
        device_map="auto" if torch.cuda.is_available() else None,
    )

    dataset = load_dataset(
        "json",
        data_files={"train": TRAIN_FILE, "validation": VAL_FILE},
    )

    lora_config = LoraConfig(
        r=8,
        lora_alpha=16,
        lora_dropout=0.05,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
        task_type="CAUSAL_LM",
    )

    training_args = SFTConfig(
        output_dir=OUTPUT_DIR,
        num_train_epochs=3,
        per_device_train_batch_size=2,
        per_device_eval_batch_size=2,
        gradient_accumulation_steps=8,
        learning_rate=2e-4,
        max_seq_length=1024,
        logging_steps=10,
        eval_strategy="epoch",
        save_strategy="epoch",
        fp16=torch.cuda.is_available(),
        report_to="none",
    )

    trainer = SFTTrainer(
        model=model,
        args=training_args,
        train_dataset=dataset["train"],
        eval_dataset=dataset["validation"],
        peft_config=lora_config,
        processing_class=tokenizer,
    )

    trainer.train()
    trainer.save_model(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    trainer.state.save_to_json(f"{OUTPUT_DIR}/trainer_state.json")
    print(f"Saved adapter and trainer_state.json to {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
