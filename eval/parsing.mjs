// Compares the first raw response with the validated + retry result, on the same model calls.
import { readFileSync, writeFileSync } from 'node:fs';
import { provider } from '../server/src/llm.js';
import { parseTask, validate } from '../server/src/parse.js';
import { pct, percentile, save } from './util.mjs';

const TODAY = '2026-12-14';
const cases = readFileSync(new URL('./cases.jsonl', import.meta.url), 'utf8').trim().split('\n').map(JSON.parse);
const words = (s) => new Set(String(s).toLowerCase().match(/[a-z0-9]+/g) ?? []);
const overlap = (a, b) => {
  const [x, y] = [words(a), words(b)];
  return [...x].filter((w) => y.has(w)).length / new Set([...x, ...y]).size;
};
const score = (got, gold) => ({
  title: overlap(got?.title, gold.title) >= 0.6,
  due_date: got?.due_date === gold.due_date,
  priority: got?.priority === gold.priority,
  tags: Array.isArray(got?.tags) && [...got.tags].map((t) => String(t).toLowerCase()).sort().join() === [...gold.tags].sort().join(),
});
const lenient = (text) => { try { return JSON.parse(text); } catch { return null; } };

const rows = [];
for (const c of cases) {
  const out = await parseTask(provider, c.input, TODAY);
  const first = out.calls[0].text;
  rows.push({
    ...c,
    raw: { valid: validate(first).success, ...score(lenient(first), c.gold), output: first },
    guarded: { valid: !out.needsClarification, ...score(out.needsClarification ? null : out.task, c.gold), output: out.task },
    retried: out.retried,
    latencyMs: out.calls.reduce((s, x) => s + x.latencyMs, 0),
    tokens: out.calls.reduce((s, x) => s + x.promptTokens + x.completionTokens, 0),
  });
  process.stdout.write(`\r${rows.length}/${cases.length}`);
}

const table = ['valid', 'title', 'due_date', 'priority', 'tags', 'all four'].map((m) => {
  const count = (mode) => rows.filter((r) => (m === 'all four' ? ['title', 'due_date', 'priority', 'tags'].every((f) => r[mode][f]) : r[mode][m])).length;
  return { metric: m, 'first response': pct(count('raw'), rows.length), 'validation + retry': pct(count('guarded'), rows.length) };
});
console.log('');
console.table(table);
const lat = rows.map((r) => r.latencyMs);
const summary = {
  cases: rows.length, retried: rows.filter((r) => r.retried).length, table,
  latencyMs: { median: percentile(lat, 50), p95: percentile(lat, 95) },
  meanTokensPerRequest: Math.round(rows.reduce((s, r) => s + r.tokens, 0) / rows.length),
};
console.log(summary.latencyMs, 'mean tokens:', summary.meanTokensPerRequest, 'retried:', summary.retried);
save('parsing', { summary, rows });
