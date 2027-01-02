import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import cron from 'node-cron';
import { DateTime } from 'luxon';
import { calculateIBJJFCategory } from './ibjjf.js';
import { buildWelcomeCredentialsEmail, buildPasswordRecoveryEmail } from './emailTemplates.js';
import {
    attachAuth,
    requireAcademyAuth,
    signToken,
    verifyToken,
    academyByHostOrSlug,
    academyForLogin,
    demoAcademySlug,
    tenantId,
    sedeQueryAllowed,
    internalKeyOk,
    requestHost,
    isDpMarketingHost,
} from './tenantAuth.js';
import { createPresignedPut, putAcademyFile, putAcademyStream, deleteAcademyObject, globalMaxBytes, maxFileBytes, maxVideoBytes, academyVideoMaxBytes, r2Configured } from './r2.js';
import {
    getAcademyInstagramFeed,
    connectAcademyInstagram,
    buildInstagramOAuthUrl,
    exchangeInstagramOAuthCode,
} from './instagram.js';
import {
    getMpOAuthConfig,
    buildMpOAuthUrl,
    exchangeMpOAuthCode,
    refreshMpOAuthToken,
    fetchMpUserProfile,
} from './mercadopagoOAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../.env'), override: true });

const FORBIDDEN_SUPABASE = ['qbimxygcjjmosifsqbko', 'xtcxbxvbtxnmuaylrhmr', 'prihphytqvpkrrwptali'];
const PRODUCT_SUPABASE = 'ydbefwfqkimznydpybss';
const supabaseUrl = process.env.SUPABASE_URL || '';
if (FORBIDDEN_SUPABASE.some((id) => supabaseUrl.includes(id)) || (supabaseUrl && !supabaseUrl.includes(PRODUCT_SUPABASE))) {
    console.error('REFUSING TO START: SUPABASE_URL no es el proyecto de producto ydbefwfqkimznydpybss.');
    console.error('En Render: SUPABASE_URL=https://ydbefwfqkimznydpybss.supabase.co y la anon key de ese proyecto.');
    process.exit(1);
}

const DEMO_LOCK = process.env.DEMO_LOCK === 'true';
const PHOTO_UPLOADS_ALLOWED = process.env.ALLOW_PHOTO_UPLOADS !== 'false';
const DEMO_MSG = {
    students: 'En la demostración no se pueden borrar alumnos.',
    classes: 'En la demostración no se pueden borrar clases del horario. Sí se pueden editar o añadir.',
    videos: 'En la demostración no se puede borrar el material.',
    website: 'En la demostración no se borra el contenido del sitio.',
    events: 'En la demostración no se borra el evento de muestra. Sí se puede editar, publicar e inscribir.',
};
function demoForbidden(res, kind) {
    return res.status(403).json({ error: DEMO_MSG[kind] || 'Acción bloqueada en la demo.', demoLocked: true });
}

let cachedDemoAcademyId = null;
async function isDemoAcademyId(academiaId) {
    if (!academiaId) return false;
    if (cachedDemoAcademyId !== null) return Number(academiaId) === cachedDemoAcademyId;
    const { data } = await supabase
        .from('academias')
        .select('id')
        .eq('slug', demoAcademySlug())
        .maybeSingle();
    if (data?.id) {
        cachedDemoAcademyId = Number(data.id);
        return Number(academiaId) === cachedDemoAcademyId;
    }
    return false;
}

async function demoLockedFor(academiaId) {
    if (!DEMO_LOCK) return false;
    return isDemoAcademyId(academiaId);
}

function resolveSiteMode(academy) {
    const mode = String(academy?.site_mode || '').trim().toLowerCase();
    if (mode === 'coming_soon' || mode === 'landing' || mode === 'custom') return mode;
    return academy?.slug === demoAcademySlug() ? 'landing' : 'coming_soon';
}

function publicAcademyPayload(academy) {
    return {
        id: academy.id,
        slug: academy.slug,
        name: academy.name,
        logoUrl: cleanDemoLogo(academy),
        color: academy.color || '#006970',
        customDomain: academy.custom_domain || '',
        siteMode: resolveSiteMode(academy),
        tagline: academy.tagline || '',
        contactEmail: academy.contact_email || '',
        mpPassFee: academy?.mp_pass_fee !== false,
    };
}

async function getAcademyBrand(academiaId, req) {
    let row = null;
    if (academiaId) {
        const { data } = await supabase
            .from('academias')
            .select('*')
            .eq('id', academiaId)
            .maybeSingle();
        row = data || null;
    }
    const reqOrigin = req?.get?.('origin');
    const safeReqOrigin = (() => {
        if (!reqOrigin || !/^https?:\/\//i.test(reqOrigin)) return null;
        try {
            const h = String(new URL(reqOrigin).hostname || '').toLowerCase();
            if (!h || h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.local')) return null;
            return reqOrigin.replace(/\/+$/, '');
        } catch {
            return null;
        }
    })();
    const siteUrl = row?.custom_domain
        ? `https://${String(row.custom_domain).replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
        : (safeReqOrigin || BRAND.url);
    return {
        id: row?.id || academiaId || null,
        slug: row?.slug || '',
        name: row?.name || BRAND.academy,
        color: row?.color || BRAND.color,
        customDomain: row?.custom_domain || '',
        logoUrl: row?.logo_url || '',
        contactEmail: row?.contact_email || '',
        siteUrl,
        loginUrl: `${siteUrl}/acceso`,
    };
}

function rejectInlineMedia(obj) {
    if (!obj || typeof obj !== 'object') return false;
    return Object.values(obj).some((val) => {
        if (typeof val === 'string') return /^\s*data:image\//i.test(val);
        if (val && typeof val === 'object') return rejectInlineMedia(val);
        return false;
    });
}

const BRAND = {
    academy: process.env.ACADEMY_NAME || 'Academia Demo',
    company: 'DP Sistemas y Automatizaciones',
    url: process.env.FRONTEND_URL || 'https://dpsistemas.cl',
    email: process.env.CONTACT_EMAIL || 'contacto@dpsistemas.cl',
    color: '#006970'
};

function parseBelts(raw, fallback) {
    if (Array.isArray(raw) && raw.length) return raw;
    if (typeof raw === 'string' && raw.trim()) {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) return parsed;
        } catch (_) {}
        return [raw];
    }
    return fallback && String(fallback).toUpperCase() !== 'ALL' ? [fallback] : [];
}

function parseStringArray(raw) {
    if (Array.isArray(raw)) {
        return raw.map((x) => String(x || '').trim()).filter(Boolean);
    }
    if (typeof raw === 'string' && raw.trim().startsWith('[')) {
        try {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) return arr.map((x) => String(x || '').trim()).filter(Boolean);
        } catch {}
    }
    return [];
}

function mapVideo(v) {
    const belts = parseBelts(v.belts, v.beltlevel);
    return {
        id: v.id,
        title: v.title,
        description: v.description,
        url: v.url,
        thumbnail: v.thumbnail,
        beltLevel: v.beltlevel,
        category: v.category,
        sedeId: v.sede_id,
        format: v.format || 'video',
        discipline: v.discipline || 'Jiu Jitsu',
        belts,
        allowedPlans: parseStringArray(v.allowed_plans),
        allowedStudents: parseStringArray(v.allowed_students),
        unlockAfterVideoId: v.unlock_after_video_id ? String(v.unlock_after_video_id) : null,
        sortOrder: Number.isFinite(Number(v.sort_order)) ? Number(v.sort_order) : 0,
        authorizedOnly: v.authorized_only !== false,
        duration: v.duration || '',
        targetAudience: 'BOTH',
    };
}

function mapMaterialProgress(row) {
    return {
        id: row.id,
        studentId: row.student_id,
        videoId: row.video_id,
        progress: Number(row.progress) || 0,
        views: Number(row.views) || 0,
        saved: !!row.saved,
    };
}

function normalizeIsoDateOnly(val) {
    const clean = typeof val === 'string' ? val.trim().slice(0, 10) : '';
    return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : '';
}

function normalizeFicha(raw) {
    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const out = {
        ...src,
        tutorName: src.tutorName || '',
        tutorEmail: src.tutorEmail || '',
        tutorPhone: src.tutorPhone || '',
        tutorRelation: src.tutorRelation || '',
        emergencyName: src.emergencyName || '',
        emergencyPhone: src.emergencyPhone || '',
        emergencyRelation: src.emergencyRelation || '',
        allergies: src.allergies || '',
        discipline: src.discipline || '',
    };
    const validUntilIso = normalizeIsoDateOnly(src.validUntil);
    if (validUntilIso) out.validUntil = validUntilIso;
    else delete out.validUntil;

    const billingStartIso = normalizeIsoDateOnly(src.billingStartDate);
    if (billingStartIso) out.billingStartDate = billingStartIso;
    else delete out.billingStartDate;

    if (typeof src.enrollmentPaid === 'boolean') out.enrollmentPaid = src.enrollmentPaid;
    else delete out.enrollmentPaid;

    if (typeof src.discountCategory === 'string' && src.discountCategory) out.discountCategory = src.discountCategory;
    else delete out.discountCategory;

    if (src.discountPercent !== undefined && src.discountPercent !== null && src.discountPercent !== '') out.discountPercent = Number(src.discountPercent);
    else delete out.discountPercent;

    if (src.discountFixed !== undefined && src.discountFixed !== null && src.discountFixed !== '') out.discountFixed = Number(src.discountFixed);
    else delete out.discountFixed;

    if (src.discountBaseFee !== undefined && src.discountBaseFee !== null && src.discountBaseFee !== '') out.discountBaseFee = Number(src.discountBaseFee);
    else delete out.discountBaseFee;

    if (!(src.pendingPromo && typeof src.pendingPromo === 'object')) delete out.pendingPromo;
    if (!(src.activePromo && typeof src.activePromo === 'object')) delete out.activePromo;
    if (!(src.appliedPromo && typeof src.appliedPromo === 'object')) delete out.appliedPromo;
    return out;
}

function pickFicha(s) {
    if (s && s.ficha && typeof s.ficha === 'object' && !Array.isArray(s.ficha) && Object.keys(s.ficha).length) {
        return normalizeFicha(s.ficha);
    }
    const hist = Array.isArray(s?.history) ? s.history : [];
    const row = hist.find((h) => h && h._ficha);
    if (!row) return normalizeFicha({});
    const { _ficha, ...rest } = row;
    return normalizeFicha(rest);
}

function normalizeProgress(raw) {
    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const history = Array.isArray(src.history) ? src.history : [];
    return {
        stripes: Number(src.stripes) || 0,
        techniquesDone: Number(src.techniquesDone) || 0,
        techniquesTotal: Number(src.techniquesTotal) || 20,
        evaluation: Number(src.evaluation) || 0,
        evaluationDate: src.evaluationDate || '',
        notes: src.notes || '',
        history,
    };
}

function pickProgress(s) {
    if (s && s.progress && typeof s.progress === 'object' && !Array.isArray(s.progress)) {
        return normalizeProgress(s.progress);
    }
    const hist = Array.isArray(s?.history) ? s.history : [];
    const row = hist.find((h) => h && h._progress);
    if (!row) return null;
    const { _progress, ...rest } = row;
    return normalizeProgress(rest);
}

function stripMetaHistory(history) {
    return Array.isArray(history) ? history.filter((h) => h && !h._competition_info && !h._ficha && !h._progress) : [];
}

const MAX_INLINE_MEDIA = 40000;
const STUDENT_LIST_COLS = [
    'id', 'name', 'email', 'password', 'phone', 'belt', 'classesattended', 'classestonextbelt',
    'lastpaymentmonth', 'lastpaymentdate', 'ispaid', 'plan', 'monthlyfee', 'avatar', 'birthdate', 'history',
    'terms_accepted', 'scheduledclasses', 'joindate', 'lastgrade', 'graduationdate', 'sede_id',
    'weight', 'gender', 'ficha', 'progress', 'academia_id', 'access_until',
].join(', ');

function slimMedia(value) {
    if (value == null) return value;
    const text = String(value);
    if (text.startsWith('data:')) return '';
    return text;
}

function persistMedia(value) {
    if (value == null || value === '') return null;
    const text = String(value);
    if (text.startsWith('data:')) return null;
    if (text.startsWith('/') || text.startsWith('https://') || text.startsWith('http://')) return text;
    return null;
}

function formatStudent(s) {
    const compEntry = Array.isArray(s.history) ? s.history.find(h => h && h._competition_info) : null;
    const cleanHistory = stripMetaHistory(s.history);
    const weightVal = (s.weight !== undefined && s.weight !== null) ? s.weight : (compEntry ? compEntry.weight : null);
    const genderVal = s.gender ? s.gender : (compEntry ? compEntry.gender : null);
    const ficha = pickFicha(s);
    const progress = pickProgress(s);
    return {
        id: s.id,
        name: s.name,
        email: s.email,
        password: s.password,
        phone: s.phone,
        belt: s.belt || 'WHITE',
        classesAttended: s.classesattended,
        classesToNextBelt: s.classestonextbelt,
        lastPaymentMonth: s.lastpaymentmonth,
        lastPaymentDate: s.lastpaymentdate,
        isPaid: s.ispaid === true,
        plan: s.plan,
        monthlyFee: s.monthlyfee,
        avatar: slimMedia(s.avatar) || '/mascota-dp.png',
        birthDate: s.birthdate,
        history: cleanHistory,
        terms_accepted: s.terms_accepted === true || s.terms_accepted === 'true' || s.terms_accepted === 1,
        scheduledClasses: Array.isArray(s.scheduledclasses) ? s.scheduledclasses : [],
        joinDate: s.joindate || null,
        lastGrade: s.lastgrade || null,
        graduationDate: s.graduationdate || null,
        evaluationDate: progress?.evaluationDate || null,
        weight: weightVal,
        gender: genderVal,
        sedeId: s.sede_id || 1,
        sede_id: s.sede_id || 1,
        ficha,
        ...ficha,
        progress: progress || undefined,
    };
}


import { createClient } from '@supabase/supabase-js';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

function demoAccessBlocked(row) {
    if (!row?.access_until) return null;
    if (new Date(row.access_until).getTime() > Date.now()) return null;
    return 'El acceso de 24 horas venció. Pedí un nuevo enlace.';
}

function sessionHours(row) {
    if (!row?.access_until) return 2160; // 90 días para sesiones estables en app móvil y web
    return Math.max(0.05, (new Date(row.access_until).getTime() - Date.now()) / 3600000);
}

function academyIdOr401(req, res) {
    const id = tenantId(req);
    if (!id) {
        res.status(401).json({ error: 'Sesión de academia requerida.' });
        return null;
    }
    return id;
}

async function resolveSedeForAcademy(req, academiaId) {
    const requested = req.query.sedeId != null && req.query.sedeId !== '' ? Number(req.query.sedeId) : null;
    const allowed = sedeQueryAllowed(req, requested);
    if (allowed) {
        const { data: sede } = await supabase
            .from('sedes')
            .select('id, academia_id')
            .eq('id', allowed)
            .maybeSingle();
        if (sede && Number(sede.academia_id) === Number(academiaId)) return Number(sede.id);
        if (requested) return null;
    }
    const { data: first } = await supabase
        .from('sedes')
        .select('id')
        .eq('academia_id', academiaId)
        .order('id', { ascending: true })
        .limit(1)
        .maybeSingle();
    return first?.id ? Number(first.id) : null;
}

async function saveSystemNews(title, academiaId, sedeId, body) {
    const { data: existing } = await supabase
        .from('news')
        .select('id')
        .eq('title', title)
        .eq('academia_id', academiaId)
        .eq('sede_id', sedeId)
        .maybeSingle();
    const payload = {
        title,
        body: JSON.stringify(body),
        date: new Date().toISOString(),
        sede_id: sedeId,
        academia_id: academiaId,
    };
    if (existing) {
        await supabase.from('news').update(payload).eq('id', existing.id);
    } else {
        await supabase.from('news').insert(payload);
    }
}

async function publicAcademyId(req) {
    const fromAuth = tenantId(req);
    if (fromAuth) return fromAuth;
    const academy = await academyByHostOrSlug(supabase, req);
    return academy?.id ? Number(academy.id) : null;
}

function isRanasSlug(slug) {
    return String(slug || '').trim().toLowerCase().startsWith('ranas');
}

function isRanasHost(host) {
    const h = String(host || '').trim().toLowerCase();
    return h.startsWith('ranas') || h.includes('ranasjiujitsu');
}

async function fetchRanasFamilyAcademies() {
    const { data, error } = await supabase
        .from('academias')
        .select('*')
        .ilike('slug', 'ranas%')
        .eq('status', 'active')
        .order('id', { ascending: true });
    if (error) throw error;
    return data || [];
}

const STUDENT_SOFT_CAP = 120;

function sendPublicJson(req, res, body) {
    if (!tenantId(req)) {
        res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
        res.set('Vary', 'Origin, X-Academy-Host, X-Academy-Slug');
    } else {
        res.set('Cache-Control', 'private, no-store');
    }
    return res.json(body);
}


const app = express();
const PORT = process.env.PORT || 3001;

// Mercado Pago Configuration (Partner Integrator ID oficial DP Sistemas + Fallback global client)
const MP_INTEGRATOR_ID = String(process.env.MP_INTEGRATOR_ID || 'dev_07ac67e6f8c611f19626d2e44709bdfe').trim();
const MP_PLATFORM_ID = String(process.env.MP_PLATFORM_ID || '').trim();
const mpClientOptions = {
    timeout: 5000,
    ...(MP_INTEGRATOR_ID ? { integratorId: MP_INTEGRATOR_ID } : {}),
    ...(MP_PLATFORM_ID ? { platformId: MP_PLATFORM_ID } : {}),
};

const client = new MercadoPagoConfig({
    accessToken: process.env.VITE_MP_ACCESS_TOKEN || '',
    options: mpClientOptions
});

// Token de la sede, solo si pertenece a la academia. Si proviene de OAuth y está por vencer, lo renueva automáticamente.
async function getMPClientForSede(sedeId, academiaId) {
    if (!sedeId) return null;
    try {
        let q = supabase
            .from('sedes')
            .select('id, academia_id, mp_access_token, mp_refresh_token, mp_token_expires_at')
            .eq('id', Number(sedeId));
        if (academiaId) q = q.eq('academia_id', Number(academiaId));
        const { data: sedeRecord, error } = await q.maybeSingle();
        if (error || !sedeRecord) return null;
        if (academiaId && Number(sedeRecord.academia_id) !== Number(academiaId)) return null;

        let sedeToken = String(sedeRecord.mp_access_token || '').trim();
        const refreshToken = String(sedeRecord.mp_refresh_token || '').trim();
        const expiresAtMs = sedeRecord.mp_token_expires_at ? new Date(sedeRecord.mp_token_expires_at).getTime() : 0;
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

        if (refreshToken && expiresAtMs && (expiresAtMs - Date.now() < sevenDaysMs)) {
            const oauthCfg = getMpOAuthConfig();
            if (oauthCfg.configured) {
                try {
                    const refreshed = await refreshMpOAuthToken({
                        clientId: oauthCfg.clientId,
                        clientSecret: oauthCfg.clientSecret,
                        refreshToken,
                    });
                    sedeToken = refreshed.accessToken;
                    await supabase
                        .from('sedes')
                        .update({
                            mp_access_token: refreshed.accessToken,
                            mp_refresh_token: refreshed.refreshToken,
                            ...(refreshed.publicKey ? { mp_public_key: refreshed.publicKey } : {}),
                            mp_token_expires_at: refreshed.expiresAt,
                        })
                        .eq('id', Number(sedeRecord.id))
                        .eq('academia_id', Number(sedeRecord.academia_id));
                    console.log(`[MP-OAUTH] Token renovado automáticamente para Sede ${sedeRecord.id} (Academia ${sedeRecord.academia_id})`);
                } catch (refreshErr) {
                    console.error(`[MP-OAUTH] Error renovando token Sede ${sedeRecord.id}:`, refreshErr.message);
                }
            }
        }

        if (sedeToken) {
            return new MercadoPagoConfig({
                accessToken: sedeToken,
                options: mpClientOptions
            });
        }
        const globalToken = process.env.VITE_MP_ACCESS_TOKEN || '';
        if (Number(sedeRecord.academia_id) === 1 && globalToken && !globalToken.startsWith('APP_USR')) {
            return client;
        }
    } catch (e) {
        console.error(`[MP-CLIENT] Error fetching token for Sede ${sedeId}:`, e.message);
    }
    return null;
}

app.use(cors({ origin: true, allowedHeaders: ['Content-Type', 'Authorization', 'X-Telemetry-Key', 'X-Internal-Key', 'X-Academy-Host', 'X-Academy-Slug', 'X-Filename'], exposedHeaders: ['X-Academy-Student-Count'] }));
app.use(express.json({ limit: '400kb' }));
app.use(express.urlencoded({ limit: '400kb', extended: true }));
app.use(attachAuth);

// Paths to "Database"
const dbPath = path.join(__dirname, 'data');
if (!fs.existsSync(dbPath)) fs.mkdirSync(dbPath);

const uploadsDir = path.join(dbPath, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

const studentsFile = path.join(dbPath, 'students.json');
const videosFile = path.join(dbPath, 'videos.json');
const newsFile = path.join(dbPath, 'news.json');
const galleryFile = path.join(dbPath, 'gallery.json');
const heroVideosFile = path.join(dbPath, 'heroVideos.json');
const noticeFile = path.join(dbPath, 'global_notice.json');

// Servir archivos estáticos de subidas
app.use('/uploads', express.static(uploadsDir));

// Endpoint de subida: solo PDF chico. Fotos van a R2; videos a YouTube.
app.post('/api/upload', (req, res) => {
    try {
        const academiaId = tenantId(req);
        if (!academiaId) return res.status(401).json({ error: 'Sesión requerida.' });
        const originalName = String(req.headers['x-filename'] || '');
        const ext = path.extname(originalName).toLowerCase();
        const ctype = String(req.headers['content-type'] || '').toLowerCase();
        const isImage = /^\.(jpe?g|png|webp|gif|heic|bmp)$/.test(ext) || ctype.startsWith('image/');
        const isVideo = /^\.(mp4|mov|webm|mkv|m4v)$/.test(ext) || ctype.startsWith('video/');
        if (isImage) {
            return res.status(410).json({ error: 'Las fotos se suben comprimidas a almacenamiento, no al servidor.' });
        }
        if (isVideo) {
            return res.status(410).json({ error: 'No subas video al servidor. Pega un enlace de YouTube.' });
        }
        if (ext !== '.pdf' && !ctype.includes('pdf')) {
            return res.status(400).json({ error: 'Solo PDF de reglamento o material. Fotos por otro camino; videos en YouTube.' });
        }
        const MAX = 800 * 1024;
        let received = 0;
        let aborted = false;
        const sanitizedName = `file_${Date.now()}.pdf`;
        const filePath = path.join(uploadsDir, sanitizedName);
        const fileStream = fs.createWriteStream(filePath);
        req.on('data', (chunk) => {
            received += chunk.length;
            if (received > MAX && !aborted) {
                aborted = true;
                req.destroy();
                fileStream.destroy();
                fs.unlink(filePath, () => {});
                if (!res.headersSent) res.status(413).json({ error: 'El PDF no puede superar 800 KB. Usa un enlace.' });
            }
        });
        req.pipe(fileStream);
        fileStream.on('finish', () => {
            if (aborted || res.headersSent) return;
            res.status(201).json({ url: `/uploads/${sanitizedName}` });
        });
        fileStream.on('error', (err) => {
            if (!res.headersSent) res.status(500).json({ error: err.message });
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/media/sign', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!PHOTO_UPLOADS_ALLOWED) {
            return res.status(403).json({
                error: 'La carga de fotos está temporalmente bloqueada para evitar sobreconsumo de almacenamiento.',
                uploadsLocked: true,
            });
        }
        if (!r2Configured()) {
            return res.status(503).json({ error: 'Falta configurar Cloudflare R2 (ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_BASE).' });
        }
        const bytes = Number(req.body?.bytes);
        const fileCap = maxFileBytes();
        if (!Number.isFinite(bytes) || bytes <= 0) {
            return res.status(400).json({ error: 'Falta el tamaño del archivo.' });
        }
        if (bytes > fileCap) {
            return res.status(403).json({ error: `Cada foto puede pesar como máximo ${Math.floor(fileCap / 1024)} KB.` });
        }
        const contentType = String(req.body?.contentType || 'image/jpeg').toLowerCase();
        if (!contentType.startsWith('image/')) {
            return res.status(400).json({ error: 'Solo se aceptan imágenes.' });
        }

        const { data: academy } = await supabase.from('academias').select('max_images, max_storage_bytes').eq('id', academiaId).maybeSingle();
        const { count } = await supabase.from('academy_media').select('id', { count: 'exact', head: true }).eq('academia_id', academiaId);
        const cap = Number(academy?.max_images) || 80;
        if ((count || 0) >= cap) {
            return res.status(403).json({ error: `Tope de ${cap} fotos en esta academia.` });
        }

        const { data: mediaRows, error: mediaErr } = await supabase.from('academy_media').select('bytes, academia_id');
        if (mediaErr) throw mediaErr;
        const usedGlobal = (mediaRows || []).reduce((sum, row) => sum + Number(row.bytes || 0), 0);
        const usedAcademy = (mediaRows || [])
            .filter((row) => Number(row.academia_id) === Number(academiaId))
            .reduce((sum, row) => sum + Number(row.bytes || 0), 0);
        const globalCap = globalMaxBytes();
        const academyCap = Number(academy?.max_storage_bytes) || (cap * fileCap);
        if (usedGlobal + bytes > globalCap) {
            return res.status(403).json({
                error: 'Tope global de almacenamiento alcanzado (8 GB de 10 GB gratis). No se sube para no generar cobro.',
            });
        }
        if (usedAcademy + bytes > academyCap) {
            return res.status(403).json({ error: 'Tope de almacenamiento de esta academia alcanzado.' });
        }

        const signed = await createPresignedPut({ academiaId, bytes, contentType });
        const { error } = await supabase.from('academy_media').insert({
            id: signed.id,
            academia_id: academiaId,
            cf_id: signed.key,
            url: signed.url,
            kind: req.body?.kind || 'image',
            bytes,
        });
        if (error) throw error;
        console.log('[R2] reserva', signed.key, bytes, 'B →', signed.url);
        res.json(signed);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Subida directa servidor -> R2 (evita bloqueos CORS en dominios propios de academias)
app.post('/api/media/upload', express.raw({ type: 'image/*', limit: '2mb' }), async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!PHOTO_UPLOADS_ALLOWED) {
            return res.status(403).json({
                error: 'La carga de fotos está temporalmente bloqueada para evitar sobreconsumo de almacenamiento.',
                uploadsLocked: true,
            });
        }
        if (!r2Configured()) {
            return res.status(503).json({ error: 'Falta configurar Cloudflare R2.' });
        }
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
        const bytes = buf.length;
        const fileCap = maxFileBytes();
        if (!bytes) return res.status(400).json({ error: 'Archivo vacío.' });
        if (bytes > fileCap) {
            return res.status(403).json({ error: `Cada foto puede pesar como máximo ${Math.floor(fileCap / 1024)} KB.` });
        }
        const contentType = String(req.headers['content-type'] || 'image/jpeg').split(';')[0].trim().toLowerCase();
        if (!contentType.startsWith('image/')) {
            return res.status(400).json({ error: 'Solo se aceptan imágenes.' });
        }

        const { data: academy } = await supabase.from('academias').select('max_images, max_storage_bytes').eq('id', academiaId).maybeSingle();
        const { count } = await supabase.from('academy_media').select('id', { count: 'exact', head: true }).eq('academia_id', academiaId);
        const cap = Number(academy?.max_images) || 80;
        if ((count || 0) >= cap) {
            return res.status(403).json({ error: `Tope de ${cap} fotos en esta academia.` });
        }

        const { data: mediaRows, error: mediaErr } = await supabase.from('academy_media').select('bytes, academia_id');
        if (mediaErr) throw mediaErr;
        const usedGlobal = (mediaRows || []).reduce((sum, row) => sum + Number(row.bytes || 0), 0);
        const usedAcademy = (mediaRows || [])
            .filter((row) => Number(row.academia_id) === Number(academiaId))
            .reduce((sum, row) => sum + Number(row.bytes || 0), 0);
        const globalCap = globalMaxBytes();
        const academyCap = Number(academy?.max_storage_bytes) || (cap * fileCap);
        if (usedGlobal + bytes > globalCap) {
            return res.status(403).json({ error: 'Tope global de almacenamiento alcanzado.' });
        }
        if (usedAcademy + bytes > academyCap) {
            return res.status(403).json({ error: 'Tope de almacenamiento de esta academia alcanzado.' });
        }

        const id = crypto.randomUUID();
        const ext = contentType === 'image/webp' ? 'webp' : (contentType === 'image/png' ? 'png' : 'jpg');
        const uploaded = await putAcademyFile({
            academiaId,
            filename: `${id}.${ext}`,
            body: buf,
            contentType,
        });
        const { error: insErr } = await supabase.from('academy_media').insert({
            id,
            academia_id: academiaId,
            cf_id: uploaded.key,
            url: uploaded.url,
            kind: 'image',
            bytes: uploaded.bytes,
        });
        if (insErr) throw insErr;
        console.log('[R2] upload directo', uploaded.key, uploaded.bytes, 'B →', uploaded.url);
        res.status(201).json({ id, key: uploaded.key, url: uploaded.url, bytes: uploaded.bytes });
    } catch (error) {
        console.error('[MEDIA-UPLOAD ERROR]', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Subida directa de video (MP4/MOV/WebM hasta 50 MB) con streaming a archivo temporal -> R2 (sin cargar RAM en Render ni bloqueos CORS)
app.post('/api/media/upload-video', async (req, res) => {
    let tmpPath = '';
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'videos');
        if (!r2Configured()) {
            return res.status(503).json({ error: 'Falta configurar Cloudflare R2 para subir videos directos. Mientras tanto puedes pegar un enlace de YouTube.' });
        }

        const rawFilename = (() => {
            try { return decodeURIComponent(String(req.headers['x-filename'] || 'video.mp4')); }
            catch { return String(req.headers['x-filename'] || 'video.mp4'); }
        })();
        const rawExt = path.extname(rawFilename).toLowerCase();
        const rawMime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();

        const allowedExt = new Set(['.mp4', '.mov', '.webm', '.m4v']);
        const extFromMime = {
            'video/mp4': '.mp4',
            'video/quicktime': '.mov',
            'video/webm': '.webm',
            'video/x-m4v': '.m4v',
        };
        const mimeFromExt = {
            '.mp4': 'video/mp4',
            '.mov': 'video/quicktime',
            '.webm': 'video/webm',
            '.m4v': 'video/x-m4v',
        };

        const ext = allowedExt.has(rawExt) ? rawExt : (extFromMime[rawMime] || '');
        const contentType = rawMime.startsWith('video/') ? rawMime : (mimeFromExt[ext] || '');
        if (!ext || !contentType) {
            return res.status(400).json({ error: 'Formato de video no soportado. Usa MP4, MOV o WebM (o pega un enlace de YouTube).' });
        }

        const videoCap = maxVideoBytes();
        const declaredLen = Number(req.headers['content-length'] || 0);
        if (declaredLen > videoCap) {
            const maxMb = Math.round(videoCap / (1024 * 1024));
            return res.status(413).json({
                error: `El video supera el máximo directo de ${maxMb} MB. Súbelo como "Oculto" a YouTube y pega el enlace.`,
            });
        }

        const { data: mediaRows, error: mediaErr } = await supabase.from('academy_media').select('bytes, academia_id, kind');
        if (mediaErr) throw mediaErr;
        const usedGlobal = (mediaRows || []).reduce((sum, row) => sum + Number(row.bytes || 0), 0);
        const usedAcademyVideos = (mediaRows || [])
            .filter((row) => Number(row.academia_id) === Number(academiaId) && String(row.kind || '') === 'video')
            .reduce((sum, row) => sum + Number(row.bytes || 0), 0);
        const globalCap = globalMaxBytes();
        const academyVidCap = academyVideoMaxBytes();
        const expectedBytes = declaredLen > 0 ? declaredLen : 0;

        if (usedGlobal + expectedBytes > globalCap) {
            return res.status(403).json({
                error: 'Tope global de almacenamiento alcanzado. Pega un enlace de YouTube para publicar este video.',
            });
        }
        if (usedAcademyVideos + expectedBytes > academyVidCap) {
            const capMb = Math.round(academyVidCap / (1024 * 1024));
            return res.status(403).json({
                error: `Alcanzaste el tope de ${capMb} MB en videos directos de tu academia. Elimina videos antiguos o pega un enlace de YouTube.`,
            });
        }

        const id = crypto.randomUUID();
        tmpPath = path.join(os.tmpdir(), `dp_vid_${id}${ext}`);
        let received = 0;

        await new Promise((resolve, reject) => {
            const out = fs.createWriteStream(tmpPath);
            let failed = false;
            const fail = (err) => {
                if (failed) return;
                failed = true;
                req.unpipe(out);
                out.destroy();
                reject(err);
            };
            req.on('data', (chunk) => {
                received += chunk.length;
                if (received > videoCap) {
                    const maxMb = Math.round(videoCap / (1024 * 1024));
                    const err = new Error(`El video supera el máximo directo de ${maxMb} MB. Súbelo como "Oculto" a YouTube y pega el enlace.`);
                    err.statusCode = 413;
                    fail(err);
                }
            });
            req.on('aborted', () => fail(new Error('Subida cancelada por el navegador.')));
            req.on('error', fail);
            out.on('error', fail);
            out.on('finish', () => {
                if (!failed) resolve();
            });
            req.pipe(out);
        });

        if (!received) {
            return res.status(400).json({ error: 'El archivo de video llegó vacío.' });
        }
        if (usedGlobal + received > globalCap || usedAcademyVideos + received > academyVidCap) {
            return res.status(403).json({ error: 'Espacio insuficiente en almacenamiento directo. Pega un enlace de YouTube.' });
        }

        const uploaded = await putAcademyStream({
            academiaId,
            filename: `${id}${ext}`,
            stream: fs.createReadStream(tmpPath),
            contentLength: received,
            contentType,
            folder: 'videos',
        });

        const { error: insErr } = await supabase.from('academy_media').insert({
            id,
            academia_id: academiaId,
            cf_id: uploaded.key,
            url: uploaded.url,
            kind: 'video',
            bytes: uploaded.bytes,
        });
        if (insErr) throw insErr;

        console.log('[R2] video directo', uploaded.key, `${(uploaded.bytes / (1024 * 1024)).toFixed(2)} MB →`, uploaded.url);
        res.status(201).json({ id, key: uploaded.key, url: uploaded.url, bytes: uploaded.bytes });
    } catch (error) {
        console.error('[VIDEO-UPLOAD ERROR]', error.message);
        if (!res.headersSent) {
            res.status(error.statusCode || 500).json({ error: error.message });
        }
    } finally {
        if (tmpPath) {
            fs.promises.unlink(tmpPath).catch(() => {});
        }
    }
});

// Helpers to read/write JSON
const readData = (file) => {
    if (!fs.existsSync(file)) {
        return null; // Return null to indicate "no file" vs "empty array"
    }
    const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return data;
};

const writeData = (file, data) => {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
};

// --- ROUTES ---

// Admin Payments Lookup
app.get('/api/admin/payments', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { year = '2026', month = '02' } = req.query;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const mpClient = await getMPClientForSede(sedeId, academiaId);
        if (!mpClient) {
            return res.status(400).json({ error: 'Mercado Pago no está configurado para esta sede.' });
        }
        const mpPayment = new Payment(mpClient);
        
        const nextMonth = Number(month) === 12 ? 1 : Number(month) + 1;
        const nextYear = Number(month) === 12 ? Number(year) + 1 : Number(year);
        
        const beginDate = `${year}-${String(month).padStart(2,'0')}-01T00:00:00.000Z`;
        const endDate = `${nextYear}-${String(nextMonth).padStart(2,'0')}-01T00:00:00.000Z`;

        const result = await mpPayment.search({
            options: {
                status: 'approved',
                range: 'date_created',
                begin_date: beginDate,
                end_date: endDate,
                limit: 1000
            }
        });

        // Cargar alumnos para el cruce desde Supabase
        let query = supabase.from('students').select('id, name, email');
        if (sedeId) {
            query = query.eq('sede_id', Number(sedeId));
        }
        const { data: dbStudents, error: dbError } = await query;
        if (dbError) throw dbError;
        const students = dbStudents || [];

        const payments = result.results || [];
        const matched = [];
        const unmatched = [];
        const expenses = [];

        payments.forEach(p => {
            const payerEmail = p.payer?.email?.toLowerCase() || '';
            const description = p.description?.toLowerCase() || '';
            
            // 1. Detectar si es un gasto obvio (compras en comercios)
            const isGasto = description.includes('copec') || 
                            description.includes('lider') || 
                            description.includes('panaderia') || 
                            description.includes('parking') || 
                            description.includes('experiencia gourmet') ||
                            description.includes('sb ');

            if (isGasto) {
                expenses.push({
                    id: p.id,
                    date: p.date_created,
                    amount: p.transaction_amount,
                    description: p.description
                });
                return;
            }

            // 2. Intentar cruce por Email
            let student = students.find(s => s.email?.toLowerCase() === payerEmail);
            
            // 3. Intentar cruce por nombre incluido en la descripción
            if (!student) {
                student = students.find(s => s.name && description.includes(s.name.toLowerCase()));
            }

            // 4. Intentar cruce por ID en la descripción (evitando falsos positivos ej. separar 73 de 173, pero permitiendo ID73)
            if (!student) {
                student = students.find(s => s.id && new RegExp(`(^|\\D)${s.id}(\\D|$)`).test(description));
            }

            if (student) {
                matched.push({
                    studentName: student.name,
                    id: p.id,
                    date: p.date_created,
                    amount: p.transaction_amount,
                    description: p.description,
                    payer: p.payer?.email || 'No email'
                });
            } else {
                unmatched.push({
                    id: p.id,
                    date: p.date_created,
                    amount: p.transaction_amount,
                    description: p.description,
                    payer: p.payer?.email || 'No email'
                });
            }
        });

        res.json({
            success: true,
            range: { beginDate, endDate },
            summary: {
                total: payments.length,
                matched: matched.length,
                unmatched_income: unmatched.length,
                expenses: expenses.length
            },
            matched,
            unmatched_income: unmatched,
            expenses
        });

    } catch (error) {
        console.error("Admin Payments Lookup Failed:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Control de versión mínima obligatoria para apps nativas (DP Academias y Ranapp)
app.get('/api/app-version', (req, res) => {
    const appId = String(req.query.appId || '').trim().toLowerCase();
    const isRanapp = appId === 'cl.ranasjiujitsu.ranapp' || appId === 'ranapp';
    const minVersion = isRanapp
        ? String(process.env.MIN_APP_VERSION_RANAPP || '1.0.4').trim()
        : String(process.env.MIN_APP_VERSION_DP || '1.0.4').trim();
    const minBuild = Number(
        isRanapp
            ? (process.env.MIN_APP_BUILD_RANAPP || 0)
            : (process.env.MIN_APP_BUILD_DP || 0)
    ) || 0;
    const storeUrl = isRanapp
        ? 'https://play.google.com/store/apps/details?id=cl.ranasjiujitsu.ranapp&hl=es_419'
        : 'https://play.google.com/store/apps/details?id=cl.dpsistemas.academias&hl=es_419';
    res.setHeader('Cache-Control', 'no-store');
    res.json({
        appId: isRanapp ? 'cl.ranasjiujitsu.ranapp' : 'cl.dpsistemas.academias',
        appName: isRanapp ? 'Ranapp' : 'DP Academias',
        minVersion,
        minBuild,
        storeUrl,
    });
});

// Videos
app.get('/api/videos', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return res.json([]);
        const targetSedeId = req.query.sedeId ? Number(req.query.sedeId) : null;
        let query = supabase
            .from('videos')
            .select('*')
            .eq('academia_id', academiaId)
            .order('sort_order', { ascending: true })
            .order('id', { ascending: true });
        if (targetSedeId) {
            query = query.or(`sede_id.eq.${targetSedeId},sede_id.is.null`);
        }
        const { data, error } = await query;
        if (error) throw error;
        const formatted = (data || []).map(mapVideo);
        res.json(formatted);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/videos', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const targetSedeId = req.query.sedeId ? Number(req.query.sedeId) : (req.body.sedeId ? Number(req.body.sedeId) : null);
        const newId = Date.now().toString();
        const belts = parseBelts(req.body.belts, req.body.beltLevel);
        const allowedPlans = parseStringArray(req.body.allowedPlans);
        const allowedStudents = parseStringArray(req.body.allowedStudents);
        const unlockAfter = req.body.unlockAfterVideoId ? String(req.body.unlockAfterVideoId).trim() : null;
        const sortOrder = Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : 0;
        const newVideo = { 
            id: newId,
            title: req.body.title,
            description: req.body.description || '',
            url: req.body.url,
            thumbnail: persistMedia(req.body.thumbnail) || '',
            beltlevel: belts[0] || req.body.beltLevel || 'WHITE',
            category: req.body.category || 'Técnicas',
            sede_id: targetSedeId,
            format: req.body.format || 'video',
            discipline: req.body.discipline || 'Jiu Jitsu',
            belts,
            allowed_plans: allowedPlans,
            allowed_students: allowedStudents,
            unlock_after_video_id: unlockAfter && unlockAfter !== newId ? unlockAfter : null,
            sort_order: sortOrder,
            authorized_only: req.body.authorizedOnly !== false,
            academia_id: academiaId,
            duration: req.body.duration || ''
        };
        const { error } = await supabase.from('videos').insert(newVideo);
        if (error) throw error;
        res.status(201).json(mapVideo({ ...newVideo, sede_id: targetSedeId }));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/videos/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'videos');
        const { id } = req.params;
        const patch = {};
        if (req.body.title !== undefined) patch.title = String(req.body.title || '').trim();
        if (req.body.description !== undefined) patch.description = String(req.body.description || '');
        if (req.body.category !== undefined) patch.category = String(req.body.category || 'Técnicas');
        if (req.body.discipline !== undefined) patch.discipline = String(req.body.discipline || '');
        if (req.body.duration !== undefined) patch.duration = String(req.body.duration || '');
        if (req.body.belts !== undefined) {
            const belts = parseBelts(req.body.belts, req.body.beltLevel);
            patch.belts = belts;
            patch.beltlevel = belts[0] || 'WHITE';
        }
        if (req.body.allowedPlans !== undefined) patch.allowed_plans = parseStringArray(req.body.allowedPlans);
        if (req.body.allowedStudents !== undefined) patch.allowed_students = parseStringArray(req.body.allowedStudents);
        if (req.body.unlockAfterVideoId !== undefined) {
            const u = req.body.unlockAfterVideoId ? String(req.body.unlockAfterVideoId).trim() : null;
            patch.unlock_after_video_id = u && u !== id ? u : null;
        }
        if (req.body.sortOrder !== undefined) patch.sort_order = Number(req.body.sortOrder) || 0;
        if (req.body.authorizedOnly !== undefined) patch.authorized_only = req.body.authorizedOnly !== false;

        const { data, error } = await supabase
            .from('videos')
            .update(patch)
            .eq('id', id)
            .eq('academia_id', academiaId)
            .select('*')
            .maybeSingle();
        if (error) throw error;
        if (!data) return res.status(404).json({ error: 'Material no encontrado.' });
        res.json(mapVideo(data));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/material-progress', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        let query = supabase.from('material_progress').select('*').eq('academia_id', academiaId);
        if (req.query.videoId) query = query.eq('video_id', req.query.videoId);
        if (req.query.studentId) query = query.eq('student_id', req.query.studentId);
        const { data, error } = await query;
        if (error) throw error;
        const rows = (data || []).map(mapMaterialProgress);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/material-progress', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const studentId = String(req.body.studentId || '');
        const videoId = String(req.body.videoId || '');
        if (!studentId || !videoId) return res.status(400).json({ error: 'Faltan alumno o material.' });
        const rowId = `${academiaId}-${studentId}-${videoId}`;
        const { data: prev } = await supabase
            .from('material_progress')
            .select('progress, views, saved')
            .eq('id', rowId)
            .maybeSingle();
        const incomingProgress = Math.max(0, Math.min(100, Number(req.body.progress) || 0));
        const incomingViews = Math.max(0, Number(req.body.views) || 0);
        const row = {
            id: rowId,
            academia_id: academiaId,
            student_id: studentId,
            video_id: videoId,
            progress: Math.max(Number(prev?.progress) || 0, incomingProgress),
            views: Math.max(Number(prev?.views) || 0, incomingViews),
            saved: req.body.saved !== undefined ? !!req.body.saved : !!prev?.saved,
            updated_at: new Date().toISOString(),
        };
        const { data, error } = await supabase.from('material_progress').upsert(row, { onConflict: 'id' }).select().single();
        if (error) throw error;
        res.json(mapMaterialProgress(data || row));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/videos/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'videos');
        const { id } = req.params;
        const { data: existing } = await supabase
            .from('videos')
            .select('id, url')
            .eq('id', id)
            .eq('academia_id', academiaId)
            .maybeSingle();
        const { error } = await supabase.from('videos').delete().eq('id', id).eq('academia_id', academiaId);
        if (error) throw error;

        await supabase
            .from('videos')
            .update({ unlock_after_video_id: null })
            .eq('academia_id', academiaId)
            .eq('unlock_after_video_id', id);

        if (existing?.url) {
            const { data: mediaRow } = await supabase
                .from('academy_media')
                .select('id, cf_id')
                .eq('academia_id', academiaId)
                .eq('url', existing.url)
                .eq('kind', 'video')
                .maybeSingle();
            if (mediaRow?.cf_id) {
                await deleteAcademyObject(mediaRow.cf_id).catch((err) => console.warn('[R2] delete video warn:', err.message));
                await supabase.from('academy_media').delete().eq('id', mediaRow.id);
            }
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// News
app.get('/api/news', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return sendPublicJson(req, res, []);
        let query = supabase.from('news')
            .select('id, title, body, img, date, label, link, sede_id')
            .eq('academia_id', academiaId)
            .not('title', 'like', 'SYSTEM_%')
            .lt('id', 999900);
        if (req.query.sedeId) {
            query = query.or(`sede_id.eq.${req.query.sedeId},sede_id.is.null`);
        }
        query = query.order('id', { ascending: true });
        const { data, error } = await query;
        if (error) throw error;
        sendPublicJson(req, res, (data || []).map((row) => ({ ...row, img: slimMedia(row.img) })));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/news', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const targetSedeId = req.query.sedeId ? Number(req.query.sedeId) : null;
        const newsBody = Array.isArray(req.body) ? req.body : [req.body];
        if (await demoLockedFor(academiaId)) {
            let cur = supabase.from('news').select('id').eq('academia_id', academiaId).not('title', 'like', 'SYSTEM_%').lt('id', 999900);
            cur = targetSedeId ? cur.eq('sede_id', targetSedeId) : cur.is('sede_id', null);
            const { data: existing } = await cur;
            if ((existing || []).length > newsBody.length) return demoForbidden(res, 'website');
        }
        // Borrar noticias previas, protegiendo las configuraciones de sistema (SYSTEM_*) y las tarjetas de cumpleaños (ID >= 999900)
        let deleteQuery = supabase.from('news')
            .delete()
            .eq('academia_id', academiaId)
            .neq('id', 999999)
            .not('title', 'like', 'SYSTEM_%')
            .lt('id', 999900);
        
        if (targetSedeId) {
            deleteQuery = deleteQuery.eq('sede_id', targetSedeId);
        } else {
            deleteQuery = deleteQuery.is('sede_id', null);
        }
        await deleteQuery;

        const newsWithSede = newsBody.map(item => ({
            ...item,
            img: persistMedia(item.img) || '',
            sede_id: targetSedeId,
            academia_id: tenantId(req)
        }));

        const { error } = await supabase.from('news').insert(newsWithSede);
        if (error) throw error;
        res.status(200).json(req.body);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Gallery
app.get('/api/gallery', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return sendPublicJson(req, res, []);
        let query = supabase.from('gallery').select('id, img, size, sede_id').eq('academia_id', academiaId);
        if (req.query.sedeId) {
            query = query.or(`sede_id.eq.${req.query.sedeId},sede_id.is.null`);
        }
        query = query.order('id', { ascending: true });
        const { data, error } = await query;
        if (error) throw error;
        sendPublicJson(req, res, (data || []).map((row) => ({ ...row, img: slimMedia(row.img) })));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/gallery', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const targetSedeId = req.query.sedeId ? Number(req.query.sedeId) : null;
        const galleryBody = Array.isArray(req.body) ? req.body : [req.body];
        if (await demoLockedFor(academiaId)) {
            let cur = supabase.from('gallery').select('id').eq('academia_id', academiaId);
            cur = targetSedeId ? cur.eq('sede_id', targetSedeId) : cur.is('sede_id', null);
            const { data: existing } = await cur;
            if ((existing || []).length > galleryBody.length) return demoForbidden(res, 'website');
        }
        let deleteQuery = supabase.from('gallery').delete().eq('academia_id', academiaId).neq('id', 0);
        if (targetSedeId) {
            deleteQuery = deleteQuery.eq('sede_id', targetSedeId);
        } else {
            deleteQuery = deleteQuery.is('sede_id', null);
        }
        await deleteQuery;

        const galleryWithSede = galleryBody.map(item => ({
            ...item,
            img: persistMedia(item.img) || '',
            sede_id: targetSedeId,
            academia_id: tenantId(req)
        }));

        const { error } = await supabase.from('gallery').insert(galleryWithSede);
        if (error) throw error;
        res.status(200).json(req.body);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Instagram Auto-Sync Feed (aislado por academia, caché 4h en Supabase)
app.get('/api/instagram', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) {
            return sendPublicJson(req, res, { connected: false, username: null, posts: [], lastSyncedAt: null });
        }
        const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 24);
        const feed = await getAcademyInstagramFeed(supabase, academiaId, { limit });
        sendPublicJson(req, res, {
            connected: feed.connected,
            username: feed.username,
            accountName: feed.accountName,
            followersCount: feed.followersCount,
            posts: feed.posts,
            lastSyncedAt: feed.lastSyncedAt,
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/admin/instagram', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const feed = await getAcademyInstagramFeed(supabase, academiaId, { limit: 12 });
        res.json({
            connected: feed.connected,
            igUserId: feed.igUserId || null,
            username: feed.username,
            accountName: feed.accountName,
            followersCount: feed.followersCount,
            postsCount: (feed.posts || []).length,
            posts: feed.posts || [],
            lastSyncedAt: feed.lastSyncedAt,
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/admin/instagram', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'website');
        const { igUserId, accessToken } = req.body || {};
        const result = await connectAcademyInstagram(supabase, academiaId, { igUserId, accessToken });
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/admin/instagram/sync', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const feed = await getAcademyInstagramFeed(supabase, academiaId, { forceRefresh: true, limit: 12 });
        res.json({
            connected: feed.connected,
            igUserId: feed.igUserId || null,
            username: feed.username,
            accountName: feed.accountName,
            followersCount: feed.followersCount,
            postsCount: (feed.posts || []).length,
            posts: feed.posts || [],
            lastSyncedAt: feed.lastSyncedAt,
        });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.delete('/api/admin/instagram', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'website');
        const { error } = await supabase.from('instagram_integrations').delete().eq('academia_id', academiaId);
        if (error) throw error;
        res.json({ ok: true, connected: false });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// OAuth 1-clic aislado por academia (state firmado con academiaId)
app.get('/api/admin/instagram/oauth-url', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const appId = process.env.META_APP_ID || '';
        const appSecret = process.env.META_APP_SECRET || '';
        const configId = process.env.META_CONFIG_ID || '';
        const redirectUri = process.env.META_REDIRECT_URI || 'https://dp-academias.onrender.com/api/instagram/callback';
        if (!appId || !appSecret || !configId) {
            return res.json({ configured: false, url: null });
        }
        const returnUrl = typeof req.query.returnUrl === 'string' ? req.query.returnUrl : '';
        const state = signToken({ purpose: 'ig_oauth', academiaId, returnUrl }, '20m');
        const url = buildInstagramOAuthUrl({ appId, configId, redirectUri, state });
        res.json({ configured: true, url });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/instagram/callback', async (req, res) => {
    const renderPopupClose = (ok, message, username = '') => {
        const payload = JSON.stringify({ type: 'dp-instagram-oauth', ok, message, username });
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(`<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0a0a0c;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center"><div><h2 style="margin:0 0 8px">${ok ? 'Instagram conectado' : 'No se pudo conectar'}</h2><p style="opacity:.8;margin:0 0 16px">${String(message).replace(/</g, '&lt;')}</p><button onclick="window.close()" style="padding:10px 18px;border-radius:10px;border:0;background:#10b981;color:#fff;font-weight:700;cursor:pointer">Cerrar ventana</button></div><script>try{if(window.opener){window.opener.postMessage(${payload},'*');setTimeout(function(){window.close()},900);}}catch(e){}</script></body></html>`);
    };

    try {
        const code = String(req.query.code || '');
        const state = String(req.query.state || '');
        const oauthErr = String(req.query.error_description || req.query.error || '');
        if (oauthErr) return renderPopupClose(false, oauthErr);
        if (!code || !state) return renderPopupClose(false, 'Faltan parámetros de autorización.');

        const decoded = verifyToken(state);
        if (!decoded || decoded.purpose !== 'ig_oauth' || !decoded.academiaId) {
            return renderPopupClose(false, 'Sesión de autorización expirada o inválida.');
        }

        const appId = process.env.META_APP_ID || '';
        const appSecret = process.env.META_APP_SECRET || '';
        const redirectUri = process.env.META_REDIRECT_URI || 'https://dp-academias.onrender.com/api/instagram/callback';
        const { igUserId, accessToken } = await exchangeInstagramOAuthCode({ appId, appSecret, redirectUri, code });
        const result = await connectAcademyInstagram(supabase, Number(decoded.academiaId), { igUserId, accessToken });
        return renderPopupClose(true, `Conectado a @${result.username || igUserId} (${result.postsCount} publicaciones).`, result.username || '');
    } catch (error) {
        return renderPopupClose(false, error.message || 'Error conectando Instagram.');
    }
});

// --- MERCADO PAGO OAUTH 1-CLIC POR SEDE / ACADEMIA ---
async function canAdminManageMp(req, academiaId) {
    const role = String(req.auth?.role || '');
    if (!['superadmin', 'admin_sede', 'admin'].includes(role)) return false;
    const email = String(req.auth?.email || '').trim().toLowerCase();
    if (!email || !academiaId) return false;
    const { data: adminRow, error } = await supabase
        .from('admins')
        .select('id, can_manage_mp')
        .eq('academia_id', Number(academiaId))
        .ilike('email', email)
        .maybeSingle();
    if (error || !adminRow) return false;
    return adminRow.can_manage_mp === true;
}

app.get('/api/admin/mercadopago/status', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const targetSedeId = await resolveSedeForAcademy(req, academiaId);
        if (!targetSedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });

        const [{ data: sede, error }, canManage] = await Promise.all([
            supabase
                .from('sedes')
                .select('id, name, mp_access_token, mp_refresh_token, mp_token_expires_at, mp_user_id, mp_account_email, mp_connected_at')
                .eq('id', targetSedeId)
                .eq('academia_id', academiaId)
                .maybeSingle(),
            canAdminManageMp(req, academiaId),
        ]);
        if (error) throw error;

        const hasToken = Boolean(String(sede?.mp_access_token || '').trim());
        const hasRefresh = Boolean(String(sede?.mp_refresh_token || '').trim());
        const oauthCfg = getMpOAuthConfig(getBackendPublicUrl(req));
        res.json({
            connected: hasToken,
            mode: hasToken ? (hasRefresh || sede?.mp_connected_at ? 'oauth' : 'manual') : 'none',
            sedeId: targetSedeId,
            sedeName: sede?.name || '',
            email: sede?.mp_account_email || null,
            userId: sede?.mp_user_id || null,
            connectedAt: sede?.mp_connected_at || null,
            expiresAt: sede?.mp_token_expires_at || null,
            oauthConfigured: oauthCfg.configured,
            redirectUri: oauthCfg.redirectUri,
            canManage,
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/admin/mercadopago/oauth-url', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!(await canAdminManageMp(req, academiaId))) {
            return res.status(403).json({ error: 'Solo el administrador titular autorizado puede conectar o cambiar la cuenta de Mercado Pago.' });
        }
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'settings');
        const targetSedeId = await resolveSedeForAcademy(req, academiaId);
        if (!targetSedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });

        const oauthCfg = getMpOAuthConfig(getBackendPublicUrl(req));
        if (!oauthCfg.configured) {
            return res.json({ configured: false, url: null, redirectUri: oauthCfg.redirectUri });
        }
        const state = signToken({ purpose: 'mp_oauth', academiaId, sedeId: targetSedeId }, '20m');
        const url = buildMpOAuthUrl({
            clientId: oauthCfg.clientId,
            redirectUri: oauthCfg.redirectUri,
            state,
        });
        res.json({ configured: true, url, redirectUri: oauthCfg.redirectUri });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/mercadopago/callback', async (req, res) => {
    const renderPopupClose = (ok, message, accountEmail = '', userId = '') => {
        const payload = JSON.stringify({ type: 'dp-mp-oauth', ok, message, accountEmail, userId });
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(`<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0a0a0c;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center"><div><h2 style="margin:0 0 8px">${ok ? 'Mercado Pago conectado' : 'No se pudo conectar'}</h2><p style="opacity:.82;margin:0 0 16px;max-width:420px">${String(message).replace(/</g, '&lt;')}</p><button onclick="window.close()" style="padding:10px 18px;border-radius:10px;border:0;background:#009ee3;color:#fff;font-weight:700;cursor:pointer">Cerrar ventana</button></div><script>try{if(window.opener){window.opener.postMessage(${payload},'*');setTimeout(function(){window.close()},1100);}}catch(e){}</script></body></html>`);
    };

    try {
        const code = String(req.query.code || '');
        const state = String(req.query.state || '');
        const oauthErr = String(req.query.error_description || req.query.error || '');
        if (oauthErr) return renderPopupClose(false, oauthErr);
        if (!code || !state) return renderPopupClose(false, 'Faltan parámetros de autorización de Mercado Pago.');

        const decoded = verifyToken(state);
        if (!decoded || decoded.purpose !== 'mp_oauth' || !decoded.academiaId || !decoded.sedeId) {
            return renderPopupClose(false, 'La sesión de autorización expiró o no es válida. Intenta nuevamente desde Finanzas.');
        }

        const oauthCfg = getMpOAuthConfig(getBackendPublicUrl(req));
        if (!oauthCfg.configured) {
            return renderPopupClose(false, 'Faltan configurar MP_CLIENT_ID y MP_CLIENT_SECRET en el servidor.');
        }

        const tokens = await exchangeMpOAuthCode({
            clientId: oauthCfg.clientId,
            clientSecret: oauthCfg.clientSecret,
            redirectUri: oauthCfg.redirectUri,
            code,
        });
        const profile = await fetchMpUserProfile(tokens.accessToken);
        const mpUserId = profile?.userId || tokens.userId || null;
        const mpEmail = profile?.email || null;

        const { error: upErr } = await supabase
            .from('sedes')
            .update({
                mp_access_token: tokens.accessToken,
                mp_refresh_token: tokens.refreshToken,
                ...(tokens.publicKey ? { mp_public_key: tokens.publicKey } : {}),
                mp_token_expires_at: tokens.expiresAt,
                mp_user_id: mpUserId,
                mp_account_email: mpEmail,
                mp_connected_at: new Date().toISOString(),
            })
            .eq('id', Number(decoded.sedeId))
            .eq('academia_id', Number(decoded.academiaId));
        if (upErr) throw upErr;

        console.log(`[MP-OAUTH] Conectado Academia ${decoded.academiaId} Sede ${decoded.sedeId} → ${mpEmail || mpUserId}`);
        return renderPopupClose(
            true,
            `Cuenta vinculada correctamente${mpEmail ? ` (${mpEmail})` : ''}${mpUserId ? ` · ID ${mpUserId}` : ''}. Ya puedes recibir pagos online.`,
            mpEmail || '',
            mpUserId || ''
        );
    } catch (error) {
        console.error('[MP-OAUTH CALLBACK ERROR]', error.message);
        return renderPopupClose(false, error.message || 'Error conectando Mercado Pago.');
    }
});

app.delete('/api/admin/mercadopago/disconnect', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!(await canAdminManageMp(req, academiaId))) {
            return res.status(403).json({ error: 'Solo el administrador titular autorizado puede desconectar Mercado Pago.' });
        }
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'settings');
        const targetSedeId = await resolveSedeForAcademy(req, academiaId);
        if (!targetSedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });

        const { error } = await supabase
            .from('sedes')
            .update({
                mp_access_token: null,
                mp_refresh_token: null,
                mp_public_key: null,
                mp_token_expires_at: null,
                mp_user_id: null,
                mp_account_email: null,
                mp_connected_at: null,
            })
            .eq('id', targetSedeId)
            .eq('academia_id', academiaId);
        if (error) throw error;
        res.json({ ok: true, connected: false });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Hero Videos (persistidos por academia en Supabase, sin archivo JSON compartido)
app.get('/api/hero-videos', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return sendPublicJson(req, res, []);
        const { data } = await supabase
            .from('news')
            .select('body')
            .eq('title', 'SYSTEM_HERO_VIDEOS')
            .eq('academia_id', academiaId)
            .maybeSingle();
        if (data?.body) {
            try {
                const parsed = JSON.parse(data.body);
                return sendPublicJson(req, res, Array.isArray(parsed) ? parsed : []);
            } catch { /* fallback */ }
        }
        sendPublicJson(req, res, []);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/hero-videos', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const next = Array.isArray(req.body) ? req.body : [];
        if (await demoLockedFor(academiaId)) {
            const { data: prevRow } = await supabase
                .from('news')
                .select('body')
                .eq('title', 'SYSTEM_HERO_VIDEOS')
                .eq('academia_id', academiaId)
                .maybeSingle();
            const prev = prevRow?.body ? JSON.parse(prevRow.body) : [];
            if (Array.isArray(prev) && next.length < prev.length) return demoForbidden(res, 'website');
        }
        await saveSystemNews('SYSTEM_HERO_VIDEOS', academiaId, sedeId, next);
        res.status(200).json(next);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Productos / Indumentaria de la academia (multi-tenant por academia_id)
app.get('/api/products', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return sendPublicJson(req, res, { enabled: false, whatsapp: '', items: [] });
        const { data } = await supabase
            .from('news')
            .select('body')
            .eq('title', 'SYSTEM_PRODUCTS')
            .eq('academia_id', academiaId)
            .maybeSingle();
        if (data?.body) {
            try {
                const parsed = JSON.parse(data.body);
                const items = Array.isArray(parsed?.items)
                    ? parsed.items.map((item) => ({ ...item, img: slimMedia(item.img) }))
                    : [];
                return sendPublicJson(req, res, {
                    enabled: Boolean(parsed?.enabled),
                    whatsapp: String(parsed?.whatsapp || ''),
                    items,
                });
            } catch { /* fallback */ }
        }
        sendPublicJson(req, res, { enabled: false, whatsapp: '', items: [] });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/products', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const payload = req.body && typeof req.body === 'object' ? req.body : {};
        const rawItems = Array.isArray(payload.items) ? payload.items : [];
        const sanitized = {
            enabled: Boolean(payload.enabled),
            whatsapp: String(payload.whatsapp || '').trim(),
            items: rawItems.map((item, idx) => ({
                id: String(item?.id || `prod-${Date.now()}-${idx}`),
                name: String(item?.name || '').trim(),
                description: String(item?.description || '').trim(),
                price: String(item?.price || '').trim(),
                img: persistMedia(item?.img) || '',
            })),
        };
        if (await demoLockedFor(academiaId)) {
            const { data: prevRow } = await supabase
                .from('news')
                .select('body')
                .eq('title', 'SYSTEM_PRODUCTS')
                .eq('academia_id', academiaId)
                .maybeSingle();
            const prev = prevRow?.body ? JSON.parse(prevRow.body) : { items: [] };
            if (Array.isArray(prev?.items) && sanitized.items.length < prev.items.length) {
                return demoForbidden(res, 'website');
            }
        }
        await saveSystemNews('SYSTEM_PRODUCTS', academiaId, sedeId, sanitized);
        res.status(200).json({
            ...sanitized,
            items: sanitized.items.map((item) => ({ ...item, img: slimMedia(item.img) })),
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Configuración general del sitio web por academia (slider, identidad, redes, fotos personalizadas)
app.get('/api/site-config', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return sendPublicJson(req, res, {});
        const { data } = await supabase
            .from('news')
            .select('body')
            .eq('title', 'SYSTEM_SITE_CONFIG')
            .eq('academia_id', academiaId)
            .maybeSingle();
        if (data?.body) {
            try {
                const parsed = JSON.parse(data.body);
                const heroSlides = Array.isArray(parsed?.heroSlides)
                    ? parsed.heroSlides.map((s) => ({ ...s, bg: slimMedia(s.bg) }))
                    : [];
                const rawPhotos = (parsed?.photos && typeof parsed.photos === 'object' && !Array.isArray(parsed.photos))
                    ? parsed.photos
                    : {};
                const photos = {};
                for (const [k, v] of Object.entries(rawPhotos)) {
                    const clean = slimMedia(String(v || '').trim());
                    if (clean) photos[k] = clean;
                }
                const rawTexts = (parsed?.texts && typeof parsed.texts === 'object' && !Array.isArray(parsed.texts))
                    ? parsed.texts
                    : {};
                const texts = {};
                for (const [k, v] of Object.entries(rawTexts)) {
                    const safeKey = String(k || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
                    if (safeKey && typeof v === 'string') texts[safeKey] = v;
                }
                const result = {
                    instagram: String(parsed?.instagram || ''),
                    motto: String(parsed?.motto || ''),
                    aboutTitle: String(parsed?.aboutTitle || ''),
                    aboutBody: String(parsed?.aboutBody || ''),
                    whatsapp: String(parsed?.whatsapp || ''),
                    address: String(parsed?.address || ''),
                    heroSubtitle: String(parsed?.heroSubtitle || ''),
                    founderBio1: String(parsed?.founderBio1 || ''),
                    founderBio2: String(parsed?.founderBio2 || ''),
                    founderQuote: String(parsed?.founderQuote || ''),
                    photos,
                    texts,
                    heroSlides,
                };
                if (Array.isArray(parsed?.hiddenPlans)) {
                    result.hiddenPlans = parsed.hiddenPlans.map((x) => String(x || '').trim()).filter(Boolean);
                }
                if (Array.isArray(parsed?.hiddenSections)) {
                    result.hiddenSections = parsed.hiddenSections.map((x) => String(x || '').trim()).filter(Boolean);
                }
                return sendPublicJson(req, res, result);
            } catch { /* fallback */ }
        }
        sendPublicJson(req, res, {});
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/site-config', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const payload = req.body && typeof req.body === 'object' ? req.body : {};
        const rawSlides = Array.isArray(payload.heroSlides) ? payload.heroSlides : [];
        const rawPhotos = (payload.photos && typeof payload.photos === 'object' && !Array.isArray(payload.photos))
            ? payload.photos
            : {};
        const sanitizedPhotos = {};
        for (const [k, v] of Object.entries(rawPhotos)) {
            const safeKey = String(k || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
            const cleanUrl = persistMedia(String(v || '').trim());
            if (safeKey && cleanUrl) sanitizedPhotos[safeKey] = cleanUrl;
        }
        const rawTexts = (payload.texts && typeof payload.texts === 'object' && !Array.isArray(payload.texts))
            ? payload.texts
            : {};
        const sanitizedTexts = {};
        for (const [k, v] of Object.entries(rawTexts)) {
            const safeKey = String(k || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
            if (safeKey && typeof v === 'string') sanitizedTexts[safeKey] = v.trim().slice(0, 2000);
        }
        const sanitized = {
            instagram: String(payload.instagram || '').trim(),
            motto: String(payload.motto || '').trim(),
            aboutTitle: String(payload.aboutTitle || '').trim(),
            aboutBody: String(payload.aboutBody || '').trim(),
            whatsapp: String(payload.whatsapp || '').trim(),
            address: String(payload.address || '').trim(),
            heroSubtitle: String(payload.heroSubtitle || '').trim(),
            founderBio1: String(payload.founderBio1 || '').trim(),
            founderBio2: String(payload.founderBio2 || '').trim(),
            founderQuote: String(payload.founderQuote || '').trim(),
            photos: sanitizedPhotos,
            texts: sanitizedTexts,
            heroSlides: rawSlides.map((s, idx) => ({
                id: String(s?.id || `slide-${Date.now()}-${idx}`),
                tabTitle: String(s?.tabTitle || `Slide ${idx + 1}`).trim(),
                kicker: String(s?.kicker || '').trim(),
                titleTop: String(s?.titleTop || '').trim(),
                titleAccent: String(s?.titleAccent || '').trim(),
                desc: String(s?.desc || '').trim(),
                bg: persistMedia(s?.bg) || '',
                igUrl: String(s?.igUrl || '').trim(),
                igLabel: String(s?.igLabel || '').trim(),
            })),
        };
        if (Array.isArray(payload.hiddenPlans)) {
            sanitized.hiddenPlans = payload.hiddenPlans.map((x) => String(x || '').trim()).filter(Boolean);
        }
        if (Array.isArray(payload.hiddenSections)) {
            sanitized.hiddenSections = payload.hiddenSections.map((x) => String(x || '').trim()).filter(Boolean);
        }
        await saveSystemNews('SYSTEM_SITE_CONFIG', academiaId, sedeId, sanitized);
        const publicPhotos = {};
        for (const [k, v] of Object.entries(sanitizedPhotos)) {
            const clean = slimMedia(v);
            if (clean) publicPhotos[k] = clean;
        }
        res.status(200).json({
            ...sanitized,
            photos: publicPhotos,
            heroSlides: sanitized.heroSlides.map((s) => ({ ...s, bg: slimMedia(s.bg) })),
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Students with automatic background sync
app.get('/api/students', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        let query = supabase.from('students').select(STUDENT_LIST_COLS).eq('academia_id', academiaId);
        if (req.auth?.role === 'student') {
            if (req.auth.email) {
                query = query.ilike('email', String(req.auth.email).trim().toLowerCase());
            } else if (req.auth.user_id) {
                query = query.eq('id', req.auth.user_id);
            } else {
                return res.json([]);
            }
        } else if (req.query.sedeId) {
            query = query.eq('sede_id', Number(req.query.sedeId));
        }
        const { data, error } = await query;
        if (error) throw error;
        const { count: academyCount } = await supabase.from('students').select('id', { count: 'exact', head: true }).eq('academia_id', academiaId);
        res.set('X-Academy-Student-Count', String(academyCount || 0));
        res.json((data || []).map(formatStudent));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Función auxiliar para sincronización en segundo plano (últimos 6 meses)
async function syncStudentsBackground(students) {
    const mpPayment = new Payment(client);
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const now = new Date();

    try {
        const result = await mpPayment.search({
            options: {
                status: 'approved',
                range: 'date_created',
                begin_date: sixMonthsAgo.toISOString(),
                end_date: now.toISOString(),
                limit: 100
            }
        });

        const payments = result.results || [];

        for (let student of students) {
            if (!student.email) continue;
            
            const studentEmail = student.email.toLowerCase();
            const studentName = student.name.toLowerCase();

            const matchedPayments = payments.filter(pay => {
                 const payerEmail = pay.payer?.email?.toLowerCase() || '';
                 const description = pay.description?.toLowerCase() || '';
                 const idRegex = new RegExp(`(^|\\D)${student.id}(\\D|$)`);
                 return payerEmail === studentEmail || description.includes(studentName) || idRegex.test(description);
            });

            if (matchedPayments.length > 0) {
                 let anyUpdated = false;
                 matchedPayments.forEach(pay => {
                      const payDate = pay.date_approved ? pay.date_approved.split('T')[0] : pay.date_created.split('T')[0];
                      if (!student.history) student.history = [];
                      if (!student.history.some(h => h.transaction_id === pay.id.toString())) {
                           student.history.push({
                                date: payDate,
                                status: 'Completado',
                                amount: pay.transaction_amount,
                                method: 'Mercado Pago',
                                transaction_id: pay.id.toString()
                           });
                           student.isPaid = true;
                           student.lastPaymentDate = payDate;
                           student.lastPaymentMonth = payDate.substring(0, 7);
                           anyUpdated = true;
                      }
                 });

                 if (anyUpdated) {
                      const { error: updErr } = await supabase.from('students').update({
                           history: student.history,
                           ispaid: student.isPaid,
                           lastpaymentdate: student.lastPaymentDate,
                           lastpaymentmonth: student.lastPaymentMonth
                      }).eq('id', student.id);
                 }
            }
        }
    } catch (e) {
        console.error("--- Background Sync Failed ---", e.message || e);
    }
}

async function nextStudentIdForAcademy(academiaId) {
    const { data: existingIds } = await supabase.from('students').select('id').eq('academia_id', academiaId);
    const takenIds = existingIds ? existingIds.map(e => parseInt(String(e.id).split('_').pop(), 10)).filter(n => !isNaN(n)) : [];
    let newNum = 1;
    while (takenIds.includes(newNum)) newNum++;
    return `${academiaId}_${newNum}`;
}

async function getMailerForAcademy(academiaId) {
    if (academiaId) {
        try {
            const { data } = await supabase
                .from('news')
                .select('body')
                .eq('title', 'SYSTEM_SMTP')
                .eq('academia_id', Number(academiaId))
                .maybeSingle();
            if (data?.body) {
                const cfg = JSON.parse(data.body);
                const user = String(cfg?.user || '').trim();
                const pass = String(cfg?.pass || '').trim();
                if (user && pass) {
                    const host = String(cfg?.host || 'smtp-relay.brevo.com').trim();
                    const port = Number(cfg?.port) || 587;
                    const secure = Boolean(cfg?.secure) || port === 465;
                    return {
                        transporter: nodemailer.createTransport({
                            host,
                            port,
                            secure,
                            auth: { user, pass },
                        }),
                        fromAddress: String(cfg?.from || user).trim(),
                        host,
                        user,
                    };
                }
            }
        } catch (e) {
            console.warn(`[SMTP] Fallback a SMTP global para academia ${academiaId}:`, e.message);
        }
    }
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER || process.env.SMTP_FROM;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) return null;
    return {
        transporter: nodemailer.createTransport({
            host,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: { user, pass },
        }),
        fromAddress: process.env.SMTP_FROM || user,
        host,
        user,
    };
}

async function sendStudentWelcomeEmail(brand, newStudent) {
    if (!newStudent.email || !newStudent.password) {
        return false;
    }
    const mailer = await getMailerForAcademy(newStudent.academia_id || brand.id);
    if (!mailer) return false;
    console.log(`📧 Enviando email de bienvenida a ${newStudent.email} via ${mailer.host} (user: ${mailer.user})`);
    const { transporter, fromAddress } = mailer;
    const { subject, html } = buildWelcomeCredentialsEmail({
        brand,
        student: newStudent,
        showStudentId: true,
    });
    await transporter.sendMail({
        from: `"${brand.name}" <${fromAddress}>`,
        replyTo: brand.contactEmail || undefined,
        to: newStudent.email,
        subject,
        html
    });
    return true;
}

async function sendEventWelcomeEmail(brand, event, registration) {
    const recipient = String(registration?.email || '').trim().toLowerCase();
    if (!recipient || !recipient.includes('@')) return false;
    const mailer = await getMailerForAcademy(event.academia_id || brand.id);
    if (!mailer) return false;
    const { transporter, fromAddress } = mailer;
    const accent = brand.color || '#B82626';
    const rawText = `${event.title || ''} ${event.description || ''}`;
    const igMatch = rawText.match(/@([a-zA-Z0-9._]{2,30})/);
    const guestHandle = igMatch ? igMatch[1] : '';
    const amountNum = Number(registration.amount || event.price || 0);
    const amountLabel = amountNum > 0 ? `$${amountNum.toLocaleString('es-CL')} CLP` : 'Gratuito';
    const dateLabel = [event.event_date || event.date, event.start_time || event.startTime].filter(Boolean).join(' · ') || 'Por confirmar';
    const html = `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; background: #ffffff; padding: 2.2rem; border-radius: 1.5rem; border: 1px solid #e2e8f0;">
            <div style="text-align: center; margin-bottom: 1.6rem;">
                <span style="display: inline-block; background: ${accent}; color: #ffffff; padding: 4px 12px; border-radius: 999px; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase;">Inscripción confirmada</span>
                <h2 style="color: #0f172a; margin: 0.9rem 0 0.4rem; font-size: 1.65rem;">¡Bienvenido al evento, ${registration.name}!</h2>
                <p style="font-size: 1rem; color: #475569; margin: 0;">Tu cupo para <strong>${event.title}</strong> en <strong>${brand.name}</strong> ya está confirmado.</p>
            </div>
            <div style="background: #f8fafc; padding: 1.4rem 1.6rem; border-radius: 1rem; border: 1px solid #e2e8f0; margin-bottom: 1.5rem;">
                <p style="margin: 0.35rem 0;"><strong>Participante:</strong> ${registration.name}</p>
                ${registration.document_id ? `<p style="margin: 0.35rem 0;"><strong>RUT:</strong> ${registration.document_id}</p>` : ''}
                <p style="margin: 0.35rem 0;"><strong>Fecha:</strong> ${dateLabel}</p>
                ${event.address ? `<p style="margin: 0.35rem 0;"><strong>Lugar:</strong> ${event.address}</p>` : ''}
                <p style="margin: 0.35rem 0;"><strong>Valor:</strong> ${amountLabel}</p>
            </div>
            ${guestHandle ? `
            <div style="text-align: center; margin: 1.5rem 0;">
                <a href="https://www.instagram.com/${guestHandle}/" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #111827; color: #ffffff; padding: 0.85rem 1.4rem; border-radius: 0.8rem; text-decoration: none; font-weight: 800; font-size: 0.92rem;">
                    Ver perfil de @${guestHandle} en Instagram &rarr;
                </a>
            </div>` : ''}
            <p style="font-size: 0.82rem; color: #64748b; text-align: center; margin-top: 1.8rem; border-top: 1px solid #f1f5f9; padding-top: 1.2rem;">
                Presenta tu nombre y RUT al llegar al tatami.<br/>
                <strong>${brand.name}</strong>
            </p>
        </div>
    `;
    await transporter.sendMail({
        from: `"${brand.name}" <${fromAddress}>`,
        replyTo: brand.contactEmail || undefined,
        to: recipient,
        subject: `¡Bienvenido a ${event.title}! - ${brand.name}`,
        html,
    });
    console.log(`📧 Email de bienvenida al evento enviado a ${recipient} (${event.title})`);
    return true;
}

app.post('/api/students', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { count } = await supabase.from('students').select('id', { count: 'exact', head: true }).eq('academia_id', academiaId);
        const newId = await nextStudentIdForAcademy(academiaId);

        const rawFichaPost = (req.body.ficha && typeof req.body.ficha === 'object' && !Array.isArray(req.body.ficha))
            ? {
                ...req.body.ficha,
                ...(req.body.billingStartDate !== undefined && req.body.ficha.billingStartDate === undefined
                    ? { billingStartDate: req.body.billingStartDate }
                    : {}),
            }
            : {
                tutorName: req.body.tutorName,
                tutorEmail: req.body.tutorEmail,
                tutorPhone: req.body.tutorPhone,
                tutorRelation: req.body.tutorRelation,
                emergencyName: req.body.emergencyName,
                emergencyPhone: req.body.emergencyPhone,
                emergencyRelation: req.body.emergencyRelation,
                allergies: req.body.allergies,
                discipline: req.body.discipline,
                ...(req.body.billingStartDate !== undefined ? { billingStartDate: req.body.billingStartDate } : {}),
                ...(req.body.validUntil !== undefined ? { validUntil: req.body.validUntil } : {}),
            };
        const normalizedPostFicha = normalizeFicha(rawFichaPost);

        const newStudent = { 
            id: newId,
            academia_id: academiaId,
            name: req.body.name,
            email: req.body.email || null,
            password: req.body.password || null,
            phone: req.body.phone || null,
            belt: req.body.belt || 'WHITE',
            classesattended: Number(req.body.classesAttended) || 0,
            classestonextbelt: Number(req.body.classesToNextBelt) || 40,
            ispaid: req.body.isPaid === true,
            plan: req.body.plan ? req.body.plan.toString() : null,
            monthlyfee: Number(req.body.monthlyFee) || null,
            avatar: persistMedia(req.body.avatar) || '/mascota-dp.png',
            birthdate: req.body.birthDate || null,
            history: Array.isArray(req.body.history) ? req.body.history : [],
            scheduledclasses: Array.isArray(req.body.scheduledClasses) ? req.body.scheduledClasses : [],
            joindate: req.body.joinDate || chileDateStr(),
            lastgrade: req.body.lastGrade || null,
            graduationdate: req.body.graduationDate || null,
            sede_id: req.body.sedeId ? Number(req.body.sedeId) : (await resolveSedeForAcademy(req, academiaId)),
            ficha: normalizedPostFicha
        };
        const { error } = await supabase.from('students').insert(newStudent);
        if (error) throw error;
        
        // --- ENVÍO AUTOMÁTICO AL REGISTRAR ---
        if (newStudent.email && newStudent.password) {
            try {
                const brand = await getAcademyBrand(academiaId, req);
                sendStudentWelcomeEmail(brand, newStudent)
                    .then((sent) => { if (sent) console.log(`✅ Email enviado a ${newStudent.email}`); })
                    .catch(err => console.error("❌ Auto Welcome Mail Error:", err.message));
            } catch(e) { console.error("❌ SMTP Setup Error:", e.message); }
        }

        res.status(201).json({
            ...req.body,
            id: newId,
            joinDate: newStudent.joindate,
            ficha: normalizedPostFicha,
            ...normalizedPostFicha,
            capWarning: (count || 0) + 1 >= STUDENT_SOFT_CAP
                ? { count: (count || 0) + 1, softCap: STUDENT_SOFT_CAP }
                : null,
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/students/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;

        const updateData = {};
        if (req.body.name !== undefined) updateData.name = req.body.name;
        if (req.body.email !== undefined) updateData.email = req.body.email;
        if (req.body.phone !== undefined) updateData.phone = req.body.phone;
        if (req.body.password !== undefined) updateData.password = req.body.password;
        if (req.body.belt !== undefined) updateData.belt = req.body.belt;
        if (req.body.classesAttended !== undefined) updateData.classesattended = Number(req.body.classesAttended);
        if (req.body.classesToNextBelt !== undefined) updateData.classestonextbelt = Number(req.body.classesToNextBelt);
        if (req.body.isPaid !== undefined) updateData.ispaid = req.body.isPaid === true || req.body.isPaid === 'true';
        if (req.body.plan !== undefined) updateData.plan = req.body.plan ? req.body.plan.toString() : null;
        if (req.body.monthlyFee !== undefined) updateData.monthlyfee = Number(req.body.monthlyFee);
        if (req.body.birthDate !== undefined) updateData.birthdate = req.body.birthDate;
        if (req.body.avatar !== undefined) updateData.avatar = persistMedia(req.body.avatar);
        if (req.body.lastPaymentDate !== undefined) updateData.lastpaymentdate = req.body.lastPaymentDate;
        if (req.body.lastPaymentMonth !== undefined) updateData.lastpaymentmonth = req.body.lastPaymentMonth;
        if (req.body.scheduledClasses !== undefined) updateData.scheduledclasses = req.body.scheduledClasses;
        if (req.body.joinDate !== undefined) updateData.joindate = req.body.joinDate;
        if (req.body.lastGrade !== undefined) updateData.lastgrade = req.body.lastGrade;
        if (req.body.graduationDate !== undefined) updateData.graduationdate = req.body.graduationDate;
        if (req.body.terms_accepted !== undefined) updateData.terms_accepted = req.body.terms_accepted === true || req.body.terms_accepted === 'true' || req.body.terms_accepted === 1;
        if (req.body.weight !== undefined) updateData.weight = req.body.weight ? Number(req.body.weight) : null;
        if (req.body.gender !== undefined) updateData.gender = req.body.gender;
        if (req.body.sedeId !== undefined) updateData.sede_id = req.body.sedeId ? Number(req.body.sedeId) : null;
        if (req.body.sede_id !== undefined) updateData.sede_id = req.body.sede_id ? Number(req.body.sede_id) : null;

        const rawIncomingFicha = (req.body.ficha && typeof req.body.ficha === 'object' && !Array.isArray(req.body.ficha))
            ? {
                ...req.body.ficha,
                ...(req.body.billingStartDate !== undefined && req.body.ficha.billingStartDate === undefined
                    ? { billingStartDate: req.body.billingStartDate }
                    : {}),
            }
            : (req.body.tutorName !== undefined || req.body.emergencyName !== undefined || req.body.allergies !== undefined || req.body.discipline !== undefined || req.body.billingStartDate !== undefined
                ? {
                    ...(req.body.tutorName !== undefined ? { tutorName: req.body.tutorName } : {}),
                    ...(req.body.tutorEmail !== undefined ? { tutorEmail: req.body.tutorEmail } : {}),
                    ...(req.body.tutorPhone !== undefined ? { tutorPhone: req.body.tutorPhone } : {}),
                    ...(req.body.tutorRelation !== undefined ? { tutorRelation: req.body.tutorRelation } : {}),
                    ...(req.body.emergencyName !== undefined ? { emergencyName: req.body.emergencyName } : {}),
                    ...(req.body.emergencyPhone !== undefined ? { emergencyPhone: req.body.emergencyPhone } : {}),
                    ...(req.body.emergencyRelation !== undefined ? { emergencyRelation: req.body.emergencyRelation } : {}),
                    ...(req.body.allergies !== undefined ? { allergies: req.body.allergies } : {}),
                    ...(req.body.discipline !== undefined ? { discipline: req.body.discipline } : {}),
                    ...(req.body.billingStartDate !== undefined ? { billingStartDate: req.body.billingStartDate } : {}),
                }
                : null);

        const incomingProgress = req.body.progress !== undefined ? normalizeProgress(req.body.progress) : null;
        if (incomingProgress) updateData.progress = incomingProgress;

        // Recuperar registro previo acotado estrictamente a la academia autenticada
        const { data: currentStSel, error: currentStErr } = await supabase
            .from('students')
            .select('id, email, history, weight, gender, ficha, progress, plan, birthdate, scheduledclasses, ispaid, lastpaymentdate, monthlyfee')
            .eq('id', req.params.id)
            .eq('academia_id', academiaId)
            .maybeSingle();
        let currentSt = currentStSel;
        if (currentStErr) {
            const retrySel = await supabase
                .from('students')
                .select('id, email, history, weight, gender')
                .eq('id', req.params.id)
                .eq('academia_id', academiaId)
                .maybeSingle();
            currentSt = retrySel.data;
        }
        if (!currentSt) {
            return res.status(404).json({ error: 'Alumno no encontrado en esta academia.' });
        }
        if (req.auth?.role === 'student') {
            const authEmail = String(req.auth.email || '').trim().toLowerCase();
            const targetEmail = String(currentSt.email || '').trim().toLowerCase();
            const sameUser = req.auth.user_id && String(req.auth.user_id) === String(currentSt.id);
            const sameFamilyEmail = authEmail && targetEmail && authEmail === targetEmail;
            if (!sameUser && !sameFamilyEmail) {
                return res.status(403).json({ error: 'No puedes modificar la ficha de otro alumno.' });
            }
            // Validar reglas de reserva de clases cuando el alumno agrega una reserva
            if (Array.isArray(req.body.scheduledClasses)) {
                const prevSched = Array.isArray(currentSt.scheduledclasses) ? currentSt.scheduledclasses : [];
                const bookingKey = (c) => `${String(c?.day || '')}|${String(c?.time || '')}|${String(c?.classDate || '')}`;
                const prevKeys = new Set(prevSched.map(bookingKey));
                const addedClasses = req.body.scheduledClasses.filter((c) => c && !prevKeys.has(bookingKey(c)));
                if (addedClasses.length > 0) {
                    const { data: acRow } = await supabase.from('academias').select('slug').eq('id', academiaId).maybeSingle();
                    const acSlug = String(acRow?.slug || '').toLowerCase();
                    if (acSlug.includes('laserena')) {
                        const stFicha = pickFicha(currentSt);
                        const todayIso = chileDateStr();
                        const isBecado = Number(currentSt.monthlyfee) === 0;
                        const rawValidUntil = stFicha?.validUntil ? String(stFicha.validUntil).slice(0, 10) : '';
                        const hasActiveValidUntil = /^\d{4}-\d{2}-\d{2}$/.test(rawValidUntil) && todayIso <= rawValidUntil;
                        const rawBillingStart = stFicha?.billingStartDate ? String(stFicha.billingStartDate).slice(0, 10) : '';
                        const isBeforeBillingStart = /^\d{4}-\d{2}-\d{2}$/.test(rawBillingStart) && todayIso < rawBillingStart;

                        if (!isBecado && !hasActiveValidUntil && !isBeforeBillingStart) {
                            const rawLastPay = currentSt.lastpaymentdate ? String(currentSt.lastpaymentdate).slice(0, 10) : '';
                            let overdue = !currentSt.ispaid;
                            if (rawLastPay && /^\d{4}-\d{2}-\d{2}$/.test(rawLastPay)) {
                                const dtLast = DateTime.fromISO(rawLastPay, { zone: 'America/Santiago' }).startOf('day');
                                const dtToday = DateTime.fromISO(todayIso, { zone: 'America/Santiago' }).startOf('day');
                                overdue = dtLast.isValid ? dtToday.diff(dtLast, 'days').days > 30 : !currentSt.ispaid;
                            }
                            if (overdue) {
                                return res.status(403).json({ error: 'Tu último pago fue hace más de 30 días. Regulariza tu mensualidad para reservar clases.' });
                            }
                        }

                        const planLow = String(currentSt.plan || '').trim().toLowerCase();
                        if (planLow.includes('online')) {
                            return res.status(403).json({ error: 'Tu plan Boxeo Online incluye la Biblioteca de videos, no reservas presenciales.' });
                        }
                        for (const cls of addedClasses) {
                            const clsNameLow = String(cls.name || '').toLowerCase();
                            const startHour = parseInt(String(cls.time || '').split(':')[0] || '', 10);
                            if (planLow.includes('femenino') && !clsNameLow.includes('femenino')) {
                                return res.status(403).json({ error: 'Tu plan Boxeo Femenino permite reservar únicamente bloques de Boxeo Femenino.' });
                            }
                            if (planLow.includes('clientas antiguas') && Number.isFinite(startHour) && startHour >= 13) {
                                return res.status(403).json({ error: 'Tu Plan Clientas Antiguas cubre únicamente bloques en horario AM.' });
                            }
                        }
                        const maxAllowed = planWeeklyMax(currentSt.plan);
                        if (maxAllowed < 99 && req.body.scheduledClasses.length > maxAllowed) {
                            return res.status(403).json({ error: `Tu plan permite hasta ${maxAllowed} ${maxAllowed === 1 ? 'clase' : 'clases'} reservadas.` });
                        }
                    }
                }
            }
        }
        
        let currentHist = Array.isArray(req.body.history) ? [...req.body.history] : (currentSt && Array.isArray(currentSt.history) ? [...currentSt.history] : []);
        let existingComp = (currentSt && Array.isArray(currentSt.history)) ? currentSt.history.find(h => h && h._competition_info) : null;
        let compEntry = Array.isArray(req.body.history) ? req.body.history.find(h => h && h._competition_info) : null;

        const finalWeight = req.body.weight !== undefined ? (req.body.weight ? Number(req.body.weight) : null) : (compEntry ? compEntry.weight : (existingComp ? existingComp.weight : null));
        const finalGender = req.body.gender !== undefined ? req.body.gender : (compEntry ? compEntry.gender : (existingComp ? existingComp.gender : null));

        currentHist = currentHist.filter(h => h && !h._competition_info && !h._ficha && !h._progress);
        // Use the authenticated account, without exposing its email in student history.
        const entry = currentHist[currentHist.length - 1];
        if (updateData.ispaid && entry?.method === 'Manual' && entry.status === 'Completado' &&
            entry.date === updateData.lastpaymentdate && req.body.registerManualPayment === true) {
            if (!['admin', 'admin_sede', 'superadmin'].includes(req.auth?.role) || !req.auth.email) {
                return res.status(403).json({ error: 'Se requiere una sesión de administrador para registrar pagos.' });
            }
            const prior = stripMetaHistory(currentSt.history);
            if (prior.some(h => h.status === 'Completado' && h.date === entry.date && Number(h.amount) === Number(entry.amount))) {
                return res.status(409).json({ error: 'Ya existe un pago por ese monto y fecha.' });
            }
            const actor = crypto.createHash('sha256').update(academiaId + ':' + req.auth.email.trim().toLowerCase()).digest('hex');
            currentHist = [...prior, {
                date: entry.date, amount: Number(entry.amount), status: 'Completado', method: 'Manual',
                transaction_id: 'MANUAL_' + crypto.randomUUID(), recorded_by_admin_ref: actor,
                recorded_at: new Date().toISOString()
            }];
        }
        if (finalWeight !== null || finalGender !== null) {
            currentHist.push({
                _competition_info: true,
                weight: finalWeight,
                gender: finalGender
            });
        }
        const existingFicha = pickFicha({ ficha: currentSt?.ficha, history: currentSt?.history });
        const persistedFicha = rawIncomingFicha ? normalizeFicha({ ...existingFicha, ...rawIncomingFicha }) : existingFicha;
        if (rawIncomingFicha) updateData.ficha = persistedFicha;
        currentHist.push({ _ficha: true, ...persistedFicha });
        const persistedProgress = incomingProgress || pickProgress({ progress: currentSt?.progress, history: currentSt?.history });
        if (persistedProgress) currentHist.push({ _progress: true, ...persistedProgress });
        updateData.history = currentHist;

        // Opción A (Kodomo Sensei): al confirmar pago manual (o pasar a isPaid=true),
        // asigna ambos bloques (Martes y Jueves) y calcula vigencia 60d/2 meses si es plan verano.
        // Además, si el alumno tiene una promoción multi-mes pendiente (ej. 3x2), calcula validUntil automáticamente.
        if (updateData.ispaid === true && currentSt?.ispaid !== true) {
            const payDateForCycle = updateData.lastpaymentdate || chileDateStr();
            const pendingPromo = persistedFicha?.pendingPromo;
            if (pendingPromo && Number(pendingPromo.benefitMonths) >= 1) {
                const promoValidUntil = computePromoValidUntil(payDateForCycle, pendingPromo.benefitMonths);
                const nextFichaWithPromo = {
                    ...persistedFicha,
                    validUntil: promoValidUntil,
                    activePromo: {
                        ...pendingPromo,
                        status: 'active',
                        paidAt: payDateForCycle,
                        validUntil: promoValidUntil,
                    },
                };
                delete nextFichaWithPromo.pendingPromo;
                updateData.ficha = nextFichaWithPromo;
                updateData.lastpaymentmonth = promoValidUntil.slice(0, 7);
                updateData.history = updateData.history.map((h) => (h && h._ficha ? { _ficha: true, ...nextFichaWithPromo } : h));
                if (pendingPromo.promoId) {
                    supabase
                        .from('promotion_redemptions')
                        .update({ status: 'paid', valid_until: promoValidUntil })
                        .eq('academia_id', academiaId)
                        .eq('promotion_id', Number(pendingPromo.promoId))
                        .eq('student_id', String(req.params.id))
                        .eq('status', 'registered')
                        .then(() => {})
                        .catch(() => {});
                }
            }
            const mergedSt = {
                ...currentSt,
                plan: updateData.plan !== undefined ? updateData.plan : currentSt?.plan,
                birthdate: updateData.birthdate !== undefined ? updateData.birthdate : currentSt?.birthdate,
                ficha: updateData.ficha || persistedFicha,
                scheduledclasses: updateData.scheduledclasses !== undefined ? updateData.scheduledclasses : currentSt?.scheduledclasses,
            };
            const paidFields = await buildKodomoPaidFields(academiaId, mergedSt, payDateForCycle);
            if (paidFields.lastpaymentmonth && !pendingPromo) updateData.lastpaymentmonth = paidFields.lastpaymentmonth;
            if (paidFields.scheduledclasses) updateData.scheduledclasses = paidFields.scheduledclasses;
        } else if (updateData.ispaid === false && currentSt?.ispaid === true) {
            const { data: acCheck } = await supabase.from('academias').select('slug').eq('id', academiaId).maybeSingle();
            if (isKodomoAcademySlug(acCheck?.slug) && updateData.scheduledclasses === undefined) {
                updateData.scheduledclasses = [];
            }
        }

        console.log(`PUT /api/students/${req.params.id} (academia ${academiaId})`, JSON.stringify(updateData));
        let { error } = await supabase.from('students').update(updateData).eq('id', req.params.id).eq('academia_id', academiaId);
        if (error && (error.message.includes('weight') || error.message.includes('gender') || error.message.includes('ficha') || error.message.includes('progress') || error.code === 'PGRST204')) {
            console.warn('Supabase update warning (stripping optional columns if not yet in DB schema):', error.message);
            const fallbackData = { ...updateData };
            delete fallbackData.weight;
            delete fallbackData.gender;
            delete fallbackData.ficha;
            delete fallbackData.progress;
            const retryRes = await supabase.from('students').update(fallbackData).eq('id', req.params.id).eq('academia_id', academiaId);
            error = retryRes.error;
        }
        if (error) {
            console.error('Supabase update error:', error);
            throw error;
        }
        const finalFicha = updateData.ficha || persistedFicha;
        res.json({ 
            ...req.body, 
            id: req.params.id, 
            weight: finalWeight, 
            gender: finalGender,
            ficha: finalFicha,
            ...finalFicha,
            progress: persistedProgress || undefined,
            history: currentHist.filter(h => h && !h._competition_info && !h._ficha && !h._progress) 
        });
    } catch (error) {
        console.error('PUT student error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/students/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (await demoLockedFor(academiaId)) return demoForbidden(res, 'students');
        const { error } = await supabase.from('students').delete().eq('id', req.params.id).eq('academia_id', academiaId);
        if (error) throw error;
        res.json({ success: true, message: 'Alumno eliminado correctamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/students/:id/accept-terms', async (req, res) => {
    try {
        const { error } = await supabase.from('students').update({ terms_accepted: true }).eq('id', req.params.id);
        if (error) throw error;
        res.json({ success: true, message: 'Términos aceptados correctamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- SYNC PAYMENTS FROM MERCADO PAGO ---
app.post('/api/students/:id/sync-payments', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { data: student, error: selectError } = await supabase.from('students').select(STUDENT_LIST_COLS).eq('id', req.params.id).eq('academia_id', academiaId).single();
        if (selectError || !student) return res.status(404).json({ error: 'Alumno no encontrado' });

        const mpClient = await getMPClientForSede(student.sede_id, academiaId);
        if (!mpClient) return res.status(400).json({ error: 'Mercado Pago no está configurado para la sede de este alumno.' });
        const mpPayment = new Payment(mpClient);
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

        const searchFilters = {
            status: 'approved',
            range: 'date_created',
            begin_date: sixMonthsAgo.toISOString(),
            end_date: new Date().toISOString(),
            limit: 500,
            sort: 'date_created',
            criteria: 'desc'
        };

        const result = await mpPayment.search({ options: searchFilters });
        const payments = result.results || [];

        if (!student.email) return res.json({ message: "El alumno no tiene correo." });

        const studentEmail = student.email.toLowerCase();
        const studentName = student.name.toLowerCase();
        const legacyNumMatch = String(student.id || '').match(/(?:^|_)(\d+)$/);
        const legacyNumId = legacyNumMatch ? legacyNumMatch[1] : null;

        const newPayments = payments.filter(pay => {
             const payerEmail = pay.payer?.email?.toLowerCase() || '';
             const description = pay.description?.toLowerCase() || '';
             const extParts = String(pay.external_reference || '').split(',').map(x => x.trim()).filter(Boolean);
             const matchesExt = extParts.includes(String(student.id)) || (legacyNumId && extParts.includes(legacyNumId));
             const idRegex = new RegExp(`(^|\\D)${student.id}(\\D|$)`);
             const legacyRegex = legacyNumId ? new RegExp(`\\bID[:\\s]*${legacyNumId}\\b`, 'i') : null;
             return matchesExt || payerEmail === studentEmail || description.includes(studentName) || idRegex.test(description) || (legacyRegex && legacyRegex.test(description));
        });

        let updatedCount = 0;
        let currentStudent = student;

        for (const pay of newPayments) {
            const payDate = toChileDateString(pay.date_approved || pay.date_created);
            const extParts = String(pay.external_reference || '').split(',').map(x => x.trim()).filter(Boolean);
            const isFamily = extParts.length > 1;
            const perAmount = isFamily ? Math.round(Number(pay.transaction_amount || 0) / extParts.length) : Number(pay.transaction_amount || 0);
            const paidMonths = isFamily ? 1 : Math.max(1, Math.min(12, parseInt(pay.metadata?.months || '1', 10) || 1));
            const resApply = await applyConfirmedMpPaymentToStudent({
                student: currentStudent,
                academiaId,
                payDate,
                amount: perAmount,
                method: isFamily ? 'Mercado Pago (Familiar)' : 'Mercado Pago',
                txId: String(pay.id),
                months: paidMonths,
            });
            if (resApply.updated && resApply.student) {
                currentStudent = resApply.student;
                if (resApply.addedTx) updatedCount++;
            }
        }

        res.json({
            message: `Sincronización completada. Se encontraron ${newPayments.length} pagos en Mercado Pago.`,
            addedCount: updatedCount,
            student: formatStudent(currentStudent)
        });

    } catch (error) {
         res.status(500).json({ error: error.message });
    }
});

// Aceptar Términos y Condiciones
app.post('/api/students/:id/accept-terms', async (req, res) => {
    try {
        const { id } = req.params;
        const { error } = await supabase
            .from('students')
            .update({ terms_accepted: true })
            .eq('id', id);

        if (error) throw error;
        res.json({ success: true, message: 'Términos aceptados' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Commission rate for Mercado Pago - Abono inmediato (ajustado para que por $40.000 el cobro sea $41.590)
const MP_COMMISSION_RATE = 0.03212;
const MP_IVA_ON_COMMISSION = 0.19;

function getBackendPublicUrl(req) {
    if (process.env.BACKEND_URL) return process.env.BACKEND_URL.replace(/\/$/, '');
    if (process.env.RENDER_EXTERNAL_URL) return process.env.RENDER_EXTERNAL_URL.replace(/\/$/, '');
    const host = req?.get?.('x-forwarded-host') || req?.get?.('host') || '';
    if (host && !host.includes('localhost') && !host.includes('127.0.0.1')) {
        const proto = (req?.get?.('x-forwarded-proto') || req?.protocol || 'https').split(',')[0].trim();
        return `${proto}://${host}`.replace(/\/$/, '');
    }
    return `http://localhost:${PORT}`;
}

function getReturnSiteUrl(req, brand) {
    const reqOrigin = req?.get?.('origin');
    if (reqOrigin && /^https?:\/\//i.test(reqOrigin)) {
        try {
            const parsed = new URL(reqOrigin);
            const h = String(parsed.hostname || '').toLowerCase();
            // Nunca usar localhost/loopback/Capacitor como back_url de Mercado Pago (ej. Ranapp Android usa https://localhost)
            if (h && h !== 'localhost' && h !== '127.0.0.1' && h !== '::1' && !h.endsWith('.local')) {
                return reqOrigin.replace(/\/+$/, '');
            }
        } catch {}
    }
    return String(brand?.siteUrl || BRAND.url).replace(/\/+$/, '');
}

function toChileDateString(rawDate) {
    if (rawDate) {
        const dt = typeof rawDate === 'string'
            ? DateTime.fromISO(rawDate, { setZone: true })
            : DateTime.fromJSDate(new Date(rawDate));
        if (dt.isValid) {
            return dt.setZone('America/Santiago').toFormat('yyyy-MM-dd');
        }
        const isoMatch = String(rawDate).match(/^(\d{4}-\d{2}-\d{2})/);
        if (isoMatch) return isoMatch[1];
    }
    return DateTime.now().setZone('America/Santiago').toFormat('yyyy-MM-dd');
}

function extractCompletedPayments(history) {
    if (!Array.isArray(history)) return [];
    return history.filter((h) => (
        h &&
        typeof h === 'object' &&
        !h._ficha &&
        !h._progress &&
        !h._competition_info &&
        h.status === 'Completado' &&
        typeof h.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}/.test(h.date)
    ));
}

function latestCompletedPaymentDate(history) {
    const completed = extractCompletedPayments(history);
    if (completed.length === 0) return null;
    let latest = null;
    for (const h of completed) {
        const d = h.date.slice(0, 10);
        if (!latest || d > latest) latest = d;
    }
    return latest;
}

function validDaysForStudent(acSlug, plan) {
    const slugLower = String(acSlug || '').trim().toLowerCase();
    const isKodomo = isKodomoAcademySlug(slugLower);
    const planLower = String(plan || '').trim().toLowerCase();
    if (planLower === 'verano') return 60;
    if (slugLower === 'escueladeboxeolaserena') {
        if (planLower.includes('diario') || planLower === '1') return 1;
        return 30;
    }
    if (isKodomo && !isCohortPlan(planLower)) return 7;
    if (isKodomo) return 30;
    return 28;
}

function isPaymentDateStillValid(payDateStr, acSlug, plan) {
    if (!payDateStr || !/^\d{4}-\d{2}-\d{2}/.test(String(payDateStr))) return false;
    const validDays = validDaysForStudent(acSlug, plan);
    const payDt = DateTime.fromISO(String(payDateStr).slice(0, 10), { zone: 'America/Santiago' }).startOf('day');
    if (!payDt.isValid) return false;
    const todayChile = DateTime.now().setZone('America/Santiago').startOf('day');
    return todayChile <= payDt.plus({ days: validDays });
}

function candidateLegacyStudentIds(rawSid, academiaId, acSlug) {
    const clean = String(rawSid || '').trim();
    if (!clean) return [];
    const candidates = [clean];
    if (/^\d+$/.test(clean)) {
        if (String(acSlug || '').toLowerCase() === 'ranasjiujitsu' || Number(academiaId) === 4) {
            candidates.push(`ranas_${clean}`);
        }
        if (academiaId) {
            candidates.push(`${Number(academiaId)}_${clean}`);
        }
    }
    return Array.from(new Set(candidates));
}

async function findStudentsForMpPayment({ externalRef, payerEmail, description, academiaId, sedeId, preloadedStudents = null }) {
    const { data: acRow } = await supabase.from('academias').select('id, slug').eq('id', Number(academiaId)).maybeSingle();
    const acSlug = String(acRow?.slug || '').toLowerCase();

    let studentsList = Array.isArray(preloadedStudents) ? preloadedStudents : null;
    const matched = [];
    const seenIds = new Set();
    const addStudent = (st) => {
        if (!st || seenIds.has(String(st.id))) return;
        seenIds.add(String(st.id));
        matched.push(st);
    };

    // 1. Cruce por external_reference (incluye suscripciones pat:<academiaId>:<sedeId>:<studentId> e IDs legacy)
    const refStr = String(externalRef || '').trim();
    if (refStr.startsWith('pat:')) {
        const patParts = refStr.split(':');
        const patAcademyId = Number(patParts[1] || 0);
        const patStudentId = patParts.slice(3).join(':').trim();
        if (patStudentId && patStudentId !== 'general' && (!patAcademyId || patAcademyId === Number(academiaId))) {
            const cands = candidateLegacyStudentIds(patStudentId, academiaId, acSlug);
            if (studentsList) {
                const hit = studentsList.find((s) => cands.includes(String(s.id)));
                if (hit) addStudent(hit);
            } else {
                const { data: rows } = await supabase
                    .from('students')
                    .select(STUDENT_LIST_COLS)
                    .in('id', cands)
                    .eq('academia_id', Number(academiaId));
                if (rows && rows.length > 0) {
                    const orderedHit = cands.map((c) => rows.find((r) => String(r.id) === c)).find(Boolean);
                    if (orderedHit) addStudent(orderedHit);
                }
            }
        }
    } else if (refStr && !refStr.startsWith('money_transfer') && !refStr.startsWith('event:') && !refStr.includes('-')) {
        const rawIds = refStr.split(',').map((s) => s.trim()).filter(Boolean);
        for (const rawId of rawIds) {
            const cands = candidateLegacyStudentIds(rawId, academiaId, acSlug);
            if (studentsList) {
                const hit = studentsList.find((s) => cands.includes(String(s.id)));
                if (hit) addStudent(hit);
            } else {
                const { data: rows } = await supabase
                    .from('students')
                    .select(STUDENT_LIST_COLS)
                    .in('id', cands)
                    .eq('academia_id', Number(academiaId));
                if (rows && rows.length > 0) {
                    const orderedHit = cands.map((c) => rows.find((r) => String(r.id) === c)).find(Boolean);
                    if (orderedHit) addStudent(orderedHit);
                }
            }
        }
    }

    // 2. Fallback seguro por email SOLO dentro de la misma academia y sede (si external_reference no resolvió ningún alumno)
    const cleanEmail = String(payerEmail || '').trim().toLowerCase();
    if (matched.length === 0 && cleanEmail) {
        if (studentsList) {
            studentsList
                .filter((s) => s.email && s.email.trim().toLowerCase() === cleanEmail)
                .forEach(addStudent);
        } else if (sedeId) {
            const { data: byEmail } = await supabase
                .from('students')
                .select(STUDENT_LIST_COLS)
                .eq('academia_id', Number(academiaId))
                .eq('sede_id', Number(sedeId))
                .ilike('email', cleanEmail);
            (byEmail || []).forEach(addStudent);
        }
    }

    // 3. Fallback por glosa/descripción (ej. "ID:17" o nombre exacto del alumno en esta misma sede)
    const descStr = String(description || '').trim();
    if (matched.length === 0 && descStr && studentsList) {
        const idRegex = /\bID[:\s]*(\d+)\b/gi;
        let m;
        while ((m = idRegex.exec(descStr)) !== null) {
            const cands = candidateLegacyStudentIds(m[1], academiaId, acSlug);
            const hit = studentsList.find((s) => cands.includes(String(s.id)));
            if (hit) addStudent(hit);
        }
    }

    return { students: matched, acSlug };
}

async function applyConfirmedMpPaymentToStudent({ student, academiaId, acSlug = '', payDate, amount, method, txId, months = 1 }) {
    if (!student || !student.id) return { updated: false, addedTx: false, student: null };
    const cleanTxId = String(txId || '').trim();
    const cleanPayDate = toChileDateString(payDate);
    const cleanMonths = Math.max(1, Math.min(12, Math.round(Number(months) || 1)));
    const history = Array.isArray(student.history) ? [...student.history] : [];
    const alreadyHasTx = Boolean(cleanTxId) && history.some((h) => h && String(h.transaction_id || '') === cleanTxId);

    const nextFicha = student.ficha && typeof student.ficha === 'object'
        ? { ...student.ficha, enrollmentPaid: true }
        : { enrollmentPaid: true };
    const prevValidUntilIso = normalizeIsoDateOnly(nextFicha.validUntil);
    if (nextFicha.validUntil && cleanPayDate >= String(nextFicha.validUntil).slice(0, 10)) {
        delete nextFicha.validUntil;
    }

    const prevDate = typeof student.lastpaymentdate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(student.lastpaymentdate)
        ? student.lastpaymentdate.slice(0, 10)
        : null;

    let promoValidUntil = null;
    let computedValidUntil = null;
    if (nextFicha.pendingPromo && Number(nextFicha.pendingPromo.benefitMonths) >= 1) {
        const pp = nextFicha.pendingPromo;
        promoValidUntil = computePromoValidUntil(cleanPayDate, pp.benefitMonths);
        nextFicha.validUntil = promoValidUntil;
        nextFicha.activePromo = {
            ...pp,
            status: 'active',
            paidAt: cleanPayDate,
            validUntil: promoValidUntil,
        };
        delete nextFicha.pendingPromo;
        if (pp.promoId) {
            supabase
                .from('promotion_redemptions')
                .update({ status: 'paid', valid_until: promoValidUntil })
                .eq('academia_id', Number(academiaId))
                .eq('promotion_id', Number(pp.promoId))
                .eq('student_id', String(student.id))
                .eq('status', 'registered')
                .then(() => {})
                .catch(() => {});
        }
    } else if (!alreadyHasTx && isCohortPlan(student.plan)) {
        // Extiende vigencia sin perder días ya pagados: si está al día, suma desde validUntil o lastPay+30d
        let baseStartIso = cleanPayDate;
        if (prevValidUntilIso && prevValidUntilIso > cleanPayDate) {
            baseStartIso = prevValidUntilIso;
        } else if (student.ispaid === true && prevDate) {
            const prevCycleEnd = DateTime.fromISO(prevDate, { zone: 'America/Santiago' }).plus({ days: 30 }).toISODate();
            if (prevCycleEnd && prevCycleEnd > cleanPayDate) {
                baseStartIso = prevCycleEnd;
            }
        }
        const baseDt = DateTime.fromISO(baseStartIso, { zone: 'America/Santiago' }).startOf('day');
        if (baseDt.isValid) {
            computedValidUntil = baseDt.plus({ months: cleanMonths }).toISODate();
            if (computedValidUntil) {
                nextFicha.validUntil = computedValidUntil;
            }
        }
    }

    const effectiveValidUntil = promoValidUntil || computedValidUntil || null;
    if (!alreadyHasTx) {
        history.push({
            date: cleanPayDate,
            status: 'Completado',
            amount: Number(amount) || 0,
            method: method || 'Mercado Pago',
            transaction_id: cleanTxId || undefined,
            months: cleanMonths,
            ...(effectiveValidUntil ? { coveredUntil: effectiveValidUntil } : {}),
        });
    }

    const paidExtra = await buildKodomoPaidFields(academiaId, { ...student, ficha: nextFicha }, cleanPayDate);
    const latestDate = latestCompletedPaymentDate(history) || cleanPayDate;
    const bestDate = (!prevDate || latestDate >= prevDate) ? latestDate : prevDate;

    const computedMonth = effectiveValidUntil
        ? effectiveValidUntil.slice(0, 7)
        : (paidExtra.lastpaymentmonth || bestDate.slice(0, 7));
    const prevMonth = typeof student.lastpaymentmonth === 'string' && /^\d{4}-\d{2}/.test(student.lastpaymentmonth)
        ? student.lastpaymentmonth.slice(0, 7)
        : null;
    const bestMonth = (!prevMonth || computedMonth >= prevMonth) ? computedMonth : prevMonth;

    let slugResolved = acSlug;
    if (!slugResolved) {
        const { data: acRow } = await supabase.from('academias').select('slug').eq('id', Number(academiaId)).maybeSingle();
        slugResolved = String(acRow?.slug || '').toLowerCase();
    }
    const shouldBePaid = student.ispaid === true || Boolean(effectiveValidUntil && effectiveValidUntil >= chileDateStr()) || isPaymentDateStillValid(bestDate, slugResolved, student.plan);

    const needsRepair =
        !alreadyHasTx ||
        (shouldBePaid && student.ispaid !== true) ||
        student.lastpaymentdate !== bestDate ||
        student.lastpaymentmonth !== bestMonth ||
        (effectiveValidUntil && normalizeIsoDateOnly(student.ficha?.validUntil) !== effectiveValidUntil) ||
        (paidExtra.scheduledclasses && JSON.stringify(paidExtra.scheduledclasses) !== JSON.stringify(student.scheduledclasses || []));

    if (!needsRepair) {
        return { updated: false, addedTx: false, student };
    }

    const updatePayload = {
        history,
        ispaid: shouldBePaid,
        lastpaymentdate: bestDate,
        lastpaymentmonth: bestMonth,
        ...(paidExtra.scheduledclasses ? { scheduledclasses: paidExtra.scheduledclasses } : {}),
        ficha: nextFicha,
    };

    const { data: upd, error: upErr } = await supabase
        .from('students')
        .update(updatePayload)
        .eq('id', student.id)
        .eq('academia_id', Number(academiaId))
        .select(STUDENT_LIST_COLS)
        .maybeSingle();

    if (upErr) {
        console.error(`[MP-APPLY ERROR] student=${student.id}:`, upErr.message);
        return { updated: false, addedTx: false, student };
    }
    return { updated: true, addedTx: !alreadyHasTx, student: upd || { ...student, ...updatePayload } };
}

function calculateSurcharge(baseAmount) {
    // To ensure dojo receives exactly baseAmount after MP deducts commission:
    // chargeAmount = baseAmount / (1 - commissionRate * (1 + IVA))
    const effectiveRate = MP_COMMISSION_RATE * (1 + MP_IVA_ON_COMMISSION);
    const chargeAmount = Math.ceil(baseAmount / (1 - effectiveRate));
    const surcharge = chargeAmount - baseAmount;
    return { chargeAmount, surcharge, effectiveRate };
}

app.post('/api/checkout', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { student, students, amount, withSurcharge, months: rawMonths, isAdvance } = req.body;
        const isGroup = Array.isArray(students) && students.length > 0;
        const requestedMonths = isGroup ? 1 : Math.max(1, Math.min(6, Math.round(Number(rawMonths) || 1)));
        const allowAdvance = !isGroup && (Boolean(isAdvance) || requestedMonths > 1);

        // ===== GUARD ANTI-DOBLE-COBRO =====
        // Si es pago normal sin adelanto, bloquea doble cobro del mismo mes.
        // Si es pago adelantado (1-6 meses), permite extender vigencia hasta un máximo razonable (6 meses).
        const currentMonth = new Date().toISOString().substring(0, 7); // "2026-07"
        const idsToCheck = isGroup
            ? students.map(s => s.id)
            : (student ? [student.id] : []);

        let ownedRows = [];
        if (idsToCheck.length > 0) {
            const { data: owned } = await supabase
                .from('students')
                .select('id, name, ispaid, plan, birthdate, lastpaymentdate, lastpaymentmonth, ficha, history, monthlyfee')
                .in('id', idsToCheck)
                .eq('academia_id', academiaId);
            if (!owned || owned.length !== idsToCheck.length) {
                return res.status(403).json({ error: 'Alumno no pertenece a esta academia.' });
            }
            ownedRows = owned;
            if (allowAdvance && ownedRows[0]) {
                const maxAheadIso = DateTime.now().setZone('America/Santiago').plus({ months: 6 }).toISODate();
                const currentValid = normalizeIsoDateOnly(ownedRows[0]?.ficha?.validUntil);
                if (currentValid && maxAheadIso && currentValid > maxAheadIso) {
                    return res.status(400).json({
                        error: `Ya tienes mensualidad cubierta hasta ${currentValid}.`,
                    });
                }
            } else {
                const studentRecords = owned.filter((s) => s.ispaid === true && isCohortPlan(s.plan));

                // Bloquear si lastpaymentmonth >= mes actual (cubre este mes Y pagos adelantados)
                const alreadyPaid = (studentRecords || []).filter(s =>
                    s.lastpaymentmonth && s.lastpaymentmonth >= currentMonth
                );

                if (alreadyPaid.length > 0) {
                    const names = alreadyPaid.map(s => s.name).join(', ');
                    const paidUntil = alreadyPaid.map(s => s.lastpaymentmonth).join(', ');
                    console.warn(`[CHECKOUT-GUARD] Bloqueado: ${names} — pagado hasta ${paidUntil}`);
                    return res.status(400).json({
                        error: `Este alumno ya tiene sus pagos al día hasta ${alreadyPaid[0].lastpaymentmonth}. Usa "Adelantar" si deseas pagar meses futuros.`,
                        alreadyPaid: alreadyPaid.map(s => ({ name: s.name, paidUntil: s.lastpaymentmonth }))
                    });
                }
            }
        }
        // ===== FIN GUARD =====


        const { data: acRow } = await supabase.from('academias').select('*').eq('id', academiaId).maybeSingle();
        const brand = await getAcademyBrand(academiaId, req);
        const applySurcharge = (acRow?.mp_pass_fee !== false) && Boolean(withSurcharge);
        const isNorthsideCheckout = String(acRow?.slug || '').toLowerCase() === 'northsidefightclub';
        const isKodomoCheckout = isKodomoAcademySlug(acRow?.slug);
        if (isKodomoCheckout && ownedRows.length > 0) {
            const quotas = await computeKodomoGroupQuotas(academiaId);
            const needed = { A: 0, B: 0 };
            for (const rec of ownedRows) {
                if (rec.ispaid === true || !isCohortPlan(rec.plan)) continue;
                const grp = resolveKodomoGroup({ ...rec, ficha: pickFicha(rec) });
                if (grp) needed[grp] += 1;
            }
            for (const grp of ['A', 'B']) {
                if (needed[grp] > 0 && quotas[grp].used + needed[grp] > quotas[grp].capacity) {
                    return res.status(409).json({
                        error: `Los ${quotas[grp].capacity} cupos de ${quotas[grp].name} (${quotas[grp].ages}) ya están completos. Escríbenos por WhatsApp para lista de espera.`,
                    });
                }
            }
        }
        const NORTHSIDE_ENROLLMENT_FEE = 15000;
        const ownedById = new Map(ownedRows.map((r) => [String(r.id), r]));
        const needsEnrollmentFor = (sid) => {
            if (!isNorthsideCheckout) return false;
            const rec = ownedById.get(String(sid));
            if (!rec) return false;
            const hasPaidBefore = Array.isArray(rec.history)
                && rec.history.some((h) => h && !h._ficha && !h._progress && !h._competition_info && Number(h.amount) > 0);
            return rec.ficha?.enrollmentPaid === false && !hasPaidBefore;
        };
        const pendingPromoFor = (sid) => {
            const rec = ownedById.get(String(sid));
            const pp = rec?.ficha?.pendingPromo;
            if (!rec || rec.ispaid === true || !pp || Number(pp.totalCharge) <= 0) return null;
            return pp;
        };
        const checkoutItemTitle = (sid, name, extraEnroll) => {
            const pp = pendingPromoFor(sid);
            if (pp) {
                return `${pp.title || `Promo ${pp.benefitMonths}x${pp.payMonths}`} (${pp.benefitMonths} meses) ${brand.name} - ${name}`;
            }
            if (extraEnroll > 0) return `Mensualidad + Inscripción única ${brand.name} - ${name}`;
            if (isKodomoCheckout) {
                const rec = ownedById.get(String(sid));
                const pl = String(rec?.plan || '').trim().toLowerCase();
                if (pl === 'verano') return `Escuela de Verano (2 meses · 16 clases) ${brand.name} - ${name}`;
                if (!isCohortPlan(pl)) return `Clase individual ${brand.name} - ${name}`;
            }
            if (!isGroup && (allowAdvance || requestedMonths > 1)) {
                const mTxt = requestedMonths === 1 ? '1 mes adelantado' : `${requestedMonths} meses`;
                return `Mensualidad (${mTxt}) ${brand.name} - ${name}`;
            }
            return `Mensualidad ${brand.name} - ${name}`;
        };

        // If applySurcharge, inflate each item's price to cover MP commission
        const items = isGroup ? students.map(s => {
            const pp = pendingPromoFor(s.id);
            const extraEnroll = needsEnrollmentFor(s.id) ? NORTHSIDE_ENROLLMENT_FEE : 0;
            const base = (pp ? Number(pp.totalCharge) : Number(s.monthlyFee || s.monthlyfee || (amount / students.length))) + extraEnroll;
            const price = applySurcharge ? calculateSurcharge(base).chargeAmount : base;
            return {
                id: s.id,
                title: checkoutItemTitle(s.id, s.name, extraEnroll),
                quantity: 1,
                currency_id: 'CLP',
                unit_price: price
            };
        }) : (() => {
            const pp = pendingPromoFor(student.id);
            const rec = ownedById.get(String(student.id));
            const extraEnroll = needsEnrollmentFor(student.id) ? NORTHSIDE_ENROLLMENT_FEE : 0;
            const monthlyBase = Number(rec?.monthlyfee || 0) > 0 ? Number(rec.monthlyfee) : Number(amount);
            const base = (pp ? Number(pp.totalCharge) : (allowAdvance ? (monthlyBase * requestedMonths) : Number(amount))) + extraEnroll;
            return [
                {
                    id: student.id,
                    title: checkoutItemTitle(student.id, student.name, extraEnroll),
                    quantity: 1,
                    currency_id: 'CLP',
                    unit_price: applySurcharge ? calculateSurcharge(base).chargeAmount : base
                }
            ];
        })();

        const totalCharged = items.reduce((acc, i) => acc + i.unit_price, 0);
        
        const requestedSede = isGroup ? (students[0].sede_id || students[0].sedeId) : (student.sede_id || student.sedeId);
        const { data: sedeRow } = requestedSede
            ? await supabase.from('sedes').select('id, academia_id').eq('id', Number(requestedSede)).eq('academia_id', academiaId).maybeSingle()
            : { data: null };
        const targetSedeId = sedeRow?.id || await resolveSedeForAcademy(req, academiaId);
        if (!targetSedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const mpClient = await getMPClientForSede(targetSedeId, academiaId);
        if (!mpClient) {
            return res.status(400).json({ success: false, error: 'Mercado Pago no está configurado para tu sede aún. Por favor contacta al administrador.' });
        }
        console.log(`[CHECKOUT] Academia: ${academiaId} Sede: ${targetSedeId}, Amount: $${amount}, WithSurcharge: ${!!withSurcharge}, Total charged: $${totalCharged}`);

        const preference = new Preference(mpClient);
        const webhookUrl = `${getBackendPublicUrl(req)}/api/webhooks?sede_id=${targetSedeId || ''}`;
        const returnOrigin = getReturnSiteUrl(req, brand);
        const primaryStudentId = isGroup ? String(students[0].id) : String(student.id);
        const returnToken = signToken(
            {
                purpose: 'mp_return',
                academia_id: academiaId,
                sede_id: targetSedeId,
                student_id: primaryStudentId,
            },
            2
        );
        const rtParam = encodeURIComponent(returnToken);
        const returnBasePath = acRow?.custom_domain ? '' : '/acceso';
        const result = await preference.create({
            body: {
                items: items,
                payer: {
                    email: isGroup ? students[0].email : student.email
                },
                external_reference: isGroup ? students.map(s => s.id).join(',') : student.id.toString(),
                metadata: {
                    academia_id: academiaId,
                    sede_id: targetSedeId,
                    months: requestedMonths,
                    is_advance: allowAdvance ? '1' : '0',
                },
                back_urls: {
                    success: `${returnOrigin}${returnBasePath}/?payment=success&rt=${rtParam}`.replace('/acceso/?', '/acceso?'),
                    failure: `${returnOrigin}${returnBasePath}/?payment=failure&rt=${rtParam}`.replace('/acceso/?', '/acceso?'),
                    pending: `${returnOrigin}${returnBasePath}/?payment=pending&rt=${rtParam}`.replace('/acceso/?', '/acceso?')
                },
                auto_return: "approved",
                notification_url: webhookUrl
            }
        });

        res.json({ init_point: result.init_point, totalCharged, surcharge: withSurcharge ? (totalCharged - amount) : 0 });
    } catch (error) {
        console.error('MP Preference Error:', error);
        res.status(500).json({ error: 'Failed to create payment link' });
    }
});

function isStaffAuth(req) {
    return ['admin', 'admin_sede', 'superadmin'].includes(String(req.auth?.role || ''));
}

function studentMatchesAuth(req, student) {
    if (!student) return false;
    const authUid = req.auth?.user_id ? String(req.auth.user_id) : '';
    const authEmail = String(req.auth?.email || '').trim().toLowerCase();
    return (
        (authUid && String(student.id) === authUid)
        || (authEmail && String(student.email || '').trim().toLowerCase() === authEmail)
    );
}

function normalizeMpPreapprovalStatus(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'authorized' || s === 'active') return 'authorized';
    if (s === 'paused') return 'paused';
    if (s === 'cancelled' || s === 'canceled') return 'cancelled';
    return 'pending';
}

async function resolveSedeByQueryOrMpUser(req) {
    const querySedeId = req.query?.sede_id ? Number(req.query.sede_id) : null;
    if (querySedeId && Number.isFinite(querySedeId)) {
        const { data: sede } = await supabase
            .from('sedes')
            .select('id, academia_id, mp_access_token, mp_user_id')
            .eq('id', querySedeId)
            .maybeSingle();
        if (sede?.academia_id) return sede;
    }
    const mpUserId = req.body?.user_id ? String(req.body.user_id).trim() : '';
    if (mpUserId) {
        const { data: rows } = await supabase
            .from('sedes')
            .select('id, academia_id, mp_access_token, mp_user_id')
            .eq('mp_user_id', mpUserId);
        if (Array.isArray(rows) && rows.length === 1 && rows[0]?.academia_id) {
            return rows[0];
        }
    }
    return null;
}

async function syncSubscriptionWithMp({ subRow, accessToken, academiaId }) {
    if (!subRow?.mp_preapproval_id || !accessToken) {
        return { subscription: subRow, appliedPayments: 0 };
    }
    const mpHeaders = {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        ...(MP_INTEGRATOR_ID ? { 'x-integrator-id': MP_INTEGRATOR_ID } : {}),
    };
    const mpRes = await fetch(
        `https://api.mercadopago.com/preapproval/${encodeURIComponent(subRow.mp_preapproval_id)}`,
        { headers: mpHeaders }
    );
    const mpData = await mpRes.json().catch(() => ({}));
    if (!mpRes.ok) {
        throw new Error(mpData?.message || mpData?.error || `HTTP ${mpRes.status}`);
    }

    const nextStatus = normalizeMpPreapprovalStatus(mpData.status);
    const nextPaymentDate = mpData.next_payment_date || subRow.next_payment_date || null;
    const nowIso = new Date().toISOString();
    let lastPaymentId = subRow.last_payment_id || null;
    let lastPaymentDate = subRow.last_payment_date || null;
    let appliedPayments = 0;

    if (nextStatus === 'authorized' && subRow.student_id && subRow.student_id !== 'general') {
        const candidatePayments = [];
        try {
            const authPayRes = await fetch(
                `https://api.mercadopago.com/authorized_payments/search?preapproval_id=${encodeURIComponent(subRow.mp_preapproval_id)}&sort=date_created&criteria=desc&limit=6`,
                { headers: mpHeaders }
            );
            if (authPayRes.ok) {
                const authPayJson = await authPayRes.json().catch(() => ({}));
                const list = Array.isArray(authPayJson?.results) ? authPayJson.results : [];
                for (const item of list) {
                    const p = item?.payment || {};
                    const st = String(p.status || item?.status || '').toLowerCase();
                    const pid = p.id || item?.id;
                    if (st === 'approved' && pid) {
                        candidatePayments.push({
                            id: String(pid),
                            amount: Number(item?.transaction_amount || p.transaction_amount || subRow.base_amount || subRow.charge_amount || 0),
                            date: item?.date_created || p.date_approved || p.date_created || nowIso,
                        });
                    }
                }
            }
        } catch (err) {
            console.warn('[MP-PAT-SYNC] authorized_payments lookup skipped:', err.message);
        }

        if (candidatePayments.length === 0) {
            try {
                const extRef = `pat:${subRow.academia_id}:${subRow.sede_id}:${subRow.student_id}`;
                const payRes = await fetch(
                    `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(extRef)}&status=approved&sort=date_created&criteria=desc&limit=6`,
                    { headers: mpHeaders }
                );
                if (payRes.ok) {
                    const payJson = await payRes.json().catch(() => ({}));
                    const list = Array.isArray(payJson?.results) ? payJson.results : [];
                    for (const p of list) {
                        if (String(p.status || '').toLowerCase() === 'approved' && p.id) {
                            candidatePayments.push({
                                id: String(p.id),
                                amount: Number(p.transaction_amount || subRow.base_amount || subRow.charge_amount || 0),
                                date: p.date_approved || p.date_created || nowIso,
                            });
                        }
                    }
                }
            } catch (err) {
                console.warn('[MP-PAT-SYNC] payments/search fallback skipped:', err.message);
            }
        }

        if (candidatePayments.length > 0) {
            const { data: student } = await supabase
                .from('students')
                .select(STUDENT_LIST_COLS)
                .eq('id', String(subRow.student_id))
                .eq('academia_id', Number(academiaId))
                .maybeSingle();

            if (student) {
                let currentStudent = student;
                for (const cp of candidatePayments.reverse()) {
                    const payDateStr = toChileDateString(cp.date);
                    const applied = await applyConfirmedMpPaymentToStudent({
                        student: currentStudent,
                        academiaId: Number(academiaId),
                        payDate: payDateStr,
                        amount: cp.amount,
                        method: 'Mercado Pago (Suscripción)',
                        txId: cp.id,
                    });
                    if (applied.student) currentStudent = applied.student;
                    if (applied.addedTx) appliedPayments += 1;
                    if (!lastPaymentDate || payDateStr >= lastPaymentDate) {
                        lastPaymentDate = payDateStr;
                        lastPaymentId = cp.id;
                    }
                }
            }
        }
    }

    const patch = {
        status: nextStatus,
        next_payment_date: nextPaymentDate,
        payer_email: mpData.payer_email || subRow.payer_email || null,
        init_point: mpData.init_point || subRow.init_point || null,
        last_payment_id: lastPaymentId,
        last_payment_date: lastPaymentDate,
        last_synced_at: nowIso,
        updated_at: nowIso,
    };

    const { data: updated } = await supabase
        .from('student_subscriptions')
        .update(patch)
        .eq('id', subRow.id)
        .eq('academia_id', Number(academiaId))
        .select('*')
        .maybeSingle();

    return { subscription: updated || { ...subRow, ...patch }, appliedPayments };
}

// Mercado Pago: Suscripción recurrente (PAT / Preapproval) aislada por academia y sede
app.post('/api/mp/create-subscription', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { studentId, planLabel, amount, payerEmail, sedeId, withSurcharge } = req.body || {};
        const numericAmount = Math.round(Number(amount || 0));
        if (!numericAmount || numericAmount < 1000) {
            return res.status(400).json({ error: 'Monto mensual inválido para suscripción PAT.' });
        }

        const isStaff = isStaffAuth(req);
        if (!isStaff && req.auth?.role !== 'student') {
            return res.status(403).json({ error: 'No autorizado para crear suscripciones.' });
        }

        let student = null;
        if (studentId) {
            const { data } = await supabase
                .from('students')
                .select('id, name, email, sede_id, academia_id, plan, monthlyfee, ispaid, lastpaymentdate, ficha, history')
                .eq('id', String(studentId))
                .eq('academia_id', academiaId)
                .maybeSingle();
            student = data || null;
        }

        if (!isStaff) {
            if (!student || !studentMatchesAuth(req, student)) {
                return res.status(403).json({ error: 'Solo puedes activar la suscripción de tu propia cuenta.' });
            }
        }

        if (student) {
            const { data: activeExisting } = await supabase
                .from('student_subscriptions')
                .select('id, mp_preapproval_id, status')
                .eq('academia_id', academiaId)
                .eq('student_id', String(student.id))
                .eq('status', 'authorized')
                .limit(1);
            if (Array.isArray(activeExisting) && activeExisting.length > 0) {
                return res.status(409).json({
                    error: 'Este alumno ya tiene una suscripción mensual activa. Páusala o cancélala antes de crear otra.',
                });
            }
        }

        const requestedSede = sedeId || student?.sede_id;
        const targetSedeId = requestedSede
            ? (await supabase.from('sedes').select('id').eq('id', Number(requestedSede)).eq('academia_id', academiaId).maybeSingle()).data?.id
            : await resolveSedeForAcademy(req, academiaId);
        if (!targetSedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });

        const [{ data: sedeRow }, { data: acRow }] = await Promise.all([
            supabase
                .from('sedes')
                .select('id, academia_id, mp_access_token')
                .eq('id', Number(targetSedeId))
                .eq('academia_id', academiaId)
                .maybeSingle(),
            supabase
                .from('academias')
                .select('mp_pass_fee')
                .eq('id', academiaId)
                .maybeSingle(),
        ]);

        const accessToken = String(sedeRow?.mp_access_token || '').trim();
        if (!accessToken) {
            return res.status(400).json({ error: 'Mercado Pago no está conectado en esta sede aún.' });
        }

        const applySurcharge = Boolean(withSurcharge) && (acRow?.mp_pass_fee !== false);
        const chargeAmount = applySurcharge ? calculateSurcharge(numericAmount).chargeAmount : numericAmount;

        const brand = await getAcademyBrand(academiaId, req);
        const returnOrigin = getReturnSiteUrl(req, brand);
        const emailToUse = String(payerEmail || student?.email || '').trim().toLowerCase();
        const resolvedPlanLabel = String(planLabel || student?.plan || 'Suscripción Mensual PAT').trim();
        const reason = `${brand.name} · ${resolvedPlanLabel}${student?.name ? ` (${student.name})` : ''}`.slice(0, 240);

        const studentFichaForPat = student ? pickFicha(student) : null;
        let rawPatStart = normalizeIsoDateOnly(req.body?.billingStartDate || studentFichaForPat?.billingStartDate);
        const todayIsoChile = chileDateStr();
        if (!rawPatStart && student?.ispaid === true) {
            const existingValid = normalizeIsoDateOnly(studentFichaForPat?.validUntil);
            if (existingValid && existingValid > todayIsoChile) {
                rawPatStart = existingValid;
            } else if (typeof student.lastpaymentdate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(student.lastpaymentdate)) {
                const nextCycleIso = DateTime.fromISO(student.lastpaymentdate.slice(0, 10), { zone: 'America/Santiago' })
                    .plus({ months: 1 })
                    .toISODate();
                if (nextCycleIso && nextCycleIso > todayIsoChile) {
                    rawPatStart = nextCycleIso;
                }
            }
        }
        const patStartDateIso = rawPatStart && rawPatStart > todayIsoChile
            ? `${rawPatStart}T12:00:00.000-03:00`
            : null;

        const payload = {
            reason,
            external_reference: `pat:${academiaId}:${targetSedeId}:${student?.id || 'general'}`,
            auto_recurring: {
                frequency: 1,
                frequency_type: 'months',
                transaction_amount: chargeAmount,
                currency_id: 'CLP',
                ...(patStartDateIso ? { start_date: patStartDateIso } : {}),
            },
            back_url: `${returnOrigin}/acceso?pat=ok${student?.id ? `&sid=${encodeURIComponent(String(student.id))}` : ''}`,
            status: 'pending',
            ...(emailToUse && emailToUse.includes('@') ? { payer_email: emailToUse } : {}),
        };

        const mpRes = await fetch('https://api.mercadopago.com/preapproval', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...(MP_INTEGRATOR_ID ? { 'x-integrator-id': MP_INTEGRATOR_ID } : {}),
            },
            body: JSON.stringify(payload),
        });
        const data = await mpRes.json().catch(() => ({}));
        if (!mpRes.ok || !data?.init_point) {
            const detail = data?.message || data?.error || `HTTP ${mpRes.status}`;
            console.error('[MP-PAT] Error creating preapproval:', detail, data);
            return res.status(400).json({ error: `Mercado Pago PAT: ${detail}` });
        }

        const initialStatus = normalizeMpPreapprovalStatus(data.status);
        const { data: savedSub, error: saveErr } = await supabase
            .from('student_subscriptions')
            .insert({
                academia_id: academiaId,
                sede_id: Number(targetSedeId),
                student_id: String(student?.id || 'general'),
                mp_preapproval_id: String(data.id),
                plan_label: resolvedPlanLabel,
                base_amount: numericAmount,
                charge_amount: chargeAmount,
                surcharge_applied: applySurcharge,
                payer_email: emailToUse || null,
                init_point: data.init_point,
                status: initialStatus,
                next_payment_date: data.next_payment_date || null,
                last_synced_at: new Date().toISOString(),
            })
            .select('*')
            .maybeSingle();

        if (saveErr) {
            console.error('[MP-PAT] DB insert warning:', saveErr.message);
        }

        console.log(`[MP-PAT] Created preapproval ${data.id} for Academia ${academiaId} Sede ${targetSedeId} ($${chargeAmount} CLP, base $${numericAmount})`);
        res.json({
            init_point: data.init_point,
            preapproval_id: data.id,
            status: initialStatus,
            amount: chargeAmount,
            base_amount: numericAmount,
            surcharge_applied: applySurcharge,
            start_date: rawPatStart && rawPatStart > todayIsoChile ? rawPatStart : todayIsoChile,
            subscription: savedSub || null,
        });
    } catch (error) {
        console.error('[MP-PAT] Exception:', error);
        res.status(500).json({ error: 'No se pudo generar la suscripción PAT en Mercado Pago.' });
    }
});

// Listar suscripciones PAT de la academia (admin: toda la sede/academia; alumno: solo las propias)
app.get('/api/mp/subscriptions', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;

        const isStaff = isStaffAuth(req);
        if (!isStaff && req.auth?.role !== 'student') {
            return res.status(403).json({ error: 'No autorizado.' });
        }

        let query = supabase
            .from('student_subscriptions')
            .select('*')
            .eq('academia_id', academiaId)
            .order('created_at', { ascending: false })
            .limit(300);

        if (isStaff) {
            if (req.query.sedeId) query = query.eq('sede_id', Number(req.query.sedeId));
            if (req.query.studentId) query = query.eq('student_id', String(req.query.studentId));
        } else {
            const authEmail = String(req.auth?.email || '').trim().toLowerCase();
            const authUid = req.auth?.user_id ? String(req.auth.user_id) : '';
            const myIds = new Set();
            if (authUid) myIds.add(authUid);
            if (authEmail) {
                const { data: myStudents } = await supabase
                    .from('students')
                    .select('id')
                    .eq('academia_id', academiaId)
                    .ilike('email', authEmail);
                (myStudents || []).forEach((s) => myIds.add(String(s.id)));
            }
            const idList = Array.from(myIds);
            if (idList.length === 0) return res.json({ subscriptions: [] });
            query = query.in('student_id', idList);
        }

        const { data, error } = await query;
        if (error) throw error;
        res.json({ subscriptions: data || [] });
    } catch (error) {
        console.error('[MP-PAT] List error:', error);
        res.status(500).json({ error: 'No se pudieron cargar las suscripciones.' });
    }
});

// Sincronizar estado y cobros de una suscripción directo con Mercado Pago
app.post('/api/mp/subscriptions/:preapprovalId/sync', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const preapprovalId = String(req.params.preapprovalId || '').trim();
        if (!preapprovalId) return res.status(400).json({ error: 'ID de suscripción inválido.' });

        const { data: subRow } = await supabase
            .from('student_subscriptions')
            .select('*')
            .eq('mp_preapproval_id', preapprovalId)
            .eq('academia_id', academiaId)
            .maybeSingle();
        if (!subRow) return res.status(404).json({ error: 'Suscripción no encontrada.' });

        if (!isStaffAuth(req)) {
            if (req.auth?.role !== 'student') return res.status(403).json({ error: 'No autorizado.' });
            const { data: st } = await supabase
                .from('students')
                .select('id, email')
                .eq('id', subRow.student_id)
                .eq('academia_id', academiaId)
                .maybeSingle();
            if (!studentMatchesAuth(req, st)) return res.status(403).json({ error: 'No autorizado.' });
        }

        const { data: sedeRow } = await supabase
            .from('sedes')
            .select('mp_access_token')
            .eq('id', subRow.sede_id)
            .eq('academia_id', academiaId)
            .maybeSingle();
        const accessToken = String(sedeRow?.mp_access_token || '').trim();
        if (!accessToken) return res.status(400).json({ error: 'Mercado Pago no está conectado en esta sede.' });

        const result = await syncSubscriptionWithMp({ subRow, accessToken, academiaId });
        res.json(result);
    } catch (error) {
        console.error('[MP-PAT] Sync error:', error);
        res.status(500).json({ error: `No se pudo sincronizar con Mercado Pago: ${error.message}` });
    }
});

// Pausar, reactivar o cancelar una suscripción en Mercado Pago
app.patch('/api/mp/subscriptions/:preapprovalId', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const preapprovalId = String(req.params.preapprovalId || '').trim();
        const action = String(req.body?.action || '').trim().toLowerCase();
        const statusMap = { pause: 'paused', resume: 'authorized', cancel: 'cancelled' };
        const mpTargetStatus = statusMap[action];
        if (!mpTargetStatus) {
            return res.status(400).json({ error: 'Acción inválida. Usa pause, resume o cancel.' });
        }

        const { data: subRow } = await supabase
            .from('student_subscriptions')
            .select('*')
            .eq('mp_preapproval_id', preapprovalId)
            .eq('academia_id', academiaId)
            .maybeSingle();
        if (!subRow) return res.status(404).json({ error: 'Suscripción no encontrada.' });

        const isStaff = isStaffAuth(req);
        if (!isStaff) {
            if (req.auth?.role !== 'student') return res.status(403).json({ error: 'No autorizado.' });
            const { data: st } = await supabase
                .from('students')
                .select('id, email')
                .eq('id', subRow.student_id)
                .eq('academia_id', academiaId)
                .maybeSingle();
            if (!studentMatchesAuth(req, st)) return res.status(403).json({ error: 'No autorizado.' });
        }

        const { data: sedeRow } = await supabase
            .from('sedes')
            .select('mp_access_token')
            .eq('id', subRow.sede_id)
            .eq('academia_id', academiaId)
            .maybeSingle();
        const accessToken = String(sedeRow?.mp_access_token || '').trim();
        if (!accessToken) return res.status(400).json({ error: 'Mercado Pago no está conectado en esta sede.' });

        const mpRes = await fetch(
            `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
            {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...(MP_INTEGRATOR_ID ? { 'x-integrator-id': MP_INTEGRATOR_ID } : {}),
                },
                body: JSON.stringify({ status: mpTargetStatus }),
            }
        );
        const mpData = await mpRes.json().catch(() => ({}));
        if (!mpRes.ok) {
            const detail = mpData?.message || mpData?.error || `HTTP ${mpRes.status}`;
            return res.status(400).json({ error: `Mercado Pago PAT: ${detail}` });
        }

        const nowIso = new Date().toISOString();
        const finalStatus = normalizeMpPreapprovalStatus(mpData.status || mpTargetStatus);
        const { data: updated } = await supabase
            .from('student_subscriptions')
            .update({
                status: finalStatus,
                next_payment_date: mpData.next_payment_date || subRow.next_payment_date || null,
                last_synced_at: nowIso,
                updated_at: nowIso,
            })
            .eq('id', subRow.id)
            .eq('academia_id', academiaId)
            .select('*')
            .maybeSingle();

        console.log(`[MP-PAT] Subscription ${preapprovalId} updated -> ${finalStatus} by ${req.auth?.email || req.auth?.role}`);
        res.json({ subscription: updated || { ...subRow, status: finalStatus } });
    } catch (error) {
        console.error('[MP-PAT] Patch error:', error);
        res.status(500).json({ error: 'No se pudo actualizar el estado de la suscripción.' });
    }
});

// Mercado Pago: Link rápido de Punto de Venta (POS Recepción) aislado por academia y sede
app.post('/api/mp/pos-checkout', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { items: rawItems, studentId, customerName, payerEmail, sedeId } = req.body || {};
        if (!Array.isArray(rawItems) || rawItems.length === 0) {
            return res.status(400).json({ error: 'Agrega al menos un ítem para cobrar.' });
        }

        const mpItems = rawItems
            .map((it) => ({
                title: String(it?.title || 'Venta Mesón').slice(0, 180),
                quantity: Math.max(1, Math.round(Number(it?.quantity || 1))),
                currency_id: 'CLP',
                unit_price: Math.max(100, Math.round(Number(it?.unit_price || 0))),
            }))
            .filter((it) => it.unit_price >= 100);
        if (mpItems.length === 0) {
            return res.status(400).json({ error: 'Los montos de los ítems deben ser mayores a $100 CLP.' });
        }

        const requestedSede = sedeId ? Number(sedeId) : null;
        const targetSedeId = requestedSede
            ? (await supabase.from('sedes').select('id').eq('id', requestedSede).eq('academia_id', academiaId).maybeSingle()).data?.id
            : await resolveSedeForAcademy(req, academiaId);
        if (!targetSedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });

        const mpClient = await getMPClientForSede(targetSedeId, academiaId);
        if (!mpClient) {
            return res.status(400).json({ error: 'Mercado Pago no está conectado en esta sede.' });
        }

        const brand = await getAcademyBrand(academiaId, req);
        const returnOrigin = getReturnSiteUrl(req, brand);
        const webhookUrl = `${getBackendPublicUrl(req)}/api/webhooks?sede_id=${targetSedeId}`;
        const total = mpItems.reduce((sum, it) => sum + it.unit_price * it.quantity, 0);

        const preference = new Preference(mpClient);
        const result = await preference.create({
            body: {
                items: mpItems,
                ...(payerEmail && String(payerEmail).includes('@') ? { payer: { email: String(payerEmail).trim() } } : {}),
                external_reference: studentId ? String(studentId) : `pos:${academiaId}:${targetSedeId}:${Date.now()}`,
                metadata: {
                    academia_id: academiaId,
                    sede_id: targetSedeId,
                    source: 'pos_reception',
                    customer_name: String(customerName || '').slice(0, 80),
                },
                back_urls: {
                    success: `${returnOrigin}/acceso?payment=success`,
                    failure: `${returnOrigin}/acceso?payment=failure`,
                    pending: `${returnOrigin}/acceso?payment=pending`,
                },
                auto_return: 'approved',
                notification_url: webhookUrl,
            },
        });

        console.log(`[MP-POS] Created checkout ${result.id} for Academia ${academiaId} Sede ${targetSedeId} ($${total} CLP)`);
        res.json({ init_point: result.init_point, preference_id: result.id, total });
    } catch (error) {
        console.error('[MP-POS] Error:', error);
        res.status(500).json({ error: 'No se pudo generar el cobro POS en Mercado Pago.' });
    }
});

// Enviar recordatorio de pago individual
app.post('/api/students/:id/send-payment-reminder', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
            return res.status(400).json({ error: 'Configuración SMTP incompleta' });
        }
        
        const { data: student, error: selectError } = await supabase.from('students').select(STUDENT_LIST_COLS).eq('id', req.params.id).eq('academia_id', academiaId).single();
        if (selectError || !student) return res.status(404).json({ error: 'Alumno no encontrado' });
        if (!student.email) return res.status(400).json({ error: 'Alumno sin correo configurado' });
        if (!student.monthlyfee) return res.status(400).json({ error: 'Alumno no tiene mensualidad configurada' });

        const brand = await getAcademyBrand(academiaId, req);
        const mpClient = await getMPClientForSede(student.sede_id, academiaId);
        if (!mpClient) return res.status(400).json({ error: 'Mercado Pago no está configurado para la sede de este alumno.' });
        const preference = new Preference(mpClient);
        const webhookUrl = `${getBackendPublicUrl(req)}/api/webhooks?sede_id=${student.sede_id || ''}`;
        const result = await preference.create({
            body: {
                items: [
                    {
                        title: `Mensualidad ${brand.name} - ${student.name}`,
                        quantity: 1,
                        currency_id: 'CLP',
                        unit_price: Number(student.monthlyfee)
                    }
                ],
                payer: { email: student.email },
                external_reference: String(student.id),
                metadata: { academia_id: academiaId, sede_id: student.sede_id },
                back_urls: {
                    success: `${brand.siteUrl}?payment=success`,
                    failure: `${brand.siteUrl}?payment=failure`,
                    pending: `${brand.siteUrl}?payment=pending`
                },
                auto_return: "approved",
                notification_url: webhookUrl
            }
        });

        const mailer = await getMailerForAcademy(academiaId);
        if (!mailer) {
            return res.status(400).json({ error: 'Configuración SMTP incompleta para esta academia.' });
        }

        await mailer.transporter.sendMail({
            from: `"${brand.name}" <${mailer.fromAddress}>`,
            replyTo: brand.contactEmail || undefined,
            to: student.email,
            subject: `Aviso de Cobro Mensual - ${brand.name}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
                    <h2 style="color: ${brand.color};">¡Hola ${student.name}!</h2>
                    <p>Esperamos que estés teniendo un gran mes de entrenamiento. Te recordamos que tu pago mensual se encuentra pendiente.</p>
                    <div style="background: #f4f4f4; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
                        <p style="margin: 0; font-size: 1.2rem;"><strong>Mensualidad:</strong> $${student.monthlyfee.toLocaleString('es-CL')}</p>
                        <a href="${result.init_point}" style="display: inline-block; background: #009ee3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; margin-top: 15px;">
                            Pagar con Mercado Pago
                        </a>
                    </div>
                    <p style="font-size: 0.9rem; color: #666;">También puedes revisar tu estado de cuenta iniciando sesión en <a href="${brand.loginUrl}" style="color: ${brand.color};">tu portal de alumnos</a>.</p>
                    <p>¡Nos vemos en clase!</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 0.8rem; color: #999;">${brand.name}</p>
                </div>
            `,
        });

        res.json({ success: true, message: 'Recordatorio enviado' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Generar contraseñas para los que no tienen (Alumnos Antiguos)
app.post('/api/admin/generate-passwords', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const targetSedeId = req.query.sedeId ? Number(req.query.sedeId) : null;
        let query = supabase.from('students').select('id, password').eq('academia_id', academiaId).is('password', null);
        if (targetSedeId) {
            query = query.eq('sede_id', targetSedeId);
        }
        const { data: students, error: selectError } = await query;
        if (selectError) throw selectError;

        let counts = 0;
        for (const s of (students || [])) {
            const pass = Math.random().toString(36).slice(-6).toUpperCase();
            await supabase.from('students').update({ password: pass }).eq('id', s.id).eq('academia_id', academiaId);
            counts++;
        }
        res.json({ success: true, count: counts });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Enviar credenciales (contraseñas masivas o correo de prueba)
app.post('/api/admin/send-credentials', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const mailer = await getMailerForAcademy(academiaId);
        if (!mailer) {
            return res.status(400).json({ error: 'Configuración SMTP incompleta para esta academia.' });
        }

        const brand = await getAcademyBrand(academiaId, req);
        const targetSedeId = req.query.sedeId ? Number(req.query.sedeId) : null;
        const { transporter, fromAddress } = mailer;

        const { ageGroup, customSubject, customMessage, onlyActive, testEmail, testName } = req.body || {}; // 'ALL', 'KIDS', 'ADULTS'

        if (testEmail && String(testEmail).includes('@')) {
            const sampleStudent = {
                id: 'DEMO-01',
                name: String(testName || 'Diego Díaz').trim(),
                email: String(testEmail).trim(),
                password: 'TuClaveTemporal2026',
            };
            const built = buildWelcomeCredentialsEmail({ brand, student: sampleStudent, showStudentId: false });
            const finalSubject = customSubject || built.subject;
            const finalHtml = customMessage
                ? customMessage
                    .replace(/{{name}}/g, sampleStudent.name)
                    .replace(/{{email}}/g, sampleStudent.email)
                    .replace(/{{password}}/g, sampleStudent.password)
                : built.html;

            await transporter.sendMail({
                from: `"${brand.name}" <${fromAddress}>`,
                replyTo: brand.contactEmail || undefined,
                to: sampleStudent.email,
                subject: finalSubject,
                html: finalHtml,
            });
            return res.json({ success: true, message: `Correo de prueba enviado a ${sampleStudent.email}.`, errors: [] });
        }

        let query = supabase.from('students').select('id, name, email, password, sede_id, birthdate, ispaid').eq('academia_id', academiaId);
        if (targetSedeId) {
            query = query.eq('sede_id', targetSedeId);
        }
        if (onlyActive) {
            query = query.eq('ispaid', true);
        }
        let { data: students, error: selectError } = await query;
        if (selectError) throw selectError;

        if (ageGroup && ageGroup !== 'ALL') {
            const today = new Date();
            students = students.filter(s => {
                if (!s.birthdate) return ageGroup === 'ADULTS';
                const bd = new Date(s.birthdate);
                let age = today.getFullYear() - bd.getFullYear();
                const m = today.getMonth() - bd.getMonth();
                if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--;
                return ageGroup === 'KIDS' ? age < 18 : age >= 18;
            });
        }

        let sentCount = 0;
        let errors = [];

        for (const student of students) {
            if (!student.email || !student.password) continue;

            try {
                const built = buildWelcomeCredentialsEmail({ brand, student, showStudentId: false });
                let finalSubject = customSubject || built.subject;
                let finalHtml = customMessage
                    ? customMessage
                        .replace(/{{name}}/g, student.name)
                        .replace(/{{email}}/g, student.email)
                        .replace(/{{password}}/g, student.password)
                    : built.html;

                await transporter.sendMail({
                    from: `"${brand.name}" <${fromAddress}>`,
                    replyTo: brand.contactEmail || undefined,
                    to: student.email,
                    subject: finalSubject,
                    html: finalHtml,
                });
                sentCount++;
            } catch (e) {
                errors.push({ email: student.email, error: e.message });
            }
        }

        res.json({ success: true, message: `Acaban de enviarse ${sentCount} correos con éxito.`, errors });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Recuperar contraseña - envía las credenciales por email (aislado por academia)
const recoveryCooldowns = {};
app.post('/api/recover-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ error: 'Correo electrónico requerido' });

        const lowerEmail = email.trim().toLowerCase();
        const academyHit = await academyForLogin(supabase, req, { slug: req.body?.slug });
        const academiaId = academyHit.academy?.id ? Number(academyHit.academy.id) : null;
        const cooldownKey = `${academiaId || 'global'}:${lowerEmail}`;
        const now = Date.now();
        if (recoveryCooldowns[cooldownKey] && (now - recoveryCooldowns[cooldownKey] < 60000)) {
            console.log(`[RECOVERY-COOLDOWN] Ignorando petición repetida para: ${cooldownKey}`);
            return res.json({ success: true, message: 'Si el correo está registrado, recibirás un email con tus datos de acceso.' });
        }
        recoveryCooldowns[cooldownKey] = now;

        if (!academiaId) {
            return res.json({ success: true, message: 'Si el correo está registrado, recibirás un email con tus datos de acceso.' });
        }

        const isRanasFamily = isRanasSlug(academyHit.academy?.slug);
        let targetIds = [academiaId];
        if (isRanasFamily) {
            const family = await fetchRanasFamilyAcademies();
            const familyIds = family.map((a) => Number(a.id)).filter((n) => Number.isFinite(n) && n > 0);
            if (familyIds.length > 0) targetIds = Array.from(new Set([academiaId, ...familyIds]));
        }

        const { data: students, error: selectError } = await supabase
            .from('students')
            .select('name, email, password, academia_id')
            .in('academia_id', targetIds)
            .ilike('email', lowerEmail);

        if (selectError) throw selectError;

        if (!students || students.length === 0) {
            return res.json({ success: true, message: 'Si el correo está registrado, recibirás un email con tus datos de acceso.' });
        }

        const validStudents = students.filter(s => s.password);
        if (validStudents.length === 0) {
            return res.json({ success: true, message: 'Si el correo está registrado, recibirás un email con tus datos de acceso.' });
        }

        const matchedAcademyId = Number(validStudents[0].academia_id) || academiaId;
        const brand = await getAcademyBrand(matchedAcademyId, req);
        const mailer = await getMailerForAcademy(matchedAcademyId);
        if (!mailer) {
            return res.status(500).json({ error: 'El servicio de correo no está configurado. Contacta al administrador.' });
        }
        const { transporter, fromAddress } = mailer;

        const { subject, html } = buildPasswordRecoveryEmail({
            brand,
            email: lowerEmail,
            students: validStudents,
        });

        await transporter.sendMail({
            from: `"${brand.name}" <${fromAddress}>`,
            replyTo: brand.contactEmail || undefined,
            to: lowerEmail,
            subject,
            html
        });

        console.log(`🔑 Password recovery email sent to ${lowerEmail} (${validStudents.length} accounts)`);
        res.json({ success: true, message: 'Si el correo está registrado, recibirás un email con tus datos de acceso.' });

    } catch (error) {
        console.error('❌ Password recovery error:', error.message);
        res.status(500).json({ error: 'Error al procesar la solicitud. Intenta nuevamente.' });
    }
});

// Health check endpoint (for self-ping keep-alive)
app.get('/health', async (req, res) => {
    let supabaseHost = 'missing';
    try { supabaseHost = new URL(supabaseUrl).host; } catch { /* ignore */ }
    const slug = demoAcademySlug();
    const { data, error, count } = await supabase.from('academias').select('id, slug', { count: 'exact' }).limit(5);
    const demo = (data || []).find((row) => row.slug === slug) || (data || [])[0] || null;
    res.json({
        status: 'ok',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        demo: {
            slug,
            found: Boolean(demo),
            academySlug: demo?.slug || null,
            academias: typeof count === 'number' ? count : (data || []).length,
            error: error?.message || null,
        },
        supabaseHost,
        smtp: {
            configured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
            host: process.env.SMTP_HOST || null,
        },
    });
});

// Mercado Pago: Webhook (pagos únicos, suscripciones preapproval y cobros automáticos)
app.post('/api/webhooks', async (req, res) => {
    console.log('--- WEBHOOK RECEIVED ---', JSON.stringify(req.body), JSON.stringify(req.query));

    // Respond IMMEDIATELY so Mercado Pago doesn't timeout
    res.sendStatus(200);

    // Mercado Pago manda el ID en body (webhook v1/v2) o en query params (IPN)
    const dataId = req.body?.data?.id || req.body?.id || req.query?.['data.id'] || req.query?.id;
    const rawType = String(req.body?.type || req.query?.topic || req.query?.type || '').toLowerCase();
    const action = String(req.body?.action || rawType || '').toLowerCase();

    if (!dataId) {
        console.log('No resource ID found in webhook body/query');
        return;
    }

    try {
        // 1. Webhook de cambio de estado en suscripción (subscription_preapproval)
        if (rawType.includes('preapproval') || action.includes('preapproval')) {
            const { data: subRow } = await supabase
                .from('student_subscriptions')
                .select('*')
                .eq('mp_preapproval_id', String(dataId))
                .maybeSingle();
            if (!subRow) {
                console.log(`[WEBHOOK PAT] Preapproval ${dataId} no está registrado en student_subscriptions.`);
                return;
            }
            const { data: sedeRow } = await supabase
                .from('sedes')
                .select('mp_access_token')
                .eq('id', subRow.sede_id)
                .eq('academia_id', subRow.academia_id)
                .maybeSingle();
            const accessToken = String(sedeRow?.mp_access_token || '').trim();
            if (!accessToken) {
                console.error(`[WEBHOOK PAT] Sede ${subRow.sede_id} sin token MP.`);
                return;
            }
            const synced = await syncSubscriptionWithMp({
                subRow,
                accessToken,
                academiaId: Number(subRow.academia_id),
            });
            console.log(`[WEBHOOK PAT] Preapproval ${dataId} synced -> ${synced.subscription?.status} (pagos aplicados: ${synced.appliedPayments})`);
            return;
        }

        // 2. Webhook de cobro recurrente autorizado (subscription_authorized_payment)
        if (rawType.includes('authorized_payment') || action.includes('authorized_payment')) {
            const sede = await resolveSedeByQueryOrMpUser(req);
            const accessToken = String(sede?.mp_access_token || '').trim();
            if (!sede || !accessToken) {
                console.error('[WEBHOOK PAT] No se pudo resolver la sede/token MP para authorized_payment:', dataId);
                return;
            }
            const mpRes = await fetch(
                `https://api.mercadopago.com/authorized_payments/${encodeURIComponent(String(dataId))}`,
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        Accept: 'application/json',
                        ...(MP_INTEGRATOR_ID ? { 'x-integrator-id': MP_INTEGRATOR_ID } : {}),
                    },
                }
            );
            const authPay = await mpRes.json().catch(() => ({}));
            if (!mpRes.ok) {
                console.error('[WEBHOOK PAT] Error leyendo authorized_payment:', dataId, authPay?.message || mpRes.status);
                return;
            }
            const preapprovalId = String(authPay?.preapproval_id || '').trim();
            const paymentInfo = authPay?.payment || {};
            const payStatus = String(paymentInfo.status || authPay?.status || '').toLowerCase();
            const payId = String(paymentInfo.id || authPay?.id || dataId);
            const payAmount = Number(authPay?.transaction_amount || paymentInfo.transaction_amount || 0);
            const payDate = toChileDateString(authPay?.date_created || paymentInfo.date_approved || paymentInfo.date_created);

            const { data: subRow } = preapprovalId
                ? await supabase
                    .from('student_subscriptions')
                    .select('*')
                    .eq('mp_preapproval_id', preapprovalId)
                    .eq('academia_id', Number(sede.academia_id))
                    .maybeSingle()
                : { data: null };

            if (payStatus === 'approved' && subRow && subRow.student_id && subRow.student_id !== 'general') {
                const { data: student } = await supabase
                    .from('students')
                    .select(STUDENT_LIST_COLS)
                    .eq('id', String(subRow.student_id))
                    .eq('academia_id', Number(sede.academia_id))
                    .maybeSingle();
                if (student) {
                    const applied = await applyConfirmedMpPaymentToStudent({
                        student,
                        academiaId: Number(sede.academia_id),
                        payDate,
                        amount: payAmount || subRow.base_amount || subRow.charge_amount,
                        method: 'Mercado Pago (Suscripción)',
                        txId: payId,
                    });
                    await supabase
                        .from('student_subscriptions')
                        .update({
                            status: 'authorized',
                            last_payment_id: payId,
                            last_payment_date: payDate,
                            last_synced_at: new Date().toISOString(),
                            updated_at: new Date().toISOString(),
                        })
                        .eq('id', subRow.id);
                    console.log(`[WEBHOOK PAT] Cobro recurrente ${payId} aplicado a ${student.name} (updated=${applied.updated})`);
                }
            } else if (subRow) {
                await syncSubscriptionWithMp({ subRow, accessToken, academiaId: Number(sede.academia_id) });
            }
            return;
        }

        // 3. Webhook estándar de pago (payment)
        if (action && !action.includes('payment')) {
            console.log(`Webhook ignored non-payment topic/action: ${action}`);
            return;
        }

        const paymentId = dataId;
        const sede = await resolveSedeByQueryOrMpUser(req);
        if (!sede?.academia_id) {
            console.error('[WEBHOOK ERROR] Falta sede_id o no se pudo identificar la sede en la notificación.');
            return;
        }
        const sedeId = Number(sede.id);
        const academiaId = Number(sede.academia_id);
        const mpClient = await getMPClientForSede(sedeId, academiaId);
        if (!mpClient) {
            console.error(`[WEBHOOK ERROR] Sede ${sedeId} does not have MP configured.`);
            return;
        }
        const mpPayment = new Payment(mpClient);
        const payDetails = await mpPayment.get({ id: paymentId });

        if (payDetails.status === 'approved') {
            const payerEmail = payDetails.payer?.email || '';
            const amount = Number(payDetails.transaction_amount || 0);
            const payDate = toChileDateString(payDetails.date_approved || payDetails.date_created);
            const externalRef = String(payDetails.external_reference || '').trim();

            console.log(`Payment Approved: ${paymentId} - Email: ${payerEmail} - Amount: ${amount} - ExtRef: ${externalRef}`);

            const metaAcademy = Number(payDetails.metadata?.academia_id || 0);
            const metaSede = Number(payDetails.metadata?.sede_id || 0);
            if (metaAcademy && metaAcademy !== academiaId) {
                console.warn(`Webhook ${paymentId}: metadata academia ${metaAcademy} != sede academia ${academiaId}`);
                return;
            }
            if (metaSede && metaSede !== sedeId) {
                console.warn(`Webhook ${paymentId}: metadata sede ${metaSede} != query sede ${sedeId}`);
                return;
            }

            // Confirmación automática de inscripciones a EVENTOS (externos y alumnos de la academia)
            if ((externalRef && externalRef.startsWith('event:')) || payDetails.metadata?.type === 'event') {
                const parts = String(externalRef || '').split(':');
                const evId = payDetails.metadata?.event_id || parts[1];
                const regId = payDetails.metadata?.registration_id || parts[2];
                if (evId && regId) {
                    const { data: prevReg } = await supabase
                        .from('event_registrations')
                        .select('*')
                        .eq('id', regId)
                        .eq('event_id', evId)
                        .eq('academia_id', academiaId)
                        .maybeSingle();
                    const { data: updatedReg, error: evUpdErr } = await supabase
                        .from('event_registrations')
                        .update({ status: 'paid', method: 'Mercado Pago' })
                        .eq('id', regId)
                        .eq('event_id', evId)
                        .eq('academia_id', academiaId)
                        .select('*')
                        .maybeSingle();
                    if (evUpdErr) {
                        console.error(`[WEBHOOK EVENT ERROR] reg=${regId}:`, evUpdErr.message);
                    } else {
                        console.log(`[WEBHOOK EVENT] Inscripción ${regId} (evento ${evId}, academia ${academiaId}) confirmada como pagada vía Mercado Pago (${paymentId}).`);
                        if (prevReg?.status !== 'paid' && updatedReg?.email) {
                            const { data: evRow } = await supabase.from('events').select('*').eq('id', evId).maybeSingle();
                            if (evRow) {
                                const brand = await getAcademyBrand(academiaId, req);
                                sendEventWelcomeEmail(brand, evRow, updatedReg).catch((err) =>
                                    console.error('❌ Event welcome email error:', err.message)
                                );
                            }
                        }
                    }
                }
                return;
            }

            const { students: matchedStudents, acSlug } = await findStudentsForMpPayment({
                externalRef,
                payerEmail,
                description: payDetails.description,
                academiaId,
                sedeId,
            });

            if (matchedStudents.length > 0) {
                const historyAmount = matchedStudents.length > 1 ? Math.round(amount / matchedStudents.length) : amount;
                const isPatPayment = externalRef.startsWith('pat:') || payDetails.operation_type === 'recurring_payment';
                const payMethod = isPatPayment
                    ? 'Mercado Pago (Suscripción)'
                    : payDetails.operation_type === 'money_transfer'
                        ? 'Transferencia MP'
                        : (matchedStudents.length > 1 ? 'Mercado Pago (Familiar)' : 'Mercado Pago');

                const paidMonths = matchedStudents.length > 1
                    ? 1
                    : Math.max(1, Math.min(12, parseInt(payDetails.metadata?.months || '1', 10) || 1));

                for (const student of matchedStudents) {
                    const applied = await applyConfirmedMpPaymentToStudent({
                        student,
                        academiaId,
                        acSlug,
                        payDate,
                        amount: historyAmount,
                        method: payMethod,
                        txId: String(paymentId),
                        months: paidMonths,
                    });
                    if (applied.updated) {
                        console.log(`Student ${student.name} (${student.id}) updated successfully via Webhook (${paymentId}).`);
                    } else {
                        console.log(`Payment ${paymentId} already applied for ${student.name} (${student.id}).`);
                    }
                    if (isPatPayment) {
                        await supabase
                            .from('student_subscriptions')
                            .update({
                                status: 'authorized',
                                last_payment_id: String(paymentId),
                                last_payment_date: payDate,
                                last_synced_at: new Date().toISOString(),
                                updated_at: new Date().toISOString(),
                            })
                            .eq('academia_id', academiaId)
                            .eq('student_id', String(student.id))
                            .in('status', ['pending', 'authorized']);
                    }
                }
            } else {
                console.warn(`No student found in academia ${academiaId} sede ${sedeId} for extRef="${externalRef}" / email="${payerEmail}". Payment ${paymentId} not linked.`);
            }
        } else {
            console.log(`Payment ${paymentId} status: ${payDetails.status}. No action taken.`);
        }
    } catch (error) {
        console.error('Webhook processing error:', error);
    }
});

// Confirmación inmediata + restauración de sesión al volver de Mercado Pago (?payment=success&payment_id=...&rt=...)
app.post('/api/payments/confirm-return', async (req, res) => {
    try {
        let academiaId = req.auth?.academia_id || req.auth?.academiaId || null;
        let returnStudentId = null;
        let returnSedeId = req.body?.sedeId ? Number(req.body.sedeId) : null;

        const rawRt = String(req.body?.returnToken || '').trim();
        if (rawRt) {
            const decoded = verifyToken(rawRt);
            if (decoded && decoded.purpose === 'mp_return' && decoded.academia_id) {
                academiaId = Number(decoded.academia_id);
                returnStudentId = decoded.student_id ? String(decoded.student_id) : null;
                if (!returnSedeId && decoded.sede_id) returnSedeId = Number(decoded.sede_id);
            }
        }
        if (!academiaId) return res.status(401).json({ error: 'Sesión requerida' });

        const paymentId = String(req.body?.paymentId || req.body?.collectionId || '').trim();
        const targetSedeId = returnSedeId || await resolveSedeForAcademy(req, academiaId);
        const updatedStudents = [];
        let confirmed = false;

        if (paymentId && targetSedeId) {
            const mpClient = await getMPClientForSede(targetSedeId, academiaId);
            if (mpClient) {
                try {
                    const mpPayment = new Payment(mpClient);
                    const payDetails = await mpPayment.get({ id: paymentId });
                    if (payDetails.status === 'approved') {
                        const metaAcademy = Number(payDetails.metadata?.academia_id || 0);
                        if (!metaAcademy || metaAcademy === academiaId) {
                            const externalRef = String(payDetails.external_reference || '').trim();
                            const amount = Number(payDetails.transaction_amount || 0);
                            const payDate = toChileDateString(payDetails.date_approved || payDetails.date_created);
                            const { students: matchedStudents, acSlug } = await findStudentsForMpPayment({
                                externalRef,
                                payerEmail: payDetails.payer?.email || '',
                                description: payDetails.description,
                                academiaId,
                                sedeId: targetSedeId,
                            });
                            const historyAmount = matchedStudents.length > 1 ? Math.round(amount / matchedStudents.length) : amount;
                            const payMethod = matchedStudents.length > 1 ? 'Mercado Pago (Familiar)' : 'Mercado Pago';
                            const paidMonths = matchedStudents.length > 1
                                ? 1
                                : Math.max(1, Math.min(12, parseInt(payDetails.metadata?.months || '1', 10) || 1));

                            for (const student of matchedStudents) {
                                const applied = await applyConfirmedMpPaymentToStudent({
                                    student,
                                    academiaId,
                                    acSlug,
                                    payDate,
                                    amount: historyAmount,
                                    method: payMethod,
                                    txId: String(paymentId),
                                    months: paidMonths,
                                });
                                if (applied.student) updatedStudents.push(formatStudent(applied.student));
                            }
                            confirmed = true;
                        }
                    }
                } catch (mpErr) {
                    console.warn('[CONFIRM-RETURN MP FETCH]:', mpErr.message);
                }
            }
        }

        // Restaurar sesión del alumno si viene con returnToken (ej. al volver desde la app de Mercado Pago en móvil)
        let restoredSession = null;
        if (returnStudentId) {
            const existing = updatedStudents.find((s) => String(s.id) === returnStudentId);
            let stFormatted = existing || null;
            if (!stFormatted) {
                const { data: stRow } = await supabase
                    .from('students')
                    .select(STUDENT_LIST_COLS)
                    .eq('id', returnStudentId)
                    .eq('academia_id', academiaId)
                    .maybeSingle();
                if (stRow) stFormatted = formatStudent(stRow);
            }
            if (stFormatted) {
                const freshToken = signToken({
                    role: 'student',
                    academia_id: academiaId,
                    sede_id: stFormatted.sedeId || targetSedeId || null,
                    student_id: stFormatted.id,
                    email: stFormatted.email,
                });
                restoredSession = { token: freshToken, student: stFormatted };
                if (stFormatted.isPaid) confirmed = true;
            }
        }

        const { data: acRow } = await supabase.from('academias').select('*').eq('id', academiaId).maybeSingle();

        res.json({
            confirmed,
            status: confirmed ? 'approved' : 'pending',
            students: updatedStudents,
            academy: acRow ? publicAcademyPayload(acRow) : null,
            ...(restoredSession ? { token: restoredSession.token, student: restoredSession.student } : {}),
        });
    } catch (error) {
        console.error('[CONFIRM-RETURN ERROR]:', error.message);
        res.status(500).json({ error: error.message });
    }
});


// Saludos de hoy - Solo como gatillo manual si se necesita forzar
app.post('/api/admin/check-birthdays', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const brand = await getAcademyBrand(academiaId, req);

        const { data: students, error } = await supabase
            .from('students')
            .select('id, name, birthdate, sede_id')
            .eq('academia_id', academiaId)
            .eq('sede_id', sedeId);
        if (error) throw error;

        const now = new Date();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const searchDate = `-${mm}-${dd}`;

        const birthdayStudents = (students || []).filter(s => s.birthdate && s.birthdate.includes(searchDate));

        if (birthdayStudents.length > 0) {
            const names = birthdayStudents.map(s => s.name.split(' ')[0]).join(', ');
            const subject = '🎂 ¡Felices Cumpleaños de Hoy!';
            const message = `Hoy saludamos especialmente a: **${names}**. ¡Que tengan un excelente día de parte de **${brand.name}**!`;
            await saveSystemNews('SYSTEM_GLOBAL_NOTICE', academiaId, sedeId, { subject, message, date: now.toISOString() });
            res.json({ success: true, message: `Aviso global publicado para: ${names}` });
        } else {
            res.json({ success: true, message: 'No hay alumnos de cumpleaños hoy.' });
        }
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Broadcast global (Notificación en App Exclusivamente)
app.post('/api/admin/broadcast', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const { subject, message, audience } = req.body;
        if (!subject || !message) return res.status(400).json({ error: 'Asunto y mensaje requeridos' });

        const cleanAudience = audience && typeof audience === 'object'
            ? {
                kind: ['all', 'active', 'plan', 'promo'].includes(String(audience.kind)) ? String(audience.kind) : 'all',
                value: String(audience.value || '').trim().slice(0, 100),
            }
            : { kind: 'all', value: '' };

        await saveSystemNews('SYSTEM_GLOBAL_NOTICE', academiaId, sedeId, {
            subject,
            message,
            audience: cleanAudience,
            date: new Date().toISOString(),
        });
        res.json({ success: true, message: 'Aviso publicado en el portal de alumnos.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/public/fees', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return res.json(DEFAULT_FEES);
        const { data: sedes } = await supabase
            .from('sedes')
            .select('id')
            .eq('academia_id', academiaId)
            .order('id', { ascending: true })
            .limit(1);
        const primarySedeId = sedes?.[0]?.id || null;
        const fees = await loadFeesForSede(academiaId, primarySedeId);
        sendPublicJson(req, res, fees);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/global-notice', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return res.json(null);
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.json(null);

        const { data: supaNotice } = await supabase
            .from('news')
            .select('id, body')
            .eq('title', 'SYSTEM_GLOBAL_NOTICE')
            .eq('academia_id', academiaId)
            .eq('sede_id', sedeId)
            .maybeSingle();

        if (!supaNotice?.body) return res.json(null);
        const parsed = JSON.parse(supaNotice.body);
        if (!parsed?.subject) return res.json(null);

        if (parsed.subject.includes('Cumpleaños') && parsed.date) {
            const noticeDate = new Date(parsed.date);
            const nowChile = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Santiago' }));
            const noticeDateChile = new Date(noticeDate.toLocaleString('en-US', { timeZone: 'America/Santiago' }));
            if (nowChile.getFullYear() !== noticeDateChile.getFullYear() ||
                nowChile.getMonth() !== noticeDateChile.getMonth() ||
                nowChile.getDate() !== noticeDateChile.getDate()) {
                await supabase.from('news').delete().eq('id', supaNotice.id);
                return res.json(null);
            }
        }
        return res.json({
            subject: parsed.subject,
            message: parsed.message,
            audience: parsed.audience || { kind: 'all', value: '' },
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================
// AUTO-SYNC: Transferencias MP
// ============================
// Función auxiliar para sincronizar transferencias de una sede específica
async function syncTransferPaymentsForSede(sedeId) {
    try {
        const { data: sedeMeta } = await supabase.from('sedes').select('id, academia_id').eq('id', Number(sedeId)).maybeSingle();
        const academiaId = Number(sedeMeta?.academia_id || 0);
        if (!academiaId) return { synced: 0, details: [] };

        // Traer alumnos de esta sede (aislados por academia_id y sede_id)
        const { data: students, error: studErr } = await supabase
            .from('students')
            .select(STUDENT_LIST_COLS)
            .eq('academia_id', academiaId)
            .eq('sede_id', Number(sedeId));
        if (studErr) throw studErr;

        if (!students || students.length === 0) return { synced: 0, details: [] };

        // Get MP payments
        const mpClient = await getMPClientForSede(sedeId, academiaId);
        if (!mpClient) {
            console.log(`[SYNC-SEDE-${sedeId}] Saltando sincronización: Mercado Pago no configurado para esta sede.`);
            return { synced: 0, details: [] };
        }
        const mpPayment = new Payment(mpClient);
        const since = new Date();
        since.setDate(since.getDate() - 35);

        const result = await mpPayment.search({
            options: {
                status: 'approved',
                range: 'date_created',
                begin_date: since.toISOString(),
                end_date: new Date().toISOString(),
                limit: 500,
                sort: 'date_created',
                criteria: 'desc'
            }
        });

        const payments = (result.results || []).filter(p =>
            p.status === 'approved' &&
            (p.operation_type === 'money_transfer' || p.operation_type === 'regular_payment')
        );

        let synced = 0;
        let details = [];
        const studentMap = new Map(students.map((s) => [String(s.id), s]));

        for (const payment of payments) {
            const metaAcademy = Number(payment.metadata?.academia_id || 0);
            if (metaAcademy && metaAcademy !== academiaId) continue;
            const extRef = String(payment.external_reference || '').trim();
            if (extRef.startsWith('event:') || payment.metadata?.type === 'event') continue;

            const payerEmail = payment.payer?.email?.toLowerCase() || '';
            const payDate = toChileDateString(payment.date_approved || payment.date_created);
            const amount = Number(payment.transaction_amount || 0);
            const isTransfer = payment.operation_type === 'money_transfer';

            const currentList = Array.from(studentMap.values());
            const { students: matchedStudents, acSlug } = await findStudentsForMpPayment({
                externalRef: extRef,
                payerEmail,
                description: payment.description,
                academiaId,
                sedeId: Number(sedeId),
                preloadedStudents: currentList,
            });

            if (matchedStudents.length === 0) continue;

            const perStudentAmount = matchedStudents.length > 1 ? Math.round(amount / matchedStudents.length) : amount;
            const payMethod = isTransfer
                ? 'Transferencia MP'
                : (matchedStudents.length > 1 ? 'Mercado Pago (Familiar)' : 'Mercado Pago');
            const paidMonths = matchedStudents.length > 1
                ? 1
                : Math.max(1, Math.min(12, parseInt(payment.metadata?.months || '1', 10) || 1));

            for (const student of matchedStudents) {
                const latestLocal = studentMap.get(String(student.id)) || student;
                const txId = String(payment.id);
                const applied = await applyConfirmedMpPaymentToStudent({
                    student: latestLocal,
                    academiaId,
                    acSlug,
                    payDate,
                    amount: perStudentAmount,
                    method: payMethod,
                    txId,
                    months: paidMonths,
                });

                if (applied.updated && applied.student) {
                    studentMap.set(String(student.id), applied.student);
                    if (applied.addedTx) {
                        synced++;
                        details.push({ name: student.name, amount: perStudentAmount, type: isTransfer ? 'transfer' : 'checkout', txId });
                        console.log(`[SYNC-SEDE-${sedeId}] ✅ ${student.name} (${student.id}) - $${perStudentAmount} (${isTransfer ? 'Transferencia' : 'Checkout'}) - TX: ${txId}`);
                    }
                }
            }
        }
        return { synced, details };
    } catch (e) {
        console.error(`[SYNC-SEDE-${sedeId} ERROR]`, e.message);
        return { synced: 0, error: e.message };
    }
}

async function syncTransferPayments() {
    console.log('[SYNC] Iniciando sincronización de transferencias MP...');
    try {
        // Obtener todas las sedes
        const { data: sedes, error: sedesErr } = await supabase.from('sedes').select('id, name');
        if (sedesErr) {
            console.error('[SYNC] No se pudieron obtener las sedes. Fallback a sede 1.');
        }

        const activeSedes = sedes && sedes.length > 0 ? sedes : [{ id: 1, name: 'Sede Centro' }];
        let totalSynced = 0;
        let allDetails = [];

        for (const sede of activeSedes) {
            console.log(`[SYNC] Procesando sede: ${sede.name} (ID: ${sede.id})`);
            const result = await syncTransferPaymentsForSede(sede.id);
            totalSynced += result.synced || 0;
            if (result.details) allDetails = allDetails.concat(result.details);
        }

        console.log(`[SYNC] Completado global: ${totalSynced} pagos sincronizados`);
        return { synced: totalSynced, details: allDetails };
    } catch (e) {
        console.error('[SYNC GLOBAL ERROR]', e.message);
        return { synced: 0, error: e.message };
    }
}

// Transfer intent: student declares they have made a transfer
const transferIntentsFile = path.join(dbPath, 'transfer_intents.json');
app.post('/api/transfer-intent', async (req, res) => {
    try {
        const { studentIds, reference, amount, date } = req.body;
        const intents = readData(transferIntentsFile) || [];
        intents.push({
            studentIds,
            reference,
            amount,
            date: date || new Date().toISOString(),
            matched: false
        });
        writeData(transferIntentsFile, intents);
        console.log(`[TRANSFER-INTENT] Registered: ${reference} for students ${studentIds.join(',')} - $${amount}`);
        res.json({ success: true, message: 'Intent registrado correctamente' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ======================================
// REPAIR: Inconsistent Student Profiles
// ======================================
async function repairInconsistentProfiles() {
    console.log('[REPAIR] Iniciando escaneo de perfiles inconsistentes...');
    try {
        const [{ data: students, error }, { data: academies }] = await Promise.all([
            supabase.from('students').select('id, academia_id, name, ispaid, plan, lastpaymentdate, lastpaymentmonth, history'),
            supabase.from('academias').select('id, slug'),
        ]);
        if (error) throw error;

        const slugById = new Map((academies || []).map((a) => [Number(a.id), String(a.slug || '').toLowerCase()]));
        let repairedCount = 0;

        for (const student of (students || [])) {
            const latestDate = latestCompletedPaymentDate(student.history);
            if (!latestDate) continue;

            const acSlug = slugById.get(Number(student.academia_id)) || '';
            const stillValid = isPaymentDateStillValid(latestDate, acSlug, student.plan);
            const prevDate = typeof student.lastpaymentdate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(student.lastpaymentdate)
                ? student.lastpaymentdate.slice(0, 10)
                : null;

            const needsDateHeal = !prevDate || latestDate > prevDate;
            const needsPaidHeal = stillValid && student.ispaid === false;

            if (needsPaidHeal || (student.ispaid === true && needsDateHeal)) {
                console.log(`[REPAIR] 🔧 Reparando perfil de ${student.name} (ID: ${student.id}) - Último pago en historial: ${latestDate} (ispaid=${student.ispaid}, lastpaymentdate=${student.lastpaymentdate || 'null'}).`);
                const bestDate = (!prevDate || latestDate >= prevDate) ? latestDate : prevDate;
                const nextMonth = bestDate.slice(0, 7);
                const bestMonth = (!student.lastpaymentmonth || nextMonth >= student.lastpaymentmonth) ? nextMonth : student.lastpaymentmonth;

                const { error: updErr } = await supabase.from('students').update({
                    ...(needsPaidHeal ? { ispaid: true } : {}),
                    lastpaymentdate: bestDate,
                    lastpaymentmonth: bestMonth
                }).eq('id', student.id);

                if (!updErr) repairedCount++;
            }
        }

        if (repairedCount > 0) {
            console.log(`[REPAIR] Sincronización finalizada. Se repararon ${repairedCount} perfiles.`);
        }
        return repairedCount;
    } catch (e) {
        console.error('[REPAIR ERROR]', e.message);
        return 0;
    }
}

// ======================================
// KODOMO SENSEI: Cupos por Grupo (Opción A: descuenta al pagar) + Vigencia por Plan
// ======================================
function isKodomoAcademySlug(slug) {
    return String(slug || '').toLowerCase().includes('kodomo');
}

function isCohortPlan(plan) {
    const p = String(plan || '').trim().toLowerCase();
    if (!p) return true;
    return !(p === '1' || p.includes('individual') || p.includes('suelta'));
}

function computeAgeYearsFromIso(iso) {
    if (!iso) return null;
    const parts = String(iso).trim().slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    const now = new Date();
    let age = now.getFullYear() - parts[0];
    const md = (now.getMonth() + 1) - parts[1];
    if (md < 0 || (md === 0 && now.getDate() < parts[2])) age -= 1;
    return age;
}

function resolveKodomoGroup(studentLike) {
    if (!studentLike) return null;
    const disc = String(studentLike?.ficha?.discipline || studentLike?.discipline || '').toLowerCase();
    if (/grupo\s*a|iniciaci|5\s*[–-]\s*8/.test(disc)) return 'A';
    if (/grupo\s*b|desarrollo|9\s*[–-]\s*11/.test(disc)) return 'B';
    const age = computeAgeYearsFromIso(studentLike?.birthdate || studentLike?.birthDate);
    if (age !== null && age >= 5 && age <= 8) return 'A';
    if (age !== null && age >= 9 && age <= 11) return 'B';
    return null;
}

function addMonthsToYearMonth(isoDate, deltaMonths) {
    const clean = String(isoDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const [y, m] = clean.split('-').map(Number);
    if (!y || !m) return clean.slice(0, 7);
    const d = new Date(Date.UTC(y, (m - 1) + deltaMonths, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function computePaidMonthForPlan(payDateIso, plan) {
    const p = String(plan || '').trim().toLowerCase();
    if (p === 'verano') {
        // Pack 2 meses / 16 clases: cubre mes actual + siguiente mes
        return addMonthsToYearMonth(payDateIso, 1);
    }
    return String(payDateIso || new Date().toISOString().slice(0, 10)).slice(0, 7);
}

async function computeKodomoGroupQuotas(academiaId) {
    const [{ data: slotRows }, { data: stRows }] = await Promise.all([
        supabase
            .from('class_slots')
            .select('id, name, day, capacity')
            .eq('academia_id', Number(academiaId))
            .order('sort_order', { ascending: true }),
        supabase
            .from('students')
            .select('id, name, ispaid, plan, birthdate, ficha, history')
            .eq('academia_id', Number(academiaId)),
    ]);

    const groups = {
        A: { code: 'A', name: 'Grupo A · Iniciación', ages: '5 a 8 años', capacity: 12, used: 0, available: 12, full: false, preRegistered: 0, slotIds: [] },
        B: { code: 'B', name: 'Grupo B · Desarrollo', ages: '9 a 11 años', capacity: 12, used: 0, available: 12, full: false, preRegistered: 0, slotIds: [] },
    };

    for (const sl of (slotRows || [])) {
        const nm = String(sl.name || '').toLowerCase();
        const cap = Number(sl.capacity) > 0 ? Number(sl.capacity) : 12;
        if (/grupo\s*a|iniciaci/.test(nm)) {
            groups.A.slotIds.push(String(sl.id));
            groups.A.capacity = cap;
        } else if (/grupo\s*b|desarrollo/.test(nm)) {
            groups.B.slotIds.push(String(sl.id));
            groups.B.capacity = cap;
        }
    }

    for (const s of (stRows || [])) {
        if (!isCohortPlan(s.plan)) continue;
        const ficha = pickFicha(s);
        const grp = resolveKodomoGroup({ ...s, ficha });
        if (!grp || !groups[grp]) continue;
        if (s.ispaid === true) {
            groups[grp].used += 1;
        } else {
            groups[grp].preRegistered += 1;
        }
    }

    for (const key of ['A', 'B']) {
        groups[key].available = Math.max(0, groups[key].capacity - groups[key].used);
        groups[key].full = groups[key].used >= groups[key].capacity;
    }

    return groups;
}

async function buildKodomoPaidFields(academiaId, studentRow, payDateIso) {
    const { data: ac } = await supabase
        .from('academias')
        .select('slug')
        .eq('id', Number(academiaId))
        .maybeSingle();
    const isKodomo = isKodomoAcademySlug(ac?.slug);
    const lastpaymentmonth = isKodomo
        ? computePaidMonthForPlan(payDateIso, studentRow?.plan)
        : String(payDateIso || new Date().toISOString().slice(0, 10)).slice(0, 7);

    if (!isKodomo || !isCohortPlan(studentRow?.plan)) {
        return { lastpaymentmonth };
    }

    const ficha = pickFicha(studentRow || {});
    const grp = resolveKodomoGroup({ ...studentRow, ficha });
    if (!grp) return { lastpaymentmonth };

    const quotas = await computeKodomoGroupQuotas(academiaId);
    const slotIds = quotas[grp]?.slotIds || [];
    if (!slotIds.length) return { lastpaymentmonth };

    const existing = Array.isArray(studentRow?.scheduledclasses)
        ? studentRow.scheduledclasses.map(String)
        : [];
    const merged = Array.from(new Set([...existing, ...slotIds]));
    return { lastpaymentmonth, scheduledclasses: merged };
}

// ======================================
// EXPIRATION: Check 28 / 30 / 60 Days Rule
// ======================================
async function expireOldPayments() {
    console.log('[EXPIRATION] Verificando vencimientos de mensualidades y ciclos...');
    try {
        const [{ data: students, error }, { data: academies }] = await Promise.all([
            supabase.from('students').select('id, academia_id, ispaid, plan, monthlyfee, lastpaymentdate, lastpaymentmonth, history, name, ficha').eq('ispaid', true),
            supabase.from('academias').select('id, slug'),
        ]);
        if (error) throw error;

        const slugById = new Map((academies || []).map((a) => [Number(a.id), String(a.slug || '').toLowerCase()]));
        const nowChile = DateTime.now().setZone('America/Santiago').startOf('day');
        const currentMonth = nowChile.toFormat('yyyy-MM');
        let expiredCount = 0;

        for (const s of (students || [])) {
            if (s.ispaid !== true) continue;
            // Nunca expirar alumnos becados / profesores / exentos (mensualidad $0 o Desc. 100%)
            if (Number(s.monthlyfee) === 0 || /desc\.\s*100%/i.test(String(s.plan || ''))) {
                continue;
            }
            const acSlug = slugById.get(Number(s.academia_id)) || '';
            const isKodomo = isKodomoAcademySlug(acSlug);

            // Auto-sanar lastpaymentdate si history tiene un pago completado más reciente (evita falsas expiraciones)
            const histLatest = latestCompletedPaymentDate(s.history);
            const rawLast = typeof s.lastpaymentdate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s.lastpaymentdate)
                ? s.lastpaymentdate.slice(0, 10)
                : null;
            const effectiveDate = (!rawLast || (histLatest && histLatest > rawLast)) ? histLatest : rawLast;

            if (!effectiveDate) continue;

            if (histLatest && (!rawLast || histLatest > rawLast)) {
                const nextMonth = effectiveDate.slice(0, 7);
                const bestMonth = (!s.lastpaymentmonth || nextMonth >= s.lastpaymentmonth) ? nextMonth : s.lastpaymentmonth;
                await supabase.from('students').update({ lastpaymentdate: effectiveDate, lastpaymentmonth: bestMonth }).eq('id', s.id);
            }

            // Si el alumno tiene una fecha de vigencia exacta (ej. Promo 3x2 o migración CrossHero), respetarla primero
            const rawValidUntil = s.ficha && typeof s.ficha === 'object' && typeof s.ficha.validUntil === 'string'
                ? s.ficha.validUntil.slice(0, 10)
                : null;
            if (rawValidUntil && /^\d{4}-\d{2}-\d{2}$/.test(rawValidUntil)) {
                const untilDt = DateTime.fromISO(rawValidUntil, { zone: 'America/Santiago' }).startOf('day');
                if (untilDt.isValid) {
                    if (nowChile > untilDt) {
                        console.log(`[EXPIRATION] 🔴 Expirando vigencia exacta de ${s.name} (ID: ${s.id}, hasta ${rawValidUntil}).`);
                        const expPatch = isKodomo ? { ispaid: false, scheduledclasses: [] } : { ispaid: false };
                        await supabase.from('students').update(expPatch).eq('id', s.id);
                        expiredCount++;
                    }
                    continue;
                }
            }

            // Si el alumno tiene pagos adelantados (lastpaymentmonth > mes actual) y NO es Kodomo, NO expirar
            if (!isKodomo && s.lastpaymentmonth && s.lastpaymentmonth > currentMonth) {
                console.log(`[EXPIRATION] ✅ ${s.name} — Pago adelantado hasta ${s.lastpaymentmonth}. No se expira.`);
                continue;
            }

            // Vigencia según plan:
            // - Escuela de Verano ($60.000 · 2 meses / 16 clases): 60 días
            // - Clase individual ($7.000) en Kodomo: 7 días
            // - Mensualidad Kodomo ($35.000): 30 días desde el primer pago
            // - Resto de academias: regla estándar de 28 días
            const validDays = validDaysForStudent(acSlug, s.plan);
            const payDt = DateTime.fromISO(effectiveDate, { zone: 'America/Santiago' }).startOf('day');
            if (payDt.isValid && nowChile > payDt.plus({ days: validDays })) {
                console.log(`[EXPIRATION] 🔴 Expirando pago de ${s.name} (ID: ${s.id}, plan: ${s.plan || '-'}, ${validDays}d). Último pago: ${effectiveDate}`);
                const expPatch = isKodomo ? { ispaid: false, scheduledclasses: [] } : { ispaid: false };
                await supabase.from('students').update(expPatch).eq('id', s.id);
                expiredCount++;
            }
        }
        if (expiredCount > 0) {
            console.log(`[EXPIRATION] Verificación completada. Se expiraron ${expiredCount} pagos.`);
        }
    } catch (e) {
        console.error('[EXPIRATION ERROR]', e.message);
    }
}


// API endpoint for manual repair trigger
app.post('/api/admin/repair-profiles', async (req, res) => {
    try {
        const repaired = await repairInconsistentProfiles();
        res.json({ success: true, repaired });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// API endpoint for manual sync trigger
app.post('/api/admin/sync-transfers', async (req, res) => {
    try {
        const result = await syncTransferPayments();
        res.json({ success: true, ...result });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// CRON diario (no cada 10 min: eso leía alumnos todo el día y infló el egress Free)
cron.schedule('0 9 * * *', async () => {
    console.log('[CRON] Iniciando verificación diaria (09:00 Chile)...');
    
    await repairInconsistentProfiles();
    await expireOldPayments();
    await syncTransferPayments();

    // 3. Birthdays
    try {
        const { data: students, error } = await supabase.from('students').select('id, name, birthdate, sede_id, academia_id');
        if (error) throw error;

        const chileTime = DateTime.now().setZone('America/Santiago');
        const mm = String(chileTime.month).padStart(2, '0');
        const dd = String(chileTime.day).padStart(2, '0');
        const searchDate = `-${mm}-${dd}`;

        const [{ data: sedes }, { data: academies }] = await Promise.all([
            supabase.from('sedes').select('id, academia_id'),
            supabase.from('academias').select('id, slug'),
        ]);
        const sedeList = sedes && sedes.length ? sedes : [];
        const slugByAcademy = new Map((academies || []).map((a) => [Number(a.id), String(a.slug || '').toLowerCase()]));

        for (const sede of sedeList) {
            const sId = sede.id;
            const sedeStudents = students.filter(s => s.sede_id === sId);
            const birthdayStudents = sedeStudents.filter(s => s.birthdate && s.birthdate.includes(searchDate));
            const noticeId = 999900 + sId;

            if (birthdayStudents.length > 0) {
                const names = birthdayStudents.map(s => s.name.split(' ')[0]).join(', ');
                const subject = '🎂 ¡Felices Cumpleaños de Hoy!';
                const acSlug = slugByAcademy.get(Number(sede.academia_id)) || '';
                const placeLabel = (acSlug === 'escueladeboxeolaserena' || acSlug === 'boxingclubnavarrete')
                    ? 'entrenando'
                    : 'en el Dojo';
                const message = `Hoy saludamos especialmente a **${names}** en su día. ¡Que tengas un excelente cumpleaños y nos vemos pronto ${placeLabel}! `;
                
                await supabase.from('news').upsert({
                    id: noticeId,
                    title: subject,
                    body: message,
                    date: chileTime.toISO(),
                    sede_id: sId,
                    academia_id: sede.academia_id
                });
                console.log(`[CRON] Sede ${sId} - Aviso de cumpleaños publicado: ${names}`);
            } else {
                const { data: currentNotice } = await supabase.from('news').select('id, title').eq('id', noticeId).eq('academia_id', sede.academia_id).maybeSingle();
                if (currentNotice && currentNotice.title.includes('Cumpleaños')) {
                    await supabase.from('news').delete().eq('id', noticeId).eq('academia_id', sede.academia_id);
                }
            }
        }
    } catch (e) {
        console.error('[CRON ERROR] Error en la tarea programada:', e.message);
    }
}, {
    scheduled: true,
    timezone: "America/Santiago"
});

// --- FEES & AUTOMATION PERSISTENCE (Using reserved news IDs) ---
const DEFAULT_FEES = {
    adults: { '1': 20000, '1x': 20000, '2': 25000, '3': 35000, '4': 40000, 'Ilimitado': 45000 },
    kids: { '1': 18000, '1x': 18000, '2': 25000, '3': 35000, '4': 40000, 'Ilimitado': 45000 }
};

async function loadFeesForSede(academiaId, sedeId) {
    if (!academiaId || !sedeId) return DEFAULT_FEES;
    const { data, error } = await supabase
        .from('news')
        .select('body')
        .eq('title', 'SYSTEM_FEES')
        .eq('academia_id', academiaId)
        .eq('sede_id', sedeId)
        .maybeSingle();
    if (!error && data && data.body) {
        try {
            const stored = JSON.parse(data.body);
            return {
                adults: { ...DEFAULT_FEES.adults, ...stored.adults },
                kids: { ...DEFAULT_FEES.kids, ...stored.kids },
            };
        } catch { /* fallback */ }
    }
    return DEFAULT_FEES;
}

app.get('/api/fees', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        res.json(await loadFeesForSede(academiaId, sedeId));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

function isInviteOnlySignupAcademy(slug) {
    const s = String(slug || '').trim().toLowerCase();
    return s === 'escueladeboxeolaserena';
}

function normalizePromoCode(raw) {
    return String(raw || '')
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9_-]+/g, '')
        .slice(0, 32);
}

function computePromoValidUntil(payDateIso, benefitMonths) {
    const months = Math.max(1, Number(benefitMonths) || 1);
    const base = DateTime.fromISO(String(payDateIso || '').slice(0, 10), { zone: 'America/Santiago' });
    const dt = base.isValid ? base : DateTime.now().setZone('America/Santiago');
    return dt.plus({ months }).toISODate();
}

function computePromoPricing(promo, regularMonthlyFee) {
    const baseFee = Math.max(0, Math.round(Number(regularMonthlyFee) || 0));
    if (promo?.promo_type === 'multimonth') {
        const payMonths = Math.max(1, Number(promo.pay_months) || 2);
        const benefitMonths = Math.max(payMonths, Number(promo.benefit_months) || 3);
        const hasFixed = promo.fixed_total_price !== null && promo.fixed_total_price !== undefined && Number(promo.fixed_total_price) > 0;
        const totalCharge = hasFixed ? Math.round(Number(promo.fixed_total_price)) : Math.round(baseFee * payMonths);
        const regularTotal = Math.round(baseFee * benefitMonths);
        const savings = Math.max(0, regularTotal - totalCharge);
        const effectiveMonthly = Math.round(totalCharge / benefitMonths);
        return {
            kind: 'multimonth',
            payMonths,
            benefitMonths,
            regularMonthlyFee: baseFee,
            totalCharge,
            regularTotal,
            savings,
            effectiveMonthly,
        };
    }
    const mode = promo?.discount_mode === 'fixed' ? 'fixed' : 'percent';
    const rawVal = Math.max(0, Number(promo?.discount_value) || 0);
    const value = mode === 'percent' ? Math.min(100, rawVal) : rawVal;
    const discountedMonthly = mode === 'fixed'
        ? Math.max(0, Math.round(baseFee - value))
        : Math.max(0, Math.round(baseFee * (1 - value / 100)));
    const savings = Math.max(0, baseFee - discountedMonthly);
    return {
        kind: 'discount',
        discountMode: mode,
        discountValue: value,
        regularMonthlyFee: baseFee,
        discountedMonthly,
        savings,
        durationMonths: promo?.duration_months ? Number(promo.duration_months) : null,
    };
}

async function lookupPromotionByCode(rawCode, academiaId) {
    const code = normalizePromoCode(rawCode);
    if (!code) return { valid: false, status: 'missing', row: null };
    const { data, error } = await supabase
        .from('academy_promotions')
        .select('*')
        .eq('academia_id', Number(academiaId))
        .eq('code', code)
        .maybeSingle();
    if (error || !data) return { valid: false, status: 'invalid', row: null };
    if (!data.is_active) return { valid: false, status: 'paused', row: data };
    const now = Date.now();
    if (data.starts_at && new Date(data.starts_at).getTime() > now) {
        return { valid: false, status: 'scheduled', row: data };
    }
    if (data.ends_at && new Date(data.ends_at).getTime() < now) {
        return { valid: false, status: 'expired', row: data };
    }
    if (data.max_uses !== null && data.max_uses !== undefined && Number(data.uses_count || 0) >= Number(data.max_uses)) {
        return { valid: false, status: 'exhausted', row: data };
    }
    return { valid: true, status: 'valid', row: data };
}

function formatPublicPromotion(check, fees) {
    const row = check?.row;
    if (!row) {
        return { valid: false, status: check?.status || 'invalid' };
    }
    const basePlanKey = row.plan_name || 'Plan Mensual Full';
    const regularMonthlyFee = Number(fees?.adults?.[basePlanKey] ?? fees?.adults?.['Ilimitado'] ?? fees?.adults?.['2'] ?? 42000);
    const pricing = computePromoPricing(row, regularMonthlyFee);
    const remainingUses = row.max_uses != null ? Math.max(0, Number(row.max_uses) - Number(row.uses_count || 0)) : null;
    return {
        valid: Boolean(check.valid),
        status: check.status,
        id: row.id,
        code: row.code,
        title: row.title,
        description: row.description || '',
        promoType: row.promo_type,
        planName: row.plan_name || '',
        payMonths: row.pay_months || null,
        benefitMonths: row.benefit_months || null,
        fixedTotalPrice: row.fixed_total_price ?? null,
        discountMode: row.discount_mode || null,
        discountValue: row.discount_value ?? null,
        durationMonths: row.duration_months || null,
        categoryLabel: row.category_label || '',
        startsAt: row.starts_at || null,
        endsAt: row.ends_at || null,
        maxUses: row.max_uses ?? null,
        usesCount: Number(row.uses_count || 0),
        remainingUses,
        pricing,
    };
}

async function lookupSignupInvite(token, academiaId) {
    const clean = String(token || '').trim();
    if (!clean) return { valid: false, status: 'missing', row: null };
    const { data, error } = await supabase
        .from('student_signup_invites')
        .select('id, token, academia_id, sede_id, invitee_name, invitee_email, invitee_phone, plan_name, billing_start_date, expires_at, used_at, used_by_student_id, revoked_at, created_at')
        .eq('token', clean)
        .eq('academia_id', Number(academiaId))
        .maybeSingle();
    if (error || !data) return { valid: false, status: 'invalid', row: null };
    if (data.revoked_at) return { valid: false, status: 'revoked', row: data };
    if (data.used_at) return { valid: false, status: 'used', row: data };
    if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
        return { valid: false, status: 'expired', row: data };
    }
    return { valid: true, status: 'valid', row: data };
}

// Datos públicos para auto-registro de alumnos (/registro)
app.get('/api/public/enrollment-info', async (req, res) => {
    try {
        const hit = await academyForLogin(supabase, req, { slug: req.query.slug });
        const academy = hit.academy;
        if (!academy || academy.status !== 'active') {
            return res.status(404).json({ error: 'No encontramos una academia activa para este dominio.' });
        }
        const { data: sedes } = await supabase
            .from('sedes')
            .select('id, name, address')
            .eq('academia_id', academy.id)
            .order('id', { ascending: true });
        const primarySedeId = sedes?.[0]?.id || null;
        const fees = await loadFeesForSede(academy.id, primarySedeId);
        const groupQuotas = isKodomoAcademySlug(academy.slug)
            ? await computeKodomoGroupQuotas(academy.id)
            : undefined;
        const inviteOnly = isInviteOnlySignupAcademy(academy.slug);
        const rawInvite = String(req.query.invite || '').trim();
        const rawPromo = String(req.query.promo || '').trim();
        let invite = undefined;
        let promotion = undefined;
        if (rawPromo) {
            const pCheck = await lookupPromotionByCode(rawPromo, academy.id);
            promotion = formatPublicPromotion(pCheck, fees);
        }
        if ((inviteOnly && !promotion?.valid) || rawInvite) {
            const check = await lookupSignupInvite(rawInvite, academy.id);
            invite = {
                valid: check.valid,
                status: check.status,
                inviteeName: check.valid ? (check.row?.invitee_name || '') : '',
                inviteeEmail: check.valid ? (check.row?.invitee_email || '') : '',
                inviteePhone: check.valid ? (check.row?.invitee_phone || '') : '',
                planName: check.valid ? (check.row?.plan_name || '') : '',
                billingStartDate: check.valid ? normalizeIsoDateOnly(check.row?.billing_start_date) : '',
                expiresAt: check.row?.expires_at || null,
            };
        }
        const payload = {
            academy: publicAcademyPayload(academy),
            sedes: sedes || [],
            fees,
            inviteOnly,
            ...(invite ? { invite } : {}),
            ...(promotion ? { promotion } : {}),
            ...(groupQuotas ? { groupQuotas } : {}),
        };
        if (inviteOnly || rawInvite || rawPromo) {
            return res.set('Cache-Control', 'no-store').json(payload);
        }
        sendPublicJson(req, res, payload);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Invitaciones individuales de registro (solo administradores de la academia)
app.get('/api/admin/signup-invites', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (req.auth?.role !== 'admin') {
            return res.status(403).json({ error: 'Solo administradores pueden gestionar invitaciones.' });
        }
        const { data, error } = await supabase
            .from('student_signup_invites')
            .select('id, token, sede_id, invitee_name, invitee_email, invitee_phone, plan_name, billing_start_date, created_by, expires_at, used_at, used_by_student_id, revoked_at, created_at')
            .eq('academia_id', academiaId)
            .order('created_at', { ascending: false })
            .limit(40);
        if (error) throw error;
        res.json({ invites: data || [] });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/signup-invites', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (req.auth?.role !== 'admin') {
            return res.status(403).json({ error: 'Solo administradores pueden crear invitaciones.' });
        }
        const b = req.body || {};
        const inviteeName = String(b.inviteeName || '').trim().slice(0, 120);
        const inviteeEmail = String(b.inviteeEmail || '').trim().toLowerCase().slice(0, 140);
        const inviteePhone = String(b.inviteePhone || '').trim().slice(0, 40);
        const planName = String(b.planName || '').trim().slice(0, 80);
        const billingStartDate = normalizeIsoDateOnly(b.billingStartDate);
        const sendEmail = b.sendEmail !== false && Boolean(inviteeEmail && inviteeEmail.includes('@'));
        const expiresDays = Math.min(30, Math.max(1, Number(b.expiresDays) || 7));
        const sedeId = await resolveSedeForAcademy(req, academiaId);

        const token = crypto.randomBytes(12).toString('hex');
        const expiresAt = new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000).toISOString();

        const { data: inserted, error } = await supabase
            .from('student_signup_invites')
            .insert({
                token,
                academia_id: academiaId,
                sede_id: sedeId || null,
                invitee_name: inviteeName || null,
                invitee_email: inviteeEmail || null,
                invitee_phone: inviteePhone || null,
                plan_name: planName || null,
                billing_start_date: billingStartDate || null,
                created_by: req.auth?.email || 'admin',
                expires_at: expiresAt,
            })
            .select('id, token, sede_id, invitee_name, invitee_email, invitee_phone, plan_name, billing_start_date, created_by, expires_at, used_at, used_by_student_id, revoked_at, created_at')
            .single();
        if (error) throw error;

        const brand = await getAcademyBrand(academiaId, req);
        const { data: acRow } = await supabase
            .from('academias')
            .select('slug, custom_domain')
            .eq('id', academiaId)
            .maybeSingle();
        const originBase = acRow?.custom_domain
            ? `https://${String(acRow.custom_domain).replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`
            : (brand.siteUrl || 'https://academias.dpsistemas.cl').replace(/\/+$/, '');
        const inviteUrl = acRow?.custom_domain
            ? `${originBase}/registro?invite=${encodeURIComponent(token)}`
            : `${originBase}/registro?slug=${encodeURIComponent(acRow?.slug || '')}&invite=${encodeURIComponent(token)}`;

        let emailSent = false;
        if (sendEmail && inviteeEmail) {
            try {
                const mailer = await getMailerForAcademy(academiaId);
                if (mailer) {
                    const { transporter, fromAddress } = mailer;
                    const greeting = inviteeName ? `¡Hola ${inviteeName}!` : '¡Hola!';
                    const html = `
                        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; background: #ffffff; padding: 2rem; border-radius: 16px; border: 1px solid #e2e8f0;">
                            <h2 style="color: ${brand.color || '#C81E2B'}; margin: 0 0 0.75rem;">${greeting}</h2>
                            <p style="font-size: 0.98rem; line-height: 1.6; color: #334155;">
                                Te invitamos a completar tu ficha oficial de alumno en <strong>${brand.name}</strong>.
                                ${planName ? `<br/>Plan asignado: <strong>${planName}</strong>.` : ''}
                            </p>
                            <a href="${inviteUrl}" style="display: inline-block; margin: 1.25rem 0; background: ${brand.color || '#C81E2B'}; color: #ffffff; padding: 0.9rem 1.5rem; border-radius: 10px; text-decoration: none; font-weight: 800;">
                                Completar mi ficha de alumno
                            </a>
                            <p style="font-size: 0.82rem; color: #64748b; line-height: 1.5;">
                                Este enlace es personal, de un solo uso y tiene vigencia de ${expiresDays} días.<br/>
                                Si el botón no funciona, copia este enlace:<br/>
                                <a href="${inviteUrl}" style="color: ${brand.color || '#C81E2B'};">${inviteUrl}</a>
                            </p>
                        </div>
                    `;
                    await transporter.sendMail({
                        from: `"${brand.name}" <${fromAddress}>`,
                        replyTo: brand.contactEmail || undefined,
                        to: inviteeEmail,
                        subject: `Invitación de registro · ${brand.name}`,
                        html,
                    });
                    emailSent = true;
                }
            } catch (mailErr) {
                console.error('❌ Signup invite mail error:', mailErr.message);
            }
        }

        res.status(201).json({
            invite: inserted,
            inviteUrl,
            emailSent,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.delete('/api/admin/signup-invites/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (req.auth?.role !== 'admin') {
            return res.status(403).json({ error: 'Solo administradores pueden revocar invitaciones.' });
        }
        const idNum = Number(req.params.id);
        if (!Number.isFinite(idNum)) {
            return res.status(400).json({ error: 'ID de invitación inválido.' });
        }
        const { error } = await supabase
            .from('student_signup_invites')
            .update({ revoked_at: new Date().toISOString() })
            .eq('id', idNum)
            .eq('academia_id', academiaId)
            .is('used_at', null);
        if (error) throw error;
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ======================================
// MÓDULO DE PROMOCIONES Y CONVENIOS (Multi-tenant)
// ======================================

function isAdminRole(role) {
    return ['admin', 'admin_sede', 'superadmin'].includes(String(role || '').toLowerCase());
}

app.get('/api/admin/promotions', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isAdminRole(req.auth?.role)) {
            return res.status(403).json({ error: 'Solo administradores pueden gestionar promociones.' });
        }
        const [{ data: promos, error: pErr }, { data: redemptions, error: rErr }] = await Promise.all([
            supabase
                .from('academy_promotions')
                .select('*')
                .eq('academia_id', academiaId)
                .order('created_at', { ascending: false }),
            supabase
                .from('promotion_redemptions')
                .select('*')
                .eq('academia_id', academiaId)
                .order('created_at', { ascending: false })
                .limit(250),
        ]);
        if (pErr) throw pErr;
        if (rErr) throw rErr;

        const redByPromo = new Map();
        for (const r of redemptions || []) {
            const k = Number(r.promotion_id);
            if (!redByPromo.has(k)) redByPromo.set(k, []);
            redByPromo.get(k).push(r);
        }

        const enriched = (promos || []).map((p) => {
            const list = redByPromo.get(Number(p.id)) || [];
            const paidList = list.filter((x) => x.status === 'paid');
            const totalRevenue = paidList.reduce((acc, x) => acc + (Number(x.promo_price) || 0), 0);
            return {
                ...p,
                redemptions: list.slice(0, 40),
                stats: {
                    totalRedemptions: Math.max(Number(p.uses_count || 0), list.length),
                    paidCount: paidList.length,
                    registeredCount: list.filter((x) => x.status === 'registered').length,
                    totalRevenue,
                },
            };
        });

        res.json({ promotions: enriched });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/promotions', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isAdminRole(req.auth?.role)) {
            return res.status(403).json({ error: 'Solo administradores pueden crear promociones.' });
        }
        const b = req.body || {};
        const title = String(b.title || '').trim().slice(0, 120);
        const promoType = b.promo_type === 'multimonth' ? 'multimonth' : 'discount';
        const rawCode = normalizePromoCode(b.code || title);
        const code = rawCode || `PROMO${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

        if (!title) return res.status(400).json({ error: 'Ingresa un nombre para la promoción o convenio.' });

        const sedeId = await resolveSedeForAcademy(req, academiaId);
        const payload = {
            academia_id: academiaId,
            sede_id: sedeId || null,
            code,
            title,
            description: String(b.description || '').trim().slice(0, 400) || null,
            promo_type: promoType,
            plan_name: String(b.plan_name || '').trim().slice(0, 80) || null,
            pay_months: promoType === 'multimonth' ? Math.max(1, Number(b.pay_months) || 2) : null,
            benefit_months: promoType === 'multimonth' ? Math.max(1, Number(b.benefit_months) || 3) : null,
            fixed_total_price: promoType === 'multimonth' && b.fixed_total_price !== '' && b.fixed_total_price != null && Number(b.fixed_total_price) > 0
                ? Math.round(Number(b.fixed_total_price))
                : null,
            discount_mode: promoType === 'discount' ? (b.discount_mode === 'fixed' ? 'fixed' : 'percent') : null,
            discount_value: promoType === 'discount' ? Math.max(0, Math.round(Number(b.discount_value) || 0)) : null,
            duration_months: promoType === 'discount' && b.duration_months !== '' && b.duration_months != null && Number(b.duration_months) > 0
                ? Math.max(1, Math.round(Number(b.duration_months)))
                : null,
            category_label: String(b.category_label || '').trim().slice(0, 80) || (promoType === 'discount' ? title : null),
            starts_at: b.starts_at ? new Date(b.starts_at).toISOString() : null,
            ends_at: b.ends_at ? new Date(b.ends_at).toISOString() : null,
            max_uses: b.max_uses !== '' && b.max_uses != null && Number(b.max_uses) > 0 ? Math.round(Number(b.max_uses)) : null,
            is_active: b.is_active !== false,
            created_by: req.auth?.email || 'admin',
            updated_at: new Date().toISOString(),
        };

        if (promoType === 'multimonth' && payload.benefit_months < payload.pay_months) {
            return res.status(400).json({ error: 'Los meses que entrena deben ser iguales o mayores a los meses que paga.' });
        }
        if (promoType === 'discount' && payload.discount_mode === 'percent' && payload.discount_value > 100) {
            return res.status(400).json({ error: 'El porcentaje de descuento no puede superar 100%.' });
        }

        const { data: inserted, error } = await supabase
            .from('academy_promotions')
            .insert(payload)
            .select('*')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ error: `Ya existe una promoción con el código "${code}". Elige otro código.` });
            }
            throw error;
        }

        // Si es convenio con categoría nueva, añadirla automáticamente a las categorías de descuento de la sede
        if (promoType === 'discount' && payload.category_label && sedeId) {
            try {
                const { data: catRow } = await supabase
                    .from('news')
                    .select('body')
                    .eq('title', 'SYSTEM_DISCOUNT_CATEGORIES')
                    .eq('academia_id', academiaId)
                    .eq('sede_id', sedeId)
                    .maybeSingle();
                const currentCats = catRow?.body ? JSON.parse(catRow.body) : ['Convenio Bomberos', 'Profesor', 'Becados'];
                if (Array.isArray(currentCats) && !currentCats.includes(payload.category_label)) {
                    await saveSystemNews('SYSTEM_DISCOUNT_CATEGORIES', academiaId, sedeId, [...currentCats, payload.category_label]);
                }
            } catch { /* noop */ }
        }

        res.status(201).json({
            promotion: {
                ...inserted,
                redemptions: [],
                stats: { totalRedemptions: 0, paidCount: 0, registeredCount: 0, totalRevenue: 0 },
            },
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/admin/promotions/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isAdminRole(req.auth?.role)) {
            return res.status(403).json({ error: 'Solo administradores pueden editar promociones.' });
        }
        const idNum = Number(req.params.id);
        if (!Number.isFinite(idNum)) return res.status(400).json({ error: 'ID inválido.' });

        const { data: existing } = await supabase
            .from('academy_promotions')
            .select('*')
            .eq('id', idNum)
            .eq('academia_id', academiaId)
            .maybeSingle();
        if (!existing) return res.status(404).json({ error: 'Promoción no encontrada.' });

        const b = req.body || {};
        const patch = { updated_at: new Date().toISOString() };
        if (b.title !== undefined) patch.title = String(b.title || '').trim().slice(0, 120) || existing.title;
        if (b.code !== undefined) {
            const norm = normalizePromoCode(b.code);
            if (!norm) return res.status(400).json({ error: 'El código de promoción no puede estar vacío.' });
            patch.code = norm;
        }
        if (b.description !== undefined) patch.description = String(b.description || '').trim().slice(0, 400) || null;
        if (b.promo_type !== undefined) patch.promo_type = b.promo_type === 'multimonth' ? 'multimonth' : 'discount';
        const effectiveType = patch.promo_type || existing.promo_type;
        if (b.plan_name !== undefined) patch.plan_name = String(b.plan_name || '').trim().slice(0, 80) || null;
        if (b.pay_months !== undefined) patch.pay_months = effectiveType === 'multimonth' ? Math.max(1, Number(b.pay_months) || 2) : null;
        if (b.benefit_months !== undefined) patch.benefit_months = effectiveType === 'multimonth' ? Math.max(1, Number(b.benefit_months) || 3) : null;
        if (b.fixed_total_price !== undefined) {
            patch.fixed_total_price = effectiveType === 'multimonth' && b.fixed_total_price !== '' && b.fixed_total_price != null && Number(b.fixed_total_price) > 0
                ? Math.round(Number(b.fixed_total_price))
                : null;
        }
        if (b.discount_mode !== undefined) patch.discount_mode = effectiveType === 'discount' ? (b.discount_mode === 'fixed' ? 'fixed' : 'percent') : null;
        if (b.discount_value !== undefined) patch.discount_value = effectiveType === 'discount' ? Math.max(0, Math.round(Number(b.discount_value) || 0)) : null;
        if (b.duration_months !== undefined) {
            patch.duration_months = effectiveType === 'discount' && b.duration_months !== '' && b.duration_months != null && Number(b.duration_months) > 0
                ? Math.max(1, Math.round(Number(b.duration_months)))
                : null;
        }
        if (b.category_label !== undefined) patch.category_label = String(b.category_label || '').trim().slice(0, 80) || null;
        if (b.starts_at !== undefined) patch.starts_at = b.starts_at ? new Date(b.starts_at).toISOString() : null;
        if (b.ends_at !== undefined) patch.ends_at = b.ends_at ? new Date(b.ends_at).toISOString() : null;
        if (b.max_uses !== undefined) patch.max_uses = b.max_uses !== '' && b.max_uses != null && Number(b.max_uses) > 0 ? Math.round(Number(b.max_uses)) : null;
        if (b.is_active !== undefined) patch.is_active = Boolean(b.is_active);

        const { data: updated, error } = await supabase
            .from('academy_promotions')
            .update(patch)
            .eq('id', idNum)
            .eq('academia_id', academiaId)
            .select('*')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ error: `Ya existe otra promoción con el código "${patch.code}".` });
            }
            throw error;
        }
        res.json({ promotion: updated });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.delete('/api/admin/promotions/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isAdminRole(req.auth?.role)) {
            return res.status(403).json({ error: 'Solo administradores pueden eliminar promociones.' });
        }
        const idNum = Number(req.params.id);
        if (!Number.isFinite(idNum)) return res.status(400).json({ error: 'ID inválido.' });
        const { error } = await supabase
            .from('academy_promotions')
            .delete()
            .eq('id', idNum)
            .eq('academia_id', academiaId);
        if (error) throw error;
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/promotions/:id/assign-student', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isAdminRole(req.auth?.role)) {
            return res.status(403).json({ error: 'Solo administradores pueden asignar promociones.' });
        }
        const promoId = Number(req.params.id);
        const { studentId, markPaidNow = false, paymentDate, customPlan } = req.body || {};
        if (!Number.isFinite(promoId) || !studentId) {
            return res.status(400).json({ error: 'Falta seleccionar la promoción y el alumno.' });
        }

        const [{ data: promo }, { data: student }] = await Promise.all([
            supabase.from('academy_promotions').select('*').eq('id', promoId).eq('academia_id', academiaId).maybeSingle(),
            supabase.from('students').select('*').eq('id', String(studentId)).eq('academia_id', academiaId).maybeSingle(),
        ]);
        if (!promo) return res.status(404).json({ error: 'Promoción no encontrada.' });
        if (!student) return res.status(404).json({ error: 'Alumno no encontrado en esta academia.' });

        const targetSedeId = student.sede_id || (await resolveSedeForAcademy(req, academiaId));
        const fees = await loadFeesForSede(academiaId, targetSedeId);
        const planKey = String(customPlan || promo.plan_name || student.plan || 'Plan Mensual Full').trim();
        const age = student.birthdate ? ageFromBirth(student.birthdate) : null;
        const feeGroup = age !== null && age < 18 ? fees.kids : fees.adults;
        const regularMonthlyFee = Number(
            feeGroup?.[planKey]
            ?? fees.adults?.[planKey]
            ?? student.ficha?.discountBaseFee
            ?? student.monthlyfee
            ?? 42000
        );
        const pricing = computePromoPricing(promo, regularMonthlyFee);

        const baseFicha = pickFicha(student);
        let nextFicha = { ...baseFicha };
        let historyClean = stripMetaHistory(student.history);
        const existingComp = Array.isArray(student.history) ? student.history.find((h) => h && h._competition_info) : null;
        const existingProgress = pickProgress(student);

        const updatePayload = {};
        let redemptionStatus = 'registered';
        let redemptionPrice = 0;
        let redemptionValidUntil = null;
        const payDateIso = toChileDateString(paymentDate || chileDateStr());

        if (promo.promo_type === 'multimonth') {
            redemptionPrice = pricing.totalCharge;
            updatePayload.plan = planKey;
            updatePayload.monthlyfee = regularMonthlyFee;
            const promoMeta = {
                promoId: promo.id,
                code: promo.code,
                title: promo.title,
                payMonths: pricing.payMonths,
                benefitMonths: pricing.benefitMonths,
                totalCharge: pricing.totalCharge,
                regularMonthlyFee,
                regularTotal: pricing.regularTotal,
                savings: pricing.savings,
                planName: planKey,
                appliedAt: new Date().toISOString(),
            };
            if (markPaidNow) {
                redemptionStatus = 'paid';
                redemptionValidUntil = computePromoValidUntil(payDateIso, pricing.benefitMonths);
                nextFicha = {
                    ...nextFicha,
                    validUntil: redemptionValidUntil,
                    activePromo: { ...promoMeta, status: 'active', paidAt: payDateIso, validUntil: redemptionValidUntil },
                };
                delete nextFicha.pendingPromo;
                const actor = crypto.createHash('sha256').update(academiaId + ':' + String(req.auth?.email || 'admin').trim().toLowerCase()).digest('hex');
                historyClean = [
                    ...historyClean,
                    {
                        date: payDateIso,
                        amount: pricing.totalCharge,
                        status: 'Completado',
                        method: `Manual · ${promo.title}`,
                        transaction_id: `PROMO_${promo.code}_${crypto.randomUUID().slice(0, 8)}`,
                        recorded_by_admin_ref: actor,
                        recorded_at: new Date().toISOString(),
                    },
                ];
                updatePayload.ispaid = true;
                updatePayload.lastpaymentdate = payDateIso;
                updatePayload.lastpaymentmonth = redemptionValidUntil.slice(0, 7);
            } else {
                nextFicha = {
                    ...nextFicha,
                    pendingPromo: promoMeta,
                };
            }
        } else {
            redemptionStatus = student.ispaid ? 'paid' : 'registered';
            redemptionPrice = pricing.discountedMonthly;
            updatePayload.plan = planKey;
            updatePayload.monthlyfee = pricing.discountedMonthly;
            nextFicha = {
                ...nextFicha,
                discountCategory: promo.category_label || promo.title,
                discountBaseFee: regularMonthlyFee,
                ...(pricing.discountMode === 'percent' ? { discountPercent: pricing.discountValue } : { discountFixed: pricing.discountValue }),
                appliedPromo: {
                    promoId: promo.id,
                    code: promo.code,
                    title: promo.title,
                    categoryLabel: promo.category_label || promo.title,
                    discountMode: pricing.discountMode,
                    discountValue: pricing.discountValue,
                    durationMonths: pricing.durationMonths,
                    regularMonthlyFee,
                    discountedMonthly: pricing.discountedMonthly,
                    appliedAt: new Date().toISOString(),
                },
            };
        }

        const nextHistory = [...historyClean];
        if (existingComp) nextHistory.push(existingComp);
        nextHistory.push({ _ficha: true, ...nextFicha });
        if (existingProgress) nextHistory.push({ _progress: true, ...existingProgress });
        updatePayload.ficha = nextFicha;
        updatePayload.history = nextHistory;

        const { data: updatedStudent, error: upErr } = await supabase
            .from('students')
            .update(updatePayload)
            .eq('id', student.id)
            .eq('academia_id', academiaId)
            .select(STUDENT_LIST_COLS)
            .single();
        if (upErr) throw upErr;

        await Promise.all([
            supabase.from('promotion_redemptions').insert({
                promotion_id: promo.id,
                academia_id: academiaId,
                student_id: String(student.id),
                student_name: student.name,
                student_email: student.email,
                plan_name: planKey,
                regular_price: promo.promo_type === 'multimonth' ? pricing.regularTotal : regularMonthlyFee,
                promo_price: redemptionPrice,
                status: redemptionStatus,
                source: 'admin_assign',
                valid_until: redemptionValidUntil,
            }),
            supabase
                .from('academy_promotions')
                .update({ uses_count: Number(promo.uses_count || 0) + 1, updated_at: new Date().toISOString() })
                .eq('id', promo.id)
                .eq('academia_id', academiaId),
        ]);

        res.json({
            success: true,
            student: formatStudent(updatedStudent),
            validUntil: redemptionValidUntil,
            pricing,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Auto-registro público de perfil de alumno en su academia (/registro)
app.post('/api/public/students/register', async (req, res) => {
    try {
        if (rejectInlineMedia(req.body)) {
            return res.status(400).json({ error: 'No se aceptan imágenes en base64 en este formulario.' });
        }
        const hit = await academyForLogin(supabase, req, { slug: req.body?.slug });
        const academy = hit.academy;
        if (!academy || academy.status !== 'active') {
            return res.status(404).json({ error: 'Academia no disponible para registro.' });
        }
        const academiaId = Number(academy.id);
        const b = req.body || {};

        let consumedInviteId = null;
        let activePromoRow = null;
        const rawPromoCode = String(b.promoCode || '').trim();
        let promoCheck = null;
        if (rawPromoCode) {
            promoCheck = await lookupPromotionByCode(rawPromoCode, academiaId);
            if (!promoCheck.valid) {
                const pMsg = promoCheck.status === 'exhausted'
                    ? 'Esta promoción ya completó todos sus cupos disponibles.'
                    : promoCheck.status === 'expired'
                        ? 'Esta promoción ya finalizó su vigencia.'
                        : promoCheck.status === 'paused'
                            ? 'Esta promoción se encuentra pausada temporalmente.'
                            : promoCheck.status === 'scheduled'
                                ? 'Esta promoción aún no ha comenzado.'
                                : 'El enlace de promoción no es válido para esta academia.';
                return res.status(403).json({ error: pMsg });
            }
            activePromoRow = promoCheck.row;
        }

        let inviteBillingStartDate = '';
        if (isInviteOnlySignupAcademy(academy.slug) || String(b.inviteToken || '').trim()) {
            const inviteCheck = await lookupSignupInvite(b.inviteToken, academiaId);
            if (isInviteOnlySignupAcademy(academy.slug) && !inviteCheck.valid && !activePromoRow) {
                const msg = inviteCheck.status === 'used'
                    ? 'Esta invitación ya fue utilizada. Si ya creaste tu perfil, ingresa al portal.'
                    : inviteCheck.status === 'expired'
                        ? 'Esta invitación expiró. Solicita una nueva invitación a la entrenadora.'
                        : 'El registro en esta academia requiere una invitación individual o un enlace de promoción vigente.';
                return res.status(403).json({ error: msg });
            }
            if (inviteCheck.valid && inviteCheck.row?.id) {
                consumedInviteId = inviteCheck.row.id;
                inviteBillingStartDate = normalizeIsoDateOnly(inviteCheck.row.billing_start_date);
            }
        }

        const name = String(b.name || '').trim().slice(0, 120);
        const email = String(b.email || '').trim().toLowerCase().slice(0, 140);
        const phone = String(b.phone || '').trim().slice(0, 40);
        const birthDate = String(b.birthDate || '').trim().slice(0, 20);
        const rawPassword = String(b.password || '').trim();
        const password = rawPassword || Math.random().toString(36).slice(-6).toUpperCase();

        if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
            return res.status(400).json({ error: 'Ingresa tu nombre completo y un correo válido (ej: nombre@gmail.com).' });
        }
        if (rawPassword && rawPassword.length < 4) {
            return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });
        }
        if (!phone) {
            return res.status(400).json({ error: 'Teléfono o WhatsApp es obligatorio.' });
        }
        if (!birthDate) {
            return res.status(400).json({ error: 'Fecha de nacimiento es obligatoria.' });
        }
        if (b.termsAccepted !== true) {
            return res.status(400).json({ error: 'Debes aceptar la liberación de responsabilidad para crear tu perfil.' });
        }

        const age = ageFromBirth(birthDate);
        if (age !== null && age < 18 && (!String(b.tutorName || '').trim() || !String(b.tutorPhone || '').trim())) {
            return res.status(400).json({ error: 'Para menores de 18 años, nombre y teléfono del apoderado son obligatorios.' });
        }

        const { data: existingRows, error: exErr } = await supabase
            .from('students')
            .select('id, password')
            .eq('academia_id', academiaId)
            .ilike('email', email);
        if (exErr) throw exErr;

        let effectivePassword = password;
        let linkedFamily = false;
        if (existingRows && existingRows.length > 0) {
            const sameSessionFamily = Boolean(
                req.auth?.role === 'student'
                && Number(req.auth.academia_id) === academiaId
                && String(req.auth.email || '').trim().toLowerCase() === email
            );
            const matchesSiblingPassword = Boolean(
                rawPassword && existingRows.some((r) => String(r.password || '').trim().toLowerCase() === rawPassword.toLowerCase())
            );
            if (!sameSessionFamily && !matchesSiblingPassword) {
                return res.status(409).json({
                    error: 'Ya existe una cuenta con este correo. Para inscribir a otro hijo o familiar con el mismo correo, ingresa la misma contraseña familiar (o inicia sesión primero).',
                });
            }
            linkedFamily = true;
            effectivePassword = String(existingRows[0].password || rawPassword || password);
        }

        let targetSedeId = b.sedeId ? Number(b.sedeId) : null;
        if (targetSedeId) {
            const { data: sedeRow } = await supabase
                .from('sedes')
                .select('id')
                .eq('id', targetSedeId)
                .eq('academia_id', academiaId)
                .maybeSingle();
            targetSedeId = sedeRow?.id ? Number(sedeRow.id) : null;
        }
        if (!targetSedeId) {
            const { data: firstSede } = await supabase
                .from('sedes')
                .select('id')
                .eq('academia_id', academiaId)
                .order('id', { ascending: true })
                .limit(1)
                .maybeSingle();
            targetSedeId = firstSede?.id ? Number(firstSede.id) : null;
        }

        const isStrictNorthside = String(academy.slug || '').toLowerCase().includes('northside');
        const isKodomoReg = isKodomoAcademySlug(academy.slug);
        const normalizeStrictDisc = (raw) => {
            const v = String(raw || '').trim().toUpperCase();
            if (v === 'MMA' || v === 'BJJ') return v;
            if ((v.includes('BJJ') && v.includes('MMA')) || v === 'AMBAS') return 'BJJ + MMA';
            return '';
        };
        const strictDiscipline = isStrictNorthside ? normalizeStrictDisc(b.discipline || b.plan) : '';
        if (isStrictNorthside && !strictDiscipline) {
            return res.status(400).json({ error: 'Debes seleccionar al menos una disciplina: BJJ, MMA o ambas.' });
        }

        const fees = await loadFeesForSede(academiaId, targetSedeId);
        const planKey = isStrictNorthside
            ? strictDiscipline
            : String((activePromoRow?.plan_name || b.plan || 'Mensualidad')).trim();
        const feeGroup = age !== null && age < 18 ? fees.kids : fees.adults;
        const defaultSingleFee = Number(feeGroup?.['Ilimitado'] ?? feeGroup?.['2'] ?? fees.adults?.['Ilimitado'] ?? 35000);
        const bothPromoFee = Number(feeGroup?.['BJJ + MMA'] ?? fees.adults?.['BJJ + MMA'] ?? 60000);
        const baseMonthlyFee = isStrictNorthside
            ? (strictDiscipline === 'BJJ + MMA' ? bothPromoFee : defaultSingleFee)
            : Number(feeGroup?.[planKey] ?? fees.adults?.[planKey] ?? defaultSingleFee);

        const promoPricing = activePromoRow ? computePromoPricing(activePromoRow, baseMonthlyFee) : null;
        const monthlyFee = (activePromoRow && activePromoRow.promo_type === 'discount' && promoPricing)
            ? promoPricing.discountedMonthly
            : baseMonthlyFee;

        const allowedBelts = new Set(['WHITE', 'YELLOW', 'ORANGE', 'GREEN', 'GRAY', 'BLUE', 'PURPLE', 'BROWN', 'BLACK']);
        const belt = allowedBelts.has(String(b.belt || '').toUpperCase()) ? String(b.belt).toUpperCase() : 'WHITE';
        const gender = b.gender === 'FEMALE' ? 'FEMALE' : (b.gender === 'MALE' ? 'MALE' : null);
        const weightNum = b.weight !== undefined && b.weight !== '' && Number.isFinite(Number(b.weight)) ? Number(b.weight) : null;

        const rawFamily = Array.isArray(b.familyMembers) ? b.familyMembers.slice(0, 6) : [];
        for (const fm of rawFamily) {
            const fmName = String(fm?.name || '').trim();
            const fmBirth = String(fm?.birthDate || '').trim();
            if (!fmName || !fmBirth) {
                return res.status(400).json({ error: 'Cada familiar agregado debe tener nombre completo y fecha de nacimiento.' });
            }
            if (isStrictNorthside && !normalizeStrictDisc(fm?.discipline || fm?.plan)) {
                return res.status(400).json({ error: `Debes elegir la disciplina (BJJ o MMA) para ${fmName}.` });
            }
        }

        // Opción A (Kodomo Sensei): si el grupo de edad ya completó sus 12 cupos pagados, cerrar inscripción de planes fijos
        if (isKodomoReg && isCohortPlan(planKey)) {
            const quotas = await computeKodomoGroupQuotas(academiaId);
            const mainGrp = resolveKodomoGroup({ birthdate: birthDate, discipline: b.discipline });
            if (mainGrp && quotas[mainGrp]?.full) {
                return res.status(409).json({
                    error: `Los ${quotas[mainGrp].capacity} cupos de ${quotas[mainGrp].name} (${quotas[mainGrp].ages}) ya están completos. Escríbenos por WhatsApp para lista de espera.`,
                });
            }
            for (const fm of rawFamily) {
                const fmGrp = resolveKodomoGroup({ birthdate: fm.birthDate, discipline: fm.discipline });
                if (fmGrp && quotas[fmGrp]?.full) {
                    return res.status(409).json({
                        error: `Los ${quotas[fmGrp].capacity} cupos de ${quotas[fmGrp].name} (${quotas[fmGrp].ages}) ya están completos para ${fm.name}.`,
                    });
                }
            }
        }

        const newId = await nextStudentIdForAcademy(academiaId);
        const promoFichaExtra = (() => {
            if (!activePromoRow || !promoPricing) return {};
            if (activePromoRow.promo_type === 'multimonth') {
                return {
                    pendingPromo: {
                        promoId: activePromoRow.id,
                        code: activePromoRow.code,
                        title: activePromoRow.title,
                        payMonths: promoPricing.payMonths,
                        benefitMonths: promoPricing.benefitMonths,
                        totalCharge: promoPricing.totalCharge,
                        regularMonthlyFee: baseMonthlyFee,
                        regularTotal: promoPricing.regularTotal,
                        savings: promoPricing.savings,
                        planName: planKey,
                        appliedAt: new Date().toISOString(),
                    },
                };
            }
            return {
                discountCategory: activePromoRow.category_label || activePromoRow.title,
                discountBaseFee: baseMonthlyFee,
                ...(promoPricing.discountMode === 'percent'
                    ? { discountPercent: promoPricing.discountValue }
                    : { discountFixed: promoPricing.discountValue }),
                appliedPromo: {
                    promoId: activePromoRow.id,
                    code: activePromoRow.code,
                    title: activePromoRow.title,
                    categoryLabel: activePromoRow.category_label || activePromoRow.title,
                    discountMode: promoPricing.discountMode,
                    discountValue: promoPricing.discountValue,
                    durationMonths: promoPricing.durationMonths,
                    regularMonthlyFee: baseMonthlyFee,
                    discountedMonthly: promoPricing.discountedMonthly,
                    appliedAt: new Date().toISOString(),
                },
            };
        })();

        const ficha = normalizeFicha({
            tutorName: b.tutorName,
            tutorEmail: b.tutorEmail,
            tutorPhone: b.tutorPhone,
            tutorRelation: b.tutorRelation,
            emergencyName: b.emergencyName,
            emergencyPhone: b.emergencyPhone,
            emergencyRelation: b.emergencyRelation,
            allergies: b.allergies,
            discipline: isStrictNorthside ? strictDiscipline : b.discipline,
            ...(inviteBillingStartDate ? { billingStartDate: inviteBillingStartDate } : {}),
            ...promoFichaExtra,
        });

        const todayIso = new Date().toISOString().slice(0, 10);
        const initialPaidProps = { ispaid: false };
        // Switch de cobro de inscripción única ($15.000): apagado por defecto durante el ingreso masivo;
        // al activar chargeEnrollmentFee=true en SYSTEM_SITE_CONFIG, los alumnos nuevos pagarán mensualidad + inscripción una sola vez.
        let chargeEnrollmentFee = false;
        if (isStrictNorthside) {
            try {
                const { data: cfgRow } = await supabase
                    .from('news')
                    .select('body')
                    .eq('academia_id', academiaId)
                    .eq('title', 'SYSTEM_SITE_CONFIG')
                    .maybeSingle();
                if (cfgRow?.body) {
                    const parsedCfg = JSON.parse(cfgRow.body);
                    chargeEnrollmentFee = parsedCfg?.chargeEnrollmentFee === true;
                }
            } catch { /* default false */ }
            ficha.enrollmentPaid = !chargeEnrollmentFee;
        }

        const newStudent = {
            id: newId,
            academia_id: academiaId,
            name,
            email,
            password: effectivePassword,
            phone,
            belt,
            classesattended: 0,
            classestonextbelt: 40,
            ...initialPaidProps,
            plan: planKey,
            monthlyfee: monthlyFee,
            avatar: '/mascota-dp.png',
            birthdate: birthDate,
            history: [],
            scheduledclasses: [],
            joindate: todayIso,
            sede_id: targetSedeId,
            terms_accepted: true,
            weight: weightNum,
            gender,
            ficha,
        };

        const { data: inserted, error: insErr } = await supabase
            .from('students')
            .insert(newStudent)
            .select(STUDENT_LIST_COLS)
            .single();
        if (insErr) throw insErr;

        if (consumedInviteId) {
            await supabase
                .from('student_signup_invites')
                .update({ used_at: new Date().toISOString(), used_by_student_id: newId })
                .eq('id', consumedInviteId)
                .eq('academia_id', academiaId)
                .is('used_at', null);
        }

        if (activePromoRow && promoPricing) {
            await Promise.all([
                supabase.from('promotion_redemptions').insert({
                    promotion_id: activePromoRow.id,
                    academia_id: academiaId,
                    student_id: newId,
                    student_name: name,
                    student_email: email,
                    plan_name: planKey,
                    regular_price: activePromoRow.promo_type === 'multimonth' ? promoPricing.regularTotal : baseMonthlyFee,
                    promo_price: activePromoRow.promo_type === 'multimonth' ? promoPricing.totalCharge : promoPricing.discountedMonthly,
                    status: 'registered',
                    source: 'signup_link',
                }),
                supabase
                    .from('academy_promotions')
                    .update({ uses_count: Number(activePromoRow.uses_count || 0) + 1, updated_at: new Date().toISOString() })
                    .eq('id', activePromoRow.id)
                    .eq('academia_id', academiaId),
            ]);
        }

        const createdStudents = [formatStudent(inserted || newStudent)];

        for (const fm of rawFamily) {
            const fmName = String(fm.name || '').trim().slice(0, 120);
            const fmBirth = String(fm.birthDate || '').trim().slice(0, 20);
            const fmAge = ageFromBirth(fmBirth);
            const fmFeeGroup = fmAge !== null && fmAge < 18 ? fees.kids : fees.adults;
            const fmStrictDisc = isStrictNorthside ? normalizeStrictDisc(fm.discipline || fm.plan) : '';
            const fmPlanKey = isStrictNorthside ? fmStrictDisc : String(fm.plan || planKey || 'Mensualidad').trim();
            const fmDefaultFee = Number(fmFeeGroup?.['Ilimitado'] ?? fmFeeGroup?.['2'] ?? fees.adults?.['Ilimitado'] ?? defaultSingleFee);
            const fmBothPromoFee = Number(fmFeeGroup?.['BJJ + MMA'] ?? fees.adults?.['BJJ + MMA'] ?? 60000);
            const fmMonthlyFee = isStrictNorthside
                ? (fmStrictDisc === 'BJJ + MMA' ? fmBothPromoFee : fmDefaultFee)
                : Number(fmFeeGroup?.[fmPlanKey] ?? fmFeeGroup?.[planKey] ?? fmDefaultFee);
            const fmBelt = allowedBelts.has(String(fm.belt || '').toUpperCase()) ? String(fm.belt).toUpperCase() : 'WHITE';
            const fmGender = fm.gender === 'FEMALE' ? 'FEMALE' : (fm.gender === 'MALE' ? 'MALE' : null);
            const fmWeight = fm.weight !== undefined && fm.weight !== '' && Number.isFinite(Number(fm.weight)) ? Number(fm.weight) : null;
            const fmId = await nextStudentIdForAcademy(academiaId);

            const fmRow = {
                id: fmId,
                academia_id: academiaId,
                name: fmName,
                email,
                password: effectivePassword,
                phone,
                belt: fmBelt,
                classesattended: 0,
                classestonextbelt: 40,
                ...initialPaidProps,
                plan: fmPlanKey,
                monthlyfee: fmMonthlyFee,
                avatar: '/mascota-dp.png',
                birthdate: fmBirth,
                history: [],
                scheduledclasses: [],
                joindate: todayIso,
                sede_id: targetSedeId,
                terms_accepted: true,
                weight: fmWeight,
                gender: fmGender,
                ficha: normalizeFicha({
                    tutorName: fm.tutorName || (fmAge !== null && fmAge < 18 ? name : b.tutorName),
                    tutorEmail: fm.tutorEmail || email,
                    tutorPhone: fm.tutorPhone || phone,
                    tutorRelation: fm.relation || (fmAge !== null && fmAge < 18 ? 'Padre / Madre / Apoderado' : ''),
                    emergencyName: b.emergencyName || name,
                    emergencyPhone: b.emergencyPhone || phone,
                    emergencyRelation: b.emergencyRelation || 'Familiar titular',
                    allergies: fm.allergies || '',
                    discipline: isStrictNorthside ? fmStrictDisc : (fm.discipline || b.discipline || ''),
                    ...(inviteBillingStartDate ? { billingStartDate: inviteBillingStartDate } : {}),
                    ...(isStrictNorthside ? { enrollmentPaid: !chargeEnrollmentFee } : {}),
                }),
            };

            const { data: fmIns, error: fmErr } = await supabase
                .from('students')
                .insert(fmRow)
                .select(STUDENT_LIST_COLS)
                .single();
            if (fmErr) throw fmErr;
            createdStudents.push(formatStudent(fmIns || fmRow));
        }

        let emailSent = false;
        try {
            const brand = await getAcademyBrand(academiaId, req);
            emailSent = await sendStudentWelcomeEmail(brand, newStudent);
        } catch (mailErr) {
            console.error('❌ Student self-signup mail error:', mailErr.message);
        }

        const token = signToken({
            role: 'student',
            email,
            academia_id: academiaId,
            sede_id: targetSedeId,
            user_id: newId,
        }, 2160);

        res.status(201).json({
            success: true,
            emailSent,
            linkedFamily: linkedFamily || createdStudents.length > 1,
            token,
            academiaId,
            student: createdStudents[0],
            students: createdStudents,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/fees', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        await saveSystemNews('SYSTEM_FEES', academiaId, sedeId, req.body);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/automation', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const { data, error } = await supabase
            .from('news')
            .select('*')
            .eq('title', 'SYSTEM_AUTOMATION')
            .eq('academia_id', academiaId)
            .eq('sede_id', sedeId)
            .maybeSingle();

        if (error) throw error;
        if (data && data.body) {
            return res.json(JSON.parse(data.body));
        }
        res.json({ reminderDay: 5, whatsappTemplate: "Hola {nombre}...", emailTemplate: "Hola {nombre}..." });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/automation', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        await saveSystemNews('SYSTEM_AUTOMATION', academiaId, sedeId, req.body);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/discount-categories', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        const { data, error } = await supabase
            .from('news')
            .select('*')
            .eq('title', 'SYSTEM_DISCOUNT_CATEGORIES')
            .eq('academia_id', academiaId)
            .eq('sede_id', sedeId)
            .maybeSingle();

        if (error) throw error;
        if (data && data.body) {
            return res.json(JSON.parse(data.body));
        }
        res.json(['Convenio Bomberos', 'Profesor', 'Becados']);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/discount-categories', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede no pertenece a esta academia.' });
        await saveSystemNews('SYSTEM_DISCOUNT_CATEGORIES', academiaId, sedeId, req.body);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ======================================
// MULTI-TENANT NEW ENDPOINTS
// ======================================

// Obtener todas las sedes
app.get('/api/sedes', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { data, error } = await supabase.from('sedes').select('id, name, address, image, status, created_at').eq('academia_id', academiaId).order('name', { ascending: true });
        if (error) throw error;
        res.json(data || []);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

function mapClassSlot(row) {
    const cap = row.capacity;
    return {
        id: String(row.id),
        name: row.name,
        day: row.day,
        startTime: row.start_time,
        endTime: row.end_time,
        teacher: row.teacher || '',
        sedeId: row.sede_id || 1,
        audience: row.audience || 'ADULTS',
        sortOrder: row.sort_order || 0,
        capacity: (cap === undefined || cap === null || cap === '') ? null : Number(cap),
    };
}

function timeToMin(t) {
    const [h, m] = String(t || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}

function scheduleHasOverlap(slots) {
    for (let i = 0; i < slots.length; i++) {
        const a = slots[i];
        if (timeToMin(a.endTime) <= timeToMin(a.startTime)) return true;
        for (let j = i + 1; j < slots.length; j++) {
            const b = slots[j];
            if (a.day !== b.day) continue;
            if (!(timeToMin(a.startTime) < timeToMin(b.endTime) && timeToMin(b.startTime) < timeToMin(a.endTime))) continue;
            const sameSede = Number(a.sedeId) === Number(b.sedeId);
            const sameTeacher = (a.teacher || '').trim() && (a.teacher || '').trim().toLowerCase() === (b.teacher || '').trim().toLowerCase();
            if (sameSede || sameTeacher) return true;
        }
    }
    return false;
}

app.get('/api/schedule', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return sendPublicJson(req, res, []);
        let query = supabase.from('class_slots').select('*').eq('academia_id', academiaId).order('sort_order', { ascending: true });
        if (req.query.sedeId) query = query.eq('sede_id', Number(req.query.sedeId));
        const { data, error } = await query;
        if (error) throw error;
        const mapped = (data || []).map(mapClassSlot);
        sendPublicJson(req, res, mapped);
    } catch (error) {
        console.error('GET schedule error:', error.message);
        res.json([]);
    }
});

app.put('/api/schedule', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const slots = Array.isArray(req.body.slots) ? req.body.slots : [];
        if (scheduleHasOverlap(slots)) {
            return res.status(400).json({ error: 'Hay clases que se superponen en la misma sede o con el mismo profesor.' });
        }
        const sedeId = req.query.sedeId ? Number(req.query.sedeId) : null;
        if (await demoLockedFor(academiaId)) {
            let existingQ = supabase.from('class_slots').select('id').eq('academia_id', academiaId);
            if (sedeId) existingQ = existingQ.eq('sede_id', sedeId);
            const { data: existing } = await existingQ;
            const incoming = new Set((slots || []).map((s) => String(s.id || '')).filter((id) => id && !id.startsWith('tmp-')));
            const missing = (existing || []).filter((row) => !incoming.has(String(row.id)));
            if (missing.length) {
                return demoForbidden(res, 'classes');
            }
        }
        let del = supabase.from('class_slots').delete().eq('academia_id', academiaId);
        del = sedeId ? del.eq('sede_id', sedeId) : del.gte('sort_order', 0);
        const { error: delErr } = await del;
        if (delErr) throw delErr;

        const rows = slots.map((s, i) => {
            const rawId = String(s.id || '');
            const id = !rawId || rawId.startsWith('tmp-') ? `s${Date.now()}${i}` : rawId;
            return {
                id,
                name: s.name || 'Clase',
                day: s.day || 'Lunes',
                start_time: s.startTime || '19:00',
                end_time: s.endTime || '20:30',
                teacher: s.teacher || '',
                sede_id: s.sedeId ? Number(s.sedeId) : (sedeId || 1),
                academia_id: tenantId(req),
                audience: s.audience || 'ADULTS',
                sort_order: i + 1,
                capacity: s.capacity === undefined || s.capacity === null || s.capacity === '' ? null : Number(s.capacity),
            };
        });
        if (rows.length) {
            let { error: insErr } = await supabase.from('class_slots').insert(rows);
            if (insErr && (insErr.message || '').includes('capacity')) {
                const withoutCap = rows.map(({ capacity, ...rest }) => rest);
                const retry = await supabase.from('class_slots').insert(withoutCap);
                insErr = retry.error;
            }
            if (insErr) throw insErr;
        }
        const { data } = await supabase.from('class_slots').select('*').eq('academia_id', academiaId).order('sort_order', { ascending: true });
        res.json((data || []).map(mapClassSlot));
    } catch (error) {
        console.error('PUT schedule error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

function chileNow() {
    return DateTime.now().setZone('America/Santiago');
}

function chileDateStr() {
    return chileNow().toFormat('yyyy-MM-dd');
}

function chileWeekdayEs() {
    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    return days[chileNow().weekday - 1];
}

function pickActiveSlot(slots, sedeId) {
    const scoped = sedeId ? slots.filter((s) => Number(s.sedeId) === Number(sedeId)) : slots;
    const pool = scoped.length ? scoped : slots;
    const today = chileWeekdayEs();
    const todays = pool.filter((s) => s.day === today).sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
    const minutes = chileNow().hour * 60 + chileNow().minute;
    const live = todays.find((s) => minutes >= timeToMin(s.startTime) - 15 && minutes <= timeToMin(s.endTime) + 15);
    if (live) return live;
    const upcoming = todays.find((s) => timeToMin(s.startTime) - 15 > minutes);
    if (upcoming) return upcoming;
    return todays[0] || pool[0] || null;
}

const ACADEMY_QR = 'DP-CHECKIN';

function isAcademyQr(raw) {
    const t = String(raw || '').trim().toUpperCase();
    return t === ACADEMY_QR || t.includes('DP-CHECKIN');
}

function parseStudentQr(raw) {
    const t = String(raw || '').trim();
    if (!t) return null;
    const m = t.match(/^DP-STU-(.+)$/i);
    return m ? m[1].trim() : t;
}

function withinClassWindow(start, end, pad = 15) {
    const now = chileNow();
    const minutes = now.hour * 60 + now.minute;
    return minutes >= timeToMin(start) - pad && minutes <= timeToMin(end) + pad;
}

function mapAttendance(row) {
    return {
        id: String(row.id),
        studentId: String(row.student_id),
        slotId: row.slot_id ? String(row.slot_id) : '',
        date: row.class_date,
        checkedAt: row.checked_at,
        withinWindow: row.within_window !== false,
    };
}

function planWeeklyMax(plan) {
    const p = String(plan || '').toLowerCase();
    if (p.includes('online')) return 0;
    if (p.includes('pase diario') || p.includes('clase individual')) return 1;
    if (p.includes('ilimitado') || p.includes('libre') || p.includes('full') || p.includes('clientas antiguas') || /bjj|mma|ambas|kickboxing|boxeo/i.test(p)) return 99;
    const m = String(plan || '').match(/^(\d+)/);
    return m ? parseInt(m[1], 10) : 2;
}

function chileWeekStartDate() {
    const now = chileNow();
    return now.minus({ days: now.weekday - 1 }).toFormat('yyyy-MM-dd');
}

app.get('/api/attendance/me', async (req, res) => {
    try {
        const studentId = String(req.query.studentId || '').trim();
        const date = String(req.query.date || chileDateStr());
        if (!studentId) return res.status(400).json({ error: 'studentId requerido' });
        const { data, error } = await supabase
            .from('attendance')
            .select('*')
            .eq('student_id', studentId)
            .eq('class_date', date)
            .order('checked_at', { ascending: false })
            .limit(1);
        if (error) throw error;
        const row = (data || [])[0] || null;
        res.json({ record: row ? mapAttendance(row) : null });
    } catch (error) {
        console.error('GET attendance/me error:', error.message);
        res.status(500).json({ error: error.message, tableMissing: /attendance|relation/i.test(error.message || '') });
    }
});

app.get('/api/attendance', async (req, res) => {
    try {
        const date = String(req.query.date || chileDateStr());
        const slotId = req.query.slotId ? String(req.query.slotId) : null;
        let query = supabase.from('attendance').select('*').eq('class_date', date);
        if (slotId) query = query.eq('slot_id', slotId);
        const { data, error } = await query.order('checked_at', { ascending: true });
        if (error) throw error;
        const mapped = (data || []).map(mapAttendance);
        res.json(mapped);
    } catch (error) {
        console.error('GET attendance error:', error.message);
        res.status(500).json({ error: error.message, tableMissing: /attendance|relation/i.test(error.message || '') });
    }
});

app.post('/api/attendance', async (req, res) => {
    try {
        const body = req.body || {};
        const academyScan = isAcademyQr(body.academyQr || '');
        const studentId = academyScan
            ? String(body.studentId || '').trim()
            : parseStudentQr(body.qr || body.studentId || '');
        let slotId = String(body.slotId || '').trim();
        const date = academyScan ? chileDateStr() : String(body.date || chileDateStr());
        const present = body.present !== false;
        if (!studentId) return res.status(400).json({ error: 'QR o alumno requerido' });

        const { data: student, error: stErr } = await supabase.from('students').select('id, name, plan, ispaid, classesattended, sede_id').eq('id', studentId).maybeSingle();
        if (stErr) throw stErr;
        if (!student) return res.status(404).json({ error: 'Alumno no encontrado' });

        if (academyScan && !slotId) {
            const { data: slotRows } = await supabase.from('class_slots').select('*').order('sort_order', { ascending: true });
            const slots = (slotRows || []).map(mapClassSlot);
            const picked = pickActiveSlot(slots, student.sede_id || null);
            slotId = picked?.id ? String(picked.id) : '';
        }
        if (!slotId) return res.status(400).json({ error: 'Clase requerida' });

        if (!present) {
            const { error: delErr } = await supabase
                .from('attendance')
                .delete()
                .eq('student_id', studentId)
                .eq('slot_id', slotId)
                .eq('class_date', date);
            if (delErr) throw delErr;
            return res.json({ ok: true, present: false, studentId, slotId, date });
        }

        const { data: slotRow } = await supabase.from('class_slots').select('*').eq('id', slotId).maybeSingle();
        const slot = slotRow ? mapClassSlot(slotRow) : null;
        const inWindow = slot ? withinClassWindow(slot.startTime, slot.endTime) : true;

        const { data: existing } = await supabase
            .from('attendance')
            .select('*')
            .eq('student_id', studentId)
            .eq('slot_id', slotId)
            .eq('class_date', date)
            .maybeSingle();

        if (existing) {
            return res.json({ ok: true, already: true, record: mapAttendance(existing), student: { id: student.id, name: student.name, plan: student.plan, isPaid: student.ispaid }, slot, withinWindow: existing.within_window !== false });
        }

        const openMat = /open\s*mat/i.test(slot?.name || '');
        const planMax = planWeeklyMax(student.plan);
        const weekStart = chileWeekStartDate();
        const { data: weekRows } = await supabase
            .from('attendance')
            .select('id, slot_id')
            .eq('student_id', studentId)
            .gte('class_date', weekStart);
        const { data: allSlots } = await supabase.from('class_slots').select('id, name');
        const openIds = new Set((allSlots || []).filter((s) => /open\s*mat/i.test(s.name || '')).map((s) => String(s.id)));
        const weekUsed = (weekRows || []).filter((r) => !openIds.has(String(r.slot_id))).length;
        if (!openMat && planMax < 99 && weekUsed >= planMax) {
            return res.status(409).json({
                error: `Plan ${planMax} clases: ya usó ${weekUsed} esta semana.`,
                weekUsed,
                planMax,
                openMat: false,
            });
        }

        const row = {
            id: `a${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
            student_id: studentId,
            slot_id: slotId,
            class_date: date,
            checked_at: new Date().toISOString(),
            within_window: inWindow,
        };
        const { data: inserted, error: insErr } = await supabase.from('attendance').insert(row).select('*').maybeSingle();
        if (insErr) throw insErr;

        await supabase.from('students').update({ classesattended: Number(student.classesattended || 0) + 1 }).eq('id', studentId);

        res.json({
            ok: true,
            already: false,
            record: mapAttendance(inserted || row),
            student: { id: student.id, name: student.name, plan: student.plan, isPaid: student.ispaid },
            slot,
            withinWindow: inWindow,
            weekUsed: weekUsed + (openMat ? 0 : 1),
            planMax,
            openMat,
        });
    } catch (error) {
        console.error('POST attendance error:', error.message);
        res.status(500).json({ error: error.message, tableMissing: /attendance|relation/i.test(error.message || '') });
    }
});

// Endpoint seguro de Autenticación
function cleanDemoLogo(academy) {
    if (!academy) return '';
    const url = String(academy.logo_url || '');
    if (academy.slug === demoAcademySlug() && url.includes('logo-escorial')) return '';
    return url;
}

app.get('/api/public/academy', async (req, res) => {
    try {
        if (!req.query.slug && tenantId(req)) {
            const { data: authAcademy, error: authAcErr } = await supabase
                .from('academias')
                .select('*')
                .eq('id', tenantId(req))
                .maybeSingle();
            if (!authAcErr && authAcademy) {
                return sendPublicJson(req, res, publicAcademyPayload(authAcademy));
            }
        }
        const academy = await academyByHostOrSlug(supabase, req, req.query.slug);
        if (!academy) return sendPublicJson(req, res, { marketing: isDpMarketingHost(requestHost(req)) });
        sendPublicJson(req, res, publicAcademyPayload(academy));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Academia autenticada desde el JWT (auto-repara branding en academias sin dominio propio en el hub)
app.get('/api/auth/academy', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { data: academy, error } = await supabase
            .from('academias')
            .select('*')
            .eq('id', academiaId)
            .maybeSingle();
        if (error) return res.status(500).json({ error: error.message });
        if (!academy) return res.status(404).json({ error: 'Academia no encontrada' });
        res.json({ academy: publicAcademyPayload(academy) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

function cleanCustomDomain(raw) {
    if (!raw) return null;
    const cleaned = String(raw).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    return cleaned || null;
}

async function provisionAcademy({
    name,
    slug,
    custom_domain,
    admin_email,
    admin_password,
    color,
    logo_url,
    sede_name,
    sede_address,
    phone,
    discipline,
    site_mode,
    tagline,
    contact_email,
    mp_pass_fee,
}) {
    const cleanSlug = String(slug).toLowerCase().replace(/[^a-z0-9-]/g, '');
    const cleanDomain = cleanCustomDomain(custom_domain);
    const baseInsert = {
        name,
        slug: cleanSlug,
        custom_domain: cleanDomain,
        color: color || '#006970',
        logo_url: persistMedia(logo_url) || '',
        status: 'active',
        max_students: 120,
        max_news: 40,
        max_gallery: 30,
        max_images: 80,
        max_storage_bytes: 67108864,
    };
    const extendedInsert = {
        ...baseInsert,
        site_mode: ['coming_soon', 'landing', 'custom'].includes(site_mode) ? site_mode : 'coming_soon',
        tagline: String(tagline || '').trim().slice(0, 180),
        contact_email: String(contact_email || admin_email || '').trim().toLowerCase().slice(0, 140),
        mp_pass_fee: mp_pass_fee !== false,
    };
    let { data: academy, error: aErr } = await supabase.from('academias').insert(extendedInsert).select('*').single();
    if (aErr && /column .* does not exist/i.test(String(aErr.message || ''))) {
        ({ data: academy, error: aErr } = await supabase.from('academias').insert(baseInsert).select('*').single());
    }
    if (aErr) throw aErr;
    const { data: sedeRow, error: sErr } = await supabase.from('sedes').insert({
        name: sede_name || 'Sede principal',
        address: sede_address || '',
        status: 'Activa',
        academia_id: academy.id,
    }).select('id').single();
    if (sErr) throw sErr;
    const adminEmail = String(admin_email).trim().toLowerCase();
    const { error: adErr } = await supabase.from('admins').insert({
        email: adminEmail,
        password_hash: String(admin_password),
        role: 'superadmin',
        academia_id: academy.id,
        can_manage_mp: true,
    });
    if (adErr) throw adErr;
    if (adminEmail !== 'contacto@dpsistemas.cl') {
        await supabase.from('admins').insert({
            email: 'contacto@dpsistemas.cl',
            password_hash: 'admin123',
            role: 'superadmin',
            academia_id: academy.id,
            can_manage_mp: true,
        });
    }
    const { error: stErr } = await supabase.from('students').insert({
        id: `${academy.id}_1`,
        academia_id: academy.id,
        name,
        email: adminEmail,
        password: 'alumno26',
        phone: phone || '+56900000000',
        belt: 'WHITE',
        classesattended: 0,
        classestonextbelt: 40,
        ispaid: true,
        plan: 'Ilimitado',
        monthlyfee: 45000,
        avatar: persistMedia(logo_url) || '/mascota-dp.png',
        birthdate: '1990-01-15',
        history: [],
        scheduledclasses: [],
        joindate: new Date().toISOString().slice(0, 10),
        sede_id: sedeRow.id,
        terms_accepted: true,
        weight: 75,
        gender: 'MALE',
        ficha: normalizeFicha({
            discipline: discipline || '',
            tutorName: 'Tutor de ejemplo',
            tutorPhone: '+56911111111',
            emergencyName: 'Contacto de emergencia',
            emergencyPhone: '+56922222222',
        }),
    });
    if (stErr) throw stErr;
    if (adminEmail !== 'contacto@dpsistemas.cl') {
        await supabase.from('students').insert({
            id: `${academy.id}_dp_soporte`,
            academia_id: academy.id,
            name: 'DP Soporte',
            email: 'contacto@dpsistemas.cl',
            password: 'alumno123',
            phone: '+56974342276',
            belt: 'WHITE',
            classesattended: 0,
            classestonextbelt: 40,
            ispaid: false,
            plan: '2',
            monthlyfee: 30000,
            avatar: '/mascota-dp.png',
            birthdate: '1995-01-15',
            history: [],
            scheduledclasses: [],
            joindate: new Date().toISOString().slice(0, 10),
            sede_id: sedeRow.id,
            terms_accepted: true,
            weight: 75,
            gender: 'MALE',
        });
    }
    return academy;
}

app.get('/api/internal/mp-metrics', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const currentMonth = new Date().toISOString().slice(0, 7);
        const [{ data: academies, error: aErr }, { data: sedes, error: sErr }, { data: students, error: stErr }] = await Promise.all([
            supabase.from('academias').select('id, slug, name, status').order('id', { ascending: true }),
            supabase.from('sedes').select('id, academia_id, name, mp_access_token, mp_refresh_token, mp_user_id, mp_account_email, mp_connected_at'),
            supabase.from('students').select('academia_id, history'),
        ]);
        if (aErr) throw aErr;
        if (sErr) throw sErr;
        if (stErr) throw stErr;

        const byAcademy = {};
        for (const a of (academies || [])) {
            byAcademy[a.id] = {
                academiaId: a.id,
                slug: a.slug,
                name: a.name,
                status: a.status,
                mpMode: 'none',
                mpEmail: null,
                mpUserId: null,
                mpConnectedAt: null,
                monthTxCount: 0,
                monthClp: 0,
                totalTxCount: 0,
                totalClp: 0,
            };
        }

        for (const s of (sedes || [])) {
            const row = byAcademy[s.academia_id];
            if (!row) continue;
            const hasToken = Boolean(String(s.mp_access_token || '').trim());
            const isOAuth = hasToken && Boolean(s.mp_refresh_token || s.mp_connected_at);
            if (isOAuth) row.mpMode = 'oauth';
            else if (hasToken && row.mpMode === 'none') row.mpMode = 'manual';
            if (s.mp_account_email && !row.mpEmail) row.mpEmail = s.mp_account_email;
            if (s.mp_user_id && !row.mpUserId) row.mpUserId = s.mp_user_id;
            if (s.mp_connected_at && !row.mpConnectedAt) row.mpConnectedAt = s.mp_connected_at;
        }

        for (const st of (students || [])) {
            const row = byAcademy[st.academia_id];
            if (!row || !Array.isArray(st.history)) continue;
            for (const h of st.history) {
                if (!h || typeof h !== 'object') continue;
                const method = String(h.method || '');
                const txId = String(h.transaction_id || '');
                const isMp = /mercado/i.test(method) || /transferencia\s*mp/i.test(method) || (/^\d{9,}$/.test(txId) && !/excel|manual/i.test(method));
                if (!isMp) continue;
                const amt = Number(h.amount) || 0;
                const d = String(h.date || '');
                row.totalTxCount += 1;
                row.totalClp += amt;
                if (d.startsWith(currentMonth)) {
                    row.monthTxCount += 1;
                    row.monthClp += amt;
                }
            }
        }

        const items = Object.values(byAcademy);
        res.json({
            month: currentMonth,
            integratorId: MP_INTEGRATOR_ID,
            totals: {
                monthTxCount: items.reduce((sum, x) => sum + x.monthTxCount, 0),
                monthClp: items.reduce((sum, x) => sum + x.monthClp, 0),
                totalTxCount: items.reduce((sum, x) => sum + x.totalTxCount, 0),
                totalClp: items.reduce((sum, x) => sum + x.totalClp, 0),
            },
            academies: items,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/internal/academias', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const { data: rows, error } = await supabase
            .from('academias')
            .select('*')
            .order('id', { ascending: true });
        if (error) throw error;
        const { data: studentRows } = await supabase.from('students').select('academia_id');
        const counts = {};
        for (const s of (studentRows || [])) {
            const k = Number(s.academia_id);
            counts[k] = (counts[k] || 0) + 1;
        }
        res.json((rows || []).map((a) => ({
            ...a,
            site_mode: resolveSiteMode(a),
            mp_pass_fee: a.mp_pass_fee !== false,
            studentCount: counts[Number(a.id)] || 0,
        })));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.patch('/api/internal/academias/:id', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const id = Number(req.params.id);
        if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido.' });
        const b = req.body || {};
        const patch = {};
        if (b.name !== undefined) patch.name = String(b.name).trim().slice(0, 120);
        if (b.custom_domain !== undefined) patch.custom_domain = cleanCustomDomain(b.custom_domain);
        if (b.color !== undefined) patch.color = String(b.color).trim().slice(0, 24) || '#006970';
        if (b.logo_url !== undefined) patch.logo_url = String(b.logo_url).trim().slice(0, 500);
        if (b.status !== undefined && ['active', 'paused', 'inactive'].includes(b.status)) patch.status = b.status;
        if (b.site_mode !== undefined && ['coming_soon', 'landing', 'custom'].includes(b.site_mode)) patch.site_mode = b.site_mode;
        if (b.tagline !== undefined) patch.tagline = String(b.tagline).trim().slice(0, 180);
        if (b.contact_email !== undefined) patch.contact_email = String(b.contact_email).trim().toLowerCase().slice(0, 140);
        if (b.mp_pass_fee !== undefined) patch.mp_pass_fee = Boolean(b.mp_pass_fee);

        const { data, error } = await supabase
            .from('academias')
            .update(patch)
            .eq('id', id)
            .select('*')
            .single();
        if (error) throw error;
        res.json({ success: true, academy: { ...data, site_mode: resolveSiteMode(data), mp_pass_fee: data.mp_pass_fee !== false } });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/internal/academias', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const { name, slug, custom_domain, admin_email, admin_password, color, logo_url, sede_name, sede_address, phone, discipline, site_mode, tagline, contact_email, mp_pass_fee } = req.body || {};
        if (!name || !slug || !admin_email || !admin_password) {
            return res.status(400).json({ error: 'name, slug, admin_email y admin_password son obligatorios.' });
        }
        const academy = await provisionAcademy({
            name, slug, custom_domain, admin_email, admin_password, color, logo_url, sede_name, sede_address, phone, discipline, site_mode, tagline, contact_email, mp_pass_fee,
        });
        res.json({ success: true, academy: { ...academy, site_mode: resolveSiteMode(academy) } });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- ENLACES PRIVADOS Y FICHAS DE INGRESO (Control DP Sistemas) ---
function normalizeOnboardingToken(raw) {
    return String(raw || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
}

app.get('/api/internal/onboarding-links', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const [linksRes, subsRes] = await Promise.all([
            supabase.from('academy_onboarding_links').select('*').order('created_at', { ascending: false }).limit(100),
            supabase.from('academy_onboarding_submissions').select('*').order('created_at', { ascending: false }).limit(100),
        ]);
        if (linksRes.error) throw linksRes.error;
        if (subsRes.error) throw subsRes.error;
        res.json({ links: linksRes.data || [], submissions: subsRes.data || [] });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/internal/onboarding-links', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const body = req.body || {};
        const customToken = normalizeOnboardingToken(body.customToken || body.token);
        const token = customToken || `ing-${crypto.randomBytes(6).toString('base64url').toLowerCase()}`;
        const expiresHours = Number(body.expiresHours);
        const expires_at = Number.isFinite(expiresHours) && expiresHours > 0
            ? new Date(Date.now() + expiresHours * 3600000).toISOString()
            : null;
        const { data, error } = await supabase.from('academy_onboarding_links').insert({
            token,
            label: String(body.label || '').trim().slice(0, 120),
            academy_name: String(body.academyName || '').trim().slice(0, 120),
            slug_hint: normalizeOnboardingToken(body.slugHint || ''),
            custom_domain_hint: String(body.customDomainHint || '').trim().toLowerCase().replace(/^https?:\/\//, '').slice(0, 140),
            notes: String(body.notes || '').trim().slice(0, 600),
            status: 'active',
            expires_at,
        }).select('*').single();
        if (error) throw error;
        res.status(201).json(data);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.patch('/api/internal/onboarding-links/:id', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const status = req.body?.status;
        if (!['active', 'revoked', 'submitted', 'activated'].includes(status)) {
            return res.status(400).json({ error: 'Estado inválido.' });
        }
        const { data, error } = await supabase
            .from('academy_onboarding_links')
            .update({ status })
            .eq('id', req.params.id)
            .select('*')
            .single();
        if (error) throw error;
        res.json(data);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/internal/onboarding-submissions/:id/activate', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const { data: sub, error: sErr } = await supabase
            .from('academy_onboarding_submissions')
            .select('*')
            .eq('id', req.params.id)
            .maybeSingle();
        if (sErr) throw sErr;
        if (!sub) return res.status(404).json({ error: 'Solicitud no encontrada.' });
        if (sub.status === 'activated' && sub.academia_id) {
            return res.status(400).json({ error: 'Esta solicitud ya fue activada.' });
        }
        const adminPassword = String(req.body?.adminPassword || `dp-${crypto.randomBytes(4).toString('hex')}`).trim();
        const academy = await provisionAcademy({
            name: sub.academy_name,
            slug: req.body?.slug || sub.slug,
            custom_domain: req.body?.customDomain ?? sub.custom_domain,
            admin_email: sub.admin_email,
            admin_password: adminPassword,
            color: sub.color,
            logo_url: '',
            sede_name: sub.sede_name,
            sede_address: sub.sede_address,
            phone: sub.phone,
            discipline: sub.discipline,
        });
        await supabase.from('academy_onboarding_submissions').update({
            status: 'activated',
            academia_id: academy.id,
        }).eq('id', sub.id);
        if (sub.link_id) {
            await supabase.from('academy_onboarding_links').update({ status: 'activated' }).eq('id', sub.link_id);
        }
        res.json({ success: true, academy, adminEmail: sub.admin_email, adminPassword });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/onboarding/:token', async (req, res) => {
    try {
        const token = normalizeOnboardingToken(req.params.token);
        if (!token) return res.status(404).json({ error: 'Enlace inválido.' });
        const { data: link, error } = await supabase
            .from('academy_onboarding_links')
            .select('id, token, label, academy_name, slug_hint, custom_domain_hint, status, expires_at')
            .eq('token', token)
            .maybeSingle();
        if (error) throw error;
        if (!link) return res.status(404).json({ error: 'Este enlace privado no existe.' });
        if (link.status === 'revoked') return res.status(403).json({ error: 'Este enlace fue deshabilitado por DP Sistemas.' });
        if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
            return res.status(410).json({ error: 'Este enlace venció. Solicita uno nuevo a DP Sistemas.' });
        }
        res.json({
            token: link.token,
            label: link.label,
            academyName: link.academy_name,
            slugHint: link.slug_hint,
            customDomainHint: link.custom_domain_hint,
            status: link.status,
            photoUploadsLocked: !PHOTO_UPLOADS_ALLOWED,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/onboarding/:token', async (req, res) => {
    try {
        if (rejectInlineMedia(req.body)) {
            return res.status(400).json({ error: 'La carga de fotos o imágenes en base64 está bloqueada en este formulario.' });
        }
        const token = normalizeOnboardingToken(req.params.token);
        if (!token) return res.status(404).json({ error: 'Enlace inválido.' });
        const { data: link, error: lErr } = await supabase
            .from('academy_onboarding_links')
            .select('*')
            .eq('token', token)
            .maybeSingle();
        if (lErr) throw lErr;
        if (!link) return res.status(404).json({ error: 'Enlace privado no encontrado.' });
        if (link.status === 'revoked') return res.status(403).json({ error: 'Este enlace fue deshabilitado.' });
        if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
            return res.status(410).json({ error: 'Este enlace venció.' });
        }
        const b = req.body || {};
        const academyName = String(b.academyName || '').trim().slice(0, 120);
        const slug = normalizeOnboardingToken(b.slug || academyName);
        const adminEmail = String(b.adminEmail || '').trim().toLowerCase().slice(0, 140);
        if (!academyName || !slug || !adminEmail) {
            return res.status(400).json({ error: 'Nombre de academia, identificador (slug) y correo administrador son obligatorios.' });
        }
        const customDomain = String(b.customDomain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').slice(0, 140);
        const submission = {
            link_id: link.id,
            token: link.token,
            academy_name: academyName,
            slug,
            custom_domain: customDomain,
            dns_owner: String(b.dnsOwner || '').trim().slice(0, 80),
            cta_label: String(b.ctaLabel || 'Ingresar').trim().slice(0, 40),
            discipline: String(b.discipline || '').trim().slice(0, 120),
            color: /^#[0-9a-fA-F]{6}$/.test(String(b.color || '')) ? b.color : '#006970',
            login_theme: b.loginTheme === 'light' ? 'light' : 'dark',
            admin_name: String(b.adminName || '').trim().slice(0, 120),
            admin_email: adminEmail,
            phone: String(b.phone || '').trim().slice(0, 40),
            sede_name: String(b.sedeName || 'Sede principal').trim().slice(0, 120),
            sede_address: String(b.sedeAddress || '').trim().slice(0, 200),
            payments_mode: String(b.paymentsMode || 'solo_manual').trim().slice(0, 40),
            dp_plan: String(b.dpPlan || 'monthly').trim().slice(0, 40),
            notes: String(b.notes || '').trim().slice(0, 2000),
            raw_payload: {
                plansSummary: String(b.plansSummary || '').slice(0, 800),
                scheduleSummary: String(b.scheduleSummary || '').slice(0, 1000),
                webSections: Array.isArray(b.webSections) ? b.webSections.slice(0, 12) : [],
                estimatedStudents: Number(b.estimatedStudents) || null,
                hasStudentSpreadsheet: !!b.hasStudentSpreadsheet,
                hasOwnTerms: !!b.hasOwnTerms,
                billingRut: String(b.billingRut || '').slice(0, 40),
                billingName: String(b.billingName || '').slice(0, 140),
            },
            status: 'pending',
        };
        const { data: saved, error: insErr } = await supabase
            .from('academy_onboarding_submissions')
            .insert(submission)
            .select('*')
            .single();
        if (insErr) throw insErr;
        await supabase.from('academy_onboarding_links').update({ status: 'submitted' }).eq('id', link.id);
        res.status(201).json({ success: true, submission: saved });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Descubre la(s) academia(s) asociadas a un correo para el login universal DP Academias (incluye Demo si está habilitado y vigente)
app.post('/api/auth/discover', async (req, res) => {
    try {
        const lowerEmail = String(req.body?.email || '').trim().toLowerCase();
        if (!lowerEmail || !lowerEmail.includes('@')) {
            return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
        }

        const [adminsRes, studentsRes] = await Promise.all([
            supabase.from('admins').select('academia_id, access_until').ilike('email', lowerEmail),
            supabase.from('students').select('academia_id, access_until').ilike('email', lowerEmail),
        ]);
        if (adminsRes.error) throw adminsRes.error;
        if (studentsRes.error) throw studentsRes.error;

        const allRows = [...(adminsRes.data || []), ...(studentsRes.data || [])];
        const activeIdSet = new Set();
        const expiredIdSet = new Set();
        for (const r of allRows) {
            const aid = Number(r.academia_id);
            if (!Number.isFinite(aid) || aid <= 0) continue;
            if (demoAccessBlocked(r)) {
                expiredIdSet.add(aid);
            } else {
                activeIdSet.add(aid);
            }
        }

        const staffEmail = (process.env.DP_STAFF_EMAIL || '').trim().toLowerCase();
        if (staffEmail && lowerEmail === staffEmail && activeIdSet.size === 0) {
            const { data: demoRow } = await supabase
                .from('academias')
                .select('id')
                .eq('slug', demoAcademySlug())
                .maybeSingle();
            if (demoRow?.id) activeIdSet.add(Number(demoRow.id));
        }

        const ids = Array.from(activeIdSet);
        if (!ids.length) {
            if (expiredIdSet.size > 0) {
                return res.json({
                    academies: [],
                    expired: true,
                    message: 'Tu acceso de 24 horas a la demo venció. Escríbenos a DP Sistemas para habilitarlo nuevamente.',
                });
            }
            return res.json({ academies: [] });
        }

        const { data: rows, error: aErr } = await supabase
            .from('academias')
            .select('*')
            .in('id', ids)
            .eq('status', 'active')
            .order('id', { ascending: true });
        if (aErr) throw aErr;

        const hostForDiscover = requestHost(req);
        const scopedRows = isRanasHost(hostForDiscover)
            ? (rows || []).filter((r) => isRanasSlug(r.slug))
            : (rows || []);

        res.json({
            academies: scopedRows.map(publicAcademyPayload),
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password, slug, exactSlug } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, error: 'Email y contraseña requeridos' });
        }

        const lowerEmail = email.trim().toLowerCase();
        const trimmedPass = password.trim();

        const staffEmail = (process.env.DP_STAFF_EMAIL || '').trim().toLowerCase();
        const staffPass = process.env.DP_STAFF_PASSWORD || '';
        if (staffEmail && staffPass && lowerEmail === staffEmail && trimmedPass === staffPass) {
            const token = signToken({ role: 'dp_staff', email: lowerEmail });
            return res.json({ success: true, role: 'dp_staff', email: lowerEmail, token });
        }

        const academyHit = await academyForLogin(supabase, req, { slug });
        const academy = academyHit.academy;
        if (!academy) {
            return res.status(401).json({
                success: false,
                error: isDpMarketingHost(requestHost(req))
                    ? 'La academia demo no está disponible.'
                    : 'No encontramos la academia de este dominio.',
            });
        }

        // Si el acceso proviene de Ranapp / familia Ranas (y no se eligió una filial puntual),
        // buscar únicamente en todas las filiales activas de Ranas (slug 'ranas%'), nunca en otras academias de DP.
        let candidateAcademies = [academy];
        if (!exactSlug && isRanasSlug(academy.slug)) {
            const ranasFamily = await fetchRanasFamilyAcademies();
            if (ranasFamily.length > 0) {
                const byId = new Map();
                for (const ac of ranasFamily) byId.set(Number(ac.id), ac);
                if (!byId.has(Number(academy.id))) byId.set(Number(academy.id), academy);
                candidateAcademies = Array.from(byId.values());
            }
        }

        let adminFoundButWrongPass = false;
        let blockedError = null;
        const matchedEntries = [];

        for (const cand of candidateAcademies) {
            const { data: admin, error } = await supabase
                .from('admins')
                .select('*')
                .eq('academia_id', cand.id)
                .ilike('email', lowerEmail)
                .maybeSingle();

            if (!error && admin) {
                const stored = String(admin.password_hash || '').trim();
                if (stored && stored === trimmedPass) {
                    const blocked = demoAccessBlocked(admin);
                    if (blocked) {
                        blockedError = blocked;
                    } else {
                        matchedEntries.push({ kind: 'admin', academy: cand, admin });
                        continue;
                    }
                } else {
                    adminFoundButWrongPass = true;
                }
            }

            const { data: candidateStudents, error: studentErr } = await supabase
                .from('students')
                .select(STUDENT_LIST_COLS)
                .eq('academia_id', cand.id)
                .ilike('email', lowerEmail)
                .order('id', { ascending: true });

            if (!studentErr && candidateStudents && candidateStudents.length > 0) {
                const matchingStudents = candidateStudents.filter(
                    (st) => st.password && st.password.trim().toLowerCase() === trimmedPass.toLowerCase()
                );
                if (matchingStudents.length > 0) {
                    const blocked = demoAccessBlocked(matchingStudents[0]);
                    if (blocked) {
                        blockedError = blocked;
                    } else {
                        matchedEntries.push({ kind: 'student', academy: cand, matchingStudents });
                    }
                }
            }
        }

        if (matchedEntries.length > 1) {
            return res.json({
                success: true,
                selectAcademy: true,
                academies: matchedEntries.map((m) => publicAcademyPayload(m.academy)),
            });
        }

        if (matchedEntries.length === 1) {
            const entry = matchedEntries[0];
            if (entry.kind === 'admin') {
                const { admin, academy: targetAc } = entry;
                const token = signToken({
                    role: admin.role || 'superadmin',
                    email: admin.email,
                    academia_id: targetAc.id,
                    sede_id: admin.sede_id || null,
                }, sessionHours(admin));
                return res.json({
                    success: true,
                    role: admin.role,
                    sedeId: admin.sede_id,
                    email: admin.email,
                    academiaId: targetAc.id,
                    academy: publicAcademyPayload(targetAc),
                    token,
                });
            }
            const { matchingStudents, academy: targetAc } = entry;
            const formattedOptions = matchingStudents.map((st) => {
                const formatted = formatStudent(st);
                delete formatted.password;
                const optToken = signToken({
                    role: 'student',
                    email: st.email,
                    academia_id: targetAc.id,
                    sede_id: st.sede_id || null,
                    user_id: st.id,
                }, sessionHours(st));
                return { ...formatted, token: optToken };
            });

            return res.json({
                success: true,
                role: 'student',
                token: formattedOptions[0].token,
                academiaId: targetAc.id,
                academy: publicAcademyPayload(targetAc),
                student: formattedOptions[0],
                students: formattedOptions,
            });
        }

        if (blockedError) {
            return res.status(401).json({ success: false, error: blockedError });
        }
        if (adminFoundButWrongPass) {
            return res.status(401).json({ success: false, error: 'Contraseña incorrecta' });
        }
        return res.status(401).json({ success: false, error: 'Correo o contraseña incorrecta' });
    } catch (error) {
        console.error("Login Error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// --- WHATSAPP API INTEGRATION ENDPOINTS (Meta Cloud API · Plantillas UTILITY) ---
// Academias excluidas explícitamente de mensajería DP Academias (demo pública y externas como Alliance)
const WHATSAPP_EXCLUDED_ACADEMY_IDS = new Set([1, 6]);
const WHATSAPP_EXCLUDED_SLUGS = new Set(['dpdemo', 'allianceprovidencia']);

function isWhatsAppAcademyExcluded(academiaId, slug = '') {
    if (WHATSAPP_EXCLUDED_ACADEMY_IDS.has(Number(academiaId))) return true;
    const cleanSlug = String(slug || '').trim().toLowerCase();
    return Boolean(cleanSlug && WHATSAPP_EXCLUDED_SLUGS.has(cleanSlug));
}

function formatWhatsAppPlanName(rawPlan, pendingPromo = null) {
    const clean = String(rawPlan || '').trim();
    let label = clean;
    const lower = clean.toLowerCase();
    if (!clean) {
        label = 'Mensualidad';
    } else if (/^1(x)?$/i.test(clean) || lower === '1 x semana' || lower === '1x semana') {
        label = 'Plan 1x Semana';
    } else if (/^2(x)?$/i.test(clean) || lower === '2 x semana' || lower === '2x semana') {
        label = 'Plan 2x Semana';
    } else if (/^3(x)?$/i.test(clean) || lower === '3 x semana' || lower === '3x semana') {
        label = 'Plan 3x Semana';
    } else if (/^4(x)?$/i.test(clean) || lower === '4 x semana' || lower === '4x semana') {
        label = 'Plan 4x Semana';
    } else if (lower === 'ilimitado' || lower === 'full') {
        label = 'Plan Ilimitado';
    } else if (lower === 'full rana') {
        label = 'Plan Full Rana';
    } else if (lower === 'bjj' || lower === 'mma' || lower === 'bjj + mma' || lower === 'boxeo' || lower === 'karate') {
        label = `Plan ${clean}`;
    } else if (lower.startsWith('alliance_')) {
        const map = {
            alliance_adult_monthly: 'Plan Adulto Mensual',
            alliance_kids_monthly: 'Plan Kids Mensual',
            alliance_adult_auto_semiannual: 'Plan Adulto Semestral',
            alliance_adult_auto_annual: 'Plan Adulto Anual',
        };
        label = map[lower] || 'Mensualidad';
    } else if (!/^(plan|mensualidad|escuela|clase|promo)/i.test(clean)) {
        label = `Plan ${clean}`;
    }
    if (pendingPromo?.title) {
        return `${pendingPromo.title} (${label})`;
    }
    return label;
}

function isExcludedAdminOrSupportStudent(student, adminEmailSet) {
    if (!student) return true;
    const email = String(student.email || '').trim().toLowerCase();
    const idStr = String(student.id || '').trim().toLowerCase();
    const nameStr = String(student.name || '').trim().toLowerCase();
    const planStr = String(student.plan || '').trim().toLowerCase();
    if (email && (adminEmailSet.has(email) || email === 'contacto@dpsistemas.cl' || email.endsWith('@dpsistemas.cl'))) {
        return true;
    }
    if (nameStr === 'dp soporte' || idStr.includes('dp-test') || idStr.includes('dp-diego') || idStr.includes('dp_soporte')) {
        return true;
    }
    if (planStr.includes('profesor') || planStr.includes('desc. 100%')) {
        return true;
    }
    return false;
}

// Marca determinista exclusivamente desde BD para WhatsApp (jamás depende de req.origin ni de otro tenant)
async function getDeterministicWhatsAppBrand(academiaId) {
    const numId = Number(academiaId);
    if (!numId) return null;
    const { data: row } = await supabase
        .from('academias')
        .select('id, slug, name, custom_domain')
        .eq('id', numId)
        .maybeSingle();
    if (!row) return null;
    const cleanDomain = String(row.custom_domain || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '').trim();
    const cleanSlug = String(row.slug || '').trim().toLowerCase();
    const loginUrl = cleanDomain
        ? `https://${cleanDomain}/acceso`
        : `https://academias.dpsistemas.cl/acceso${cleanSlug ? `?academia=${encodeURIComponent(cleanSlug)}` : ''}`;
    return {
        id: Number(row.id),
        slug: cleanSlug,
        name: String(row.name || '').trim(),
        customDomain: cleanDomain,
        loginUrl,
    };
}

function formatWhatsAppPhone(phone) {
    if (!phone) return '';
    let cleaned = String(phone).replace(/\D/g, '');
    if (cleaned.length === 9 && cleaned.startsWith('9')) {
        cleaned = '56' + cleaned;
    } else if (cleaned.length === 8) {
        cleaned = '569' + cleaned;
    }
    return cleaned;
}

function isWhatsAppCloudConfigured() {
    const token = String(process.env.WHATSAPP_API_TOKEN || '').trim();
    const phoneId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    return Boolean(token && phoneId && !token.startsWith('EAAG...'));
}

function formatDueDateEsCL(iso) {
    if (!iso) return 'próximamente';
    const dt = DateTime.fromISO(String(iso).slice(0, 10), { zone: 'America/Santiago' });
    if (!dt.isValid) return String(iso).slice(0, 10);
    return dt.setLocale('es').toFormat('dd LLL yyyy');
}

function buildWhatsAppReminderPreview({ firstName, academyName, planName, amount, dueLabel, loginUrl, stage = 'pre3' }) {
    const amountTxt = `$${Math.round(Number(amount) || 0).toLocaleString('es-CL')}`;
    if (stage === 'overdue' && String(process.env.WHATSAPP_OVERDUE_TEMPLATE_NAME || '').trim()) {
        return `Hola ${firstName}, te avisamos desde ${academyName} que tu ${planName} (${amountTxt}) venció el ${dueLabel}. Puedes regularizarlo ingresando a tu portal o app: ${loginUrl}`;
    }
    return `Hola ${firstName}, te escribimos desde ${academyName} para recordarte tu ${planName} (${amountTxt}), con vencimiento el ${dueLabel}. Puedes revisarlo o pagarlo ingresando a tu portal o app: ${loginUrl}`;
}

async function sendWhatsAppMonthlyTemplate({ phone, firstName, academyName, planName, amount, dueLabel, loginUrl, stage = 'pre3' }) {
    const formattedPhone = formatWhatsAppPhone(phone);
    if (!formattedPhone || formattedPhone.length < 10) {
        return { ok: false, mode: 'INVALID_PHONE', error: 'Teléfono inválido para WhatsApp.' };
    }
    const cleanFirst = String(firstName || 'Alumno').trim().split(/\s+/)[0] || 'Alumno';
    const cleanAcademy = String(academyName || 'Tu academia').trim();
    const cleanPlan = String(planName || 'Mensualidad').trim();
    const amountTxt = `$${Math.round(Number(amount) || 0).toLocaleString('es-CL')}`;
    const cleanDue = String(dueLabel || 'próximamente').trim();
    const cleanUrl = String(loginUrl || 'https://academias.dpsistemas.cl/acceso').trim();
    const preview = buildWhatsAppReminderPreview({
        firstName: cleanFirst,
        academyName: cleanAcademy,
        planName: cleanPlan,
        amount,
        dueLabel: cleanDue,
        loginUrl: cleanUrl,
        stage,
    });

    const overdueTpl = String(process.env.WHATSAPP_OVERDUE_TEMPLATE_NAME || 'dp_mensualidad_vencida').trim();
    const defaultTpl = String(process.env.WHATSAPP_TEMPLATE_NAME || 'dp_recordatorio_mensualidad').trim();
    const preferredTpl = (stage === 'overdue' && overdueTpl) ? overdueTpl : defaultTpl;
    const templateLang = String(process.env.WHATSAPP_TEMPLATE_LANG || 'es').trim();
    const apiUrl = String(process.env.WHATSAPP_API_URL || 'https://graph.facebook.com/v21.0').replace(/\/+$/, '');

    if (!isWhatsAppCloudConfigured()) {
        return {
            ok: true,
            mode: 'SIMULATION_MODE',
            recipient: formattedPhone,
            templateName: preferredTpl,
            preview,
            waMeUrl: `https://wa.me/${formattedPhone}?text=${encodeURIComponent(preview)}`,
        };
    }

    const token = String(process.env.WHATSAPP_API_TOKEN || '').trim();
    const phoneId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    const sendWithTemplate = async (tplName) => {
        const res = await fetch(`${apiUrl}/${phoneId}/messages`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: formattedPhone,
                type: 'template',
                template: {
                    name: tplName,
                    language: { code: templateLang },
                    components: [
                        {
                            type: 'body',
                            parameters: [
                                { type: 'text', text: cleanFirst },
                                { type: 'text', text: cleanAcademy },
                                { type: 'text', text: cleanPlan },
                                { type: 'text', text: amountTxt },
                                { type: 'text', text: cleanDue },
                                { type: 'text', text: cleanUrl },
                            ],
                        },
                    ],
                },
            }),
        });
        const body = await res.json().catch(() => ({}));
        return { res, body };
    };

    let usedTemplate = preferredTpl;
    let { res: apiRes, body: data } = await sendWithTemplate(usedTemplate);
    // Si la plantilla de vencido aún está en revisión en Meta (error 132001 / template not found), cae limpio a la plantilla aprobada
    if (!apiRes.ok && usedTemplate !== defaultTpl) {
        const errCode = Number(data?.error?.code || 0);
        const errMsg = String(data?.error?.message || '').toLowerCase();
        if (errCode === 132001 || errCode === 132015 || errMsg.includes('template') || errMsg.includes('exist')) {
            console.warn(`[WA] Plantilla ${usedTemplate} aún no disponible en Meta (${data?.error?.message}); usando ${defaultTpl}.`);
            usedTemplate = defaultTpl;
            ({ res: apiRes, body: data } = await sendWithTemplate(usedTemplate));
        }
    }
    if (!apiRes.ok) {
        return {
            ok: false,
            mode: 'LIVE_API',
            recipient: formattedPhone,
            templateName: usedTemplate,
            preview,
            error: data?.error?.message || `Error Meta API (${apiRes.status})`,
            details: data,
        };
    }
    return {
        ok: true,
        mode: 'LIVE_API',
        recipient: formattedPhone,
        templateName: usedTemplate,
        preview,
        providerMessageId: data?.messages?.[0]?.id || null,
        responseData: data,
    };
}

async function computeDueWhatsAppCandidates({ academiaId, sedeId, autoCfg }) {
    const numAcademyId = Number(academiaId);
    const numSedeId = Number(sedeId);
    const brand = await getDeterministicWhatsAppBrand(numAcademyId);
    if (!brand || isWhatsAppAcademyExcluded(numAcademyId, brand.slug)) {
        return {
            brand: brand || { id: numAcademyId, slug: '', name: '', loginUrl: '' },
            candidates: [],
            alreadySentCount: 0,
            excludedAcademy: true,
        };
    }

    const todayDt = DateTime.now().setZone('America/Santiago').startOf('day');
    const excludeInactiveDays = Math.max(15, Number(autoCfg?.whatsappExcludeInactiveDays) || 60);
    // Ciclo estándar DP Academias: 30 días desde el último pago (o validUntil exacto).
    // Solo usa día fijo si la sede lo eligió explícitamente en configuración.
    const cycleMode = autoCfg?.patCycleMode === 'fixed_day' ? 'fixed_day' : '30_days_from_first_payment';
    const reminderDay = Math.min(28, Math.max(1, Number(autoCfg?.reminderDay) || 5));

    const [{ data: students }, { data: activeSubs }, { data: sentLogs }, { data: academyAdmins }] = await Promise.all([
        supabase
            .from('students')
            .select('id, academia_id, sede_id, name, email, phone, plan, monthlyfee, ispaid, lastpaymentdate, lastpaymentmonth, joindate, ficha, history')
            .eq('academia_id', numAcademyId)
            .eq('sede_id', numSedeId),
        supabase
            .from('student_subscriptions')
            .select('student_id')
            .eq('academia_id', numAcademyId)
            .eq('status', 'authorized'),
        supabase
            .from('whatsapp_reminder_logs')
            .select('student_id, cycle_key, status')
            .eq('academia_id', numAcademyId)
            .eq('status', 'sent'),
        supabase
            .from('admins')
            .select('email')
            .eq('academia_id', numAcademyId),
    ]);

    const patStudentIds = new Set((activeSubs || []).map((r) => String(r.student_id)));
    const sentSet = new Set((sentLogs || []).map((l) => `${String(l.student_id)}|${String(l.cycle_key)}`));
    const adminEmailSet = new Set(
        (academyAdmins || []).map((a) => String(a.email || '').trim().toLowerCase()).filter(Boolean)
    );

    const candidates = [];
    let alreadySentCount = 0;

    for (const s of students || []) {
        // Triple candado de aislamiento multi-tenant: jamás cruzar academias ni sedes
        if (Number(s.academia_id) !== numAcademyId || Number(s.sede_id) !== numSedeId) continue;
        if (isExcludedAdminOrSupportStudent(s, adminEmailSet)) continue;

        const fee = Number(s.monthlyfee) || 0;
        if (fee <= 0) continue; // becado / sin cobro
        if (patStudentIds.has(String(s.id))) continue; // PAT automático activo
        const phone = formatWhatsAppPhone(s.phone);
        if (!phone || phone.length < 10) continue;

        const ficha = pickFicha(s);
        const lastPayIso = typeof s.lastpaymentdate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s.lastpaymentdate)
            ? s.lastpaymentdate.slice(0, 10)
            : null;

        // Excluir inactivos (marcados Inactivo sin pago vigente)
        if (ficha?.crossheroStatus === 'Inactivo' && !s.ispaid) {
            continue;
        }
        const rawValidUntil = ficha?.validUntil ? String(ficha.validUntil).slice(0, 10) : '';
        const validUntilDt = /^\d{4}-\d{2}-\d{2}$/.test(rawValidUntil)
            ? DateTime.fromISO(rawValidUntil, { zone: 'America/Santiago' }).startOf('day')
            : null;
        const rawBillingStart = normalizeIsoDateOnly(ficha?.billingStartDate);
        const billingStartDt = rawBillingStart
            ? DateTime.fromISO(rawBillingStart, { zone: 'America/Santiago' }).startOf('day')
            : null;
        const usesBillingStartForFirstCycle = Boolean(
            billingStartDt?.isValid && (!lastPayIso || lastPayIso < rawBillingStart)
        );

        // Excluir cuentas que nunca han registrado pago en la app (ni validUntil ni fecha de inicio programada)
        if (!validUntilDt?.isValid && !lastPayIso && !(usesBillingStartForFirstCycle && !s.ispaid)) {
            continue;
        }

        // Excluir alumnos inactivos > N días desde su último pago (cuando no tienen vigencia futura)
        if (!validUntilDt?.isValid && lastPayIso) {
            const lpDt = DateTime.fromISO(lastPayIso, { zone: 'America/Santiago' }).startOf('day');
            if (lpDt.isValid && !s.ispaid && todayDt.diff(lpDt, 'days').days >= excludeInactiveDays) {
                continue;
            }
        }

        let dueDt = null;
        if (validUntilDt?.isValid) {
            dueDt = validUntilDt;
        } else if (usesBillingStartForFirstCycle && !s.ispaid) {
            dueDt = billingStartDt;
        } else if (cycleMode === '30_days_from_first_payment' && lastPayIso) {
            dueDt = DateTime.fromISO(lastPayIso, { zone: 'America/Santiago' }).startOf('day').plus({ days: 30 });
        } else if (cycleMode === 'fixed_day' && !s.ispaid) {
            dueDt = todayDt.set({ day: Math.min(reminderDay, todayDt.daysInMonth) });
        }

        if (!dueDt?.isValid) continue;
        const dueIso = dueDt.toISODate();
        const daysUntil = Math.round(dueDt.diff(todayDt, 'days').days);

        // Dos avisos por ciclo:
        // 1) pre3: 1 a 3 días antes del vencimiento
        // 2) overdue: día de vencimiento hasta 7 días vencido (solo si venció; si pagó adelantado dueDt ya es futuro)
        let stage = null;
        let cycleKey = null;
        if (daysUntil >= 1 && daysUntil <= 3) {
            stage = 'pre3';
            cycleKey = `${dueIso}:pre3`;
        } else if (daysUntil <= 0 && daysUntil >= -7) {
            stage = 'overdue';
            cycleKey = `${dueIso}:overdue`;
        } else {
            continue;
        }

        const alreadySentThisStage = sentSet.has(`${String(s.id)}|${cycleKey}`)
            || (stage === 'pre3' && sentSet.has(`${String(s.id)}|${dueIso}`));
        if (alreadySentThisStage) {
            alreadySentCount++;
            continue;
        }

        const pendingPromo = !s.ispaid ? ficha?.pendingPromo : null;
        const chargeAmount = pendingPromo && Number(pendingPromo.totalCharge) > 0 ? Number(pendingPromo.totalCharge) : fee;
        const planDisplay = formatWhatsAppPlanName(s.plan, pendingPromo);
        const dueLabel = formatDueDateEsCL(dueIso);
        const firstName = String(s.name || 'Alumno').trim().split(/\s+/)[0] || 'Alumno';
        const preview = buildWhatsAppReminderPreview({
            firstName,
            academyName: brand.name,
            planName: planDisplay,
            amount: chargeAmount,
            dueLabel,
            loginUrl: brand.loginUrl,
            stage,
        });

        candidates.push({
            academiaId: numAcademyId,
            academiaSlug: brand.slug,
            sedeId: numSedeId,
            studentId: String(s.id),
            studentName: s.name,
            firstName,
            phone,
            planName: planDisplay,
            amount: chargeAmount,
            dueDate: dueIso,
            dueLabel,
            stage,
            cycleKey,
            academyName: brand.name,
            loginUrl: brand.loginUrl,
            preview,
        });
    }

    return { brand, candidates, alreadySentCount, excludedAcademy: false };
}

async function runWhatsAppRemindersForSede({ academiaId, sedeId, autoCfg, dryRun = false, onlyStudentId = null }) {
    const numAcademyId = Number(academiaId);
    const numSedeId = Number(sedeId);
    if (isWhatsAppAcademyExcluded(numAcademyId)) {
        return { mode: 'EXCLUDED_ACADEMY', eligible: 0, alreadySent: 0, sent: 0, failed: 0, candidates: [] };
    }
    const { brand, candidates, alreadySentCount, excludedAcademy } = await computeDueWhatsAppCandidates({
        academiaId: numAcademyId,
        sedeId: numSedeId,
        autoCfg,
    });
    if (excludedAcademy) {
        return { mode: 'EXCLUDED_ACADEMY', eligible: 0, alreadySent: 0, sent: 0, failed: 0, candidates: [] };
    }
    const filtered = onlyStudentId
        ? candidates.filter((c) => String(c.studentId) === String(onlyStudentId))
        : candidates;

    const configured = isWhatsAppCloudConfigured();
    if (dryRun || !configured) {
        return {
            mode: configured ? 'DRY_RUN' : 'SIMULATION_MODE',
            academiaId: numAcademyId,
            academyName: brand?.name || '',
            loginUrl: brand?.loginUrl || '',
            eligible: filtered.length,
            alreadySent: alreadySentCount,
            sent: 0,
            failed: 0,
            candidates: filtered,
        };
    }

    let sent = 0;
    let failed = 0;
    const results = [];
    for (const c of filtered) {
        // Verificación final de pertenencia antes de disparar la API de Meta
        if (Number(c.academiaId) !== numAcademyId || Number(c.sedeId) !== numSedeId || !c.academyName || !c.loginUrl) {
            continue;
        }
        const res = await sendWhatsAppMonthlyTemplate({
            phone: c.phone,
            firstName: c.firstName,
            academyName: c.academyName,
            planName: c.planName,
            amount: c.amount,
            dueLabel: c.dueLabel,
            loginUrl: c.loginUrl,
            stage: c.stage,
        });
        const status = res.ok ? 'sent' : 'failed';
        if (res.ok) sent++;
        else failed++;
        await supabase.from('whatsapp_reminder_logs').upsert({
            academia_id: numAcademyId,
            sede_id: numSedeId,
            student_id: c.studentId,
            student_name: c.studentName,
            phone: c.phone,
            cycle_key: c.cycleKey,
            due_date: c.dueDate,
            plan_name: c.planName,
            amount: c.amount,
            template_name: res.templateName || 'dp_recordatorio_mensualidad',
            status,
            provider_message_id: res.providerMessageId || null,
            error_detail: res.ok ? null : String(res.error || 'Error enviando WhatsApp').slice(0, 300),
            sent_at: new Date().toISOString(),
        }, { onConflict: 'academia_id,student_id,cycle_key' });
        results.push({ studentId: c.studentId, studentName: c.studentName, stage: c.stage, status, error: res.error || null });
    }

    return { mode: 'LIVE_API', eligible: filtered.length, alreadySent: alreadySentCount, sent, failed, results };
}

// Cron diario de recordatorios WhatsApp (09:30 hora de Chile · hasta 2 avisos por ciclo: -3 días y vencido)
cron.schedule('30 9 * * *', async () => {
    if (!isWhatsAppCloudConfigured()) return;
    try {
        console.log('[WA-CRON] Verificando recordatorios WhatsApp diarios (09:30 Chile)...');
        const { data: autoRows } = await supabase
            .from('news')
            .select('academia_id, sede_id, body')
            .eq('title', 'SYSTEM_AUTOMATION');
        for (const row of autoRows || []) {
            if (!row.academia_id || !row.sede_id || !row.body) continue;
            if (isWhatsAppAcademyExcluded(row.academia_id)) continue;
            let cfg = null;
            try { cfg = JSON.parse(row.body); } catch { continue; }
            if (cfg?.whatsappMonthlyReminder !== true) continue;
            const summary = await runWhatsAppRemindersForSede({
                academiaId: row.academia_id,
                sedeId: row.sede_id,
                autoCfg: cfg,
                dryRun: false,
            });
            if (summary.sent > 0 || summary.failed > 0) {
                console.log(`[WA-CRON] Academia ${row.academia_id} Sede ${row.sede_id}: ${summary.sent} enviados, ${summary.failed} fallidos.`);
            }
        }
    } catch (e) {
        console.error('[WA-CRON ERROR]:', e.message);
    }
}, { scheduled: true, timezone: 'America/Santiago' });

// Check WhatsApp API status
app.get('/api/whatsapp/status', (req, res) => {
    const isConfigured = isWhatsAppCloudConfigured();
    res.json({
        configured: isConfigured,
        phoneId: process.env.WHATSAPP_PHONE_NUMBER_ID || 'Sin configurar',
        templateName: process.env.WHATSAPP_TEMPLATE_NAME || 'dp_recordatorio_mensualidad',
        overdueTemplateName: process.env.WHATSAPP_OVERDUE_TEMPLATE_NAME || null,
        templateLang: process.env.WHATSAPP_TEMPLATE_LANG || 'es',
        mode: isConfigured ? 'PRODUCTION_API' : 'SIMULATION_MODE',
    });
});

app.get('/api/admin/whatsapp/summary', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isAdminRole(req.auth?.role)) return res.status(403).json({ error: 'Solo administradores.' });
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede inválida.' });

        const [{ data: autoRow }, { data: logs }] = await Promise.all([
            supabase.from('news').select('body').eq('title', 'SYSTEM_AUTOMATION').eq('academia_id', academiaId).eq('sede_id', sedeId).maybeSingle(),
            supabase.from('whatsapp_reminder_logs').select('*').eq('academia_id', academiaId).order('sent_at', { ascending: false }).limit(25),
        ]);
        let autoCfg = { reminderDay: 5, patCycleMode: '30_days_from_first_payment', whatsappMonthlyReminder: false, whatsappExcludeInactiveDays: 60 };
        if (autoRow?.body) {
            try { autoCfg = { ...autoCfg, ...JSON.parse(autoRow.body) }; } catch { /* noop */ }
        }
        const { brand, candidates, alreadySentCount, excludedAcademy } = await computeDueWhatsAppCandidates({ academiaId, sedeId, autoCfg });
        const samplePreview = candidates[0]?.preview || buildWhatsAppReminderPreview({
            firstName: 'Camila',
            academyName: brand.name || 'Tu Academia',
            planName: 'Plan Mensual',
            amount: 40000,
            dueLabel: formatDueDateEsCL(DateTime.now().setZone('America/Santiago').plus({ days: 3 }).toISODate()),
            loginUrl: brand.loginUrl || 'https://academias.dpsistemas.cl/acceso',
        });

        res.json({
            configured: isWhatsAppCloudConfigured(),
            excludedAcademy: Boolean(excludedAcademy),
            academyName: brand.name,
            loginUrl: brand.loginUrl,
            templateName: process.env.WHATSAPP_TEMPLATE_NAME || 'dp_recordatorio_mensualidad',
            overdueTemplateName: process.env.WHATSAPP_OVERDUE_TEMPLATE_NAME || null,
            templateLang: process.env.WHATSAPP_TEMPLATE_LANG || 'es',
            candidatesCount: candidates.length,
            alreadySentThisCycle: alreadySentCount,
            candidates: candidates.slice(0, 25),
            logs: logs || [],
            samplePreview,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

function isDpPlatformOperator(req) {
    if (internalKeyOk(req)) return true;
    const email = String(req.auth?.email || '').trim().toLowerCase();
    return Boolean(isAdminRole(req.auth?.role) && (email === 'contacto@dpsistemas.cl' || email.endsWith('@dpsistemas.cl')));
}

app.get('/api/internal/whatsapp/summary', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const monthStartIso = DateTime.now().setZone('America/Santiago').startOf('month').toUTC().toISO();
        const [{ data: academies }, { data: sedes }, { data: autoRows }, { data: monthLogs }] = await Promise.all([
            supabase.from('academias').select('id, slug, name, custom_domain, status').order('id', { ascending: true }),
            supabase.from('sedes').select('id, academia_id, name').order('id', { ascending: true }),
            supabase.from('news').select('academia_id, sede_id, body').eq('title', 'SYSTEM_AUTOMATION'),
            supabase.from('whatsapp_reminder_logs').select('academia_id, status, sent_at').eq('status', 'sent').gte('sent_at', monthStartIso),
        ]);

        const autoMap = new Map();
        for (const r of autoRows || []) {
            try { autoMap.set(`${r.academia_id}:${r.sede_id}`, JSON.parse(r.body)); } catch { /* noop */ }
        }
        const monthSentByAc = new Map();
        for (const l of monthLogs || []) {
            const k = Number(l.academia_id);
            monthSentByAc.set(k, (monthSentByAc.get(k) || 0) + 1);
        }

        const items = [];
        for (const ac of academies || []) {
            if (isWhatsAppAcademyExcluded(ac.id, ac.slug)) continue;
            const acSedes = (sedes || []).filter((s) => Number(s.academia_id) === Number(ac.id));
            for (const s of acSedes) {
                const autoCfg = {
                    reminderDay: 5,
                    patCycleMode: '30_days_from_first_payment',
                    whatsappMonthlyReminder: false,
                    whatsappExcludeInactiveDays: 60,
                    ...(autoMap.get(`${ac.id}:${s.id}`) || {}),
                };
                const { brand, candidates, alreadySentCount } = await computeDueWhatsAppCandidates({
                    academiaId: ac.id,
                    sedeId: s.id,
                    autoCfg,
                });
                const pre3Count = candidates.filter((c) => c.stage === 'pre3').length;
                const overdueCount = candidates.filter((c) => c.stage === 'overdue').length;
                const monthSent = monthSentByAc.get(Number(ac.id)) || 0;
                items.push({
                    academiaId: Number(ac.id),
                    sedeId: Number(s.id),
                    slug: ac.slug,
                    academyName: brand.name,
                    sedeName: s.name,
                    loginUrl: brand.loginUrl,
                    waEnabled: autoCfg.whatsappMonthlyReminder === true,
                    candidatesCount: candidates.length,
                    pre3Count,
                    overdueCount,
                    alreadySentThisCycle: alreadySentCount,
                    monthSent,
                    estimatedUsdToday: Number((candidates.length * 0.02).toFixed(2)),
                    candidates: candidates.slice(0, 40),
                });
            }
        }

        const totalToday = items.reduce((a, x) => a + x.candidatesCount, 0);
        const totalMonthSent = (monthLogs || []).length;
        res.json({
            configured: isWhatsAppCloudConfigured(),
            templateName: process.env.WHATSAPP_TEMPLATE_NAME || 'dp_recordatorio_mensualidad',
            overdueTemplateName: process.env.WHATSAPP_OVERDUE_TEMPLATE_NAME || 'dp_mensualidad_vencida',
            unitCostUsd: 0.02,
            totalToday,
            estimatedUsdToday: Number((totalToday * 0.02).toFixed(2)),
            totalMonthSent,
            estimatedUsdMonth: Number((totalMonthSent * 0.02).toFixed(2)),
            items,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/internal/whatsapp/run', async (req, res) => {
    if (!internalKeyOk(req)) return res.status(401).json({ error: 'No autorizado.' });
    try {
        const targetAcademiaId = req.body?.academiaId ? Number(req.body.academiaId) : null;
        const targetSedeId = req.body?.sedeId ? Number(req.body.sedeId) : null;
        const dryRun = req.body?.dryRun === true;

        if (targetAcademiaId && isWhatsAppAcademyExcluded(targetAcademiaId)) {
            return res.status(403).json({ error: 'Academia excluida de DP Academias WhatsApp.' });
        }

        const [{ data: sedes }, { data: autoRows }] = await Promise.all([
            supabase.from('sedes').select('id, academia_id, name'),
            supabase.from('news').select('academia_id, sede_id, body').eq('title', 'SYSTEM_AUTOMATION'),
        ]);
        const autoMap = new Map();
        for (const r of autoRows || []) {
            try { autoMap.set(`${r.academia_id}:${r.sede_id}`, JSON.parse(r.body)); } catch { /* noop */ }
        }

        const targets = (sedes || []).filter((s) => {
            if (isWhatsAppAcademyExcluded(s.academia_id)) return false;
            if (targetAcademiaId && Number(s.academia_id) !== targetAcademiaId) return false;
            if (targetSedeId && Number(s.id) !== targetSedeId) return false;
            const cfg = autoMap.get(`${s.academia_id}:${s.id}`);
            return targetAcademiaId ? true : cfg?.whatsappMonthlyReminder === true;
        });

        const results = [];
        let totalSent = 0;
        let totalFailed = 0;
        for (const s of targets) {
            const autoCfg = {
                reminderDay: 5,
                patCycleMode: '30_days_from_first_payment',
                whatsappMonthlyReminder: true,
                whatsappExcludeInactiveDays: 60,
                ...(autoMap.get(`${s.academia_id}:${s.id}`) || {}),
            };
            const summary = await runWhatsAppRemindersForSede({
                academiaId: s.academia_id,
                sedeId: s.id,
                autoCfg,
                dryRun,
            });
            totalSent += summary.sent || 0;
            totalFailed += summary.failed || 0;
            results.push({ academiaId: s.academia_id, sedeId: s.id, ...summary });
        }
        res.json({ dryRun, totalSent, totalFailed, results });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/whatsapp/test', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isDpPlatformOperator(req)) {
            return res.status(403).json({ error: 'Solo DP Sistemas puede ejecutar envíos manuales de WhatsApp.' });
        }
        const brand = await getDeterministicWhatsAppBrand(academiaId);
        if (!brand || isWhatsAppAcademyExcluded(academiaId, brand.slug)) {
            return res.status(403).json({ error: 'Esta academia está excluida del servicio WhatsApp de DP Academias.' });
        }
        const phone = String(req.body?.phone || '').trim();
        if (!phone) return res.status(400).json({ error: 'Ingresa un número de WhatsApp para enviar la prueba.' });
        const sampleDue = formatDueDateEsCL(DateTime.now().setZone('America/Santiago').plus({ days: 3 }).toISODate());
        const result = await sendWhatsAppMonthlyTemplate({
            phone,
            firstName: String(req.body?.firstName || 'Prueba'),
            academyName: brand.name,
            planName: formatWhatsAppPlanName(req.body?.planName || 'Plan Mensual'),
            amount: Number(req.body?.amount) || 40000,
            dueLabel: sampleDue,
            loginUrl: brand.loginUrl,
        });
        if (!result.ok) return res.status(502).json({ error: result.error, details: result.details });
        res.json(result);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/whatsapp/run-reminders', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if (!isDpPlatformOperator(req)) {
            return res.status(403).json({ error: 'Solo DP Sistemas puede ejecutar envíos manuales de WhatsApp.' });
        }
        const sedeId = await resolveSedeForAcademy(req, academiaId);
        if (!sedeId) return res.status(403).json({ error: 'Sede inválida.' });

        const { data: autoRow } = await supabase
            .from('news')
            .select('body')
            .eq('title', 'SYSTEM_AUTOMATION')
            .eq('academia_id', academiaId)
            .eq('sede_id', sedeId)
            .maybeSingle();
        let autoCfg = { reminderDay: 5, patCycleMode: '30_days_from_first_payment', whatsappMonthlyReminder: true, whatsappExcludeInactiveDays: 60 };
        if (autoRow?.body) {
            try { autoCfg = { ...autoCfg, ...JSON.parse(autoRow.body) }; } catch { /* noop */ }
        }
        const summary = await runWhatsAppRemindersForSede({
            academiaId,
            sedeId,
            autoCfg,
            dryRun: req.body?.dryRun === true,
            onlyStudentId: req.body?.studentId || null,
        });
        res.json(summary);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Send single WhatsApp message or template (restringido exclusivamente a operador DP Sistemas)
app.post('/api/whatsapp/send', async (req, res) => {
    try {
        if (!isDpPlatformOperator(req)) {
            return res.status(403).json({ error: 'Solo DP Sistemas puede ejecutar envíos manuales de WhatsApp.' });
        }
        const { phone, message, studentName, amount, planName, dueDate } = req.body;
        if (!phone) {
            return res.status(400).json({ error: 'Número de teléfono es requerido' });
        }
        const academiaId = tenantId(req) || await publicAcademyId(req);
        const brand = await getAcademyBrand(academiaId, req);
        const result = await sendWhatsAppMonthlyTemplate({
            phone,
            firstName: studentName || 'Alumno',
            academyName: brand.name,
            planName: planName || 'Mensualidad',
            amount: Number(amount) || 40000,
            dueLabel: dueDate ? formatDueDateEsCL(dueDate) : 'próximamente',
            loginUrl: brand.loginUrl,
        });
        if (!result.ok) {
            return res.status(502).json({ error: result.error, details: result.details });
        }
        res.json({
            success: true,
            mode: result.mode,
            recipient: result.recipient,
            message: message || result.preview,
            whatsappWebUrl: result.waMeUrl,
            providerMessageId: result.providerMessageId || null,
        });
    } catch (error) {
        console.error("❌ Error enviando WhatsApp:", error.message);
        res.status(500).json({ error: error.message });
    }
});

// Broadcast WhatsApp message to multiple students
app.post('/api/whatsapp/broadcast', async (req, res) => {
    try {
        const { studentsList, template } = req.body;
        if (!Array.isArray(studentsList) || studentsList.length === 0) {
            return res.status(400).json({ error: 'Lista de alumnos no válida' });
        }

        const academiaId = tenantId(req) || await publicAcademyId(req);
        const brand = await getAcademyBrand(academiaId, req);
        const results = [];
        for (const st of studentsList) {
            const formattedPhone = formatWhatsAppPhone(st.phone);
            if (!formattedPhone) continue;

            const finalMessage = (template || `Hola {nombre}, recordatorio de mensualidad ${brand.name}.`)
                .replace(/{nombre}/g, st.name || 'Alumno')
                .replace(/{monto}/g, st.monthlyFee ? `$${Number(st.monthlyFee).toLocaleString('es-CL')}` : '$40.000')
                .replace(/{dojo}/g, brand.name)
                .replace(/{link_pago}/g, brand.loginUrl);

            results.push({
                studentId: st.id,
                name: st.name,
                phone: formattedPhone,
                whatsappWebUrl: `https://wa.me/${formattedPhone}?text=${encodeURIComponent(finalMessage)}`
            });
        }

        res.json({
            success: true,
            totalRecipients: results.length,
            recipients: results
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

function slugifyEvent(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || `evento-${Date.now()}`;
}

function ageFromBirth(iso) {
    if (!iso) return null;
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y || !m || !d) return null;
    const now = new Date();
    let age = now.getFullYear() - y;
    const md = now.getMonth() + 1 - m;
    if (md < 0 || (md === 0 && now.getDate() < d)) age -= 1;
    return age;
}

function mapEvent(row, registered = 0) {
    const rawCats = Array.isArray(row.categories) ? row.categories : [];
    const cfg = rawCats.find((c) => c && typeof c === 'object' && c._config);
    const categories = rawCats.filter((c) => !(c && typeof c === 'object' && c._config));
    return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description || '',
        photo: row.photo || '',
        rulesUrl: row.rules_url || '',
        rulesName: row.rules_name || '',
        date: row.event_date || '',
        startTime: row.start_time || '',
        endTime: row.end_time || '',
        address: row.address || '',
        capacity: row.capacity,
        paid: row.paid !== false,
        price: Number(row.price) || 0,
        ticketPrice: Number(row.ticket_price) || 0,
        ticketCapacity: row.ticket_capacity == null ? null : Number(row.ticket_capacity),
        status: row.status || 'draft',
        requireCategory: cfg ? Boolean(cfg.requireCategory) : false,
        allowSpectator: cfg && cfg.allowSpectator === false ? false : true,
        minimalFields: cfg ? Boolean(cfg.minimalFields) : false,
        categories,
        createdAt: row.created_at,
        registered,
    };
}

function mapRegistration(row) {
    const ibjjf = calculateIBJJFCategory(row.birth_date, row.weight, row.gender, row.belt || 'WHITE');
    const categoryName = ibjjf.ready ? ibjjf.fullCategoryString : (row.category_name || '');
    return {
        id: row.id,
        eventId: row.event_id,
        kind: row.kind === 'student' ? 'student' : (row.kind === 'spectator' ? 'spectator' : 'guest'),
        studentId: row.student_id || null,
        name: row.name,
        email: row.email || '',
        phone: row.phone || '',
        documentId: row.document_id || '',
        birthDate: row.birth_date || '',
        age: ibjjf.age || row.age,
        weight: row.weight == null ? null : Number(row.weight),
        gender: row.gender || '',
        belt: row.belt || '',
        academy: row.academy || '',
        categoryId: categoryName,
        categoryName,
        amount: Number(row.amount) || 0,
        status: row.status === 'paid' ? 'paid' : 'pending',
        method: row.method || '',
        createdAt: row.created_at,
    };
}

function eventPayload(body, existing) {
    const title = (body.title || existing?.title || '').trim();
    const slug = slugifyEvent(body.slug || existing?.slug || title);
    return {
        title: title || 'Evento',
        slug,
        description: body.description ?? existing?.description ?? '',
        photo: persistMedia(body.photo ?? existing?.photo) || '',
        rules_url: body.rulesUrl ?? body.rules_url ?? existing?.rules_url ?? '',
        rules_name: body.rulesName ?? body.rules_name ?? existing?.rules_name ?? '',
        event_date: body.date ?? body.event_date ?? existing?.event_date ?? null,
        start_time: body.startTime ?? body.start_time ?? existing?.start_time ?? '',
        end_time: body.endTime ?? body.end_time ?? existing?.end_time ?? '',
        address: body.address ?? existing?.address ?? '',
        capacity: body.capacity === '' || body.capacity === undefined ? (existing?.capacity ?? null) : (body.capacity == null ? null : Number(body.capacity)),
        paid: body.paid === undefined ? (existing ? existing.paid !== false : true) : !!body.paid,
        price: body.price === undefined ? Number(existing?.price || 0) : Number(body.price) || 0,
        ticket_price: body.ticketPrice === undefined && body.ticket_price === undefined
            ? Number(existing?.ticket_price || 0)
            : Number(body.ticketPrice ?? body.ticket_price ?? 0),
        ticket_capacity: body.ticketCapacity === undefined && body.ticket_capacity === undefined
            ? (existing?.ticket_capacity ?? null)
            : (body.ticketCapacity === '' || body.ticket_capacity === '' || body.ticketCapacity == null && body.ticket_capacity == null ? null : Number(body.ticketCapacity ?? body.ticket_capacity)),
        status: body.status === 'published' || body.status === 'draft' ? body.status : (existing?.status || 'draft'),
        categories: (() => {
            const existingRaw = Array.isArray(existing?.categories) ? existing.categories : [];
            const existingCfg = existingRaw.find((c) => c && typeof c === 'object' && c._config);
            const baseCats = (Array.isArray(body.categories) ? body.categories : existingRaw)
                .filter((c) => !(c && typeof c === 'object' && c._config));
            const requireCategory = body.requireCategory === undefined
                ? Boolean(existingCfg?.requireCategory)
                : Boolean(body.requireCategory);
            const allowSpectator = body.allowSpectator === undefined
                ? (existingCfg && existingCfg.allowSpectator === false ? false : true)
                : Boolean(body.allowSpectator);
            const minimalFields = body.minimalFields === undefined
                ? Boolean(existingCfg?.minimalFields)
                : Boolean(body.minimalFields);
            return [{ _config: true, requireCategory, allowSpectator, minimalFields }, ...baseCats];
        })(),
    };
}

app.get('/api/events/public', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        if (!academiaId) return res.json([]);
        const { data, error } = await supabase.from('events').select('*').eq('academia_id', academiaId).eq('status', 'published').order('event_date', { ascending: true });
        if (error) throw error;
        const ids = (data || []).map((e) => e.id);
        let athleteCounts = {};
        if (ids.length) {
            const { data: regs } = await supabase.from('event_registrations').select('event_id, kind').in('event_id', ids);
            (regs || []).forEach((r) => {
                if (r.kind !== 'spectator') athleteCounts[r.event_id] = (athleteCounts[r.event_id] || 0) + 1;
            });
        }
        res.json((data || []).map((row) => mapEvent(row, athleteCounts[row.id] || 0)));
    } catch (error) {
        res.status(500).json({ error: error.message, tableMissing: /events|relation/i.test(error.message || '') });
    }
});

app.get('/api/events/public/:slug', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        let q = supabase.from('events').select('*').eq('slug', req.params.slug);
        if (academiaId) q = q.eq('academia_id', academiaId);
        const { data, error } = await q.maybeSingle();
        if (error) throw error;
        if (!data || data.status !== 'published') return res.status(404).json({ error: 'Evento no publicado' });
        const { data: regs } = await supabase.from('event_registrations').select('id, kind').eq('event_id', data.id);
        const athletes = (regs || []).filter((r) => r.kind !== 'spectator').length;
        res.json(mapEvent(data, athletes));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/events', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { data, error } = await supabase.from('events').select('*').eq('academia_id', academiaId).order('created_at', { ascending: false });
        if (error) throw error;
        const ids = (data || []).map((e) => e.id);
        let counts = {};
        if (ids.length) {
            const { data: regs } = await supabase.from('event_registrations').select('event_id').in('event_id', ids);
            (regs || []).forEach((r) => { counts[r.event_id] = (counts[r.event_id] || 0) + 1; });
        }
        res.json((data || []).map((row) => mapEvent(row, counts[row.id] || 0)));
    } catch (error) {
        res.status(500).json({ error: error.message, tableMissing: /events|relation/i.test(error.message || '') });
    }
});

app.get('/api/events/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { data, error } = await supabase
            .from('events')
            .select('*')
            .eq('academia_id', academiaId)
            .or(`id.eq.${req.params.id},slug.eq.${req.params.id}`)
            .maybeSingle();
        if (error) throw error;
        if (!data) return res.status(404).json({ error: 'Evento no encontrado' });
        const { data: regs, error: regErr } = await supabase.from('event_registrations').select('*').eq('event_id', data.id).order('created_at', { ascending: false });
        if (regErr) throw regErr;
        res.json({ event: mapEvent(data, (regs || []).length), registrations: (regs || []).map(mapRegistration) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/events', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const row = eventPayload(req.body, null);
        const id = req.body.id || `ev${Date.now()}`;
        const { data, error } = await supabase.from('events').insert({ id, academia_id: academiaId, ...row }).select('*').single();
        if (error) throw error;
        res.status(201).json(mapEvent(data, 0));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/events/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { data: current, error: curErr } = await supabase.from('events').select('*').eq('id', req.params.id).eq('academia_id', academiaId).maybeSingle();
        if (curErr) throw curErr;
        if (!current) return res.status(404).json({ error: 'Evento no encontrado' });
        const row = eventPayload(req.body, current);
        let { data, error } = await supabase.from('events').update(row).eq('id', req.params.id).eq('academia_id', academiaId).select('*').single();
        if (error && (error.code === 'PGRST204' || /ticket_price|ticket_capacity/.test(error.message || ''))) {
            const fallback = { ...row };
            delete fallback.ticket_price;
            delete fallback.ticket_capacity;
            const retry = await supabase.from('events').update(fallback).eq('id', req.params.id).eq('academia_id', academiaId).select('*').single();
            data = retry.data;
            error = retry.error;
        }
        if (error) throw error;
        res.json(mapEvent(data, 0));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/events/:id', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        if ((await demoLockedFor(academiaId)) && req.params.id === 'ev1') return demoForbidden(res, 'events');
        const { error } = await supabase.from('events').delete().eq('id', req.params.id).eq('academia_id', academiaId);
        if (error) throw error;
        res.json({ ok: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

function normalizeDocument(raw) {
    return String(raw || '').replace(/[^0-9kK]/g, '').toUpperCase();
}

async function createEventCheckoutPreference(event, registration, brand, req) {
    const amount = Number(registration.amount || 0);
    if (amount <= 0) return { checkoutUrl: null, mpConfigured: false };
    try {
        const { data: sedes } = await supabase
            .from('sedes')
            .select('id')
            .eq('academia_id', event.academia_id)
            .order('id', { ascending: true })
            .limit(1);
        const targetSedeId = sedes?.[0]?.id || null;
        if (!targetSedeId) return { checkoutUrl: null, mpConfigured: false };

        const mpClient = await getMPClientForSede(targetSedeId, event.academia_id);
        if (!mpClient) return { checkoutUrl: null, mpConfigured: false };

        const { data: acRow } = await supabase
            .from('academias')
            .select('mp_pass_fee')
            .eq('id', event.academia_id)
            .maybeSingle();
        const unitPrice = acRow?.mp_pass_fee !== false ? calculateSurcharge(amount).chargeAmount : amount;

        const returnBase = `${getReturnSiteUrl(req, brand)}/evento/${encodeURIComponent(event.slug)}`;
        const webhookUrl = `${getBackendPublicUrl(req)}/api/webhooks?sede_id=${targetSedeId}`;

        const preference = new Preference(mpClient);
        const result = await preference.create({
            body: {
                items: [
                    {
                        id: registration.id,
                        title: `${event.title} · ${brand.name} (${registration.name})`,
                        quantity: 1,
                        currency_id: 'CLP',
                        unit_price: unitPrice,
                    },
                ],
                payer: registration.email ? { email: registration.email } : undefined,
                external_reference: `event:${event.id}:${registration.id}`,
                metadata: {
                    type: 'event',
                    event_id: event.id,
                    registration_id: registration.id,
                    academia_id: event.academia_id,
                    sede_id: targetSedeId,
                    kind: registration.kind,
                },
                back_urls: {
                    success: `${returnBase}?pago=ok&reg=${encodeURIComponent(registration.id)}`,
                    failure: `${returnBase}?pago=error&reg=${encodeURIComponent(registration.id)}`,
                    pending: `${returnBase}?pago=pendiente&reg=${encodeURIComponent(registration.id)}`,
                },
                auto_return: 'approved',
                notification_url: webhookUrl,
            },
        });
        return { checkoutUrl: result.init_point || null, mpConfigured: true, chargedAmount: unitPrice };
    } catch (err) {
        console.error('[EVENT CHECKOUT MP ERROR]', err.message);
        return { checkoutUrl: null, mpConfigured: false };
    }
}

app.post('/api/events/:id/register', async (req, res) => {
    try {
        const academiaId = await publicAcademyId(req);
        let evQ = supabase.from('events').select('*').or(`id.eq.${req.params.id},slug.eq.${req.params.id}`);
        if (academiaId) evQ = evQ.eq('academia_id', academiaId);
        const { data: event, error: evErr } = await evQ.maybeSingle();
        if (evErr) throw evErr;
        if (!event) return res.status(404).json({ error: 'Evento no encontrado' });
        if (event.status !== 'published') return res.status(400).json({ error: 'El evento aún no está publicado.' });
        const brand = await getAcademyBrand(event.academia_id, req);

        let kind = req.body.kind === 'student' ? 'student' : (req.body.kind === 'spectator' ? 'spectator' : 'guest');
        const { data: existingRegs } = await supabase.from('event_registrations').select('id, kind, document_id').eq('event_id', event.id);
        const athleteCount = (existingRegs || []).filter((r) => r.kind !== 'spectator').length;
        const ticketCount = (existingRegs || []).filter((r) => r.kind === 'spectator').length;

        if (kind !== 'spectator' && event.capacity && athleteCount >= event.capacity) {
            return res.status(400).json({ error: 'Cupos agotados.' });
        }
        if (kind === 'spectator' && event.ticket_capacity && ticketCount >= Number(event.ticket_capacity)) {
            return res.status(400).json({ error: 'Entradas de asistente agotadas.' });
        }

        let studentId = kind === 'student' ? String(req.body.studentId || '') : '';
        const email = String(req.body.email || '').trim().toLowerCase();
        const name = String(req.body.name || '').trim();
        const documentId = String(req.body.documentId || '').trim();
        const docKey = normalizeDocument(documentId);
        if (!name) return res.status(400).json({ error: 'Nombre requerido' });

        const evCfg = mapEvent(event, 0);
        if (kind === 'spectator') {
            if (evCfg.allowSpectator === false) {
                return res.status(400).json({ error: 'Este evento es solo para participantes inscritos (no tiene entrada de espectador).' });
            }
            if (docKey.length < 7) return res.status(400).json({ error: 'RUT requerido para la entrada nominativa.' });
            const dupDoc = (existingRegs || []).some((r) => r.kind === 'spectator' && normalizeDocument(r.document_id) === docKey);
            if (dupDoc) return res.status(400).json({ error: 'Este RUT ya tiene una entrada para este evento.' });
            const ticketPrice = Number(event.ticket_price || 0);
            const paidEvent = event.paid !== false && ticketPrice > 0;
            const row = {
                id: `er${Date.now()}`,
                academia_id: event.academia_id,
                event_id: event.id,
                kind: 'spectator',
                student_id: null,
                name,
                email,
                phone: String(req.body.phone || '').trim(),
                document_id: documentId,
                birth_date: '',
                age: null,
                weight: null,
                gender: '',
                belt: '',
                academy: '',
                category_id: 'entrada',
                category_name: 'Entrada asistente',
                amount: ticketPrice,
                status: paidEvent ? 'pending' : 'paid',
                method: req.body.method || (paidEvent ? 'Mercado Pago' : 'Gratis'),
            };
            const { data, error } = await supabase.from('event_registrations').insert(row).select('*').single();
            if (error) throw error;
            const mp = paidEvent ? await createEventCheckoutPreference(event, data, brand, req) : { checkoutUrl: null, mpConfigured: false };
            return res.status(201).json({ ...mapRegistration(data), ...mp });
        }

        // Auto-vincular si el correo corresponde a un alumno activo de esta academia
        if (!studentId && email) {
            const { data: matchedStudent } = await supabase
                .from('students')
                .select('id')
                .eq('academia_id', event.academia_id)
                .ilike('email', email)
                .limit(1)
                .maybeSingle();
            if (matchedStudent?.id) {
                studentId = String(matchedStudent.id);
                kind = 'student';
            }
        }

        if (evCfg.minimalFields && docKey.length < 7) {
            return res.status(400).json({ error: 'RUT requerido para inscribirte.' });
        }
        if (studentId) {
            const { data: dup } = await supabase.from('event_registrations').select('id').eq('event_id', event.id).eq('student_id', studentId).maybeSingle();
            if (dup) return res.status(400).json({ error: 'Este alumno ya está inscrito.' });
        } else if (email) {
            const { data: dup } = await supabase.from('event_registrations').select('id').eq('event_id', event.id).eq('email', email).maybeSingle();
            if (dup) return res.status(400).json({ error: 'Este correo ya está inscrito.' });
        } else if (docKey.length >= 7) {
            const dupDoc = (existingRegs || []).some((r) => r.kind !== 'spectator' && normalizeDocument(r.document_id) === docKey);
            if (dupDoc) return res.status(400).json({ error: 'Este RUT ya está inscrito en el evento.' });
        }

        const birthDate = req.body.birthDate || '';
        const ibjjf = calculateIBJJFCategory(birthDate, req.body.weight, req.body.gender, req.body.belt || 'WHITE');
        if (evCfg.requireCategory && !ibjjf.ready) {
            return res.status(400).json({ error: 'Este evento requiere fecha de nacimiento, peso, género y cinturón para calcular tu categoría.' });
        }
        const categoryName = ibjjf.ready ? ibjjf.fullCategoryString : 'Participante';
        const amount = Number(event.price || 0);
        const paidEvent = event.paid !== false && amount > 0;
        const externalAcademy = String(req.body.academy || '').trim();
        const row = {
            id: `er${Date.now()}`,
            academia_id: event.academia_id,
            event_id: event.id,
            kind,
            student_id: studentId || null,
            name,
            email,
            phone: String(req.body.phone || '').trim(),
            document_id: documentId,
            birth_date: birthDate,
            age: ibjjf.age || null,
            weight: req.body.weight ? Number(req.body.weight) : null,
            gender: req.body.gender || '',
            belt: req.body.belt || '',
            academy: kind === 'guest' ? (externalAcademy || 'Academia externa') : brand.name,
            category_id: ibjjf.ready ? ibjjf.fullCategoryString : 'participante',
            category_name: categoryName,
            amount,
            status: paidEvent ? 'pending' : 'paid',
            method: req.body.method || (paidEvent ? 'Mercado Pago' : 'Gratis'),
        };
        const { data, error } = await supabase.from('event_registrations').insert(row).select('*').single();
        if (error) throw error;
        if (!paidEvent && data?.email) {
            sendEventWelcomeEmail(brand, event, data).catch((err) =>
                console.error('❌ Event welcome email error:', err.message)
            );
        }
        const mp = paidEvent ? await createEventCheckoutPreference(event, data, brand, req) : { checkoutUrl: null, mpConfigured: false };
        res.status(201).json({ ...mapRegistration(data), ...mp });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/events/:id/registrations/:rid', async (req, res) => {
    try {
        const academiaId = academyIdOr401(req, res);
        if (!academiaId) return;
        const { data: ev } = await supabase.from('events').select('*').eq('id', req.params.id).eq('academia_id', academiaId).maybeSingle();
        if (!ev) return res.status(404).json({ error: 'Evento no encontrado en esta academia.' });
        const { data: prev } = await supabase.from('event_registrations').select('status').eq('id', req.params.rid).eq('event_id', req.params.id).maybeSingle();
        const patch = {};
        if (req.body.status) patch.status = req.body.status === 'paid' ? 'paid' : 'pending';
        if (req.body.method) patch.method = req.body.method;
        const { data, error } = await supabase.from('event_registrations').update(patch).eq('id', req.params.rid).eq('event_id', req.params.id).select('*').single();
        if (error) throw error;
        if (patch.status === 'paid' && prev?.status !== 'paid' && data?.email) {
            const brand = await getAcademyBrand(academiaId, req);
            sendEventWelcomeEmail(brand, ev, data).catch((err) =>
                console.error('❌ Event welcome email error:', err.message)
            );
        }
        res.json(mapRegistration(data));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/telemetry', async (req, res) => {
    try {
        const raw = Array.isArray(req.body?.events) ? req.body.events : [req.body];
        const rows = raw.slice(0, 20).map((ev, i) => ({
            id: `c_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 7)}`,
            session_id: String(ev?.sessionId || 'anon').slice(0, 80),
            path: String(ev?.path || '').slice(0, 180),
            module: String(ev?.module || '').slice(0, 40),
            role: String(ev?.role || '').slice(0, 40),
            email: String(ev?.email || '').slice(0, 120),
            label: String(ev?.label || '').slice(0, 80),
            tag: String(ev?.tag || '').slice(0, 20),
        })).filter((row) => row.label);
        if (!rows.length) return res.json({ ok: true, saved: 0 });
        const { error } = await supabase.from('demo_clicks').insert(rows);
        if (error) throw error;
        const { count } = await supabase.from('demo_clicks').select('id', { count: 'exact', head: true });
        if ((count || 0) > 400) {
            const extra = (count || 0) - 400;
            const { data: oldRows } = await supabase.from('demo_clicks').select('id').order('created_at', { ascending: true }).limit(extra);
            const ids = (oldRows || []).map((r) => r.id);
            if (ids.length) await supabase.from('demo_clicks').delete().in('id', ids);
        }
        res.json({ ok: true, saved: rows.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/telemetry', async (req, res) => {
    const expected = process.env.TELEMETRY_KEY || 'dp-interno-26';
    const got = String(req.headers['x-telemetry-key'] || req.query.key || '');
    if (!got || got !== expected) return res.status(401).json({ error: 'No autorizado' });
    try {
        const { data, error } = await supabase
            .from('demo_clicks')
            .select('id, created_at, session_id, path, module, role, email, label, tag')
            .order('created_at', { ascending: false })
            .limit(200);
        if (error) throw error;
        res.json(data || []);
    } catch (error) {
        res.status(500).json({ error: error.message, tableMissing: /demo_clicks|relation/i.test(error.message || '') });
    }
});

app.listen(PORT, () => {
    const projectRef = supabaseUrl.replace('https://', '').split('.')[0] || '(sin proyecto)';
    console.log(`Server running on port ${PORT}`);
    console.log('- Supabase project:', projectRef);
    console.log("- MP Token exists:", !!process.env.VITE_MP_ACCESS_TOKEN);

    // Run initial sync on startup to catch any missed payments while server was sleeping
    setTimeout(async () => {
        console.log('[STARTUP] Running initial payment sync...');
        try {
            const result = await syncTransferPayments();
            console.log(`[STARTUP] Initial sync complete: ${result.synced} payments synced`);
        } catch (e) {
            console.error('[STARTUP] Initial sync failed:', e.message);
        }
    }, 5000);

    // Self-ping every 14 minutes (no apuntar al backend de Ranas)
    const BACKEND_URL = process.env.BACKEND_URL || `http://localhost:${PORT}`;
    setInterval(() => {
        fetch(`${BACKEND_URL}/health`)
            .then(r => r.json())
            .then(d => console.log(`[KEEP-ALIVE] Ping OK - uptime: ${Math.round(d.uptime)}s`))
            .catch(e => console.error('[KEEP-ALIVE] Ping failed:', e.message));
    }, 14 * 60 * 1000); // 14 minutes
});
