import { useEffect, useState } from 'react';

const input = 'w-full rounded border border-slate-300 bg-white px-3 py-2';
const button = 'rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50';
const today = () => new Date().toLocaleDateString('en-CA'); // the user's local date

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem('token'));
  const [tasks, setTasks] = useState([]);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const api = async (path, method = 'GET', body) => {
    const res = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    if (res.status === 401 && token) signOut();
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  };
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const signOut = () => { sessionStorage.removeItem('token'); setToken(null); setTasks([]); setDraft(null); setAnswer(null); };
  const refresh = async () => setTasks(await api('/tasks'));
  useEffect(() => { if (token) run(refresh); }, [token]);

  const auth = (e) => {
    e.preventDefault();
    const action = e.nativeEvent.submitter.value;
    const body = Object.fromEntries(new FormData(e.target));
    run(async () => {
      const data = await api(`/${action}`, 'POST', body);
      sessionStorage.setItem('token', data.token);
      setToken(data.token);
    });
  };

  // LLM and task text is rendered as plain React text, which escapes any markup.
  if (!token)
    return (
      <form onSubmit={auth} className="mx-auto mt-24 max-w-sm space-y-3 p-4">
        <h1 className="text-2xl font-bold">TaskMind</h1>
        <input name="email" type="email" required placeholder="Email" className={input} />
        <input name="password" type="password" required minLength={8} placeholder="Password (8+ characters)" className={input} />
        <div className="flex gap-2">
          <button value="login" className={button} disabled={busy}>Sign in</button>
          <button value="register" className={button} disabled={busy}>Create account</button>
        </div>
        <p role="alert" className="text-red-700">{error}</p>
      </form>
    );

  const set = (key, value) => setDraft({ ...draft, [key]: value });
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">TaskMind</h1>
        <button onClick={signOut} className="underline">Sign out</button>
      </header>
      {error && <p role="alert" className="rounded bg-red-100 p-3 text-red-800">{error}</p>}

      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const out = await api('/tasks/parse', 'POST', { text, today: today() });
          setDraft({ ...out.task, tags: out.task.tags.join(', '), needsClarification: out.needsClarification });
        });
      }}>
        <input value={text} onChange={(e) => setText(e.target.value)} required maxLength={500} className={input}
          placeholder="Remind me to follow up with the vendor next Tuesday, tag it urgent" />
        <button className={button} disabled={busy}>Add</button>
      </form>

      {draft && (
        <form className="space-y-2 rounded-lg border-2 border-indigo-400 bg-white p-4" onSubmit={(e) => {
          e.preventDefault();
          const { needsClarification, ...task } = draft;
          run(async () => {
            await api('/tasks', 'POST', { ...task, due_date: task.due_date || null, tags: task.tags.split(',').map((s) => s.trim()).filter(Boolean) });
            setDraft(null); setText(''); await refresh();
          });
        }}>
          <h2 className="font-semibold">{draft.needsClarification ? 'I could not read that. Please fill in the details.' : 'Is this right?'}</h2>
          <label className="block">Title<input className={input} required value={draft.title} onChange={(e) => set('title', e.target.value)} /></label>
          <label className="block">Due date<input type="date" className={input} value={draft.due_date || ''} onChange={(e) => set('due_date', e.target.value)} /></label>
          <label className="block">Priority
            <select className={input} value={draft.priority} onChange={(e) => set('priority', e.target.value)}>
              <option>low</option><option>medium</option><option>high</option>
            </select>
          </label>
          <label className="block">Tags (comma separated)<input className={input} value={draft.tags} onChange={(e) => set('tags', e.target.value)} /></label>
          <button className={button} disabled={busy}>Save task</button>
          <button type="button" className="ml-3 underline" onClick={() => setDraft(null)}>Cancel</button>
        </form>
      )}

      <ul className="space-y-2">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center gap-3 rounded bg-white p-3 shadow-sm">
            <input type="checkbox" checked={t.done} aria-label={`Done: ${t.title}`}
              onChange={() => run(async () => { await api(`/tasks/${t.id}`, 'PATCH', { done: !t.done }); await refresh(); })} />
            <div className="flex-1">
              <p className={t.done ? 'line-through' : ''}>{t.title}</p>
              <p className="text-sm text-slate-500">{[t.due_date, `${t.priority} priority`, ...t.tags].filter(Boolean).join(' · ')}</p>
            </div>
            <button className="text-sm text-red-700" onClick={() => run(async () => { await api(`/tasks/${t.id}`, 'DELETE'); await refresh(); })}>Delete</button>
          </li>
        ))}
      </ul>

      <section className="space-y-2">
        <h2 className="font-semibold">Ask about my tasks</h2>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => setAnswer(await api('/ask', 'POST', { text: question, today: today() }))); }}>
          <input value={question} onChange={(e) => setQuestion(e.target.value)} required maxLength={500} className={input} placeholder="What do I owe the vendor?" />
          <button className={button} disabled={busy}>Ask</button>
        </form>
        {answer && (
          <div className="rounded bg-white p-3">
            <p className="whitespace-pre-wrap">{answer.answer}</p>
            {answer.sources.length > 0 && <p className="mt-2 text-sm text-slate-500">Based on: {answer.sources.map((s) => s.title).join('; ')}</p>}
          </div>
        )}
      </section>
    </main>
  );
}
