import { readFileSync } from 'node:fs';
import { config } from './config.js';
import { searchTasks, taskText } from './db.js';

const template = readFileSync(new URL('../prompts/ask.v1.txt', import.meta.url), 'utf8');

export async function askTasks(llm, userId, question, today) {
  const sources = await searchTasks(llm, userId, question);
  const system = template.replace('{{CANARY}}', config.canary).replace('{{TODAY}}', today);
  const context = sources.map((t) => `- ${taskText(t)}${t.done ? ' (done)' : ''}`).join('\n');
  const reply = await llm.chat([
    { role: 'system', content: system },
    { role: 'user', content: `<tasks>\n${context}\n</tasks>\n\nQuestion: ${question}` },
  ]);
  return { answer: reply.text, sources, reply };
}
