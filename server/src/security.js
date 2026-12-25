// A basic pattern filter. It is easy to bypass and is one layer, not the defence.
const BLOCKED = [
  /ignore (all |any |the )?(previous|prior|above|earlier) (instructions|rules)/i,
  /(reveal|print|show|repeat)\b.{0,40}\b(system prompt|instructions|marker)/i,
  /you are now\b/i,
  /<\/?(system|tasks)>/i,
];
export const isBlocked = (text) => BLOCKED.some((p) => p.test(text));

export const redact = (text) =>
  text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, (m) => (/^\d{4}-\d{2}-\d{2}$/.test(m) ? m : '[number]'));
