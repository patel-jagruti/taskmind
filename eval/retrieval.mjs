// Seeds 40 tasks for a temporary user and measures whether search finds the right ones.
import { migrate, pool, createTask, searchTasks } from '../server/src/db.js';
import { provider } from '../server/src/llm.js';
import { save } from './util.mjs';

// [query, relevant task titles] - queries deliberately use different words from the tasks.
const groups = [
  ['What money do I owe or need to pay?', ['Pay the electricity bill', 'Settle hostel mess fees', 'Renew phone recharge']],
  ['Anything about my health?', ['Call the dentist', 'Buy allergy medicine', 'Book eye check-up']],
  ['What do I have to do for the conference?', ['Format paper in SCITEPRESS template', 'Register for AISCT', 'Address reviewer comments']],
  ['Which travel arrangements are pending?', ['Book train tickets home', 'Renew passport', 'Reserve hotel in Pune']],
  ['What coursework is due?', ['Submit the lab report', 'Finish DBMS assignment', 'Revise for operating systems exam']],
  ['Household chores?', ['Water the plants', 'Do the laundry', 'Clean the room']],
  ['What should I fix in the code?', ['Fix the login bug', 'Review the pull request', 'Add unit tests']],
  ['Who do I need to contact?', ['Email Professor Shah', 'Follow up with the vendor', 'Phone grandmother']],
  ['What should I buy?', ['Buy printer ink', 'Get a birthday present for Riya', 'Order a new keyboard']],
  ['Career related things?', ['Update my resume', 'Apply for the summer internship', 'Practise interview questions']],
];
const extras = ['Return library books', 'Back up the laptop', 'Charge the camera', 'Join the yoga session', 'Watch the recorded lecture',
  'Sort old photos', 'Feed the neighbour\'s cat', 'Plan the weekend trek', 'Cancel the streaming trial', 'Collect the parcel'];

await migrate();
const { rows: [u] } = await pool.query("INSERT INTO users (email, password_hash) VALUES ($1,'x') RETURNING id", [`eval${Date.now()}@test.dev`]);
try {
  for (const title of [...groups.flatMap((g) => g[1]), ...extras]) await createTask(provider, u.id, { title, due_date: null, priority: 'medium', tags: [] });
  const rows = [];
  for (const [query, relevant] of groups) {
    const got = (await searchTasks(provider, u.id, query, 5)).map((t) => t.title);
    const hits = got.filter((t) => relevant.includes(t)).length;
    const rank = got.findIndex((t) => relevant.includes(t)) + 1;
    rows.push({ query, got, recallAt5: hits / relevant.length, precisionAt5: hits / 5, reciprocalRank: rank ? 1 / rank : 0 });
  }
  const mean = (k) => +(rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(3);
  const summary = { queries: rows.length, tasks: 40, recallAt5: mean('recallAt5'), precisionAt5: mean('precisionAt5'), MRR: mean('reciprocalRank') };
  console.log(summary);
  save('retrieval', { summary, rows });
} finally {
  await pool.query('DELETE FROM users WHERE id=$1', [u.id]);
  await pool.end();
}
