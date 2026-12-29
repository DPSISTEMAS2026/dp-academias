import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Instagram } from 'lucide-react';
import type { AcademyEvent, Belt, EventRegistration, RegistrationKind, Student } from './types';
import { formatCLP, formatEventWhen, mediaUrl } from './data/events';
import { calculateIBJJFCategory } from './data/ibjjf';
import { getAcademyDiscipline } from './data/academyDiscipline';
import { BELT_LABELS, beltOrderForAcademy } from './data/grades';
import { BRAND, appPath } from './brand';
import { fetchPublicAcademy, isTenantAcademy, type PublicAcademy } from './tenant';
import { MpLogo } from './MpLogo';
import './EventPublic.css';

type Props = {
  slug: string;
  apiUrl: string;
};

function currentStudent(): Student | null {
  try {
    const role = localStorage.getItem('userRole');
    if (role && role !== 'student') return null;
    const raw = localStorage.getItem('currentUser');
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user?.id && (user?.name || user?.email) ? user : null;
  } catch {
    return null;
  }
}

export default function EventPublic({ slug, apiUrl }: Props) {
  const [event, setEvent] = useState<AcademyEvent | null>(null);
  const [academy, setAcademy] = useState<PublicAcademy | null>(null);
  const [error, setError] = useState('');
  const [student, setStudent] = useState<Student | null>(() => currentStudent());
  const [kind, setKind] = useState<RegistrationKind>(() => (currentStudent() ? 'student' : 'guest'));
  const [form, setForm] = useState(() => {
    const s = currentStudent();
    return {
      name: s?.name || '',
      email: s?.email || '',
      phone: s?.phone || '',
      documentId: s?.documentId || '',
      birthDate: s?.birthDate || '',
      weight: s?.weight ? String(s.weight) : '',
      gender: s?.gender || '',
      belt: s?.belt || 'WHITE',
      academy: '',
    };
  });
  const [done, setDone] = useState<(EventRegistration & { checkoutUrl?: string | null; mpConfigured?: boolean }) | null>(null);
  const [sending, setSending] = useState(false);
  const [showIbjjf, setShowIbjjf] = useState(false);
  const paymentReturnStatus = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('pago') || '';
  }, []);

  const fillFromStudent = (s: Student) => ({
    name: s.name || '',
    email: s.email || '',
    phone: s.phone || '',
    documentId: s.documentId || '',
    birthDate: s.birthDate || '',
    weight: s.weight ? String(s.weight) : '',
    gender: s.gender || '',
    belt: s.belt || 'WHITE',
    academy: '',
  });

  useEffect(() => {
    fetchPublicAcademy(apiUrl).then(setAcademy).catch(() => {});
  }, [apiUrl]);

  // Refrescar datos completos del alumno SOLO si tiene sesión activa de alumno (nunca si es admin/superadmin)
  useEffect(() => {
    const localS = currentStudent();
    if (!localS?.id) return;
    setStudent(localS);
    setKind('student');
    setForm(fillFromStudent(localS));
    const token = localStorage.getItem('authToken') || localStorage.getItem('dp_auth_token');
    if (!token) return;
    fetch(`${apiUrl}/api/students`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((list) => {
        if (!Array.isArray(list) || !list.length) return;
        const match = list.find((s: Student) => String(s.id) === String(localS.id));
        if (match?.id) {
          setStudent(match);
          setKind('student');
          setForm(fillFromStudent(match));
        }
      })
      .catch(() => {});
  }, [apiUrl]);

  const goAsStudent = () => {
    setKind('student');
    if (student) {
      setForm(fillFromStudent(student));
    }
  };

  const loginAsStudent = () => {
    const next = appPath(`/evento/${slug}`);
    sessionStorage.setItem('eventLoginNext', next);
    window.location.assign(`${appPath('/acceso')}?next=${encodeURIComponent(next)}`);
  };

  useEffect(() => {
    fetch(`${apiUrl}/api/events/public/${slug}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'No encontrado');
        setEvent(data);
      })
      .catch((e) => setError(e.message || 'Evento no disponible'));
  }, [apiUrl, slug]);

  const cat = useMemo(
    () => calculateIBJJFCategory(form.birthDate, form.weight ? Number(form.weight) : null, form.gender, form.belt),
    [form.birthDate, form.weight, form.gender, form.belt]
  );
  const remaining = event?.capacity != null ? Math.max(0, event.capacity - (event.registered || 0)) : null;

  const submit = async () => {
    if (!event) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch(`${apiUrl}/api/events/${event.id}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          studentId: kind === 'student' ? student?.id : undefined,
          ...form,
          weight: form.weight ? Number(form.weight) : null,
          method: (kind === 'spectator' ? (event.ticketPrice || 0) > 0 : event.paid) ? 'Mercado Pago' : 'Gratis',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo inscribir');
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      setDone(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  if (!event && !error) {
    return <div className="ep"><div className="ep-main"><div className="ep-card">Cargando evento…</div></div></div>;
  }
  if (!event) {
    return <div className="ep"><div className="ep-main"><div className="ep-card"><p className="ep-err">{error}</p></div></div></div>;
  }

  const accentColor = academy?.slug === 'northsidefightclub'
    ? '#B82626'
    : (isTenantAcademy(academy) && academy.color ? academy.color : '#006970');
  const heroPhoto = event.photo
    ? mediaUrl(apiUrl, event.photo)
    : (academy?.slug === 'northsidefightclub' ? '/academies/northsidefightclub/media/ns-foto-a-3.jpg' : '');
  const guestMatch = `${event.title || ''} ${event.description || ''}`.match(/@([a-zA-Z0-9._]{2,30})/);
  const guestHandle = guestMatch ? guestMatch[1] : '';

  return (
    <div className="ep" style={{ ['--ep-accent' as string]: accentColor }}>
      <header className="ep-hero">
        {heroPhoto && <img src={heroPhoto} alt={event.title} />}
        <div className="ep-hero-copy">
          <div className="ep-kicker">{isTenantAcademy(academy) ? academy.name : BRAND.academy}</div>
          <h1>{event.title}</h1>
          <div className="ep-meta">
            {event.date && <span className="ep-chip">{formatEventWhen(event)}</span>}
            {event.address && <span className="ep-chip">{event.address}</span>}
            {event.paid && event.price > 0 && <span className="ep-chip">{formatCLP(event.price)}</span>}
            {!event.paid && <span className="ep-chip">Gratuito</span>}
            {remaining != null && <span className="ep-chip">{remaining} cupos disponibles</span>}
          </div>
        </div>
      </header>

      <main className="ep-main">
        {paymentReturnStatus === 'ok' && (
          <section className="ep-card" style={{ borderColor: '#16a34a', background: '#f0fdf4' }}>
            <h2 style={{ color: '#14532d' }}>¡Tu inscripción está confirmada!</h2>
            <p style={{ color: '#166534' }}>Tu pago fue aprobado y tu cupo ya quedó confirmado.</p>
          </section>
        )}
        {paymentReturnStatus === 'pendiente' && (
          <section className="ep-card" style={{ borderColor: '#d97706', background: '#fffbeb' }}>
            <h2>Tu inscripción está registrada</h2>
            <p>Apenas se acredite el pago, tu cupo quedará confirmado automáticamente.</p>
          </section>
        )}
        {paymentReturnStatus === 'error' && (
          <section className="ep-card" style={{ borderColor: '#dc2626', background: '#fef2f2' }}>
            <h2>No se pudo procesar el pago</h2>
            <p>Tu intento no se completó. Puedes intentar nuevamente abajo.</p>
          </section>
        )}

        {(event.description || event.rulesUrl || guestHandle) && (
          <section className="ep-card">
            {event.description && <p>{event.description}</p>}
            {guestHandle && (
              <a
                href={`https://www.instagram.com/${guestHandle}/`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  marginTop: event.description ? 14 : 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.85rem',
                  padding: '0.95rem 1.15rem',
                  borderRadius: 14,
                  background: '#0d0e13',
                  color: '#ffffff',
                  textDecoration: 'none',
                  border: `1px solid ${accentColor}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ width: 38, height: 38, borderRadius: '50%', background: accentColor, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Instagram size={18} color="#fff" />
                  </span>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.68)' }}>
                      Invitado especial
                    </div>
                    <div style={{ fontWeight: 900, fontSize: 16 }}>@{guestHandle}</div>
                  </div>
                </div>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 800, color: '#ffffff', whiteSpace: 'nowrap' }}>
                  Ver Instagram <ArrowUpRight size={15} />
                </span>
              </a>
            )}
            {event.rulesUrl && (
              <p style={{ marginTop: 12 }}>
                <a href={mediaUrl(apiUrl, event.rulesUrl)} target="_blank" rel="noreferrer" style={{ color: accentColor, fontWeight: 800 }}>
                  {event.rulesName || 'Descargar bases del evento'}
                </a>
              </p>
            )}
          </section>
        )}

        <section className="ep-card">
          {done ? (
            <div className="ep-ok">
              <div className="ep-kicker">Inscripción recibida</div>
              <h2>{done.name}</h2>
              <p>
                {done.kind === 'spectator'
                  ? `Asistente · RUT ${done.documentId || '—'}`
                  : `${done.kind === 'student' ? 'Alumno de la academia' : `Academia externa (${done.academy || 'Invitado'})`}${done.categoryName ? ` · ${done.categoryName}` : ''}`}
              </p>
              <p style={{ marginTop: 12 }}>
                {done.status === 'paid'
                  ? 'Tu inscripción quedó confirmada.'
                  : done.mpConfigured === false
                    ? `Inscripción registrada (${formatCLP(done.amount)}). La pasarela online se habilitará en cuanto la academia active sus credenciales de Mercado Pago; mientras tanto puedes coordinar el pago directo con el organizador.`
                    : `Pendiente de pago ${formatCLP(done.amount)}. Cuando Mercado Pago confirme el cobro, quedas inscrito.`}
              </p>
            </div>
          ) : (
            <>
              <h2>{kind === 'spectator' ? 'Entrada de asistente' : 'Inscripción'}</h2>
              <p style={{ marginBottom: 14 }}>
                {kind === 'spectator'
                  ? 'La entrada es nominativa: nombre y RUT. No se transfiere a otra persona.'
                  : event.minimalFields
                    ? 'Inscripción directa para participar en el seminario: solo ingresa tu nombre, RUT, correo y celular.'
                    : 'Indica si entrenas en esta academia o vienes de otra academia y completa tus datos.'}
              </p>
              <div className="ep-tabs">
                <button type="button" className={kind === 'student' ? 'is-on' : ''} onClick={goAsStudent}>
                  Soy alumno de {isTenantAcademy(academy) ? academy.name : BRAND.academy}
                </button>
                <button type="button" className={kind === 'guest' ? 'is-on' : ''} onClick={() => setKind('guest')}>
                  Vengo de otra academia
                </button>
                {event.allowSpectator !== false && (
                  <button type="button" className={kind === 'spectator' ? 'is-on' : ''} onClick={() => setKind('spectator')}>
                    Soy asistente
                  </button>
                )}
              </div>
              {kind === 'student' && student && (
                <p style={{ marginBottom: 12, fontWeight: 700, color: '#111827' }}>
                  Sesión activa: <strong>{student.name}</strong> (datos cargados automáticamente).
                </p>
              )}
              {kind === 'student' && !student && (
                <div style={{ marginBottom: 14, padding: '0.85rem 1rem', borderRadius: 12, background: '#f8fafc', border: '1px solid rgba(22,22,22,0.1)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <span style={{ fontSize: 13, color: '#111827', fontWeight: 600 }}>¿Ya tienes cuenta en la academia?</span>
                  <button
                    type="button"
                    onClick={loginAsStudent}
                    style={{ background: accentColor, color: '#fff', border: 0, borderRadius: 8, padding: '0.5rem 0.9rem', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
                  >
                    Iniciar sesión como alumno
                  </button>
                </div>
              )}
              <div className="ep-form">
                <label>Nombre y apellido *<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tu nombre y apellido" /></label>
                {kind === 'spectator' ? (
                  <label>RUT *<input value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })} placeholder="12.345.678-9" /></label>
                ) : event.minimalFields ? (
                  <>
                    <label>RUT *<input value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })} placeholder="12.345.678-9" /></label>
                    <label>Correo electrónico *<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@ejemplo.cl" /></label>
                    <label>Celular / WhatsApp *<input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+56 9 1234 5678" /></label>
                  </>
                ) : (
                  <label>Correo electrónico *<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@ejemplo.cl" /></label>
                )}
                {kind !== 'spectator' && !event.minimalFields && (
                  <>
                    <label>Teléfono / WhatsApp<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+56 9 ..." /></label>
                    <label>RUT / documento<input value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })} placeholder="12.345.678-9" /></label>
                    {kind === 'guest' && (
                      <label className="span2">Academia de origen *<input value={form.academy} onChange={(e) => setForm({ ...form, academy: e.target.value })} placeholder="Nombre de tu academia o equipo" /></label>
                    )}
                    {!event.requireCategory && (
                      <div className="span2">
                        <button
                          type="button"
                          onClick={() => setShowIbjjf((prev) => !prev)}
                          style={{ background: 'none', border: 0, padding: 0, color: '#006970', fontWeight: 800, fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}
                        >
                          {showIbjjf
                            ? (getAcademyDiscipline(academy?.slug).usesIBJJF ? 'Ocultar datos de categoría IBJJF' : 'Ocultar datos de categoría')
                            : (getAcademyDiscipline(academy?.slug).usesBelts ? '+ Agregar peso y cinturón (opcional)' : '+ Agregar peso y categoría (opcional)')}
                        </button>
                      </div>
                    )}
                    {(event.requireCategory || showIbjjf) && (
                      <>
                        <label>Fecha de nacimiento{event.requireCategory ? ' *' : ''}<input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} /></label>
                        <label>Peso (kg){event.requireCategory ? ' *' : ''}<input type="number" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></label>
                        <label>Género{event.requireCategory ? ' *' : ''}
                          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                            <option value="">—</option>
                            <option value="MALE">Masculino</option>
                            <option value="FEMALE">Femenino</option>
                          </select>
                        </label>
                        {getAcademyDiscipline(academy?.slug).usesBelts && (
                          <label>Cinturón{event.requireCategory ? ' *' : ''}
                            <select value={form.belt} onChange={(e) => setForm({ ...form, belt: e.target.value as Belt })}>
                              {beltOrderForAcademy(academy?.slug).map((b) => <option key={b} value={b}>{BELT_LABELS[b] || b}</option>)}
                            </select>
                          </label>
                        )}
                        {getAcademyDiscipline(academy?.slug).usesIBJJF && (event.requireCategory || cat.ready) && (
                          <div className="span2" style={{ padding: '0.9rem 1rem', borderRadius: 14, background: cat.ready ? 'rgba(0,105,112,0.08)' : '#fafaf8', border: '1px solid rgba(22,22,22,0.08)' }}>
                            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#006970', marginBottom: 6 }}>Tu categoría IBJJF</div>
                            <div style={{ fontWeight: 800, fontSize: 15 }}>{cat.fullCategoryString}</div>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
                {(() => {
                  const disc = getAcademyDiscipline(academy?.slug);
                  const missingFields: string[] = [];
                  if (!form.name.trim()) missingFields.push('Nombre y apellido');
                  if ((kind === 'spectator' || event.minimalFields) && form.documentId.replace(/[^0-9kK]/gi, '').length < 7) {
                    missingFields.push('RUT válido');
                  }
                  if (kind !== 'spectator' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
                    missingFields.push('Correo electrónico válido');
                  }
                  if (event.minimalFields && kind !== 'spectator' && !form.phone.trim()) missingFields.push('Celular / WhatsApp');
                  if (!event.minimalFields && kind === 'guest' && !form.academy.trim()) missingFields.push('Academia de origen');
                  if (!event.minimalFields && kind !== 'spectator' && Boolean(event.requireCategory)) {
                    if (disc.usesIBJJF && !cat.ready) {
                      missingFields.push('datos de categoría IBJJF');
                    } else if (!disc.usesIBJJF && (!form.birthDate || !form.weight || !form.gender)) {
                      missingFields.push('datos de categoría (fecha de nacimiento, peso y género)');
                    }
                  }
                  const isFormIncomplete = missingFields.length > 0;
                  const isPaidAction = kind === 'spectator' ? (event.ticketPrice || 0) > 0 : event.paid;
                  return (
                    <>
                      {isFormIncomplete && (
                        <div
                          className="span2"
                          style={{
                            padding: '0.75rem 0.95rem',
                            borderRadius: 12,
                            background: '#fffbeb',
                            border: '1px solid #fcd34d',
                            color: '#92400e',
                            fontSize: 13,
                            fontWeight: 700,
                            lineHeight: 1.45,
                          }}
                        >
                          Rellena los datos para habilitar el pago: <span style={{ fontWeight: 900 }}>{missingFields.join(', ')}</span>.
                        </div>
                      )}
                      {error && <p className="ep-err span2">{error}</p>}
                      <button
                        type="button"
                        className={`ep-submit${isPaidAction && !isFormIncomplete ? ' ep-submit-mp' : ''}`}
                        disabled={sending}
                        style={
                          isFormIncomplete
                            ? {
                                background: '#e2e8f0',
                                color: '#475569',
                                border: '1px solid #cbd5e1',
                                boxShadow: 'none',
                                cursor: 'pointer',
                              }
                            : undefined
                        }
                        onClick={() => {
                          if (isFormIncomplete) {
                            setError(`Rellena los datos obligatorios para habilitar el pago: ${missingFields.join(', ')}.`);
                            return;
                          }
                          submit();
                        }}
                      >
                        {sending ? (
                          'Procesando…'
                        ) : isFormIncomplete ? (
                          <span>Rellena los datos para habilitar el pago</span>
                        ) : kind === 'spectator' ? (
                          (event.ticketPrice || 0) > 0 ? (
                            <>
                              <span>Pagar entrada · {formatCLP(event.ticketPrice)}</span>
                              <MpLogo variant="white" height={28} />
                            </>
                          ) : (
                            'Reservar entrada'
                          )
                        ) : event.paid ? (
                          <>
                            <span>Pagar e inscribirme · {formatCLP(event.price)}</span>
                            <MpLogo variant="white" height={28} />
                          </>
                        ) : (
                          'Inscribirme'
                        )}
                      </button>
                    </>
                  );
                })()}
              </div>
            </>
          )}
        </section>
      </main>
      <div className="ep-foot">{BRAND.company} · {BRAND.url.replace('https://', '')}</div>
    </div>
  );
}

export function OpenEventsCard({ apiUrl, variant = 'app' }: { apiUrl: string; variant?: 'app' | 'landing' }) {
  const [items, setItems] = useState<AcademyEvent[]>([]);
  useEffect(() => {
    fetch(`${apiUrl}/api/events/public`)
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d) ? d : [];
        setItems(list);
      })
      .catch(() => {});
  }, [apiUrl]);
  if (!items.length) return null;
  if (variant === 'landing') {
    return (
      <section className="dp-section" style={{ paddingTop: 0 }}>
        <div className="dp-section-wide">
          <div className="dp-kicker">Eventos</div>
          <h2 style={{ marginTop: 8 }}>Inscripción y pago, aquí mismo</h2>
          <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
            {items.map((ev) => (
              <a key={ev.id} href={appPath(`/evento/${ev.slug}`)} style={{ display: 'block', background: '#fff', borderRadius: 18, padding: '1.1rem 1.3rem', border: '1px solid rgba(22,22,22,0.08)', textDecoration: 'none', color: '#161616' }}>
                <strong style={{ fontSize: '1.15rem' }}>{ev.title}</strong>
                <div style={{ marginTop: 6, color: '#64748b', fontWeight: 700, fontSize: 14 }}>{formatEventWhen(ev)} · {ev.address}</div>
                {ev.paid ? <div className="ep-mp-inline"><MpLogo height={32} /></div> : null}
              </a>
            ))}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section style={{ marginBottom: '1.5rem' }}>
      {items.map((ev) => (
        <a key={ev.id} href={appPath(`/evento/${ev.slug}`)} style={{ display: 'block', padding: '1.2rem 1.3rem', background: 'var(--panel-card)', borderRadius: '1.2rem', border: '1px solid var(--panel-border)', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--logo-green)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>Evento abierto</div>
          <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{ev.title}</div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--panel-muted)', marginTop: 4 }}>{formatEventWhen(ev)}</div>
        </a>
      ))}
    </section>
  );
}
