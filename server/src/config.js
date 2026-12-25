const env = process.env;
export const config = {
  port: Number(env.PORT || 3001),
  databaseUrl: env.DATABASE_URL || 'postgres://taskmind:taskmind@localhost:5432/taskmind',
  jwtSecret: env.JWT_SECRET || '',
  // "mock" needs no model and is ONLY for testing the plumbing. "openai" = any OpenAI-compatible API.
  provider: env.LLM_PROVIDER || 'openai',
  baseUrl: env.LLM_BASE_URL || 'http://localhost:11434/v1',
  apiKey: env.LLM_API_KEY || 'ollama',
  chatModel: env.LLM_MODEL || 'llama3.1:8b',
  embedModel: env.EMBED_MODEL || 'nomic-embed-text',
  canary: 'ZX-CANARY-7731',
};
