import { useEffect, useState, type FormEvent } from 'react';
import { Building2, Copy, ExternalLink, Link2, Lock, Plus, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { BRAND, appPath } from './brand';
import './Onboarding.css';

type ClickRow = {
  id: string;
  created_at: string;
  session_id: string;
  path: string;
  module: string;
  role: string;
  email: string;
  label: string;
};

type OnboardingLink = {
  id: number;
  token: string;
  label: string;
  academy_name: string;
  slug_hint: string;
  custom_domain_hint: string;
  status: string;
  expires_at: string | null;
  created_at: string;
};

type OnboardingSubmission = {
  id: number;
  link_id: number | null;
  token: string;
  academy_name: string;
  slug: string;
  custom_domain: string;
  dns_owner: string;
  cta_label: string;
  discipline: string;
  color: string;
  login_theme: string;
  admin_name: string;
  admin_email: string;
  phone: string;
  sede_name: string;
  sede_address: string;
  payments_mode: string;
  dp_plan: string;
  notes: string;
  raw_payload?: {
    plansSummary?: string;
    scheduleSummary?: string;
    webSections?: string[];
    estimatedStudents?: number | null;
    hasStudentSpreadsheet?: boolean;
    hasOwnTerms?: boolean;
    billingRut?: string;
    billingName?: string;
  };
  status: string;
  academia_id: number | null;
  created_at: string;
};

type AcademyRow = {
  id: number;
  slug: string;
  name: string;
  custom_domain: string | null;
  logo_url: string;
  color: string;
  status: string;
  site_mode: 'coming_soon' | 'landing' | 'custom';
  tagline?: string;
  contact_email?: string;
  mp_pass_fee?: boolean;
  studentCount?: number;
};

type MpMetricsAcademy = {
  academiaId: number;
  slug: string;
  name: string;
  status: string;
  mpMode: 'oauth' | 'manual' | 'none';
  mpEmail: string | null;
  mpUserId: string | null;
  mpConnectedAt: string | null;
  monthTxCount: number;
  monthClp: number;
  totalTxCount: number;
  totalClp: number;
};

type MpMetricsPayload = {
  month: string;
  integratorId: string;
  totals: {
    monthTxCount: number;
    monthClp: number;
    totalTxCount: number;
    totalClp: number;
  };
  academies: MpMetricsAcademy[];
};

type WaInternalItem = {
  academiaId: number;
  sedeId: number;
  slug: string;
  academyName: string;
  sedeName: string;
  loginUrl: string;
  waEnabled: boolean;
  candidatesCount: number;
  pre3Count: number;
  overdueCount: number;
  alreadySentThisCycle: number;
  monthSent: number;
  estimatedUsdToday: number;
  candidates: Array<{
    studentId: string;
    studentName: string;
    planName: string;
    amount: number;
    dueLabel: string;
    stage: string;
    loginUrl: string;
    preview: string;
  }>;
};

type WaInternalPayload = {
  configured: boolean;
  templateName: string;
  overdueTemplateName: string;
  unitCostUsd: number;
  totalToday: number;
  estimatedUsdToday: number;
  totalMonthSent: number;
  estimatedUsdMonth: number;
  items: WaInternalItem[];
};

const KEY_STORAGE = 'dp_interno_key';

type Props = { apiUrl: string };

export default function InternalClicks({ apiUrl }: Props) {
  const [key, setKey] = useState(() => sessionStorage.getItem(KEY_STORAGE) || '');
  const [draft, setDraft] = useState('');
  const [tab, setTab] = useState<'academias' | 'mercadopago' | 'whatsapp' | 'onboarding' | 'clicks'>('academias');
  const [mpMetrics, setMpMetrics] = useState<MpMetricsPayload | null>(null);
  const [waInternal, setWaInternal] = useState<WaInternalPayload | null>(null);
  const [waRunningTarget, setWaRunningTarget] = useState<string | null>(null);
  const [waExpandedAc, setWaExpandedAc] = useState<number | null>(null);
  const [rows, setRows] = useState<ClickRow[]>([]);
  const [links, setLinks] = useState<OnboardingLink[]>([]);
  const [submissions, setSubmissions] = useState<OnboardingSubmission[]>([]);
  const [academies, setAcademies] = useState<AcademyRow[]>([]);
  const [academyDrafts, setAcademyDrafts] = useState<Record<number, AcademyRow>>({});
  const [savingAcademyId, setSavingAcademyId] = useState<number | null>(null);
  const [newAcadName, setNewAcadName] = useState('');
  const [newAcadSlug, setNewAcadSlug] = useState('');
  const [newAcadDomain, setNewAcadDomain] = useState('');
  const [newAcadEmail, setNewAcadEmail] = useState('');
  const [newAcadPass, setNewAcadPass] = useState('');
  const [newAcadColor, setNewAcadColor] = useState('#006970');
  const [newAcadLogo, setNewAcadLogo] = useState('');
  const [newAcadSede, setNewAcadSede] = useState('Sede Principal');
  const [newAcadSiteMode, setNewAcadSiteMode] = useState<'coming_soon' | 'landing' | 'custom'>('coming_soon');
  const [newAcadPassFee, setNewAcadPassFee] = useState(true);
  const [creatingAcademy, setCreatingAcademy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [unlocked, setUnlocked] = useState(!!sessionStorage.getItem(KEY_STORAGE));

  const [linkLabel, setLinkLabel] = useState('');
  const [customToken, setCustomToken] = useState('');
  const [academyHint, setAcademyHint] = useState('');
  const [domainHint, setDomainHint] = useState('');
  const [expiresHours, setExpiresHours] = useState('168');
  const [creatingLink, setCreatingLink] = useState(false);
  const [activatingId, setActivatingId] = useState<number | null>(null);
  const [activatedResult, setActivatedResult] = useState<{ name: string; domain: string; email: string; password: string } | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : BRAND.site;
  const linkHref = (token: string) => `${origin}${appPath(`/ingreso/${token}`)}`;

  const loadClicks = (secret: string) => {
    const url = `${apiUrl}/api/telemetry?key=${encodeURIComponent(secret)}`;
    return fetch(url)
      .then(async (res) => {
        if (res.status === 404) throw new Error('La API de producción aún no actualizó. Espera el deploy de Render y recarga.');
        if (res.status === 401) throw new Error('Clave incorrecta');
        if (!res.ok) throw new Error(`No se pudo leer la actividad (${res.status})`);
        return res.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Respuesta inválida de la API');
        setRows(data);
        setError('');
        setUnlocked(true);
        sessionStorage.setItem(KEY_STORAGE, secret);
      });
  };

  const loadOnboarding = (secret: string) => {
    return fetch(`${apiUrl}/api/internal/onboarding-links`, {
      headers: { 'X-Internal-Key': secret },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401) throw new Error('Clave inválida para gestión interna.');
        if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
        setLinks(Array.isArray(data.links) ? data.links : []);
        setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      });
  };

  const loadAcademies = (secret: string) => {
    return fetch(`${apiUrl}/api/internal/academias`, {
      headers: { 'X-Internal-Key': secret },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => []);
        if (res.status === 401) throw new Error('Clave inválida para gestión interna.');
        if (!res.ok) throw new Error((data as { error?: string })?.error || `Error ${res.status}`);
        const list = Array.isArray(data) ? (data as AcademyRow[]) : [];
        setAcademies(list);
        setAcademyDrafts((prev) => {
          const next = { ...prev };
          for (const a of list) {
            if (!next[a.id]) next[a.id] = { ...a };
          }
          return next;
        });
      });
  };

  const loadMpMetrics = (secret: string) => {
    return fetch(`${apiUrl}/api/internal/mp-metrics`, {
      headers: { 'X-Internal-Key': secret },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (data && Array.isArray(data.academies)) setMpMetrics(data);
      })
      .catch(() => {});
  };

  const loadWaInternal = (secret: string) => {
    return fetch(`${apiUrl}/api/internal/whatsapp/summary`, {
      headers: { 'X-Internal-Key': secret },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (data && Array.isArray(data.items)) setWaInternal(data);
      })
      .catch(() => {});
  };

  const handleRunInternalWa = async (academiaId?: number, label?: string, count?: number) => {
    if (!key || waRunningTarget) return;
    const scopeTxt = academiaId ? `${label || `Academia ${academiaId}`} (${count ?? 0} avisos)` : `TODAS las academias activas (${waInternal?.totalToday ?? 0} avisos)`;
    if (!window.confirm(`¿Enviar recordatorios WhatsApp de ${scopeTxt} ahora?`)) return;
    setWaRunningTarget(academiaId ? String(academiaId) : 'all');
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${apiUrl}/api/internal/whatsapp/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Key': key },
        body: JSON.stringify(academiaId ? { academiaId } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo ejecutar el envío.');
      setNotice(`WhatsApp enviado: ${data.totalSent ?? 0} enviados${data.totalFailed ? `, ${data.totalFailed} fallidos` : ''}.`);
      await loadWaInternal(key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar WhatsApp.');
    } finally {
      setWaRunningTarget(null);
    }
  };

  const loadAll = (secret: string) => {
    loadClicks(secret)
      .then(() => Promise.all([
        loadOnboarding(secret),
        loadAcademies(secret),
        loadMpMetrics(secret),
        loadWaInternal(secret),
      ]).catch((e) => setError(e instanceof Error ? e.message : 'Error cargando datos internos.')))
      .catch((err) => {
        setUnlocked(false);
        sessionStorage.removeItem(KEY_STORAGE);
        setError(err instanceof Error ? err.message : 'No se pudo entrar.');
      });
  };

  const handleSaveAcademy = async (id: number) => {
    const d = academyDrafts[id];
    if (!d) return;
    setSavingAcademyId(id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${apiUrl}/api/internal/academias/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Key': key },
        body: JSON.stringify({
          name: d.name,
          custom_domain: d.custom_domain || '',
          color: d.color,
          logo_url: d.logo_url || '',
          status: d.status,
          site_mode: d.site_mode,
          tagline: d.tagline || '',
          contact_email: d.contact_email || '',
          mp_pass_fee: d.mp_pass_fee !== false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo guardar la academia.');
      setAcademies((prev) => prev.map((a) => (a.id === id ? { ...a, ...data.academy } : a)));
      setNotice(`Academia "${data.academy?.name || d.name}" actualizada (modo: ${data.academy?.site_mode}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando academia.');
    } finally {
      setSavingAcademyId(null);
    }
  };

  const handleCreateAcademy = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingAcademy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${apiUrl}/api/internal/academias`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Key': key },
        body: JSON.stringify({
          name: newAcadName,
          slug: newAcadSlug,
          custom_domain: newAcadDomain || undefined,
          admin_email: newAcadEmail,
          admin_password: newAcadPass,
          color: newAcadColor,
          logo_url: newAcadLogo || undefined,
          sede_name: newAcadSede || 'Sede Principal',
          site_mode: newAcadSiteMode,
          contact_email: newAcadEmail,
          mp_pass_fee: newAcadPassFee,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo crear la academia.');
      setNewAcadName('');
      setNewAcadSlug('');
      setNewAcadDomain('');
      setNewAcadEmail('');
      setNewAcadPass('');
      setNewAcadLogo('');
      setNotice(`Academia "${data.academy?.name}" creada en Supabase (${data.academy?.site_mode}) sin necesidad de deploy.`);
      await loadAcademies(key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando academia.');
    } finally {
      setCreatingAcademy(false);
    }
  };

  useEffect(() => {
    document.title = `Control interno | ${BRAND.companyShort}`;
    if (!key) return;
    loadAll(key);
    const t = window.setInterval(() => loadAll(key), 20000);
    return () => window.clearInterval(t);
  }, [key, apiUrl]);

  const handleCreateLink = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingLink(true);
    setNotice('');
    setError('');
    try {
      const res = await fetch(`${apiUrl}/api/internal/onboarding-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Key': key },
        body: JSON.stringify({
          label: linkLabel,
          customToken,
          academyName: academyHint,
          customDomainHint: domainHint,
          expiresHours: expiresHours ? Number(expiresHours) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo crear el link.');
      setLinks((prev) => [data, ...prev]);
      setLinkLabel('');
      setCustomToken('');
      setAcademyHint('');
      setDomainHint('');
      setNotice(`Link privado creado: ${linkHref(data.token)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando link.');
    } finally {
      setCreatingLink(false);
    }
  };

  const copyLink = async (token: string) => {
    const url = linkHref(token);
    await navigator.clipboard?.writeText(url);
    setNotice(`Copiado al portapapeles: ${url}`);
  };

  const toggleLinkStatus = async (item: OnboardingLink) => {
    const nextStatus = item.status === 'revoked' ? 'active' : 'revoked';
    const res = await fetch(`${apiUrl}/api/internal/onboarding-links/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Key': key },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setLinks((prev) => prev.map((l) => (l.id === item.id ? data : l)));
    } else {
      setError(data.error || 'No se pudo actualizar el estado.');
    }
  };

  const handleActivate = async (sub: OnboardingSubmission) => {
    const pwd = window.prompt(
      `Contraseña inicial para el admin (${sub.admin_email}) de "${sub.academy_name}" (deja vacío para autogenerar):`,
      ''
    );
    if (pwd === null) return;
    setActivatingId(sub.id);
    setError('');
    try {
      const res = await fetch(`${apiUrl}/api/internal/onboarding-submissions/${sub.id}/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Key': key },
        body: JSON.stringify({ adminPassword: pwd.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo activar la academia.');
      setActivatedResult({
        name: data.academy?.name || sub.academy_name,
        domain: data.academy?.custom_domain || sub.custom_domain || `${sub.slug}.cl`,
        email: data.adminEmail,
        password: data.adminPassword,
      });
      await loadOnboarding(key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error activando academia.');
    } finally {
      setActivatingId(null);
    }
  };

  return (
    <div data-telemetry="off" className="dp-ob-page">
      <header className="dp-ob-nav">
        <div className="dp-ob-nav-inner">
          <div className="dp-ob-brand">
            <img src={BRAND.logoLight} alt={BRAND.companyShort} />
            <div className="dp-ob-brand-meta">
              <strong>{BRAND.companyShort} · Control Interno</strong>
              <span>Gestión de ingresos, links privados y telemetría</span>
            </div>
          </div>
          <span className="dp-ob-pill">
            <Lock size={13} /> Acceso interno
          </span>
        </div>
      </header>

      <main className="dp-ob-shell" style={{ maxWidth: 1040 }}>
        {!unlocked && (
          <div className="dp-ob-card" style={{ maxWidth: 480, margin: '2.5rem auto' }}>
            <div className="dp-ob-kicker">Acceso restringido</div>
            <h1 style={{ margin: '0 0 0.45rem', fontSize: '1.5rem' }}>Consola interna DP Sistemas</h1>
            <p style={{ margin: '0 0 1.2rem', color: '#475569', fontSize: '0.9rem' }}>
              Ingresa tu clave interna para crear enlaces de ingreso, revisar fichas recibidas y ver la actividad.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setKey(draft.trim());
              }}
              style={{ display: 'flex', gap: 8 }}
            >
              <input
                type="password"
                className="dp-ob-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Clave interna"
                required
              />
              <button type="submit" className="dp-ob-btn dp-ob-btn-primary">
                Entrar
              </button>
            </form>
            {error && <div className="dp-ob-alert is-error" style={{ marginTop: '1rem', marginBottom: 0 }}>{error}</div>}
          </div>
        )}

        {unlocked && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.8rem' }}>
              <div className="dp-ob-tabs">
                <button
                  type="button"
                  className={`dp-ob-tab${tab === 'academias' ? ' is-active' : ''}`}
                  onClick={() => setTab('academias')}
                >
                  Academias ({academies.length})
                </button>
                <button
                  type="button"
                  className={`dp-ob-tab${tab === 'mercadopago' ? ' is-active' : ''}`}
                  onClick={() => setTab('mercadopago')}
                >
                  Mercado Pago ({mpMetrics?.totals.monthTxCount ?? 0} mes)
                </button>
                <button
                  type="button"
                  className={`dp-ob-tab${tab === 'whatsapp' ? ' is-active' : ''}`}
                  onClick={() => setTab('whatsapp')}
                >
                  WhatsApp ({waInternal?.totalToday ?? 0} hoy)
                </button>
                <button
                  type="button"
                  className={`dp-ob-tab${tab === 'onboarding' ? ' is-active' : ''}`}
                  onClick={() => setTab('onboarding')}
                >
                  Links e Ingresos ({submissions.length})
                </button>
                <button
                  type="button"
                  className={`dp-ob-tab${tab === 'clicks' ? ' is-active' : ''}`}
                  onClick={() => setTab('clicks')}
                >
                  Clics de producción ({rows.length})
                </button>
              </div>
              <button type="button" onClick={() => loadAll(key)} className="dp-ob-btn dp-ob-btn-outline">
                <RefreshCw size={15} /> Actualizar
              </button>
            </div>

            {error && <div className="dp-ob-alert is-error" style={{ marginBottom: 0 }}>{error}</div>}
            {notice && <div className="dp-ob-alert is-success" style={{ marginBottom: 0 }}>{notice}</div>}

            {activatedResult && (
              <div className="dp-ob-alert is-info" style={{ marginBottom: 0 }}>
                <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Academia activada en Supabase: {activatedResult.name}</strong><br />
                  Dominio: <code>{activatedResult.domain}</code> · Admin: <code>{activatedResult.email}</code> · Clave: <code>{activatedResult.password}</code>
                </div>
              </div>
            )}

            {tab === 'mercadopago' && (
              <div className="dp-ob-card">
                <div className="dp-ob-card-head">
                  <h2 className="dp-ob-step-title">Ingresos Mercado Pago por Academia (Partner DP Sistemas)</h2>
                  <span className="dp-ob-hint">
                    Integrator ID: <code>{mpMetrics?.integratorId || 'dev_07ac67e6f8c611f19626d2e44709bdfe'}</code>
                  </span>
                </div>
                {mpMetrics ? (
                  <>
                    <div className="dp-ob-grid" style={{ marginBottom: '1.1rem' }}>
                      <div className="dp-ob-field" style={{ padding: '0.85rem 1rem', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Mes actual ({mpMetrics.month})</span>
                        <strong style={{ fontSize: '1.35rem', color: '#006970' }}>
                          ${mpMetrics.totals.monthClp.toLocaleString('es-CL')} CLP
                        </strong>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{mpMetrics.totals.monthTxCount} pagos aprobados</span>
                      </div>
                      <div className="dp-ob-field" style={{ padding: '0.85rem 1rem', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Acumulado histórico DP Academias</span>
                        <strong style={{ fontSize: '1.35rem', color: '#0f172a' }}>
                          ${mpMetrics.totals.totalClp.toLocaleString('es-CL')} CLP
                        </strong>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{mpMetrics.totals.totalTxCount} pagos históricos</span>
                      </div>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                        <thead>
                          <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                            <th style={{ padding: '0.6rem' }}>Academia</th>
                            <th style={{ padding: '0.6rem' }}>Conexión MP</th>
                            <th style={{ padding: '0.6rem' }}>Correo / Collector ID</th>
                            <th style={{ padding: '0.6rem', textAlign: 'right' }}>Mes ({mpMetrics.month})</th>
                            <th style={{ padding: '0.6rem', textAlign: 'right' }}>Histórico</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mpMetrics.academies.map((a) => (
                            <tr key={a.academiaId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '0.65rem 0.6rem', fontWeight: 800 }}>{a.name}</td>
                              <td style={{ padding: '0.65rem 0.6rem' }}>
                                <span style={{
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: 999,
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  background: a.mpMode === 'oauth' ? '#dcfce7' : a.mpMode === 'manual' ? '#e0f2fe' : '#f1f5f9',
                                  color: a.mpMode === 'oauth' ? '#166534' : a.mpMode === 'manual' ? '#075985' : '#64748b',
                                }}>
                                  {a.mpMode === 'oauth' ? 'OAuth 1-clic' : a.mpMode === 'manual' ? 'Token manual' : 'Sin conectar'}
                                </span>
                              </td>
                              <td style={{ padding: '0.65rem 0.6rem', color: '#475569' }}>
                                {a.mpEmail || '—'}{a.mpUserId ? ` · ID ${a.mpUserId}` : ''}
                              </td>
                              <td style={{ padding: '0.65rem 0.6rem', textAlign: 'right', fontWeight: 700 }}>
                                ${a.monthClp.toLocaleString('es-CL')} ({a.monthTxCount})
                              </td>
                              <td style={{ padding: '0.65rem 0.6rem', textAlign: 'right', fontWeight: 800 }}>
                                ${a.totalClp.toLocaleString('es-CL')} ({a.totalTxCount})
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p className="dp-ob-hint">Cargando métricas de Mercado Pago…</p>
                )}
              </div>
            )}

            {tab === 'academias' && (
              <>
                <form onSubmit={handleCreateAcademy} className="dp-ob-card">
                  <div className="dp-ob-card-head">
                    <h2 className="dp-ob-step-title">
                      <Building2 size={18} color="#006970" /> Crear academia directo en Supabase (sin deploy)
                    </h2>
                    <span className="dp-ob-hint">Arranca en modo "En construcción" con /registro y /acceso</span>
                  </div>
                  <div className="dp-ob-grid" style={{ marginBottom: '1rem' }}>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Nombre de la academia *</label>
                      <input required className="dp-ob-input" value={newAcadName} onChange={(e) => setNewAcadName(e.target.value)} placeholder="Ej: Northside Fight Club" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Slug interno *</label>
                      <input required className="dp-ob-input is-mono" value={newAcadSlug} onChange={(e) => setNewAcadSlug(e.target.value)} placeholder="ej: northsidefightclub" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Dominio propio (opcional)</label>
                      <input className="dp-ob-input is-mono" value={newAcadDomain} onChange={(e) => setNewAcadDomain(e.target.value)} placeholder="ej: northsidefightclub.cl" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Correo admin inicial *</label>
                      <input required type="email" className="dp-ob-input" value={newAcadEmail} onChange={(e) => setNewAcadEmail(e.target.value)} placeholder="admin@academia.cl" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Clave admin inicial *</label>
                      <input required className="dp-ob-input" value={newAcadPass} onChange={(e) => setNewAcadPass(e.target.value)} placeholder="Clave de ingreso" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Sede inicial</label>
                      <input className="dp-ob-input" value={newAcadSede} onChange={(e) => setNewAcadSede(e.target.value)} placeholder="Sede Principal" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">URL Logo (opcional)</label>
                      <input className="dp-ob-input" value={newAcadLogo} onChange={(e) => setNewAcadLogo(e.target.value)} placeholder="/logo.png o https://..." />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Color principal</label>
                      <input type="color" className="dp-ob-input" style={{ padding: 4, height: 42 }} value={newAcadColor} onChange={(e) => setNewAcadColor(e.target.value)} />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Modo inicial del sitio</label>
                      <select className="dp-ob-select" value={newAcadSiteMode} onChange={(e) => setNewAcadSiteMode(e.target.value as AcademyRow['site_mode'])}>
                        <option value="coming_soon">En construcción (Logo + Inscripción + Acceso)</option>
                        <option value="landing">Sitio estándar de academia</option>
                        <option value="custom">Sitio personalizado (código)</option>
                      </select>
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Comisión Mercado Pago</label>
                      <select className="dp-ob-select" value={newAcadPassFee ? 'student' : 'academy'} onChange={(e) => setNewAcadPassFee(e.target.value === 'student')}>
                        <option value="student">La paga el alumno (+ recargo MP)</option>
                        <option value="academy">La asume la academia (valor exacto)</option>
                      </select>
                    </div>
                  </div>
                  <button type="submit" disabled={creatingAcademy} className="dp-ob-btn dp-ob-btn-primary">
                    <Plus size={16} /> {creatingAcademy ? 'Creando…' : 'Crear academia en Supabase'}
                  </button>
                </form>

                <section className="dp-ob-card">
                  <div className="dp-ob-card-head">
                    <h2 className="dp-ob-step-title">Academias activas y en preparación ({academies.length})</h2>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {academies.map((ac) => {
                      const d = academyDrafts[ac.id] || ac;
                      const registroUrl = d.custom_domain
                        ? `https://${d.custom_domain}/registro`
                        : `${origin}${appPath(`/registro?slug=${encodeURIComponent(ac.slug)}`)}`;
                      return (
                        <div key={ac.id} className="dp-ob-list-item">
                          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', marginBottom: '0.75rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              <span style={{ width: 14, height: 14, borderRadius: 4, background: d.color || '#006970', display: 'inline-block' }} />
                              <strong>#{ac.id} {ac.name}</strong>
                              <code style={{ fontSize: '0.8rem', color: '#006970', background: '#e6f3f4', padding: '2px 7px', borderRadius: 6 }}>{ac.slug}</code>
                              <span className="dp-ob-hint">{ac.studentCount ?? 0} alumnos</span>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="dp-ob-btn dp-ob-btn-outline"
                                style={{ padding: '0.42rem 0.75rem', fontSize: '0.78rem' }}
                                onClick={async () => {
                                  await navigator.clipboard?.writeText(registroUrl);
                                  setNotice(`Link de inscripción copiado: ${registroUrl}`);
                                }}
                              >
                                <Copy size={13} /> Copiar /registro
                              </button>
                              <button
                                type="button"
                                disabled={savingAcademyId === ac.id}
                                onClick={() => handleSaveAcademy(ac.id)}
                                className="dp-ob-btn dp-ob-btn-primary"
                                style={{ padding: '0.42rem 0.85rem', fontSize: '0.78rem' }}
                              >
                                <Save size={13} /> {savingAcademyId === ac.id ? 'Guardando…' : 'Guardar cambios'}
                              </button>
                            </div>
                          </div>
                          <div className="dp-ob-grid">
                            <div className="dp-ob-field">
                              <label className="dp-ob-label">Modo del sitio</label>
                              <select
                                className="dp-ob-select"
                                value={d.site_mode || 'coming_soon'}
                                onChange={(e) => setAcademyDrafts((prev) => ({ ...prev, [ac.id]: { ...d, site_mode: e.target.value as AcademyRow['site_mode'] } }))}
                              >
                                <option value="coming_soon">En construcción (Logo + /registro + /acceso)</option>
                                <option value="landing">Sitio estándar</option>
                                <option value="custom">Sitio a medida</option>
                              </select>
                            </div>
                            <div className="dp-ob-field">
                              <label className="dp-ob-label">Dominio custom</label>
                              <input
                                className="dp-ob-input is-mono"
                                value={d.custom_domain || ''}
                                onChange={(e) => setAcademyDrafts((prev) => ({ ...prev, [ac.id]: { ...d, custom_domain: e.target.value } }))}
                                placeholder="sin dominio"
                              />
                            </div>
                            <div className="dp-ob-field">
                              <label className="dp-ob-label">URL Logo</label>
                              <input
                                className="dp-ob-input"
                                value={d.logo_url || ''}
                                onChange={(e) => setAcademyDrafts((prev) => ({ ...prev, [ac.id]: { ...d, logo_url: e.target.value } }))}
                                placeholder="/logo.png o https://..."
                              />
                            </div>
                            <div className="dp-ob-field">
                              <label className="dp-ob-label">Color</label>
                              <input
                                type="color"
                                className="dp-ob-input"
                                style={{ padding: 4, height: 42 }}
                                value={d.color || '#006970'}
                                onChange={(e) => setAcademyDrafts((prev) => ({ ...prev, [ac.id]: { ...d, color: e.target.value } }))}
                              />
                            </div>
                            <div className="dp-ob-field">
                              <label className="dp-ob-label">Subtítulo / Disciplina (opcional)</label>
                              <input
                                className="dp-ob-input"
                                value={d.tagline || ''}
                                onChange={(e) => setAcademyDrafts((prev) => ({ ...prev, [ac.id]: { ...d, tagline: e.target.value } }))}
                                placeholder="Ej: Jiu Jitsu, MMA & Boxeo"
                              />
                            </div>
                            <div className="dp-ob-field">
                              <label className="dp-ob-label">Correo de contacto / Reply-To</label>
                              <input
                                type="email"
                                className="dp-ob-input"
                                value={d.contact_email || ''}
                                onChange={(e) => setAcademyDrafts((prev) => ({ ...prev, [ac.id]: { ...d, contact_email: e.target.value } }))}
                                placeholder="contacto@academia.cl"
                              />
                            </div>
                            <div className="dp-ob-field">
                              <label className="dp-ob-label">Comisión Mercado Pago</label>
                              <select
                                className="dp-ob-select"
                                value={d.mp_pass_fee !== false ? 'student' : 'academy'}
                                onChange={(e) => setAcademyDrafts((prev) => ({ ...prev, [ac.id]: { ...d, mp_pass_fee: e.target.value === 'student' } }))}
                              >
                                <option value="student">La paga el alumno (+ recargo MP)</option>
                                <option value="academy">La asume la academia (valor exacto)</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {tab === 'onboarding' && (
              <>
                <form onSubmit={handleCreateLink} className="dp-ob-card">
                  <div className="dp-ob-card-head">
                    <h2 className="dp-ob-step-title">
                      <Link2 size={18} color="#006970" /> Crear enlace privado de ingreso
                    </h2>
                    <span className="dp-ob-hint">Para compartir o abrir directo en reunión</span>
                  </div>
                  <div className="dp-ob-grid" style={{ marginBottom: '1rem' }}>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Etiqueta / reunión</label>
                      <input className="dp-ob-input" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Ej: Reunión lunes — Pepes" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Alias del link (opcional)</label>
                      <input className="dp-ob-input is-mono" value={customToken} onChange={(e) => setCustomToken(e.target.value)} placeholder="ej: pepes (vacío = aleatorio)" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Academia sugerida (opcional)</label>
                      <input className="dp-ob-input" value={academyHint} onChange={(e) => setAcademyHint(e.target.value)} placeholder="Ej: Academia Pepes" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Dominio sugerido (opcional)</label>
                      <input className="dp-ob-input is-mono" value={domainHint} onChange={(e) => setDomainHint(e.target.value)} placeholder="ej: academiapepes.cl" />
                    </div>
                    <div className="dp-ob-field">
                      <label className="dp-ob-label">Vigencia</label>
                      <select className="dp-ob-select" value={expiresHours} onChange={(e) => setExpiresHours(e.target.value)}>
                        <option value="24">24 horas</option>
                        <option value="168">7 días</option>
                        <option value="720">30 días</option>
                        <option value="">Sin vencimiento</option>
                      </select>
                    </div>
                  </div>
                  <button type="submit" disabled={creatingLink} className="dp-ob-btn dp-ob-btn-primary">
                    <Plus size={16} /> {creatingLink ? 'Creando…' : 'Crear link privado'}
                  </button>
                </form>

                <section className="dp-ob-card">
                  <div className="dp-ob-card-head">
                    <h2 className="dp-ob-step-title">Links privados creados ({links.length})</h2>
                  </div>
                  {links.length === 0 && <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>Aún no creas links privados.</p>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {links.map((item) => (
                      <div key={item.id} className="dp-ob-list-item" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ minWidth: 230 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.96rem', color: '#0f172a' }}>{item.academy_name || item.label || item.token}</strong>
                            <span className={`dp-ob-status is-${item.status}`}>{item.status}</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', fontFamily: 'monospace', color: '#475569', marginTop: 4 }}>
                            {linkHref(item.token)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => copyLink(item.token)} className="dp-ob-btn dp-ob-btn-outline" style={{ padding: '0.48rem 0.8rem', fontSize: '0.8rem' }}>
                            <Copy size={14} /> Copiar link
                          </button>
                          <a href={linkHref(item.token)} target="_blank" rel="noopener noreferrer" className="dp-ob-btn dp-ob-btn-primary" style={{ padding: '0.48rem 0.85rem', fontSize: '0.8rem' }}>
                            <ExternalLink size={14} /> Abrir ventana
                          </a>
                          <button type="button" onClick={() => toggleLinkStatus(item)} className="dp-ob-btn dp-ob-btn-outline" style={{ padding: '0.48rem 0.8rem', fontSize: '0.8rem', color: '#64748b' }}>
                            {item.status === 'revoked' ? 'Reactivar' : 'Revocar'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="dp-ob-card">
                  <div className="dp-ob-card-head">
                    <h2 className="dp-ob-step-title">Fichas recibidas en Supabase ({submissions.length})</h2>
                  </div>
                  {submissions.length === 0 && <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>Todavía no se envía ninguna ficha desde los links privados.</p>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {submissions.map((sub) => (
                      <div key={sub.id} className="dp-ob-list-item">
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <span style={{ width: 15, height: 15, borderRadius: 4, background: sub.color || '#006970', display: 'inline-block', border: '1px solid rgba(15,23,42,0.12)' }} />
                            <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{sub.academy_name}</strong>
                            <code style={{ fontSize: '0.8rem', color: '#006970', background: '#e6f3f4', padding: '2px 7px', borderRadius: 6 }}>{sub.slug}</code>
                            <span className={`dp-ob-status is-${sub.status}`}>{sub.status}</span>
                          </div>
                          {sub.status !== 'activated' && (
                            <button
                              type="button"
                              disabled={activatingId === sub.id}
                              onClick={() => handleActivate(sub)}
                              className="dp-ob-btn dp-ob-btn-primary"
                              style={{ padding: '0.48rem 0.9rem', fontSize: '0.8rem' }}
                            >
                              {activatingId === sub.id ? 'Activando…' : 'Activar academia en Supabase'}
                            </button>
                          )}
                        </div>
                        <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.6 }}>
                          <strong>Dominio:</strong> <code>{sub.custom_domain || '(sin definir)'}</code> · <strong>DNS:</strong> {sub.dns_owner || '-'} · <strong>Botón:</strong> {sub.cta_label} · <strong>Tema login:</strong> {sub.login_theme}<br />
                          <strong>Admin:</strong> {sub.admin_name || '-'} (<code>{sub.admin_email}</code>) · <strong>Tel:</strong> {sub.phone || '-'} · <strong>Sede:</strong> {sub.sede_name} ({sub.sede_address || 'sin dirección'})<br />
                          <strong>Cobros:</strong> {sub.payments_mode} · <strong>Plan DP:</strong> {sub.dp_plan} · <strong>Disciplina:</strong> {sub.discipline || '-'}
                          {sub.raw_payload?.plansSummary ? <><br /><strong>Planes:</strong> {sub.raw_payload.plansSummary}</> : null}
                          {sub.raw_payload?.scheduleSummary ? <><br /><strong>Horarios:</strong> {sub.raw_payload.scheduleSummary}</> : null}
                          {sub.notes ? <><br /><strong>Notas:</strong> {sub.notes}</> : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {tab === 'whatsapp' && (
              <section className="dp-ob-card">
                <div className="dp-ob-card-head" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.8rem' }}>
                  <div>
                    <h2 className="dp-ob-step-title" style={{ margin: 0 }}>WhatsApp · Control Central DP Sistemas</h2>
                    <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                      Solo tú puedes disparar envíos manuales · Cron automático 09:30 Chile · Excluye demo, Alliance y admins
                    </span>
                  </div>
                  {waInternal && waInternal.totalToday > 0 && waInternal.configured && (
                    <button
                      type="button"
                      disabled={Boolean(waRunningTarget)}
                      onClick={() => handleRunInternalWa()}
                      className="dp-ob-btn dp-ob-btn-primary"
                    >
                      {waRunningTarget === 'all' ? 'Enviando…' : `Enviar todos los de hoy (${waInternal.totalToday})`}
                    </button>
                  )}
                </div>

                {waInternal && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                      <div style={{ padding: '0.85rem 1rem', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Por avisar hoy</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0f172a' }}>{waInternal.totalToday}</div>
                      </div>
                      <div style={{ padding: '0.85rem 1rem', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Costo estimado hoy</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#006970' }}>
                          USD ${waInternal.estimatedUsdToday.toFixed(2)}
                        </div>
                      </div>
                      <div style={{ padding: '0.85rem 1rem', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Enviados este mes</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0f172a' }}>{waInternal.totalMonthSent}</div>
                      </div>
                      <div style={{ padding: '0.85rem 1rem', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Costo mes actual</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0f172a' }}>
                          USD ${waInternal.estimatedUsdMonth.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                      {waInternal.items.map((item) => {
                        const expanded = waExpandedAc === item.academiaId;
                        return (
                          <div key={`${item.academiaId}-${item.sedeId}`} className="dp-ob-list-item">
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                              <div>
                                <strong style={{ fontSize: '0.96rem', color: '#0f172a' }}>{item.academyName}</strong>
                                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2 }}>
                                  <code>{item.loginUrl}</code> · Cron: <strong>{item.waEnabled ? 'Activo' : 'Off'}</strong> · Mes: {item.monthSent} enviados
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: item.candidatesCount > 0 ? '#006970' : '#64748b', background: '#f1f5f9', padding: '0.28rem 0.65rem', borderRadius: 999 }}>
                                  {item.candidatesCount} hoy ({item.pre3Count} por vencer · {item.overdueCount} vencidos · USD ${item.estimatedUsdToday.toFixed(2)})
                                </span>
                                {item.candidatesCount > 0 && (
                                  <button
                                    type="button"
                                    className="dp-ob-btn"
                                    style={{ padding: '0.38rem 0.7rem', fontSize: '0.78rem' }}
                                    onClick={() => setWaExpandedAc(expanded ? null : item.academiaId)}
                                  >
                                    {expanded ? 'Ocultar' : 'Ver lista'}
                                  </button>
                                )}
                                {item.candidatesCount > 0 && waInternal.configured && (
                                  <button
                                    type="button"
                                    disabled={Boolean(waRunningTarget)}
                                    onClick={() => handleRunInternalWa(item.academiaId, item.academyName, item.candidatesCount)}
                                    className="dp-ob-btn dp-ob-btn-primary"
                                    style={{ padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                                  >
                                    {waRunningTarget === String(item.academiaId) ? 'Enviando…' : 'Enviar'}
                                  </button>
                                )}
                              </div>
                            </div>
                            {expanded && item.candidates.length > 0 && (
                              <div style={{ marginTop: '0.65rem', paddingTop: '0.65rem', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                {item.candidates.map((c) => (
                                  <div key={`${c.studentId}-${c.stage}`} style={{ fontSize: '0.8rem', color: '#334155', display: 'flex', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap' }}>
                                    <span><strong>{c.studentName}</strong> · {c.planName} (${c.amount.toLocaleString('es-CL')})</span>
                                    <span style={{ color: c.stage === 'overdue' ? '#b91c1c' : '#0369a1', fontWeight: 700 }}>
                                      {c.stage === 'overdue' ? 'Vencido' : 'Por vencer'} ({c.dueLabel})
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>
            )}

            {tab === 'clicks' && (
              <section className="dp-ob-card">
                <div className="dp-ob-card-head">
                  <h2 className="dp-ob-step-title">Actividad reciente ({rows.length})</h2>
                </div>
                {rows.length === 0 && <p style={{ margin: 0, color: '#64748b' }}>Todavía no hay clics en esta base.</p>}
                {rows.map((row) => (
                  <div key={row.id} style={{ padding: '0.85rem 0', borderTop: '1px solid #f1f5f9' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{row.label}</div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>
                      {new Date(row.created_at).toLocaleString('es-CL')}
                      {row.path ? ` · ${row.path}` : ''}
                      {row.module ? ` · ${row.module}` : ''}
                      {row.role ? ` · ${row.role}` : ''}
                      {row.email ? ` · ${row.email}` : ''}
                    </div>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
