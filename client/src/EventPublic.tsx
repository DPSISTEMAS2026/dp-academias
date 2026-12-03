import { useEffect, useMemo, useState } from 'react';
import type { AcademyEvent, Belt, EventRegistration, RegistrationKind, Student } from './types';
import { formatCLP, formatEventWhen, mediaUrl } from './data/events';
import { calculateIBJJFCategory } from './data/ibjjf';
import { BRAND, appPath } from './brand';
import { fetchPublicAcademy, isTenantAcademy, type PublicAcademy } from './tenant';
import { MpLogo } from './MpLogo';
import './EventPublic.css';

type Props = {
  slug: string;
  apiUrl: string;
};

const BELTS: Belt[] = ['GRAY', 'WHITE', 'BLUE', 'PURPLE', 'BROWN', 'BLACK'];

function currentStudent(): Student | null {
  try {
    const raw = localStorage.getItem('currentUser');
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user?.id && user?.name ? user : null;
  } catch {
    return null;
  }
}

export default function EventPublic({ slug, apiUrl }: Props) {
  const [event, setEvent] = useState<AcademyEvent | null>(null);
  const [academy, setAcademy] = useState<PublicAcademy | null>(null);
  const [error, setError] = useState('');
  const [kind, setKind] = useState<RegistrationKind>(currentStudent() ? 'student' : 'guest');
  const student = currentStudent();
  const [form, setForm] = useState(() => ({
    name: student?.name || '',
    email: student?.email || '',
    phone: student?.phone || '',
    documentId: student?.documentId || '',
    birthDate: student?.birthDate || '',
    weight: student?.weight ? String(student.weight) : '',
    gender: student?.gender || '',
    belt: student?.belt || 'WHITE',
    academy: '',
  }));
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

  useEffect(() => {
    if (!student) return;
    setKind('student');
    setForm(fillFromStudent(student));
  }, [student?.id]);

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

  return (
    <div className="ep">
      <header className="ep-hero">
        {event.photo && <img src={mediaUrl(apiUrl, event.photo)} alt="" />}
        <div className="ep-hero-copy">
          <div className="ep-kicker">{isTenantAcademy(academy) ? academy.name : BRAND.academy}</div>
          <h1>{event.title}</h1>
          <div className="ep-meta">
            <span className="ep-chip">{formatEventWhen(event)}</span>
            {event.address && <span className="ep-chip">{event.address}</span>}
            <span className="ep-chip">{event.paid ? `Competencia ${formatCLP(event.price)}` : 'Competencia sin costo'}</span>
            <span className="ep-chip">{(event.ticketPrice || 0) > 0 ? `Entrada ${formatCLP(event.ticketPrice)}` : 'Entrada sin costo'}</span>
            {remaining != null && <span className="ep-chip">{remaining} cupos competencia</span>}
          </div>
        </div>
      </header>

      <main className="ep-main">
        {paymentReturnStatus === 'ok' && (
          <section className="ep-card" style={{ borderColor: '#16a34a', background: '#f0fdf4' }}>
            <div className="ep-kicker" style={{ color: '#15803d' }}>Pago confirmado</div>
            <h2 style={{ color: '#14532d' }}>¡Tu inscripción está confirmada!</h2>
            <p style={{ color: '#166534' }}>Mercado Pago aprobó tu pago y tu cupo ya quedó confirmado en el panel de la academia.</p>
          </section>
        )}
        {paymentReturnStatus === 'pendiente' && (
          <section className="ep-card" style={{ borderColor: '#d97706', background: '#fffbeb' }}>
            <div className="ep-kicker" style={{ color: '#b45309' }}>Pago en proceso</div>
            <h2>Tu inscripción está registrada</h2>
            <p>Apenas Mercado Pago acredite el cobro, tu cupo quedará confirmado automáticamente.</p>
          </section>
        )}
        {paymentReturnStatus === 'error' && (
          <section className="ep-card" style={{ borderColor: '#dc2626', background: '#fef2f2' }}>
            <div className="ep-kicker" style={{ color: '#b91c1c' }}>Pago no completado</div>
            <h2>No se pudo procesar el pago</h2>
            <p>Tu intento no se completó. Puedes intentar nuevamente o coordinar con la academia.</p>
          </section>
        )}

        <section className="ep-card">
          <h2>Inscripción</h2>
          <p>{event.description || 'Abierto a alumnos de la academia e invitados de otras academias.'}</p>
          {event.paid ? (
            <div className="ep-pay">
              <div className="ep-mp">
                <MpLogo height={40} />
              </div>
              <p>El pago entra directo por Mercado Pago y confirma tu cupo automáticamente en el panel del organizador.</p>
            </div>
          ) : null}
        </section>

        {event.rulesUrl && (
          <section className="ep-card">
            <h2>Bases</h2>
            <p>Descarga el reglamento del evento antes de inscribirte.</p>
            <p style={{ marginTop: 12 }}>
              <a href={mediaUrl(apiUrl, event.rulesUrl)} target="_blank" rel="noreferrer" style={{ color: '#006970', fontWeight: 800 }}>
                {event.rulesName || 'Ver bases'}
              </a>
            </p>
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
                  : 'Indica si entrenas en esta academia o vienes de otra academia y completa tus datos.'}
              </p>
              <div className="ep-tabs">
                <button type="button" className={kind === 'student' ? 'is-on' : ''} onClick={goAsStudent}>
                  Soy alumno de {isTenantAcademy(academy) ? academy.name : BRAND.academy}
                </button>
                <button type="button" className={kind === 'guest' ? 'is-on' : ''} onClick={() => setKind('guest')}>
                  Vengo de otra academia
                </button>
                <button type="button" className={kind === 'spectator' ? 'is-on' : ''} onClick={() => setKind('spectator')}>
                  Soy asistente
                </button>
              </div>
              {kind === 'student' && student && (
                <p style={{ marginBottom: 10, fontWeight: 700, color: '#006970' }}>Inscripción con la ficha de {student.name}.</p>
              )}
              {kind === 'student' && !student && (
                <p style={{ marginBottom: 12, fontSize: 13, color: '#475569' }}>
                  Escribe el correo con el que entrenas en la academia (se vincula solo) o{' '}
                  <button type="button" onClick={loginAsStudent} style={{ background: 'none', border: 0, padding: 0, color: '#006970', fontWeight: 800, textDecoration: 'underline', cursor: 'pointer' }}>
                    inicia sesión aquí
                  </button>.
                </p>
              )}
              <div className="ep-form">
                <label>Nombre completo *<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tu nombre y apellido" /></label>
                {kind === 'spectator' ? (
                  <label>RUT *<input value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })} placeholder="12.345.678-9" /></label>
                ) : (
                  <label>Correo electrónico *<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@ejemplo.cl" /></label>
                )}
                {kind !== 'spectator' && (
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
                          {showIbjjf ? 'Ocultar datos de categoría IBJJF' : '+ Agregar peso y cinturón (opcional)'}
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
                        <label>Cinturón{event.requireCategory ? ' *' : ''}
                          <select value={form.belt} onChange={(e) => setForm({ ...form, belt: e.target.value as Belt })}>
                            {BELTS.map((b) => <option key={b} value={b}>{b === 'WHITE' ? 'Blanco' : b === 'BLUE' ? 'Azul' : b === 'PURPLE' ? 'Morado' : b === 'BROWN' ? 'Marrón' : b === 'BLACK' ? 'Negro' : 'Gris'}</option>)}
                          </select>
                        </label>
                        {(event.requireCategory || cat.ready) && (
                          <div className="span2" style={{ padding: '0.9rem 1rem', borderRadius: 14, background: cat.ready ? 'rgba(0,105,112,0.08)' : '#fafaf8', border: '1px solid rgba(22,22,22,0.08)' }}>
                            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#006970', marginBottom: 6 }}>Tu categoría IBJJF</div>
                            <div style={{ fontWeight: 800, fontSize: 15 }}>{cat.fullCategoryString}</div>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
                {error && <p className="ep-err span2">{error}</p>}
                <button
                  type="button"
                  className={`ep-submit${(kind === 'spectator' ? (event.ticketPrice || 0) > 0 : event.paid) ? ' ep-submit-mp' : ''}`}
                  disabled={
                    sending ||
                    (kind === 'spectator'
                      ? (!form.name.trim() || form.documentId.replace(/[^0-9kK]/gi, '').length < 7)
                      : (!form.name.trim() || !form.email.trim() || (kind === 'guest' && !form.academy.trim()) || (Boolean(event.requireCategory) && !cat.ready)))
                  }
                  onClick={submit}
                >
                  {kind === 'spectator' ? (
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
