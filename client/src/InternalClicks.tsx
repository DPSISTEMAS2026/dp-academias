import { useEffect, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Link2, Lock, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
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

const KEY_STORAGE = 'dp_interno_key';

type Props = { apiUrl: string };

export default function InternalClicks({ apiUrl }: Props) {
  const [key, setKey] = useState(() => sessionStorage.getItem(KEY_STORAGE) || '');
  const [draft, setDraft] = useState('');
  const [tab, setTab] = useState<'onboarding' | 'clicks'>('onboarding');
  const [rows, setRows] = useState<ClickRow[]>([]);
  const [links, setLinks] = useState<OnboardingLink[]>([]);
  const [submissions, setSubmissions] = useState<OnboardingSubmission[]>([]);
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

  const loadAll = (secret: string) => {
    loadClicks(secret)
      .then(() => loadOnboarding(secret).catch((e) => setError(e instanceof Error ? e.message : 'Error cargando enlaces.')))
      .catch((err) => {
        setUnlocked(false);
        sessionStorage.removeItem(KEY_STORAGE);
        setError(err instanceof Error ? err.message : 'No se pudo entrar.');
      });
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
