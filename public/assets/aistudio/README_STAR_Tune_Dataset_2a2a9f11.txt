# STAR-Tune AI Training Dataset

- Format: JSONL, one JSON object per line
- Number of examples: 200
- Schema: `messages` array using system/user/assistant chat roles, plus a `category` label
- Objective: instruction fine-tuning for grounded STAR-format interview answers
- Categories include AI/ML, software development, project experience, problem solving, teamwork, leadership, behavioural interviews, and adaptability.

## Important
These are synthetic educational examples, not real candidate testimonials. They are designed to teach response structure and grounding. Replace or supplement them with reviewed, authentic, permissioned examples where possible. Do not present the sample scenarios as your own personal achievements.

## Loading
Use `datasets.load_dataset("json", data_files="star_tune_ai_training_dataset.jsonl", split="train")`.
For TRL SFTTrainer, configure the chat template / conversational dataset handling supported by your installed TRL version.
