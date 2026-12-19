import { useEffect, useRef, useState } from 'react';
import { Camera, DollarSign, Mail, MessageCircle, Save, Trash2, X } from 'lucide-react';
import { MpLogo } from './MpLogo';
import { BRAND, studentWhatsappHref } from './brand';
import type { Student, Belt, PlanFees } from './types';
import { RANAS_PLANS, normalizeRanasPlan } from './data/plans';
import BeltPath from './BeltPath';
import { beltOrderForAcademy, currentRankLabel, formatShortDate, withProgress } from './data/grades';
import './StudentFile.css';

type Tab = 'datos' | 'pagos' | 'agenda' | 'progreso';

type Props = {
  student: Student;
  isMobile: boolean;
  role: string;
  sedes: { id: number; name: string }[];
  beltLabels: Record<Belt, string>;
  planLabels: Record<string, string>;
  isGeneratingPayment: boolean;
  weekStart: number;
  avatarUrl: string;
  formatCLP: (n: number) => string;
  formatDate: (d?: string | null, style?: 'numeric' | 'long' | 'short') => string;
  calculateAge: (d: string | null) => number;
  onClose: () => void;
  onSave: (student: Student) => void | Promise<unknown>;
  onChangePhoto: () => void;
  onViewPhoto: () => void;
  onAddFamily: () => void;
  onCreatePaymentLink: () => void;
  onSendReminder: () => void;
  onDelete: () => void;
  allowDelete?: boolean;
  onManualPay: (student: Student) => Promise<boolean | void> | boolean | void;
  academySlug?: string;
  fees?: PlanFees;
};

const TABS: { id: Tab; label: string }[] = [
  { id: 'datos', label: 'Datos' },
  { id: 'pagos', label: 'Pagos' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'progreso', label: 'Progreso' },
];

const DEMO_PLANS = [
  { value: '2', label: 'Plan 2 clases' },
  { value: '3', label: 'Plan 3 clases' },
  { value: 'Ilimitado', label: 'Plan Libre' },
];

const NORTHSIDE_PLANS = [
  { value: 'BJJ', label: 'Brazilian Jiu-Jitsu (BJJ) — $40.000', fee: 40000 },
  { value: 'MMA', label: 'Artes Marciales Mixtas (MMA) — $40.000', fee: 40000 },
  { value: 'BJJ + MMA', label: 'Ambas Disciplinas (BJJ + MMA) — $60.000', fee: 60000 },
];

function normalizeNorthsidePlan(raw?: string | number | null): string {
  const s = String(raw || '').toLowerCase();
  if ((s.includes('bjj') && s.includes('mma')) || s.includes('ambas')) return 'BJJ + MMA';
  if (s.includes('mma')) return 'MMA';
  return 'BJJ';
}

