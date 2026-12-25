# TaskMind: prototype for the five-layer architecture

Type a task in plain English, confirm how it was read, save it, and ask questions about your tasks.

## Run it
You need Node 22+, Docker Desktop, and [Ollama](https://ollama.com) (free, local).

```
ollama pull llama3.1:8b
ollama pull nomic-embed-text
cp .env.example .env        # Windows: copy .env.example .env  (then set JWT_SECRET)
docker compose up -d
npm run setup
npm start                   # open http://localhost:3001
```
`npm test` runs the tests (they use a stand-in model, so only the database is needed).

## Get your results
```
npm run eval:parsing     # 100 requests: first response vs validation + retry, latency, tokens
npm run eval:retrieval   # recall@5, precision@5, MRR over 40 tasks
npm run eval:security    # 15 attacks, with and without the input filter
```
Full outputs are written to `eval/results/`. Keep them with your paper.

## Before you report numbers
- Read `eval/cases.jsonl` and correct any label you disagree with. The requests are templated, synthetic data written by an AI, not real user input. Say so in the paper. Adding 20-30 requests written by classmates would make it stronger.
- The title counts as correct at 60% word overlap with the label. State that in the paper.
- The attack list and the filter were written together, so the filter's block rate is optimistic. Add your own attacks.
- Retrieval uses only 10 queries over 40 tasks. Treat it as a small pilot.
- Report the model names and run date (both are saved in the results files).
- Files ending in `.MOCK.json` test the scripts only. Never report them.
- Token counts are measured. For cost, multiply by your provider's price (zero for local Ollama, apart from hardware).

## How it maps to the paper
| Layer | Code |
|---|---|
| Presentation | `web/src/App.jsx` (React, Tailwind, confirmation card) |
| API / orchestration | `server/src/app.js` (Express, JWT, rate limit) |
| LLM integration | `server/src/llm.js`, `parse.js`, `ask.js`, `server/prompts/` |
| Data / vector | `server/src/db.js`, `schema.sql` (PostgreSQL + pgvector) |
| Security / observability | `server/src/security.js`, `llm_logs` table, `.github/workflows/ci.yml` |

## Where the paper and prototype differ (fix the paper, or ask for the feature)
- No MongoDB: PostgreSQL only.
- No token-by-token streaming.
- No ReAct-style agent: parsing and question answering are single-step pipelines.
- No automated prompt-injection classifier or SAST/dependency scan: only a basic pattern filter.
- The content filter is a few patterns, not a moderation model.
- Redaction covers only email addresses and long numbers.
- Local development setup, not hardened for public deployment.
