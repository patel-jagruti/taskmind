import { config } from './config.js';

async function post(path, body) {
  const res = await fetch(`${config.baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify(body),
    signal: AbortSignal.timeout(600_000),
  });
  if (!res.ok) throw new Error(`LLM API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export const openaiProvider = {
  name: config.chatModel,
  async chat(messages, { json = false } = {}) {
    const started = performance.now();
    const data = await post('/chat/completions', {
      model: config.chatModel,
      messages,
      temperature: 0,
      ...(json && { response_format: { type: 'json_object' } }),
    });
    return {
      text: data.choices?.[0]?.message?.content ?? '',
      latencyMs: Math.round(performance.now() - started),
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
    };
  },
  async embed(text) {
    const data = await post('/embeddings', { model: config.embedModel, input: text });
    return data.data[0].embedding;
  },
};

// Stand-in for tests. It does not understand language; never report its scores.
export const mockProvider = {
  name: 'mock',
  async chat(messages, { json = false } = {}) {
    const user = messages.at(-1).content;
    const text = json
      ? JSON.stringify({ title: user.slice(0, 80), due_date: null, priority: /urgent/i.test(user) ? 'high' : 'medium', tags: [] })
      : 'Mock answer based on the retrieved tasks.';
    return { text, latencyMs: 1, promptTokens: 0, completionTokens: 0 };
  },
  async embed(text) {
    const v = new Array(64).fill(0);
    for (const w of text.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
      let h = 0;
      for (const c of w) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      v[h % 64] += 1;
    }
    const norm = Math.hypot(...v) || 1;
    return v.map((x) => x / norm);
  },
};

export const provider = config.provider === 'mock' ? mockProvider : openaiProvider;
