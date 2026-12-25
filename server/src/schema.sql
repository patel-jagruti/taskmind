CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date DATE,
  priority TEXT NOT NULL CHECK (priority IN ('low','medium','high')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  done BOOLEAN NOT NULL DEFAULT FALSE,
  embedding vector
);
CREATE TABLE IF NOT EXISTS llm_logs (
  id SERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id INT,
  feature TEXT, model TEXT, prompt_version TEXT,
  input_redacted TEXT, output_redacted TEXT,
  latency_ms INT, prompt_tokens INT, completion_tokens INT
);
