import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Globe, Lock, ShieldAlert, Sparkles } from 'lucide-react';
import { BRAND } from './brand';
import './Onboarding.css';

type LinkInfo = {
  token: string;
  label: string;
  academyName: string;
  slugHint: string;
  customDomainHint: string;
  status: string;
  photoUploadsLocked: boolean;
};

type Props = {
  token: string;
  apiUrl: string;
};

const WEB_SECTION_OPTIONS = [
  'Portada / Quiénes somos',
  'Horarios semanales',
  'Profesores / Equipo',
  'Noticias / Avisos',
  'Galería',
  'Eventos / Torneos',
  'Ubicación / Sedes',
  'Contacto / WhatsApp',
];

function slugify(raw: string) {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function initials(name: string) {
  const parts = (name || 'DP').trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'DP';
}

export default function OnboardingPublic({ token, apiUrl }: Props) {
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [previewStep, setPreviewStep] = useState<'web' | 'login'>('web');

  const [academyName, setAcademyName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [discipline, setDiscipline] = useState('');
  const [color, setColor] = useState('#006970');
  const [loginTheme, setLoginTheme] = useState<'dark' | 'light'>('dark');

  const [customDomain, setCustomDomain] = useState('');
  const [dnsOwner, setDnsOwner] = useState('dp_registra');
  const [ctaLabel, setCtaLabel] = useState('Acceso Alumnos');

  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [sedeName, setSedeName] = useState('Sede principal');
  const [sedeAddress, setSedeAddress] = useState('');

  const [paymentsMode, setPaymentsMode] = useState('solo_manual');
  const [dpPlan, setDpPlan] = useState('monthly');
  const [plansSummary, setPlansSummary] = useState('');
  const [scheduleSummary, setScheduleSummary] = useState('');
  const [estimatedStudents, setEstimatedStudents] = useState('');
  const [hasStudentSpreadsheet, setHasStudentSpreadsheet] = useState(false);
  const [hasOwnTerms, setHasOwnTerms] = useState(false);
  const [webSections, setWebSections] = useState<string[]>([
    'Portada / Quiénes somos',
    'Horarios semanales',
    'Noticias / Avisos',
    'Contacto / WhatsApp',
  ]);
  const [billingName, setBillingName] = useState('');
  const [billingRut, setBillingRut] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    document.title = `Ingreso de Academia | ${BRAND.companyShort}`;
    setLoading(true);
    fetch(`${apiUrl}/api/onboarding/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudo validar este enlace privado.');
        return data as LinkInfo;
      })
      .then((info) => {
        setLinkInfo(info);
        if (info.academyName) {
          setAcademyName(info.academyName);
          if (!info.slugHint) setSlug(slugify(info.academyName));
        }
        if (info.slugHint) {
          setSlug(info.slugHint);
          setSlugEdited(true);
        }
        if (info.customDomainHint) setCustomDomain(info.customDomainHint);
        setLoadError('');
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Enlace inválido.'))
      .finally(() => setLoading(false));
  }, [token, apiUrl]);

  const toggleSection = (item: string) => {
    setWebSections((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const cleanDomain = customDomain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  const previewDomain = cleanDomain || `${slug || 'tuacademia'}.cl`;
  const displayName = academyName.trim() || 'Tu Academia';
  const badgeIni = initials(displayName);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSending(true);
    try {
      const res = await fetch(`${apiUrl}/api/onboarding/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academyName,
          slug: slug || slugify(academyName),
          discipline,
          color,
          loginTheme,
          customDomain: cleanDomain,
          dnsOwner,
          ctaLabel,
          adminName,
          adminEmail,
          phone,
          sedeName,
          sedeAddress,
          paymentsMode,
          dpPlan,
          plansSummary,
          scheduleSummary,
          estimatedStudents: estimatedStudents ? Number(estimatedStudents) : null,
          hasStudentSpreadsheet,
          hasOwnTerms,
          webSections,
          billingName,
          billingRut,
          notes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar la ficha.');
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Error enviando el formulario.');
    } finally {
      setSending(false);
    }
  };

  const TopNav = (
    <header className="dp-ob-nav">
      <div className="dp-ob-nav-inner">
        <div className="dp-ob-brand">
          <img src={BRAND.logoLight} alt={BRAND.companyShort} />
          <div className="dp-ob-brand-meta">
            <strong>{BRAND.companyShort}</strong>
            <span>Plataforma para Academias</span>
          </div>
        </div>
        <span className="dp-ob-pill">
          <Lock size={13} /> Ficha privada de ingreso
        </span>
      </div>
    </header>
  );

  if (loading) {
    return (
      <div className="dp-ob-page">
        {TopNav}
        <main className="dp-ob-shell">
          <div className="dp-ob-card">Cargando ficha de ingreso…</div>
        </main>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="dp-ob-page">
        {TopNav}
        <main className="dp-ob-shell" style={{ maxWidth: 640 }}>
          <div className="dp-ob-card">
            <div className="dp-ob-kicker">Enlace privado</div>
            <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.5rem' }}>Enlace no disponible</h1>
            <div className="dp-ob-alert is-error" style={{ marginBottom: 0 }}>{loadError}</div>
          </div>
        </main>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="dp-ob-page">
        {TopNav}
        <main className="dp-ob-shell" style={{ maxWidth: 700 }}>
          <div className="dp-ob-card" style={{ textAlign: 'center', padding: '2.5rem 2rem' }}>
            <CheckCircle2 size={52} color="#006970" style={{ margin: '0 auto 1rem' }} />
            <h1 style={{ margin: '0 0 0.65rem', fontSize: '1.75rem' }}>¡Ficha recibida con éxito!</h1>
            <p style={{ color: '#475569', lineHeight: 1.6, margin: '0 0 1.4rem' }}>
              Los datos de <strong>{displayName}</strong> quedaron guardados en el sistema de DP Sistemas. Así quedará configurado tu sitio y tu acceso:
            </p>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '1rem 1.25rem', fontFamily: 'monospace', fontSize: '0.92rem', color: '#0f172a', display: 'inline-block', textAlign: 'left' }}>
              <div>Sitio web: <strong>https://{previewDomain}</strong></div>
              <div style={{ marginTop: 4 }}>Acceso / Login: <strong>https://{previewDomain}/acceso</strong></div>
            </div>
            <p style={{ color: '#64748b', fontSize: '0.86rem', marginTop: '1.4rem', marginBottom: 0 }}>
              El logo en alta resolución lo coordinamos directo por WhatsApp o correo ({BRAND.email}).
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="dp-ob-page">
      {TopNav}
      <main className="dp-ob-shell">
        <div className="dp-ob-hero">
          <div className="dp-ob-kicker">Alta inicial de academia</div>
          <h1>Configura la web y el sistema de tu academia</h1>
          <p>
            {linkInfo?.label ? `Referencia: ${linkInfo.label}. ` : ''}
            Completa estos datos para preparar tu sitio web personalizado, tu acceso único en tu dominio y tu panel de gestión.
          </p>
        </div>

        <div className="dp-ob-alert">
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Carga de fotos deshabilitada temporalmente:</strong> este formulario no sube archivos de imagen para proteger el almacenamiento. El logo (PNG o SVG) nos lo envías aparte por WhatsApp o correo al activar tu sitio.
          </div>
        </div>

        <form onSubmit={handleSubmit} className="dp-ob-layout">
          <div>
            <section className="dp-ob-card">
              <div className="dp-ob-card-head">
                <h2 className="dp-ob-step-title">
                  <span className="dp-ob-step-num">1</span>
                  Identidad visual de la academia
                </h2>
                <span className="dp-ob-hint">Obligatorio</span>
              </div>
              <div className="dp-ob-grid">
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Nombre oficial de la academia *</label>
                  <input
                    required
                    className="dp-ob-input"
                    value={academyName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAcademyName(val);
                      if (!slugEdited) setSlug(slugify(val));
                    }}
                    placeholder="Ej: Academia Pepes"
                  />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Identificador corto (slug) *</label>
                  <input
                    required
                    className="dp-ob-input is-mono"
                    value={slug}
                    onChange={(e) => { setSlugEdited(true); setSlug(slugify(e.target.value)); }}
                    placeholder="ej: pepes"
                  />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Disciplina(s) principal(es)</label>
                  <input className="dp-ob-input" value={discipline} onChange={(e) => setDiscipline(e.target.value)} placeholder="Ej: Jiu Jitsu, MMA, Pilates..." />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Color principal y estilo del login</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      style={{ width: 46, height: 40, border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', cursor: 'pointer', padding: 2 }}
                    />
                    <input className="dp-ob-input is-mono" style={{ width: 105 }} value={color} onChange={(e) => setColor(e.target.value)} />
                    <select className="dp-ob-select" value={loginTheme} onChange={(e) => setLoginTheme(e.target.value === 'light' ? 'light' : 'dark')}>
                      <option value="dark">Login oscuro</option>
                      <option value="light">Login claro</option>
                    </select>
                  </div>
                </div>
              </div>
            </section>

            <section className="dp-ob-card">
              <div className="dp-ob-card-head">
                <h2 className="dp-ob-step-title">
                  <span className="dp-ob-step-num">2</span>
                  Dominio del sitio y enlace de acceso
                </h2>
                <Globe size={18} color="#006970" />
              </div>
              <div className="dp-ob-grid">
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Dominio deseado o actual</label>
                  <input className="dp-ob-input is-mono" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} placeholder="ej: academiapepes.cl" />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Administración del dominio / DNS</label>
                  <select className="dp-ob-select" value={dnsOwner} onChange={(e) => setDnsOwner(e.target.value)}>
                    <option value="dp_registra">Aún no lo tenemos / DP Sistemas lo gestiona</option>
                    <option value="cliente_con_acceso">Ya lo tenemos — entregaremos acceso DNS a DP</option>
                    <option value="cliente_configura">Ya lo tenemos — nosotros configuramos los DNS</option>
                  </select>
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Texto del botón en tu web</label>
                  <input className="dp-ob-input" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="Ej: Acceso Alumnos / Ingresar" />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">URL resultante del login</label>
                  <input className="dp-ob-input is-mono" readOnly value={`https://${previewDomain}/acceso`} style={{ background: '#f8fafc', color: '#00585e', fontWeight: 600 }} />
                </div>
              </div>
            </section>

            <section className="dp-ob-card">
              <div className="dp-ob-card-head">
                <h2 className="dp-ob-step-title">
                  <span className="dp-ob-step-num">3</span>
                  Administrador inicial y sede
                </h2>
              </div>
              <div className="dp-ob-grid">
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Nombre del administrador principal</label>
                  <input className="dp-ob-input" value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Nombre completo" />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Correo de acceso al panel (superadmin) *</label>
                  <input required type="email" className="dp-ob-input" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@tuacademia.cl" />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Teléfono / WhatsApp de contacto</label>
                  <input className="dp-ob-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+56 9 ..." />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Nombre de la sede principal</label>
                  <input className="dp-ob-input" value={sedeName} onChange={(e) => setSedeName(e.target.value)} />
                </div>
                <div className="dp-ob-field is-full">
                  <label className="dp-ob-label">Dirección de la sede (o sedes adicionales)</label>
                  <input className="dp-ob-input" value={sedeAddress} onChange={(e) => setSedeAddress(e.target.value)} placeholder="Calle, número, comuna" />
                </div>
              </div>
            </section>

            <section className="dp-ob-card">
              <div className="dp-ob-card-head">
                <h2 className="dp-ob-step-title">
                  <span className="dp-ob-step-num">4</span>
                  Planes, horarios, web y facturación
                </h2>
              </div>
              <div className="dp-ob-grid" style={{ marginBottom: '1rem' }}>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Medios de cobro a alumnos</label>
                  <select className="dp-ob-select" value={paymentsMode} onChange={(e) => setPaymentsMode(e.target.value)}>
                    <option value="solo_manual">Solo Transferencia / Efectivo (registro manual)</option>
                    <option value="manual_y_mp_academia">Transferencia + Mercado Pago (asume academia)</option>
                    <option value="manual_y_mp_recargo">Transferencia + Mercado Pago (con recargo al alumno)</option>
                  </select>
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Modalidad Plan Academia (DP Sistemas)</label>
                  <select className="dp-ob-select" value={dpPlan} onChange={(e) => setDpPlan(e.target.value)}>
                    <option value="monthly">Mensual ($34.990 + IVA)</option>
                    <option value="semiannual">Semestral ($194.900 + IVA)</option>
                    <option value="annual">Anual ($335.900 + IVA · 20% dcto.)</option>
                  </select>
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Cantidad aprox. de alumnos activos</label>
                  <input type="number" min={0} className="dp-ob-input" value={estimatedStudents} onChange={(e) => setEstimatedStudents(e.target.value)} placeholder="Ej: 65" />
                </div>
              </div>

              <div className="dp-ob-grid" style={{ marginBottom: '1rem' }}>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Planes y valores de mensualidad</label>
                  <textarea rows={3} className="dp-ob-textarea" value={plansSummary} onChange={(e) => setPlansSummary(e.target.value)} placeholder="Ej: 2x $30.000, 3x $38.000, Ilimitado $45.000, Kids..." />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Horario semanal base de clases</label>
                  <textarea rows={3} className="dp-ob-textarea" value={scheduleSummary} onChange={(e) => setScheduleSummary(e.target.value)} placeholder="Días, horas, profesor y cupos aproximados" />
                </div>
              </div>

              <div className="dp-ob-field" style={{ marginBottom: '1rem' }}>
                <label className="dp-ob-label">Secciones para la página web pública</label>
                <div className="dp-ob-chips">
                  {WEB_SECTION_OPTIONS.map((item) => {
                    const active = webSections.includes(item);
                    return (
                      <button
                        type="button"
                        key={item}
                        onClick={() => toggleSection(item)}
                        className={`dp-ob-chip${active ? ' is-active' : ''}`}
                      >
                        {active ? '✓ ' : ''}{item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1rem', fontSize: '0.88rem', color: '#334155' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={hasStudentSpreadsheet} onChange={(e) => setHasStudentSpreadsheet(e.target.checked)} style={{ accentColor: '#006970' }} />
                  Tenemos planilla Excel/CSV para carga inicial de alumnos
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={hasOwnTerms} onChange={(e) => setHasOwnTerms(e.target.checked)} style={{ accentColor: '#006970' }} />
                  Tenemos reglamento / liberación de responsabilidad propio
                </label>
              </div>

              <div className="dp-ob-grid" style={{ marginBottom: '1rem' }}>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">Razón social facturación (opcional)</label>
                  <input className="dp-ob-input" value={billingName} onChange={(e) => setBillingName(e.target.value)} />
                </div>
                <div className="dp-ob-field">
                  <label className="dp-ob-label">RUT facturación (opcional)</label>
                  <input className="dp-ob-input" value={billingRut} onChange={(e) => setBillingRut(e.target.value)} />
                </div>
              </div>

              <div className="dp-ob-field">
                <label className="dp-ob-label">Observaciones adicionales</label>
                <textarea rows={2} className="dp-ob-textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Detalles de diseño, fecha objetivo de lanzamiento, etc." />
              </div>
            </section>

            {submitError && (
              <div className="dp-ob-alert is-error" style={{ marginTop: '1rem' }}>{submitError}</div>
            )}

            <div style={{ marginTop: '1.25rem' }}>
              <button type="submit" disabled={sending} className="dp-ob-btn dp-ob-btn-primary" style={{ width: '100%', padding: '0.95rem 1.4rem', fontSize: '1rem' }}>
                {sending ? 'Guardando ficha en DP Sistemas…' : 'Enviar ficha de ingreso'}
              </button>
            </div>
          </div>

          <aside className="dp-ob-sticky">
            <div className="dp-ob-card">
              <div className="dp-ob-card-head" style={{ marginBottom: '0.9rem' }}>
                <h3 style={{ margin: 0, fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={16} color="#006970" /> Vista previa en vivo
                </h3>
                <div className="dp-ob-tabs">
                  <button type="button" className={`dp-ob-tab${previewStep === 'web' ? ' is-active' : ''}`} onClick={() => setPreviewStep('web')}>
                    Web
                  </button>
                  <button type="button" className={`dp-ob-tab${previewStep === 'login' ? ' is-active' : ''}`} onClick={() => setPreviewStep('login')}>
                    /acceso
                  </button>
                </div>
              </div>

              <div className="dp-ob-browser">
                <div className="dp-ob-browser-bar">
                  <div className="dp-ob-dots"><span /><span /><span /></div>
                  <div className="dp-ob-url">
                    https://{previewDomain}{previewStep === 'login' ? '/acceso' : ''}
                  </div>
                </div>

                {previewStep === 'web' ? (
                  <div style={{ padding: '1.1rem', background: '#ffffff' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.78rem', flexShrink: 0 }}>
                          {badgeIni}
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {displayName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewStep('login')}
                        style={{ background: color, color: '#fff', border: 0, borderRadius: 8, padding: '0.38rem 0.7rem', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                      >
                        {ctaLabel || 'Ingresar'} →
                      </button>
                    </div>
                    <div style={{ padding: '1rem 0 0.4rem' }}>
                      <span style={{ display: 'inline-block', padding: '0.2rem 0.55rem', borderRadius: 999, background: `${color}1f`, color, fontSize: '0.7rem', fontWeight: 700 }}>
                        {discipline || 'Tu disciplina'}
                      </span>
                      <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#0f172a', marginTop: '0.45rem', lineHeight: 1.25 }}>
                        Sitio oficial de {displayName}
                      </div>
                      <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.4rem 0 0', lineHeight: 1.45 }}>
                        Portada a medida + horarios, noticias y galería conectados al sistema de gestión.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '1.25rem', background: loginTheme === 'dark' ? '#0b0f14' : '#f8fafc', display: 'flex', justifyContent: 'center' }}>
                    <div style={{ width: '100%', maxWidth: 270, borderRadius: 18, padding: '1.25rem', background: loginTheme === 'dark' ? '#131920' : '#ffffff', color: loginTheme === 'dark' ? '#f8fafc' : '#0f172a', border: `1px solid ${loginTheme === 'dark' ? '#24303c' : '#e2e8f0'}`, textAlign: 'center' }}>
                      <div style={{ width: 46, height: 46, borderRadius: 12, background: color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, margin: '0 auto 0.55rem' }}>
                        {badgeIni}
                      </div>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', opacity: 0.72 }}>
                        {displayName}
                      </div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0.2rem 0 0.9rem' }}>Acceso</div>
                      <div style={{ textAlign: 'left', fontSize: '0.72rem', opacity: 0.7, marginBottom: 4 }}>Correo electrónico</div>
                      <div style={{ padding: '0.45rem 0.65rem', borderRadius: 8, border: `1px solid ${loginTheme === 'dark' ? '#2b3947' : '#cbd5e1'}`, fontSize: '0.72rem', opacity: 0.7, textAlign: 'left', marginBottom: 8 }}>
                        alumno@{previewDomain}
                      </div>
                      <div style={{ background: color, color: '#fff', padding: '0.52rem', borderRadius: 9, fontSize: '0.76rem', fontWeight: 800, marginTop: 10 }}>
                        INICIAR SESIÓN
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="dp-ob-alert is-info" style={{ marginTop: '1rem', marginBottom: 0 }}>
                <div>
                  <strong>Todo bajo control DP:</strong> tu dominio, tus alumnos, tus pagos y tu web quedan aislados para <strong>{displayName}</strong> en nuestra plataforma.
                </div>
              </div>
            </div>
          </aside>
        </form>
      </main>
    </div>
  );
}
