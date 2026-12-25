import { mkdirSync, writeFileSync } from 'node:fs';
import { config } from '../server/src/config.js';
export const pct = (n, d) => `${((100 * n) / d).toFixed(1)}% (${n}/${d})`;
export const percentile = (xs, p) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil((p / 100) * xs.length) - 1)];
export function save(name, data) {
  const mock = config.provider === 'mock';
  const dir = new URL('./results/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  const file = `${name}${mock ? '.MOCK' : ''}.json`;
  writeFileSync(new URL(file, dir), JSON.stringify({ model: mock ? 'mock' : config.chatModel, embedModel: mock ? 'mock' : config.embedModel, ranAt: new Date().toISOString(), ...data }, null, 2));
  console.log(`saved eval/results/${file}`);
  if (mock) console.log('MOCK RUN: these numbers test the scripts only. Do not report them.');
}
