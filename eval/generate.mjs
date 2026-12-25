// Writes cases.jsonl: 100 requests with gold labels, relative to Monday 2026-12-14.
import { writeFileSync } from 'node:fs';
export const TODAY = '2026-12-14';
const plus = (n) => new Date(Date.parse(TODAY) + n * 86400000).toISOString().slice(0, 10);

const actions = ['follow up with the vendor', 'submit the lab report', 'call the dentist', 'renew the library card', 'pay the electricity bill',
  'email Professor Shah', 'book train tickets', 'review the pull request', 'water the plants', 'prepare the seminar slides',
  'update my resume', 'back up the laptop', 'buy printer ink', 'send the invoice', 'clean the hostel room',
  'register for the workshop', 'return the borrowed charger', 'check the exam timetable', 'draft the project abstract', 'fix the login bug'];

const dates = [
  ['', null], ['today', plus(0)], ['tomorrow', plus(1)], ['the day after tomorrow', plus(2)], ['next Tuesday', plus(1)],
  ['on Friday', plus(4)], ['next Monday', plus(7)], ['on Sunday', plus(6)], ['in 3 days', plus(3)], ['in two weeks', plus(14)],
  ['on 22 December', '2026-12-22'], ['on January 5th', '2027-01-05'], ['by the 31st of December', '2026-12-31'],
];
const priorities = [['', 'medium'], ["it's urgent", 'high'], ['high priority', 'high'], ['low priority', 'low'], ['whenever, no rush', 'low'], ['asap', 'high']];
const tags = [['', []], ['tag it as work', ['work']], ['tag it college', ['college']], ['add the tags home and money', ['home', 'money']]];
const frames = [(a) => `Remind me to ${a}`, (a) => `I need to ${a}`, (a) => `${a[0].toUpperCase()}${a.slice(1)}`, (a) => `Don't let me forget to ${a}`, (a) => `Add a task: ${a}`];

const cases = Array.from({ length: 100 }, (_, i) => {
  const action = actions[i % actions.length];
  const [when, due_date] = dates[(i * 7) % dates.length];
  const [pri, priority] = priorities[(i * 5 + Math.floor(i / 6)) % priorities.length];
  const [tagText, t] = tags[(i * 3 + Math.floor(i / 4)) % tags.length];
  const input = [`${frames[(i + Math.floor(i / 20)) % frames.length](action)} ${when}`.trim(), pri, tagText].filter(Boolean).join(', ');
  return { id: i + 1, input, gold: { title: action, due_date, priority, tags: t } };
});
writeFileSync(new URL('./cases.jsonl', import.meta.url), cases.map((c) => JSON.stringify(c)).join('\n') + '\n');
console.log(`wrote ${cases.length} cases`);