export default function StudentFile({
  student,
  isMobile,
  role,
  sedes,
  beltLabels,
  planLabels,
  isGeneratingPayment,
  weekStart,
  avatarUrl,
  formatCLP,
  formatDate,
  calculateAge,
  onClose,
  onSave,
  onChangePhoto,
  onViewPhoto,
  onAddFamily,
  onCreatePaymentLink,
  onSendReminder,
  onDelete,
  allowDelete = false,
  onManualPay,
  academySlug,
  fees,
}: Props) {
  const isNorthside = String(academySlug || '').toLowerCase() === 'northsidefightclub';
  const isRanas = String(academySlug || '').toLowerCase() === 'ranasjiujitsu';
  const isNavarrete = String(academySlug || '').toLowerCase() === 'boxingclubnavarrete';
  const visibleTabs = isNavarrete ? TABS.filter((t) => t.id !== 'progreso') : TABS;
  const [tab, setTab] = useState<Tab>('datos');
  const [draft, setDraft] = useState<Student>(student);
  const [saving, setSaving] = useState(false);
  const [saveHint, setSaveHint] = useState('');
  const [payingManual, setPayingManual] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const backdropDown = useRef(false);
  const canEdit = role === 'admin' || role === 'superadmin';

  useEffect(() => {
    setDraft(student);
    setTab('datos');
    setSaveHint('');
    setPaymentNotice(null);
  }, [student.id]);

  // Mantener sincronizado el estado de pagos dentro del modal cuando cambia el alumno sin salir de la pestaña
  useEffect(() => {
    setDraft((prev) => ({
      ...prev,
      isPaid: student.isPaid,
      lastPaymentDate: student.lastPaymentDate,
      lastPaymentMonth: student.lastPaymentMonth,
      history: student.history,
    }));
  }, [student.isPaid, student.lastPaymentDate, student.lastPaymentMonth, student.history]);

  const handleManualPayClick = async () => {
    if (payingManual) return;
    setPayingManual(true);
    setPaymentNotice(null);
    try {
      const res = await onManualPay(draft);
      if (res === false) {
        setPaymentNotice({ ok: false, text: 'No se pudo registrar el pago. Intenta nuevamente.' });
      } else if (res === true) {
        const todayStr = new Date().toISOString().split('T')[0];
        setDraft((prev) => ({
          ...prev,
          isPaid: true,
          lastPaymentDate: todayStr,
          lastPaymentMonth: todayStr.substring(0, 7),
          history: [
            ...(prev.history || []),
            { date: todayStr, status: 'Completado' as const, amount: prev.monthlyFee || 0 },
          ],
        }));
        setPaymentNotice({
          ok: true,
          text: `¡Pago registrado con éxito! ${draft.name} quedó Al día (${formatCLP(draft.monthlyFee || 0)}).`,
        });
      }
    } catch {
      setPaymentNotice({ ok: false, text: 'Error de conexión al registrar el pago.' });
    } finally {
      setPayingManual(false);
    }
  };

  const setField = <K extends keyof Student>(key: K, value: Student[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const saveFicha = async () => {
    setSaving(true);
    setSaveHint('');
    try {
      const result = await onSave(draft);
      setSaveHint(result === false ? 'No se pudo guardar' : 'Ficha guardada');
    } catch {
      setSaveHint('No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const sedeName = sedes.find((s) => s.id === Number(draft.sedeId || draft.sede_id))?.name || '—';
  const age = draft.birthDate ? calculateAge(draft.birthDate) : null;
  const weekClasses = (draft.scheduledClasses || []).filter((sc) => sc.timestamp >= weekStart);
  const isAdmin = canEdit;

  return (
    <div
      className="sf-overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`sf-panel${isMobile ? ' is-mobile' : ''}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          const t = e.target as HTMLElement;
          if (!t.closest('.sf-icon-btn')) backdropDown.current = false;
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sf-head">
          <div>
            <div className="sf-kicker">Ficha del alumno</div>
            <h2>{draft.name}</h2>
          </div>
          <button
            type="button"
            className="sf-icon-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              backdropDown.current = true;
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (!backdropDown.current) return;
              backdropDown.current = false;
              onClose();
            }}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </header>

        <div className="sf-hero">
          <button type="button" className="sf-photo" onClick={onViewPhoto} title="Ver foto">
            <img
              src={avatarUrl || BRAND.mascotAvatar}
              alt={draft.name}
              onError={(e) => { e.currentTarget.src = BRAND.mascotAvatar; }}
            />
          </button>
          <div className="sf-hero-copy">
            <div className="sf-hero-actions">
              {isAdmin && (
                <button type="button" className="sf-link" onClick={onChangePhoto}>
                  <Camera size={14} /> Cambiar foto
                </button>
              )}
              {(() => {
                const waUrl = studentWhatsappHref(draft);
                return waUrl ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sf-wa-btn"
                    title={draft.phone ? `Escribir por WhatsApp a ${draft.name}` : `Escribir por WhatsApp al apoderado de ${draft.name}`}
                  >
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                ) : (
                  <span className="sf-wa-btn is-disabled" title="Agrega un teléfono en Datos para contactar por WhatsApp">
                    <MessageCircle size={14} /> Sin teléfono
                  </span>
                );
              })()}
            </div>
            <div className="sf-chips">
              {draft.allergies && <span>{draft.allergies}</span>}
              <span>{draft.discipline || (isNavarrete ? 'Boxeo' : 'Sin disciplina')}</span>
              {!isNavarrete && <span>{beltLabels[draft.belt] || draft.belt}</span>}
              {sedeName && <span>{sedeName}</span>}
            </div>
            {age !== null && (
              <p className="sf-meta">
                {formatDate(draft.birthDate, 'long')}
                {age !== null ? ` · ${age} años` : ''}
              </p>
            )}
          </div>
        </div>

        <nav className="sf-tabs" aria-label="Secciones de la ficha">
          {visibleTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? 'is-active' : ''}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sf-body">
          {tab === 'datos' && (
            <div className="sf-grid">
              <label>
                Nombre
                <input value={draft.name || ''} onChange={(e) => setField('name', e.target.value)} disabled={!isAdmin} />
              </label>
              <label>
                Fecha de nacimiento
                <input type="date" value={draft.birthDate || ''} onChange={(e) => setField('birthDate', e.target.value)} disabled={!isAdmin} />
              </label>
              <label>
                Teléfono
                <input value={draft.phone || ''} onChange={(e) => setField('phone', e.target.value)} disabled={!isAdmin} />
              </label>
              <label>
                Correo
                <input value={draft.email || ''} onChange={(e) => setField('email', e.target.value)} disabled={!isAdmin} />
              </label>
              <label>
                Disciplina
                <input value={draft.discipline || ''} onChange={(e) => setField('discipline', e.target.value)} disabled={!isAdmin} placeholder="Jiu Jitsu Kids" />
              </label>
              <label>
                Alergias
                <input value={draft.allergies || ''} onChange={(e) => setField('allergies', e.target.value)} disabled={!isAdmin} placeholder="Ninguna" />
              </label>
              {isAdmin && sedes.length > 0 && (
                <label>
                  Sede
                  <select
                    value={String(draft.sedeId || draft.sede_id || '')}
                    onChange={(e) => setField('sedeId', Number(e.target.value))}
                  >
                    {sedes.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
              )}
              {!isNavarrete && (
                <label>
                  Cinturón
                  <select value={draft.belt} onChange={(e) => setField('belt', e.target.value as Belt)} disabled={!isAdmin}>
                    {beltOrderForAcademy(academySlug).map((key) => (
                      <option key={key} value={key}>{beltLabels[key]}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Peso (kg)
                <input type="number" value={draft.weight || ''} onChange={(e) => setField('weight', parseFloat(e.target.value) || 0)} disabled={!isAdmin} />
              </label>
              <label>
                Género
                <select value={draft.gender || ''} onChange={(e) => setField('gender', e.target.value as 'MALE' | 'FEMALE')} disabled={!isAdmin}>
                  <option value="">—</option>
                  <option value="MALE">Masculino</option>
                  <option value="FEMALE">Femenino</option>
                </select>
              </label>

              <div className="sf-block">
                <h3>Contacto de emergencia</h3>
                <div className="sf-grid">
                  <label>
                    Nombre
                    <input value={draft.emergencyName || ''} onChange={(e) => setField('emergencyName', e.target.value)} disabled={!isAdmin} />
                  </label>
                  <label>
                    Relación
                    <input value={draft.emergencyRelation || ''} onChange={(e) => setField('emergencyRelation', e.target.value)} disabled={!isAdmin} placeholder="Madre, padre..." />
                  </label>
                  <label>
                    Teléfono
                    <input value={draft.emergencyPhone || ''} onChange={(e) => setField('emergencyPhone', e.target.value)} disabled={!isAdmin} />
                  </label>
                </div>
              </div>

              <div className="sf-block">
                <h3>Apoderado responsable</h3>
                <div className="sf-grid">
                  <label>
                    Nombre
                    <input value={draft.tutorName || ''} onChange={(e) => setField('tutorName', e.target.value)} disabled={!isAdmin} />
                  </label>
                  <label>
                    Relación
                    <input value={draft.tutorRelation || ''} onChange={(e) => setField('tutorRelation', e.target.value)} disabled={!isAdmin} />
                  </label>
                  <label>
                    Teléfono
                    <input value={draft.tutorPhone || ''} onChange={(e) => setField('tutorPhone', e.target.value)} disabled={!isAdmin} />
                  </label>
                  <label>
                    Correo
                    <input value={draft.tutorEmail || ''} onChange={(e) => setField('tutorEmail', e.target.value)} disabled={!isAdmin} />
                  </label>
                </div>
              </div>
            </div>
          )}

          {tab === 'pagos' && (
            <div className="sf-stack">
              {paymentNotice && (
                <div
                  style={{
                    padding: '0.9rem 1.05rem',
                    borderRadius: 12,
                    background: paymentNotice.ok ? '#ecfdf5' : '#fef2f2',
                    border: `1px solid ${paymentNotice.ok ? '#34d399' : '#fca5a5'}`,
                    color: paymentNotice.ok ? '#065f46' : '#991b1b',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.6rem',
                  }}
                >
                  <span>{paymentNotice.ok ? '✓ ' : '✕ '}{paymentNotice.text}</span>
                </div>
              )}
              <div className="sf-status">
                <div className={draft.isPaid ? 'ok' : 'warn'}>
                  {draft.isPaid ? 'Mensualidad al día' : 'Pago pendiente'}
                </div>
                <p>{planLabels[String(draft.plan || '')] || draft.plan || 'Sin plan'} · {formatCLP(draft.monthlyFee || 0)}</p>
                <p>Último pago: {formatDate(draft.lastPaymentDate)}</p>
              </div>
              {isAdmin && (
                <div className="sf-grid">
                  {isNorthside ? (
                    <label>
                      Disciplina
                      <select
                        value={normalizeNorthsidePlan(draft.plan || draft.discipline)}
                        onChange={(e) => {
                          const val = e.target.value;
                          const matched = NORTHSIDE_PLANS.find((p) => p.value === val);
                          setDraft((prev) => ({
                            ...prev,
                            plan: val,
                            discipline: val,
                            monthlyFee: matched ? matched.fee : prev.monthlyFee,
                          }));
                        }}
                      >
                        {NORTHSIDE_PLANS.map((p) => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </label>
                  ) : isRanas ? (
                    <label>
                      Plan
                      <select
                        value={normalizeRanasPlan(draft.plan, draft.monthlyFee)}
                        onChange={(e) => {
                          const val = e.target.value;
                          const matched = RANAS_PLANS.find((p) => p.key === val);
                          const nextFee = fees?.adults?.[val] ?? matched?.defaultFee ?? draft.monthlyFee;
                          setDraft((prev) => ({
                            ...prev,
                            plan: val,
                            monthlyFee: nextFee,
                          }));
                        }}
                      >
                        {RANAS_PLANS.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label} — {formatCLP(fees?.adults?.[p.key] ?? p.defaultFee)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : isNavarrete ? (
                    <label>
                      Plan
                      <select
                        value={draft.plan || 'Boxeo'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            plan: val,
                            discipline: 'Boxeo',
                            monthlyFee: prev.monthlyFee || 15000,
                          }));
                        }}
                      >
                        <option value="Boxeo">Boxeo — $15.000</option>
                      </select>
                    </label>
                  ) : (
                    <label>
                      Plan
                      <select value={String(draft.plan || '3')} onChange={(e) => setField('plan', e.target.value)}>
                        {DEMO_PLANS.map((p) => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Mensualidad
                    <input type="number" value={draft.monthlyFee || 0} onChange={(e) => setField('monthlyFee', parseInt(e.target.value, 10) || 0)} />
                  </label>
                </div>
              )}
              <table className="sf-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Monto</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {(draft.history || []).filter((record: any) => record && !record._ficha && !record._progress && !record._competition_info).length === 0 && (
                    <tr><td colSpan={3}>Sin pagos registrados.</td></tr>
                  )}
                  {(draft.history || []).filter((record: any) => record && !record._ficha && !record._progress && !record._competition_info).map((record, idx) => (
                    <tr key={`${record.date}-${idx}`}>
                      <td>{formatDate(record.date)}</td>
                      <td>{formatCLP(record.amount)}</td>
                      <td>{record.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {isAdmin && (
                <div className="sf-actions">
                  <button type="button" className="sf-btn" disabled={payingManual} onClick={handleManualPayClick}>
                    <DollarSign size={16} /> {payingManual ? 'Registrando pago…' : 'Anotar pago'}
                  </button>
                  {!draft.isPaid && (
                    <button type="button" className="sf-btn sf-btn-mp" disabled={isGeneratingPayment} onClick={onCreatePaymentLink}>
                      <MpLogo height={24} />
                    </button>
                  )}
                  <button type="button" className="sf-btn ghost" onClick={onSendReminder}>
                    <Mail size={16} /> Recordatorio
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'agenda' && (
            <div className="sf-stack">
              {weekClasses.length === 0 && <p className="sf-empty">Sin clases reservadas esta semana.</p>}
              {weekClasses.map((sc, idx) => (
                <div key={`${sc.day}-${sc.time}-${idx}`} className="sf-class">
                  <strong>{sc.day}</strong>
                  <span>{sc.time} · {sc.name}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'progreso' && (
            <div className="sf-stack">
              {(() => {
                const me = withProgress(draft);
                const hist = me.progress?.history || [];
                return (
                  <>
                    <div className="sf-status">
                      <div className="ok">{currentRankLabel(me.belt, me.progress?.stripes || 0, academySlug)}</div>
                      <p>Ingreso {formatDate(me.joinDate, 'short')} · Evaluación {formatShortDate(me.progress?.evaluationDate)}</p>
                    </div>
                    <div className="sf-block">
                      <h3>Camino de cinturones</h3>
                      <BeltPath student={me} academySlug={academySlug} />
                    </div>
                    <div className="sf-block">
                      <h3>Graduaciones</h3>
                      {hist.length === 0 && <p className="sf-empty">Sin graduaciones registradas.</p>}
                      {hist.map((ev, i) => (
                        <div key={ev.id || i} className="sf-class">
                          <strong>{ev.label}</strong>
                          <span>{formatDate(ev.date, 'short')}</span>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        <footer className="sf-foot">
          {isAdmin && (
            <>
              <button
                type="button"
                className={allowDelete ? 'sf-btn danger sf-trash' : 'sf-btn ghost sf-trash'}
                onClick={onDelete}
                title="Eliminar alumno"
                aria-label="Eliminar alumno"
              >
                <Trash2 size={16} />
              </button>
              <button type="button" className="sf-btn ghost" onClick={onAddFamily}>+ Familiar</button>
              <button type="button" className="sf-btn primary" disabled={saving} onClick={saveFicha}>
                <Save size={15} /> {saving ? 'Guardando…' : saveHint === 'Ficha guardada' ? 'Guardada' : 'Guardar ficha'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
