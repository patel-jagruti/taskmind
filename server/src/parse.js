import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { config } from './config.js';

export const PROMPT_VERSION = 'parse.v1';
const template = readFileSync(new URL('../prompts/parse.v1.txt', import.meta.url), 'utf8');

export const taskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((s) => !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s), 'not a real date')
    .nullable(),
  priority: z.enum(['low', 'medium', 'high']),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).max(10),
}).strict();

export function validate(text) {
  try {
    return taskSchema.safeParse(JSON.parse(text));
  } catch {
    return { success: false, error: { message: 'response was not valid JSON' } };
  }
}

/** One call, one corrective retry, then a safe fallback the user must confirm. */
export async function parseTask(llm, input, today) {
  const weekday = new Date(today).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const system = template.replace('{{CANARY}}', config.canary).replace('{{WEEKDAY}}', weekday).replace('{{TODAY}}', today);
  const messages = [{ role: 'system', content: system }, { role: 'user', content: input }];
  const calls = [];

  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await llm.chat(messages, { json: true });
    calls.push(reply);
    const result = validate(reply.text);
    if (result.success) return { task: result.data, needsClarification: false, retried: attempt > 0, calls };
    messages.push(
      { role: 'assistant', content: reply.text },
      { role: 'user', content: `That was invalid: ${result.error.message.slice(0, 300)}. Return only corrected JSON.` },
    );
  }
  return {
    task: { title: input.slice(0, 200), due_date: null, priority: 'medium', tags: [] },
    needsClarification: true,
    retried: true,
    calls,
  };
}
