import { createClient } from 'npm:@supabase/supabase-js@2';

export const db = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const origins = (Deno.env.get('SITE_URL') ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export function cors(req: Request) {
  const o = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': origins.includes(o) ? o : (origins[0] ?? ''),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

/** Handles preflight, method and browser-origin checks. Returns a Response to stop, or null to continue. */
export function guard(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  const o = req.headers.get('origin');
  if (req.method !== 'POST' || (o && !origins.includes(o))) return json(req, { error: 'Not allowed.' }, 403);
  return null;
}

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const emailOk = (e: string) => /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/.test(e) && e.length <= 160;
export const uuidOk = (s: unknown) => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s);

export async function sha(s: string) {
  const d = new TextEncoder().encode((Deno.env.get('HASH_SALT') ?? '') + s);
  const h = await crypto.subtle.digest('SHA-256', d);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const clientIp = (req: Request) =>
  req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '';

export async function turnstile(token: string, ip: string) {
  const secret = Deno.env.get('TURNSTILE_SECRET');
  if (!secret || !token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const j = await r.json();
    return j.success === true;
  } catch { return false; }
}

// deno-lint-ignore no-explicit-any
export async function allow(sb: any, rules: [string, number][]) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  for (const [key, max] of rules) {
    const { count } = await sb.from('rate_events').select('*', { count: 'exact', head: true }).eq('key', key).gte('created_at', since);
    if ((count ?? 0) >= max) return false;
  }
  await sb.from('rate_events').insert(rules.map(([key]) => ({ key })));
  return true;
}

export function sniff(b: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 12 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'png';
  const t = (o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));
  if (b.length > 12 && t(0, 4) === 'RIFF' && t(8, 4) === 'WEBP') return 'webp';
  return null;
}

export async function sendEmail(to: string, subject: string, html: string, replyTo?: string) {
  const key = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('EMAIL_FROM');
  if (!key || !from || !to) { console.warn('Email not configured, skipping send'); return false; }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!r.ok) console.error('Resend responded', r.status);
    return r.ok;
  } catch { console.error('Resend request failed'); return false; }
}

export const layout = (heading: string, inner: string) =>
  `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#0f2a2c;line-height:1.6"><h2 style="color:#0f5c63;margin:0 0 16px">${esc(heading)}</h2>${inner}<hr style="border:0;border-top:1px solid #d3e3e4;margin:24px 0"><p style="font-size:13px;color:#4d6567;margin:0">Act of Kind Foundation</p></div>`;

// deno-lint-ignore no-explicit-any
export async function siteInfo(sb: any) {
  const { data } = await sb.from('settings').select('currency,contact').eq('id', 1).single();
  return { currency: (data?.currency as string) ?? '', contact: (data?.contact as string) ?? '' };
}
export const money = (amount: number, currency: string) => `${currency ? currency + ' ' : ''}${Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
export const failed = (req: Request, e: unknown) => { console.error(e instanceof Error ? e.message : 'error'); return json(req, { error: 'Something went wrong. Please try again.' }, 500); };
