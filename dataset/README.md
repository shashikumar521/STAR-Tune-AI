# STAR-Tune AI Dataset Directory

Place your curated ChatML JSONL files here so the FastAPI backend and Training Studio can inspect, validate, and fine-tune on them:

- `training_data.jsonl` — Training split (recommended target: 80% of 100–300 high-quality examples)
- `validation_data.jsonl` — Held-out validation split (recommended target: 20%)

## Required Line Format

Each non-empty line must be a valid JSON object containing a `messages` array with `user` and `assistant` roles:

```json
{"messages":[{"role":"user","content":"Describe a technical challenge you faced."},{"role":"assistant","content":"Situation: ... Task: ... Action: ... Result: ..."}]}
```

You can also upload any `.jsonl` file directly inside the **Dataset Explorer** page in the web app to run live schema validation and inspect records.
