import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Globe, Lock, ShieldAlert } from 'lucide-react';
import { BRAND } from './brand';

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

export default function OnboardingPublic({ token, apiUrl }: Props) {
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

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
    document.title = `Ficha de Ingreso | ${BRAND.companyShort}`;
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

  const pageWrap = {
    minHeight: '100vh',
    background: '#0b1014',
    color: '#e6edf2',
    fontFamily: 'Outfit, system-ui, -apple-system, sans-serif',
    padding: '2rem 1rem 4rem',
  } as const;

  const cardStyle = {
    background: '#131a20',
    border: '1px solid #24313b',
    borderRadius: '18px',
    padding: '1.35rem',
  } as const;

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box' as const,
    padding: '0.72rem 0.9rem',
    borderRadius: '10px',
    border: '1px solid #2a3944',
    background: '#0d1318',
    color: '#f1f5f9',
    fontSize: '0.92rem',
    outline: 'none',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#9db0be',
    marginBottom: '0.35rem',
  } as const;

  if (loading) {
    return (
      <div style={pageWrap}>
        <div style={{ maxWidth: 760, margin: '3rem auto', ...cardStyle }}>Cargando ficha privada de ingreso…</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div style={pageWrap}>
        <div style={{ maxWidth: 620, margin: '3rem auto', ...cardStyle }}>
          <p style={{ margin: 0, fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#7aa3a0' }}>DP Sistemas · Enlace privado</p>
          <h1 style={{ margin: '0.5rem 0', fontSize: 24 }}>Enlace no disponible</h1>
          <p style={{ color: '#f3a6a6', marginBottom: 0 }}>{loadError}</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div style={pageWrap}>
        <div style={{ maxWidth: 660, margin: '3rem auto', ...cardStyle, textAlign: 'center', padding: '2.5rem 1.8rem' }}>
          <CheckCircle2 size={46} color={color} style={{ margin: '0 auto 1rem' }} />
          <h1 style={{ margin: '0 0 0.6rem', fontSize: 26 }}>¡Ficha recibida por DP Sistemas!</h1>
          <p style={{ color: '#9db0be', lineHeight: 1.6, margin: '0 0 1.4rem' }}>
            Guardamos toda la información de <strong>{academyName}</strong> en nuestro sistema para preparar tu sitio web y tu acceso personalizado en:
          </p>
          <div style={{ background: '#0d1318', border: '1px solid #24313b', borderRadius: 12, padding: '1rem', fontFamily: 'monospace', fontSize: 14 }}>
            Sitio web: <strong>https://{previewDomain}</strong><br />
            Acceso / Login: <strong>https://{previewDomain}/acceso</strong>
          </div>
          <p style={{ color: '#7d93a1', fontSize: 13, marginTop: '1.3rem', marginBottom: 0 }}>
            El logo en alta resolución lo coordinamos directo por WhatsApp o correo ({BRAND.email}).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={pageWrap}>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <header style={{ marginBottom: '1.6rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#7aa3a0', fontWeight: 700 }}>
              <Lock size={13} /> Ficha privada de ingreso · {BRAND.companyShort}
            </div>
            <h1 style={{ margin: '0.35rem 0 0.3rem', fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 800 }}>
              Configuración inicial de tu academia
            </h1>
            <p style={{ margin: 0, color: '#9db0be', fontSize: '0.92rem' }}>
              {linkInfo?.label ? `Referencia: ${linkInfo.label} · ` : ''}La información queda guardada directo bajo el control de DP Sistemas.
            </p>
          </div>
          <img src={BRAND.logoMark} alt={BRAND.companyShort} style={{ width: 44, height: 44, objectFit: 'contain' }} />
        </header>

        <div style={{ ...cardStyle, marginBottom: '1.2rem', borderColor: '#3b331e', background: '#191710', display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
          <ShieldAlert size={18} color="#f6c453" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.85rem', color: '#e5d4a6', lineHeight: 1.5 }}>
            <strong>Carga de fotos deshabilitada temporalmente:</strong> este formulario no sube archivos de imagen para proteger el almacenamiento. El logo (PNG/SVG) nos lo envías aparte por WhatsApp o correo cuando activemos el sitio.
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <section style={cardStyle}>
            <h2 style={{ margin: '0 0 1rem', fontSize: '1.05rem' }}>1. Identidad de la academia</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={labelStyle}>Nombre oficial de la academia *</label>
                <input
                  required
                  style={inputStyle}
                  value={academyName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAcademyName(val);
                    if (!slugEdited) setSlug(slugify(val));
                  }}
                  placeholder="Ej: Academia Pepes"
                />
              </div>
              <div>
                <label style={labelStyle}>Identificador corto (slug) *</label>
                <input
                  required
                  style={{ ...inputStyle, fontFamily: 'monospace' }}
                  value={slug}
                  onChange={(e) => { setSlugEdited(true); setSlug(slugify(e.target.value)); }}
                  placeholder="ej: pepes"
                />
              </div>
              <div>
                <label style={labelStyle}>Disciplina(s) principal(es)</label>
                <input style={inputStyle} value={discipline} onChange={(e) => setDiscipline(e.target.value)} placeholder="Ej: Jiu Jitsu, MMA, Pilates..." />
              </div>
              <div>
                <label style={labelStyle}>Color principal y estilo del login</label>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ width: 46, height: 40, border: '1px solid #2a3944', borderRadius: 8, background: 'transparent', cursor: 'pointer' }} />
                  <input style={{ ...inputStyle, width: 105, fontFamily: 'monospace' }} value={color} onChange={(e) => setColor(e.target.value)} />
                  <select style={{ ...inputStyle, flex: 1 }} value={loginTheme} onChange={(e) => setLoginTheme(e.target.value === 'light' ? 'light' : 'dark')}>
                    <option value="dark">Login oscuro</option>
                    <option value="light">Login claro</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          <section style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={17} color={color} /> 2. Dominio del sitio y acceso al sistema
              </h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={labelStyle}>Dominio deseado o actual</label>
                <input style={{ ...inputStyle, fontFamily: 'monospace' }} value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} placeholder="ej: academiapepes.cl" />
              </div>
              <div>
                <label style={labelStyle}>Situación del dominio / DNS</label>
                <select style={inputStyle} value={dnsOwner} onChange={(e) => setDnsOwner(e.target.value)}>
                  <option value="dp_registra">Aún no lo tenemos / DP Sistemas lo gestiona</option>
                  <option value="cliente_con_acceso">Ya lo tenemos — entregaremos acceso DNS a DP</option>
                  <option value="cliente_configura">Ya lo tenemos — nosotros configuramos los registros DNS</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Texto del botón de acceso en la web</label>
                <input style={inputStyle} value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="Ej: Acceso Alumnos / Ingresar" />
              </div>
              <div>
                <label style={labelStyle}>Así quedarán tus enlaces</label>
                <div style={{ ...inputStyle, fontFamily: 'monospace', fontSize: '0.8rem', color: '#9ee0d5' }}>
                  Web: https://{previewDomain}<br />
                  Login: https://{previewDomain}/acceso
                </div>
              </div>
            </div>
          </section>

          <section style={cardStyle}>
            <h2 style={{ margin: '0 0 1rem', fontSize: '1.05rem' }}>3. Administrador inicial y sede</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={labelStyle}>Nombre del administrador principal</label>
                <input style={inputStyle} value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Nombre completo" />
              </div>
              <div>
                <label style={labelStyle}>Correo de acceso al panel (superadmin) *</label>
                <input required type="email" style={inputStyle} value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@tuacademia.cl" />
              </div>
              <div>
                <label style={labelStyle}>Teléfono / WhatsApp de la academia</label>
                <input style={inputStyle} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+56 9 ..." />
              </div>
              <div>
                <label style={labelStyle}>Nombre de la sede principal</label>
                <input style={inputStyle} value={sedeName} onChange={(e) => setSedeName(e.target.value)} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Dirección de la sede (o sedes adicionales)</label>
                <input style={inputStyle} value={sedeAddress} onChange={(e) => setSedeAddress(e.target.value)} placeholder="Calle, número, comuna" />
              </div>
            </div>
          </section>

          <section style={cardStyle}>
            <h2 style={{ margin: '0 0 1rem', fontSize: '1.05rem' }}>4. Planes, horarios, web y facturación</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem', marginBottom: '0.9rem' }}>
              <div>
                <label style={labelStyle}>Medios de cobro a alumnos</label>
                <select style={inputStyle} value={paymentsMode} onChange={(e) => setPaymentsMode(e.target.value)}>
                  <option value="solo_manual">Solo Transferencia / Efectivo (registro manual)</option>
                  <option value="manual_y_mp_academia">Transferencia + Mercado Pago (asume academia)</option>
                  <option value="manual_y_mp_recargo">Transferencia + Mercado Pago (con recargo al alumno)</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Modalidad Plan Academia (DP Sistemas)</label>
                <select style={inputStyle} value={dpPlan} onChange={(e) => setDpPlan(e.target.value)}>
                  <option value="monthly">Mensual ($34.990 + IVA)</option>
                  <option value="semiannual">Semestral ($194.900 + IVA)</option>
                  <option value="annual">Anual ($374.900 + IVA)</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Cantidad aprox. de alumnos activos</label>
                <input type="number" min={0} style={inputStyle} value={estimatedStudents} onChange={(e) => setEstimatedStudents(e.target.value)} placeholder="Ej: 60" />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.9rem', marginBottom: '0.9rem' }}>
              <div>
                <label style={labelStyle}>Planes y valores de mensualidad</label>
                <textarea rows={3} style={inputStyle} value={plansSummary} onChange={(e) => setPlansSummary(e.target.value)} placeholder="Ej: 2x $30.000, 3x $38.000, Ilimitado $45.000, Kids..." />
              </div>
              <div>
                <label style={labelStyle}>Horario semanal base de clases</label>
                <textarea rows={3} style={inputStyle} value={scheduleSummary} onChange={(e) => setScheduleSummary(e.target.value)} placeholder="Días, horas, profesor y cupos aproximados" />
              </div>
            </div>

            <div style={{ marginBottom: '0.9rem' }}>
              <label style={labelStyle}>Secciones para la página web pública</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {WEB_SECTION_OPTIONS.map((item) => {
                  const active = webSections.includes(item);
                  return (
                    <button
                      type="button"
                      key={item}
                      onClick={() => toggleSection(item)}
                      style={{
                        padding: '0.45rem 0.8rem',
                        borderRadius: 999,
                        border: `1px solid ${active ? color : '#2a3944'}`,
                        background: active ? `${color}28` : '#0d1318',
                        color: active ? '#fff' : '#9db0be',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {active ? '✓ ' : ''}{item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.2rem', marginBottom: '0.9rem', fontSize: '0.88rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={hasStudentSpreadsheet} onChange={(e) => setHasStudentSpreadsheet(e.target.checked)} />
                Tenemos planilla Excel/CSV para carga inicial de alumnos
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={hasOwnTerms} onChange={(e) => setHasOwnTerms(e.target.checked)} />
                Tenemos reglamento / liberación de responsabilidad propio
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem', marginBottom: '0.9rem' }}>
              <div>
                <label style={labelStyle}>Razón social / nombre facturación (opcional)</label>
                <input style={inputStyle} value={billingName} onChange={(e) => setBillingName(e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>RUT facturación (opcional)</label>
                <input style={inputStyle} value={billingRut} onChange={(e) => setBillingRut(e.target.value)} />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Observaciones adicionales</label>
              <textarea rows={2} style={inputStyle} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Detalles especiales de diseño, fecha objetivo de lanzamiento, etc." />
            </div>
          </section>

          {submitError && (
            <div style={{ color: '#f3a6a6', fontSize: '0.9rem', fontWeight: 600 }}>{submitError}</div>
          )}

          <button
            type="submit"
            disabled={sending}
            style={{
              background: color,
              color: '#fff',
              border: 0,
              borderRadius: '14px',
              padding: '1rem 1.4rem',
              fontWeight: 800,
              fontSize: '1rem',
              cursor: sending ? 'wait' : 'pointer',
              opacity: sending ? 0.7 : 1,
            }}
          >
            {sending ? 'Guardando ficha en DP Sistemas…' : 'Enviar ficha de ingreso'}
          </button>
        </form>
      </div>
    </div>
  );
}
