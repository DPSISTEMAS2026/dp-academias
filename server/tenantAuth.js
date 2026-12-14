import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

function jwtSecret() {
  return process.env.JWT_SECRET || '';
}
const DP_HOSTS = new Set(
  (process.env.DP_HOSTS || 'academias.dpsistemas.cl,localhost,127.0.0.1')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
);

export function requestHost(req) {
  const academyHost = (req.get('x-academy-host') || '').split(',')[0].trim().toLowerCase();
  const raw = (academyHost || req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim().toLowerCase();
  return raw.split(':')[0].replace(/^www\./, '');
}

/** dpdemo.localhost → dpdemo (pruebas locales con dos hosts). */
export function slugFromLocalHost(host) {
  if (!host || !host.endsWith('.localhost')) return null;
  const label = host.slice(0, -'.localhost'.length).split('.').pop();
  return label && label !== 'localhost' ? label : null;
}

export function isDpMarketingHost(host) {
  return DP_HOSTS.has(host);
}

function b64url(obj) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}

export function signToken(payload, hours = 720) {
  const secret = jwtSecret();
  if (!secret) throw new Error('Falta JWT_SECRET');
  let ttlSec = Number(hours) * 3600;
  if (!Number.isFinite(ttlSec) && typeof hours === 'string') {
    const m = hours.trim().match(/^(\d+(?:\.\d+)?)\s*([mhd])$/i);
    if (m) {
      const n = Number(m[1]);
      const u = m[2].toLowerCase();
      ttlSec = u === 'm' ? n * 60 : u === 'd' ? n * 86400 : n * 3600;
    }
  }
  if (!Number.isFinite(ttlSec) || ttlSec <= 0) ttlSec = 720 * 3600;
  const header = b64url({ alg: 'HS256', typ: 'JWT' });
  const body = b64url({
    ...payload,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + Math.round(ttlSec),
  });
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token) {
  const secret = jwtSecret();
  if (!secret || !token) return null;
  const parts = String(token).split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function attachAuth(req, _res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  req.auth = verifyToken(token);
  next();
}

export function requireAuth(req, res, next) {
  if (!req.auth) {
    return res.status(401).json({ error: 'Sesión requerida.' });
  }
  if (req.auth.role !== 'dp_staff' && !req.auth.academia_id) {
    return res.status(401).json({ error: 'Token sin academia.' });
  }
  next();
}

export function requireAcademyAuth(req, res, next) {
  if (!req.auth?.academia_id) {
    return res.status(401).json({ error: 'Entrá con el usuario de tu academia.' });
  }
  next();
}

export function internalKeyOk(req) {
  const expected = process.env.INTERNAL_KEY || process.env.TELEMETRY_KEY || 'dp-interno-26';
  const got = String(req.get('x-internal-key') || req.get('x-telemetry-key') || req.query?.key || '');
  return Boolean(got && got === expected);
}

const ACADEMY_COLS = 'id, slug, name, logo_url, color, custom_domain, status, site_mode, tagline, contact_email, mp_pass_fee';
const ACADEMY_BASE_COLS = 'id, slug, name, logo_url, color, custom_domain, status';

function isMissingColumnError(error) {
  return Boolean(error && /column .* does not exist/i.test(String(error.message || '')));
}

export function demoAcademySlug() {
  return String(process.env.DEMO_ACADEMY_SLUG || 'dpdemo').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'dpdemo';
}

async function fetchAcademyBySlug(supabase, slug) {
  if (!slug) return { data: null, error: null };
  let { data, error } = await supabase
    .from('academias')
    .select(ACADEMY_COLS)
    .eq('slug', String(slug).toLowerCase())
    .maybeSingle();
  if (isMissingColumnError(error)) {
    ({ data, error } = await supabase
      .from('academias')
      .select(ACADEMY_BASE_COLS)
      .eq('slug', String(slug).toLowerCase())
      .maybeSingle());
  }
  if (error) console.error('[ACADEMY] slug', slug, error.message);
  return { data: data || null, error };
}

export function requestSlug(req) {
  const raw = (req.get('x-academy-slug') || '').split(',')[0].trim().toLowerCase();
  return raw.replace(/[^a-z0-9-]/g, '');
}

export function slugFromNetlifyHost(host) {
  if (!host || !host.endsWith('.netlify.app')) return null;
  const sub = host.slice(0, -'.netlify.app'.length);
  if (!sub || sub === 'dpacademias' || sub.endsWith('--dpacademias')) return null;
  const label = sub.includes('--') ? sub.split('--').pop() : sub;
  return label ? label.replace(/[^a-z0-9-]/g, '') : null;
}

export async function academyByHostOrSlug(supabase, req, slugFromBody) {
  const host = requestHost(req);
  const slug = slugFromBody || requestSlug(req) || slugFromLocalHost(host);
  if (slug) {
    const { data } = await fetchAcademyBySlug(supabase, slug);
    if (data) return data;
  }
  if (!host || isDpMarketingHost(host)) return null;
  let { data, error } = await supabase
    .from('academias')
    .select(ACADEMY_COLS)
    .or(`custom_domain.eq.${host},slug.eq.${host}`)
    .maybeSingle();
  if (isMissingColumnError(error)) {
    ({ data, error } = await supabase
      .from('academias')
      .select(ACADEMY_BASE_COLS)
      .or(`custom_domain.eq.${host},slug.eq.${host}`)
      .maybeSingle());
  }
  if (error) console.error('[ACADEMY] host', host, error.message);
  if (data) return data;
  const netlifySlug = slugFromNetlifyHost(host);
  if (netlifySlug) {
    const byNetlify = await fetchAcademyBySlug(supabase, netlifySlug);
    if (byNetlify.data) return byNetlify.data;
  }
  return null;
}

/**
 * Login:
 * - tuacademia.cl → esa academia (custom_domain)
 * - academias.dpsistemas.cl / localhost → academia demo (slug dpdemo, o la primera si falta el slug)
 */
export async function academyForLogin(supabase, req, { slug } = {}) {
  const host = requestHost(req);
  const direct = await academyByHostOrSlug(supabase, req, slug);
  if (direct) return { academy: direct, via: slug ? 'slug' : 'host', ids: [Number(direct.id)] };

  if (!isDpMarketingHost(host)) return { academy: null, via: 'none', ids: [] };

  const demo = await fetchAcademyBySlug(supabase, demoAcademySlug());
  if (demo.data) return { academy: demo.data, via: 'demo', ids: [Number(demo.data.id)] };

  const { data: rows, error } = await supabase
    .from('academias')
    .select(ACADEMY_COLS)
    .order('id', { ascending: true })
    .limit(1);
  if (error) console.error('[ACADEMY] first', error.message);
  const first = rows && rows[0] ? rows[0] : null;
  return { academy: first, via: first ? 'first' : 'none', ids: first ? [Number(first.id)] : [] };
}

export function tenantId(req) {
  return req.auth?.academia_id ? Number(req.auth.academia_id) : null;
}

export function sedeQueryAllowed(req, requestedSedeId) {
  if (req.auth?.role === 'dp_staff') return requestedSedeId || null;
  if (req.auth?.role === 'admin_sede' && req.auth.sede_id) {
    return Number(req.auth.sede_id);
  }
  if (requestedSedeId && req.auth?.role === 'superadmin') return Number(requestedSedeId);
  return requestedSedeId ? Number(requestedSedeId) : null;
}
