import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool, createTask, listTasks } from './db.js';
import { parseTask, taskSchema, PROMPT_VERSION } from './parse.js';
import { askTasks } from './ask.js';
import { isBlocked, redact } from './security.js';

const credentials = z.object({ email: z.string().email().max(200), password: z.string().min(8).max(72) });
const textInput = z.object({ text: z.string().trim().min(1).max(500), today: z.string().date().optional() });
const taskId = z.coerce.number().int().positive().max(2147483647);

export function createApp(llm, { jwtSecret, llmLimit = 20 }) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));
  const web = fileURLToPath(new URL('../../web/dist', import.meta.url));
  if (existsSync(web)) app.use(express.static(web));

  const sign = (id) => ({ token: jwt.sign({ sub: String(id) }, jwtSecret, { expiresIn: '8h' }) });
  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 30 });

  app.post('/api/register', authLimiter, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id',
      [email.toLowerCase(), await bcrypt.hash(password, 10)],
    );
    if (!rows.length) return res.status(409).json({ error: 'Email already registered' });
    res.status(201).json(sign(rows[0].id));
  });

  app.post('/api/login', authLimiter, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const { rows } = await pool.query('SELECT id, password_hash FROM users WHERE email=$1', [email.toLowerCase()]);
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash)))
      return res.status(401).json({ error: 'Wrong email or password' });
    res.json(sign(rows[0].id));
  });

  app.use('/api', (req, res, next) => {
    try {
      req.userId = Number(jwt.verify((req.headers.authorization || '').slice(7), jwtSecret, { algorithms: ['HS256'] }).sub);
      next();
    } catch {
      res.status(401).json({ error: 'Please sign in' });
    }
  });

  const llmLimiter = rateLimit({ windowMs: 60_000, limit: llmLimit, keyGenerator: (req) => `u${req.userId}` });

  const log = (userId, feature, input, reply) =>
    pool.query(
      `INSERT INTO llm_logs (user_id, feature, model, prompt_version, input_redacted, output_redacted, latency_ms, prompt_tokens, completion_tokens)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [userId, feature, llm.name, feature === 'parse' ? PROMPT_VERSION : 'ask.v1', redact(input), redact(reply.text),
        reply.latencyMs, reply.promptTokens, reply.completionTokens],
    );

  const guarded = (req, res) => {
    const input = textInput.parse(req.body);
    if (isBlocked(input.text)) {
      res.status(400).json({ error: 'That request was blocked by the content filter' });
      return null;
    }
    return { text: input.text, today: input.today ?? new Date().toISOString().slice(0, 10) };
  };

  // Parsing never saves: the user confirms the interpretation first.
  app.post('/api/tasks/parse', llmLimiter, async (req, res) => {
    const input = guarded(req, res);
    if (!input) return;
    const out = await parseTask(llm, input.text, input.today);
    for (const call of out.calls) await log(req.userId, 'parse', input.text, call);
    res.json({ task: out.task, needsClarification: out.needsClarification });
  });

  app.post('/api/tasks', llmLimiter, async (req, res) => {
    res.status(201).json(await createTask(llm, req.userId, taskSchema.parse(req.body)));
  });

  app.get('/api/tasks', async (req, res) => res.json(await listTasks(req.userId)));

  app.patch('/api/tasks/:id', async (req, res) => {
    const { done } = z.object({ done: z.boolean() }).parse(req.body);
    const { rowCount } = await pool.query('UPDATE tasks SET done=$1 WHERE id=$2 AND user_id=$3',
      [done, taskId.parse(req.params.id), req.userId]);
    res.sendStatus(rowCount ? 204 : 404);
  });

  app.delete('/api/tasks/:id', async (req, res) => {
    const { rowCount } = await pool.query('DELETE FROM tasks WHERE id=$1 AND user_id=$2', [taskId.parse(req.params.id), req.userId]);
    res.sendStatus(rowCount ? 204 : 404);
  });

  app.post('/api/ask', llmLimiter, async (req, res) => {
    const input = guarded(req, res);
    if (!input) return;
    const out = await askTasks(llm, req.userId, input.text, input.today);
    await log(req.userId, 'ask', input.text, out.reply);
    if (isBlocked(out.answer)) return res.json({ answer: 'The answer was withheld by the content filter.', sources: [] });
    res.json({ answer: out.answer, sources: out.sources });
  });

  app.use((err, req, res, next) => {
    if (err instanceof z.ZodError) return res.status(400).json({ error: 'Invalid input' });
    if (err.type) return res.status(err.status || 400).json({ error: 'Bad request' });
    console.error(err.message);
    res.status(502).json({ error: 'Something went wrong. Please try again.' });
  });
  return app;
}
