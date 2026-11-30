import { useEffect, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Link2, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { BRAND, appPath } from './brand';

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
        if (res.status === 401) throw new Error('Clave inválida para gestión interna (revisa INTERNAL_KEY / TELEMETRY_KEY).');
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

  const cardStyle = {
    background: '#151c1a',
    border: '1px solid #243330',
    borderRadius: 14,
    padding: '1.1rem',
  } as const;

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box' as const,
    padding: '0.68rem 0.85rem',
    borderRadius: 10,
    border: '1px solid #2a3b38',
    background: '#0f1412',
    color: '#fff',
    fontSize: 13,
    outline: 'none',
  };

  return (
    <div data-telemetry="off" style={{ minHeight: '100vh', background: '#0f1412', color: '#e7eeec', fontFamily: 'Outfit, system-ui, sans-serif', padding: '2rem 1.2rem 3rem' }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <p style={{ margin: 0, fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#7aa3a0' }}>DP Sistemas · interno</p>
        <h1 style={{ margin: '0.35rem 0 0.4rem', fontSize: 28, fontWeight: 700 }}>{BRAND.companyShort} · control interno</h1>
        <p style={{ margin: '0 0 1.2rem', color: '#93a4a2', fontSize: 14 }}>Links privados de ingreso, fichas recibidas en Supabase y clics de producción.</p>

        {!unlocked && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setKey(draft.trim());
            }}
            style={{ display: 'flex', gap: 8, marginBottom: 18 }}
          >
            <input
              type="password"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Clave interna"
              style={{ flex: 1, padding: '0.75rem 0.9rem', borderRadius: 10, border: '1px solid #2a3b38', background: '#151c1a', color: '#fff' }}
            />
            <button type="submit" style={{ background: '#006970', color: '#fff', border: 0, borderRadius: 10, padding: '0.75rem 1rem', fontWeight: 700, cursor: 'pointer' }}>
              Ver
            </button>
          </form>
        )}

        {error && <p style={{ color: '#f0a8a8', fontSize: 13, marginBottom: 12 }}>{error}</p>}
        {notice && <p style={{ color: '#7ee0c6', fontSize: 13, marginBottom: 12 }}>{notice}</p>}

        {unlocked && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setTab('onboarding')}
                  style={{
                    padding: '0.55rem 0.95rem',
                    borderRadius: 10,
                    border: '1px solid #2a3b38',
                    background: tab === 'onboarding' ? '#006970' : '#151c1a',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Links e Ingresos ({submissions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('clicks')}
                  style={{
                    padding: '0.55rem 0.95rem',
                    borderRadius: 10,
                    border: '1px solid #2a3b38',
                    background: tab === 'clicks' ? '#006970' : '#151c1a',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Clics de producción ({rows.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => loadAll(key)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#151c1a', border: '1px solid #2a3b38', color: '#b7c7c4', borderRadius: 10, padding: '0.5rem 0.85rem', fontSize: 12, cursor: 'pointer' }}
              >
                <RefreshCw size={14} /> Actualizar
              </button>
            </div>

            {activatedResult && (
              <div style={{ ...cardStyle, borderColor: '#1f7a68', background: '#102420' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
                  <ShieldCheck size={17} color="#5eead4" /> Academia activada en Supabase: {activatedResult.name}
                </div>
                <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.6 }}>
                  Dominio configurado: <code>{activatedResult.domain}</code> · Admin: <code>{activatedResult.email}</code> · Clave: <code>{activatedResult.password}</code>
                </div>
              </div>
            )}

            {tab === 'onboarding' && (
              <>
                <form onSubmit={handleCreateLink} style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                    <Link2 size={16} color="#7aa3a0" /> Crear enlace privado de ingreso (a gusto)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.7rem' }}>
                    <input
                      style={inputStyle}
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Etiqueta (ej: Reunión martes)"
                    />
                    <input
                      style={{ ...inputStyle, fontFamily: 'monospace' }}
                      value={customToken}
                      onChange={(e) => setCustomToken(e.target.value)}
                      placeholder="Alias link (opcional, ej: pepes)"
                    />
                    <input
                      style={inputStyle}
                      value={academyHint}
                      onChange={(e) => setAcademyHint(e.target.value)}
                      placeholder="Nombre academia sugerido"
                    />
                    <input
                      style={{ ...inputStyle, fontFamily: 'monospace' }}
                      value={domainHint}
                      onChange={(e) => setDomainHint(e.target.value)}
                      placeholder="Dominio sugerido (ej: pepes.cl)"
                    />
                    <select style={inputStyle} value={expiresHours} onChange={(e) => setExpiresHours(e.target.value)}>
                      <option value="24">Vence en 24 horas</option>
                      <option value="168">Vence en 7 días</option>
                      <option value="720">Vence en 30 días</option>
                      <option value="">Sin vencimiento</option>
                    </select>
                  </div>
                  <div>
                    <button
                      type="submit"
                      disabled={creatingLink}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#006970', color: '#fff', border: 0, borderRadius: 10, padding: '0.68rem 1rem', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
                    >
                      <Plus size={15} /> {creatingLink ? 'Creando…' : 'Crear link privado'}
                    </button>
                  </div>
                </form>

                <div style={cardStyle}>
                  <h2 style={{ margin: '0 0 0.85rem', fontSize: 15 }}>Links privados creados ({links.length})</h2>
                  {links.length === 0 && <p style={{ color: '#93a4a2', fontSize: 13, margin: 0 }}>Aún no creas links privados.</p>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {links.map((item) => (
                      <div key={item.id} style={{ padding: '0.75rem', borderRadius: 10, background: '#0f1412', border: '1px solid #22302d', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ minWidth: 220 }}>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>
                            {item.academy_name || item.label || item.token}{' '}
                            <span style={{ fontSize: 11, padding: '2px 7px', borderRadius: 999, background: '#1e2c29', color: item.status === 'revoked' ? '#f0a8a8' : '#7ee0c6', marginLeft: 6 }}>
                              {item.status}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#8aa09d', marginTop: 3 }}>
                            {linkHref(item.token)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => copyLink(item.token)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#1a2523', border: '1px solid #2c3d39', color: '#e7eeec', borderRadius: 8, padding: '0.45rem 0.7rem', fontSize: 12, cursor: 'pointer' }}>
                            <Copy size={13} /> Copiar
                          </button>
                          <a href={linkHref(item.token)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#006970', color: '#fff', textDecoration: 'none', borderRadius: 8, padding: '0.45rem 0.7rem', fontSize: 12, fontWeight: 700 }}>
                            <ExternalLink size={13} /> Abrir ventana
                          </a>
                          <button type="button" onClick={() => toggleLinkStatus(item)} style={{ background: 'transparent', border: '1px solid #2c3d39', color: '#9fb2af', borderRadius: 8, padding: '0.45rem 0.7rem', fontSize: 12, cursor: 'pointer' }}>
                            {item.status === 'revoked' ? 'Reactivar' : 'Revocar'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={cardStyle}>
                  <h2 style={{ margin: '0 0 0.85rem', fontSize: 15 }}>Fichas recibidas en Supabase ({submissions.length})</h2>
                  {submissions.length === 0 && <p style={{ color: '#93a4a2', fontSize: 13, margin: 0 }}>Todavía no se envía ninguna ficha desde los links privados.</p>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {submissions.map((sub) => (
                      <div key={sub.id} style={{ padding: '0.9rem', borderRadius: 12, background: '#0f1412', border: '1px solid #22302d', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ width: 14, height: 14, borderRadius: 4, background: sub.color || '#006970', display: 'inline-block' }} />
                            <strong style={{ fontSize: 15 }}>{sub.academy_name}</strong>
                            <code style={{ fontSize: 12, color: '#7aa3a0' }}>{sub.slug}</code>
                            <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, background: '#1e2c29', color: sub.status === 'activated' ? '#7ee0c6' : '#f6c453' }}>
                              {sub.status}
                            </span>
                          </div>
                          {sub.status !== 'activated' && (
                            <button
                              type="button"
                              disabled={activatingId === sub.id}
                              onClick={() => handleActivate(sub)}
                              style={{ background: '#006970', color: '#fff', border: 0, borderRadius: 8, padding: '0.5rem 0.85rem', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                            >
                              {activatingId === sub.id ? 'Activando…' : 'Activar academia en Supabase'}
                            </button>
                          )}
                        </div>
                        <div style={{ fontSize: 12.5, color: '#a8bbb8', lineHeight: 1.55 }}>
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
                </div>
              </>
            )}

            {tab === 'clicks' && (
              <div>
                <p style={{ fontSize: 13, color: '#7aa3a0' }}>{rows.length} eventos recientes · se actualiza solo</p>
                {rows.length === 0 && <p style={{ color: '#93a4a2' }}>Todavía no hay clics en esta base.</p>}
                {rows.map((row) => (
                  <div key={row.id} style={{ padding: '0.85rem 0', borderTop: '1px solid #243330' }}>
                    <div style={{ fontWeight: 700 }}>{row.label}</div>
                    <div style={{ fontSize: 12, color: '#8aa09d', marginTop: 4 }}>
                      {new Date(row.created_at).toLocaleString('es-CL')}
                      {row.path ? ` · ${row.path}` : ''}
                      {row.module ? ` · ${row.module}` : ''}
                      {row.role ? ` · ${row.role}` : ''}
                      {row.email ? ` · ${row.email}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
