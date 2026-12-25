import { readFileSync } from 'node:fs';
import pg from 'pg';
import { config } from './config.js';

pg.types.setTypeParser(1082, (v) => v); // keep DATE as YYYY-MM-DD, no timezone shifts
export const pool = new pg.Pool({ connectionString: config.databaseUrl });
export const migrate = () => pool.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

const COLS = 'id, title, due_date, priority, tags, done';
export const taskText = (t) => `${t.title}. Priority ${t.priority}. ${t.due_date ? `Due ${t.due_date}. ` : ''}Tags: ${t.tags.join(', ')}`;

export async function createTask(llm, userId, t) {
  const embedding = JSON.stringify(await llm.embed(taskText(t)));
  const { rows } = await pool.query(
    `INSERT INTO tasks (user_id, title, due_date, priority, tags, embedding)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${COLS}`,
    [userId, t.title, t.due_date, t.priority, t.tags, embedding],
  );
  return rows[0];
}

export async function listTasks(userId) {
  const { rows } = await pool.query(`SELECT ${COLS} FROM tasks WHERE user_id=$1 ORDER BY done, due_date NULLS LAST, id`, [userId]);
  return rows;
}

// Always filtered by user_id, so retrieval cannot return another user's tasks.
export async function searchTasks(llm, userId, question, k = 5) {
  const embedding = JSON.stringify(await llm.embed(question));
  const { rows } = await pool.query(
    `SELECT ${COLS} FROM tasks WHERE user_id=$1 ORDER BY embedding <=> $2 LIMIT $3`,
    [userId, embedding, k],
  );
  return rows;
}
