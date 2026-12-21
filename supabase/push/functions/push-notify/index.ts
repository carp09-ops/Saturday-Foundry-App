// Saturday Foundry — push sender (Supabase Edge Function, Deno).
//
// What it does: when poked for a league, asks the database which alerts are due
// (public.push_internal_collect decides, and records each one so it is sent once),
// then delivers them as Web Push messages to the coaches who turned alerts on.
//
// Who may poke it:
//   - a signed-in league member (the app does this after a score or week change);
//   - the database itself, with a shared secret it generated, when a coach goes live.
// A poke carries only a league id. It cannot choose who is alerted or what is said.
//
// Keys: the signing key pair is created here on first use and stored in the database
// (private.push_keys). The private key never leaves Supabase.
//
// Secrets provided automatically by Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const SUBJECT = 'https://saturday-foundry.netlify.app';
const APP_ORIGIN = /^https:\/\/([a-z0-9-]+--)?saturday-foundry\.netlify\.app$/;
const PUSH_HOST = /^([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|mozilla\.com|notify\.windows\.com)$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (text) => Uint8Array.from(atob(String(text).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));

// RFC 8291 (aes128gcm). Returns the request body for the push service.
export async function encryptPush(subscription, text, salt = crypto.getRandomValues(new Uint8Array(16)), local = null) {
  const uaPublic = unb64u(subscription.p256dh), authSecret = unb64u(subscription.auth);
  const pair = local || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, pair.privateKey, 256));
  const ikm = await hmac(await hmac(authSecret, shared), concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, Uint8Array.of(1)));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), Uint8Array.of(1)))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), Uint8Array.of(1)))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(text), Uint8Array.of(2))));
  return concat(salt, Uint8Array.of(0, 0, 16, 0), Uint8Array.of(asPublic.length), asPublic, cipher);
}

// RFC 8292 (VAPID). Returns the Authorization header value.
export async function vapidHeader(endpoint, keys, now = Date.now()) {
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SUBJECT })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.publicKey}`;
}

export async function createKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { publicKey: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}
export async function importKeys(row) {
  return { publicKey: row.public_key, privateKey: await crypto.subtle.importKey('jwk', row.private_jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
}

const db = (path, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const rpc = async (name, args = {}) => { const r = await db(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); if (!r.ok) throw new Error(`${name} ${r.status}`); return r.json(); };

let cachedKeys = null;
async function signingKeys() {
  if (cachedKeys) return cachedKeys;
  let row = await rpc('push_internal_keys');
  if (!row) { const made = await createKeys(); row = await rpc('push_internal_keys_init', { p_public: made.publicKey, p_jwk: made.jwk }); }
  cachedKeys = await importKeys(row);
  return cachedKeys;
}

async function deliver(dynastyId, actor, waitMs) {
  if (waitMs) await new Promise((r) => setTimeout(r, waitMs));
  const alerts = await rpc('push_internal_collect', { p_dynasty: dynastyId, p_actor: actor });
  if (!Array.isArray(alerts) || !alerts.length) return { alerts: 0, sent: 0 };
  const keys = await signingKeys();
  let sent = 0; const dead = [];
  for (const alert of alerts) {
    const users = (alert.users || []).filter((u) => UUID.test(u));
    if (!users.length) continue;
    const r = await db(`push_subscriptions?select=id,endpoint,p256dh,auth,alerts&user_id=in.(${users.join(',')})`);
    const subs = r.ok ? await r.json() : [];
    const text = JSON.stringify({ title: alert.title, body: alert.body, tag: alert.tag, url: '/' });
    await Promise.all(subs.filter((s) => s.alerts?.[alert.kind] !== false).map(async (s) => {
      try {
        const host = new URL(s.endpoint);
        if (host.protocol !== 'https:' || !PUSH_HOST.test(host.hostname)) return;
        const res = await fetch(s.endpoint, { method: 'POST', redirect: 'error', headers: { Authorization: await vapidHeader(s.endpoint, keys), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: alert.kind === 'live' ? '900' : '3600', Urgency: 'high' }, body: await encryptPush(s, text) });
        if (res.status === 404 || res.status === 410) dead.push(s.id); else if (res.ok) sent++;
      } catch (_) { /* one failed device never blocks the others */ }
    }));
  }
  if (dead.length) await db(`push_subscriptions?id=in.(${dead.join(',')})`, { method: 'DELETE' });
  return { alerts: alerts.length, sent };
}

async function handle(req) {
  const origin = req.headers.get('origin') || '';
  const cors = { 'Access-Control-Allow-Origin': APP_ORIGIN.test(origin) ? origin : 'https://saturday-foundry.netlify.app', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin' };
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  try {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method === 'GET') return json({ publicKey: (await signingKeys()).publicKey });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const body = await req.json().catch(() => ({}));
    const dynastyId = String(body?.dynasty_id || '');
    if (!UUID.test(dynastyId)) return json({ error: 'dynasty' }, 400);
    const secret = req.headers.get('x-push-secret');
    let actor = null, waitMs = 0;
    if (secret) {
      if (!(await rpc('push_internal_secret_ok', { p_secret: secret }))) return json({ error: 'forbidden' }, 403);
      waitMs = 3000; // the database pokes from inside its own transaction; let it commit first
    } else {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const who = token ? await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } }) : null;
      actor = who?.ok ? (await who.json())?.id : null;
      if (!actor || !UUID.test(actor)) return json({ error: 'sign-in' }, 401);
    }
    const work = deliver(dynastyId, actor, waitMs).catch(() => ({ alerts: 0, sent: 0 }));
    const runtime = globalThis.EdgeRuntime;
    if (runtime?.waitUntil) { runtime.waitUntil(work); return json({ accepted: true }, 202); }
    return json(await work);
  } catch (_) {
    return json({ error: 'unavailable' }, 500);
  }
}

if (typeof Deno !== 'undefined' && Deno.serve) Deno.serve(handle);
