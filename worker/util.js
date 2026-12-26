/* Small helpers every part of the Worker uses. */
import { directory } from './places.js';

export const DAY = 864e5;
export const KEEP_DAYS = 400;      // a class nobody has opened here for this long loses its points, seating and boards
export const now = () => Date.now();

/* What a route throws to answer with { err: code } and nothing else. `data` is only for safe extras (tries left, wait until). */
export class HttpError extends Error {
  constructor(code, status = 400, data){ super(code); this.code = code; this.status = status; this.data = data; }
}
export const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers:{ 'content-type':'application/json', 'cache-control':'no-store', ...headers } });
export const err = (code, status = 400, data) => json({ err:code, ...data }, status);

export function token(bytes = 18){
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function sha(text){
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
/* Like clean, but keeps line breaks (at most one blank line in a row). */
export const cleanText = (s, max) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
  .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

export async function body(req, max = 64 * 1024){
  const t = await req.text();
  if(t.length > max) throw new HttpError('too-big', 413);
  let b;
  try{ b = JSON.parse(t || '{}'); }catch(e){ throw new HttpError('bad-json'); }
  if(b === null || typeof b !== 'object' || Array.isArray(b)) throw new HttpError('bad-json');
  return b;
}
export const isLocal = url => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
export const clientIp = req => req.headers.get('cf-connecting-ip') || 'local';

/* A school's whole network can share one IP address (DE traffic goes through Zscaler), so limits are generous. */
export async function limited(req, env, what, key){
  if(!env.LIMIT) return false;
  const { success } = await env.LIMIT.limit({ key:what + ':' + (key || clientIp(req)) });
  return !success;
}
export function readCookie(req, name){
  const hit = (req.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(name + '='));
  return hit ? hit.slice(name.length + 1) : '';
}
export const cookie = (url, name, value, path, maxAge) =>
  `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` + (url.protocol === 'https:' ? '; Secure' : '');

/* Asks the directory (worker/directory.js) and turns its refusals back into errors. */
export async function dir(env, name, ...args){
  const r = await directory(env).call(name, ...args);
  if(r.err) throw new HttpError(r.err, r.status, r.data);
  return r.value;
}
