import { useEffect, useRef, useState } from 'react';
import { Camera, DollarSign, Mail, MessageCircle, Percent, Save, Trash2, X } from 'lucide-react';
import { MpLogo } from './MpLogo';
import { BRAND, studentWhatsappHref } from './brand';
import type { Student, Belt, PlanFees } from './types';
import { RANAS_PLANS, normalizeRanasPlan } from './data/plans';
import BeltPath from './BeltPath';
import { beltOrderForAcademy, currentRankLabel, formatShortDate, withProgress } from './data/grades';
import { getAcademyDiscipline } from './data/academyDiscipline';
import { getBillingStartDateIso, todayChileIso } from './data/studentStatus';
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
  discountCategories?: string[];
  onAddDiscountCategory?: (name: string) => void | Promise<unknown>;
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
  discountCategories = ['Convenio Bomberos', 'Profesor', 'Becados'],
  onAddDiscountCategory,
}: Props) {
  const isNorthside = String(academySlug || '').toLowerCase() === 'northsidefightclub';
  const isRanas = String(academySlug || '').toLowerCase() === 'ranasjiujitsu';
  const isNavarrete = String(academySlug || '').toLowerCase() === 'boxingclubnavarrete';
  const isLaSerena = String(academySlug || '').toLowerCase() === 'escueladeboxeolaserena';
  const isKodomo = String(academySlug || '').toLowerCase().includes('kodomo');
  const discipline = getAcademyDiscipline(academySlug);
  const visibleTabs = !discipline.usesBelts ? TABS.filter((t) => t.id !== 'progreso') : TABS;
  const [tab, setTab] = useState<Tab>('datos');
  const [draft, setDraft] = useState<Student>(student);
  const [saving, setSaving] = useState(false);
  const [saveHint, setSaveHint] = useState('');
  const [payingManual, setPayingManual] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [showDiscountBox, setShowDiscountBox] = useState(false);
  const [discCategory, setDiscCategory] = useState('');
  const [discPercent, setDiscPercent] = useState<number>(100);
  const [addingDiscCat, setAddingDiscCat] = useState(false);
  const [newDiscCatName, setNewDiscCatName] = useState('');
  const [savingDiscount, setSavingDiscount] = useState(false);
  const backdropDown = useRef(false);
  const canEdit = role === 'admin' || role === 'superadmin';

  const parsePlanDiscount = (planStr?: string | null) => {
    const raw = String(planStr || '').trim();
    const m = raw.match(/\s*\(Desc\.\s*(\d+)%\s*-\s*([^)]+)\)\s*$/i);
    if (!m) return { basePlan: raw, percent: 0, category: '' };
    return {
      basePlan: raw.slice(0, m.index).trim(),
      percent: Number(m[1]) || 0,
      category: m[2].trim(),
    };
  };

  const getBaseFeeForPlan = (planRaw?: string | null, fallbackFee?: number) => {
    const { basePlan } = parsePlanDiscount(planRaw);
    if (isNorthside) {
      const norm = normalizeNorthsidePlan(basePlan);
      return NORTHSIDE_PLANS.find((p) => p.value === norm)?.fee ?? (fallbackFee || 40000);
    }
    if (isRanas) {
      const norm = normalizeRanasPlan(basePlan, fallbackFee);
      const matched = RANAS_PLANS.find((p) => p.key === norm);
      return fees?.adults?.[norm] ?? matched?.defaultFee ?? (fallbackFee || 35000);
    }
    if (isNavarrete) return 15000;
    const byKey = fees?.adults?.[basePlan];
    if (typeof byKey === 'number' && byKey > 0) return byKey;
    return fallbackFee && fallbackFee > 0 ? fallbackFee : 35000;
  };

  useEffect(() => {
    setDraft(student);
    setTab('datos');
    setSaveHint('');
    setPaymentNotice(null);
    setShowDiscountBox(false);
    setAddingDiscCat(false);
    setNewDiscCatName('');
    const parsed = parsePlanDiscount(student.plan);
    setDiscCategory(parsed.category || (Number(student.monthlyFee) === 0 ? 'Becados' : ''));
    setDiscPercent(parsed.percent || (Number(student.monthlyFee) === 0 ? 100 : 100));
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
              src={avatarUrl || BRAND.logoMark}
              alt={draft.name}
              onError={(e) => { e.currentTarget.src = BRAND.logoMark; }}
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
              <span>{draft.discipline || discipline.defaultDiscipline}</span>
              {discipline.usesBelts && <span>{beltLabels[draft.belt] || draft.belt}</span>}
              {sedeName && <span>{sedeName}</span>}
              {(() => {
                const promoName = draft.ficha?.activePromo?.title
                  || draft.ficha?.pendingPromo?.title
                  || draft.ficha?.appliedPromo?.categoryLabel
                  || (String(draft.ficha?.crossheroPlan || '').toLowerCase().includes('promo') ? draft.ficha?.crossheroPlan : '');
                const vu = draft.ficha?.validUntil ? formatDate(draft.ficha.validUntil) : '';
                const bStart = getBillingStartDateIso(draft);
                return (
                  <>
                    {(promoName || vu) && (
                      <span style={{ background: 'var(--logo-green-soft, rgba(0,105,112,0.14))', color: 'var(--logo-green)', fontWeight: 800 }}>
                        {promoName ? `${promoName}${vu ? ` · Hasta ${vu}` : ''}` : `Vigente hasta ${vu}`}
                      </span>
                    )}
                    {bStart && (
                      <span style={{ background: 'rgba(14,165,233,0.12)', color: '#0369a1', fontWeight: 800 }}>
                        Cobro desde {formatDate(bStart)}
                      </span>
                    )}
                  </>
                );
              })()}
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
                <input value={draft.discipline || ''} onChange={(e) => setField('discipline', e.target.value)} disabled={!isAdmin} placeholder={discipline.defaultDiscipline} />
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
              {discipline.usesBelts && (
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
                {(() => {
                  const bStart = getBillingStartDateIso(draft);
                  const isScheduledFuture = Boolean(!draft.isPaid && Number(draft.monthlyFee) > 0 && bStart && todayChileIso() < bStart);
                  return (
                    <>
                      <div className={draft.isPaid || isScheduledFuture || Number(draft.monthlyFee) === 0 ? 'ok' : 'warn'}>
                        {Number(draft.monthlyFee) === 0
                          ? 'Becado / Exento de pago'
                          : draft.isPaid
                            ? 'Mensualidad al día'
                            : isScheduledFuture && bStart
                              ? `Cobro programado · Desde ${formatDate(bStart)}`
                              : 'Pago pendiente'}
                      </div>
                      <p>
                        {(() => {
                          const parsed = parsePlanDiscount(draft.plan);
                          const baseLabel = planLabels[parsed.basePlan] || parsed.basePlan || 'Sin plan';
                          const discTag = parsed.category ? ` · Desc. ${parsed.percent}% (${parsed.category})` : '';
                          return `${baseLabel}${discTag} · ${formatCLP(draft.monthlyFee || 0)}`;
                        })()}
                      </p>
                      <p>
                        Último pago: {formatDate(draft.lastPaymentDate)}
                        {bStart ? ` · Cobrar desde: ${formatDate(bStart)}` : ''}
                        {draft.ficha?.validUntil ? ` · Vigente hasta: ${formatDate(draft.ficha.validUntil)}` : ''}
                      </p>
                    </>
                  );
                })()}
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
                  ) : isLaSerena ? (
                    <label>
                      Plan
                      <select
                        value={draft.plan || 'Plan Mensual Full'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const defaults: Record<string, number> = {
                            'Plan Mensual Full': 42000,
                            'Boxeo Online': 34990,
                            'Boxeo Femenino': 35000,
                            'Plan Clientas Antiguas': 35000,
                            'Pase Diario': 5000,
                          };
                          const nextFee = fees?.adults?.[val] ?? defaults[val] ?? draft.monthlyFee ?? 42000;
                          setDraft((prev) => ({
                            ...prev,
                            plan: val,
                            discipline: 'Boxeo',
                            monthlyFee: nextFee,
                          }));
                        }}
                      >
                        {[
                          { key: 'Plan Mensual Full', fee: fees?.adults?.['Plan Mensual Full'] ?? 42000 },
                          { key: 'Boxeo Online', fee: fees?.adults?.['Boxeo Online'] ?? 34990 },
                          { key: 'Boxeo Femenino', fee: fees?.adults?.['Boxeo Femenino'] ?? 35000 },
                          { key: 'Plan Clientas Antiguas', fee: fees?.adults?.['Plan Clientas Antiguas'] ?? 35000 },
                          { key: 'Pase Diario', fee: fees?.adults?.['Pase Diario'] ?? 5000 },
                        ].map((p) => (
                          <option key={p.key} value={p.key}>{p.key} — {formatCLP(p.fee)}</option>
                        ))}
                      </select>
                    </label>
                  ) : isKodomo ? (
                    <label>
                      Plan
                      <select
                        value={draft.plan || '2'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const defaults: Record<string, number> = { '2': 35000, verano: 60000, '1': 7000 };
                          const nextFee = fees?.adults?.[val] ?? defaults[val] ?? draft.monthlyFee ?? 35000;
                          setDraft((prev) => ({
                            ...prev,
                            plan: val,
                            discipline: 'Judo',
                            monthlyFee: nextFee,
                          }));
                        }}
                      >
                        <option value="2">Mensualidad — {formatCLP(fees?.adults?.['2'] ?? 35000)}</option>
                        <option value="verano">Escuela de Verano — {formatCLP(fees?.adults?.['verano'] ?? 60000)}</option>
                        <option value="1">Clase individual — {formatCLP(fees?.adults?.['1'] ?? 7000)}</option>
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
                  <label>
                    Comenzar a cobrar desde
                    <input
                      type="date"
                      value={getBillingStartDateIso(draft) || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          billingStartDate: val,
                          ficha: {
                            ...(prev.ficha || {}),
                            billingStartDate: val,
                          },
                        }));
                      }}
                    />
                  </label>
                </div>
              )}
              {(draft.ficha?.pendingPromo || draft.ficha?.activePromo || draft.ficha?.appliedPromo || draft.ficha?.validUntil || String(draft.ficha?.crossheroPlan || '').toLowerCase().includes('promo')) && (
                <div
                  style={{
                    margin: '0 0 0.85rem',
                    padding: '0.7rem 0.9rem',
                    borderRadius: '12px',
                    background: 'var(--panel-green-bg, rgba(0, 105, 112, 0.08))',
                    border: '1px solid var(--panel-green-border, rgba(0, 105, 112, 0.28))',
                    fontSize: '0.8rem',
                    lineHeight: 1.45,
                  }}
                >
                  {draft.ficha?.pendingPromo && (
                    <div>
                      <strong>Promoción pendiente de pago:</strong> {draft.ficha.pendingPromo.title} ({draft.ficha.pendingPromo.code}) — Total a cobrar: <strong>{formatCLP(draft.ficha.pendingPromo.totalCharge || 0)}</strong> por {draft.ficha.pendingPromo.benefitMonths} meses.
                    </div>
                  )}
                  {(draft.ficha?.activePromo || String(draft.ficha?.crossheroPlan || '').toLowerCase().includes('promo')) && (
                    <div>
                      <strong>Promoción activa:</strong> {draft.ficha?.activePromo?.title || draft.ficha?.crossheroPlan}
                      {draft.ficha?.activePromo?.code ? ` (${draft.ficha.activePromo.code})` : ''}
                      {draft.ficha?.activePromo?.benefitMonths ? ` · ${draft.ficha.activePromo.benefitMonths} meses` : ''}
                    </div>
                  )}
                  {draft.ficha?.appliedPromo && (
                    <div>
                      <strong>Convenio aplicado:</strong> {draft.ficha.appliedPromo.title} ({draft.ficha.appliedPromo.code}) · Valor normal {formatCLP(draft.ficha.appliedPromo.regularMonthlyFee || 0)} → <strong>{formatCLP(draft.monthlyFee || 0)}/mes</strong>.
                    </div>
                  )}
                  {draft.ficha?.validUntil && (
                    <div style={{ marginTop: 2 }}>
                      <strong>Vigente hasta:</strong> {formatDate(draft.ficha.validUntil)}
                    </div>
                  )}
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
                  <button
                    type="button"
                    className={`sf-btn ${showDiscountBox || Number(draft.monthlyFee) === 0 || parsePlanDiscount(draft.plan).percent > 0 ? 'sf-btn-discount is-active' : 'ghost'}`}
                    onClick={() => {
                      const parsed = parsePlanDiscount(draft.plan);
                      if (!showDiscountBox) {
                        setDiscCategory(parsed.category || (Number(draft.monthlyFee) === 0 ? 'Becados' : 'Becados'));
                        setDiscPercent(parsed.percent || 100);
                      }
                      setShowDiscountBox((v) => !v);
                    }}
                  >
                    <Percent size={15} /> {Number(draft.monthlyFee) === 0 ? 'Becado (100%)' : 'Descuento / Becado'}
                  </button>
                  {!draft.isPaid && Number(draft.monthlyFee) > 0 && (
                    <button type="button" className="sf-btn sf-btn-mp" disabled={isGeneratingPayment} onClick={onCreatePaymentLink}>
                      <MpLogo height={24} />
                    </button>
                  )}
                  <button type="button" className="sf-btn ghost" onClick={onSendReminder}>
                    <Mail size={16} /> Recordatorio
                  </button>
                </div>
              )}

              {isAdmin && showDiscountBox && (() => {
                const baseFee = getBaseFeeForPlan(draft.plan, draft.monthlyFee);
                const pct = Math.max(0, Math.min(100, Number(discPercent) || 0));
                const finalFee = Math.round(baseFee * (1 - pct / 100));
                const existingDisc = parsePlanDiscount(draft.plan);
                const applyDiscount = async () => {
                  if (savingDiscount) return;
                  setSavingDiscount(true);
                  setPaymentNotice(null);
                  try {
                    const cat = discCategory.trim() || 'Descuento';
                    const basePlan = existingDisc.basePlan || String(draft.plan || '2');
                    const nextPlan = pct > 0 ? `${basePlan} (Desc. ${pct}% - ${cat})` : basePlan;
                    const updated: Student = {
                      ...draft,
                      plan: nextPlan,
                      monthlyFee: finalFee,
                      ...(finalFee === 0 ? { isPaid: true } : {}),
                    };
                    const res = await onSave(updated);
                    if (res === false) {
                      setPaymentNotice({ ok: false, text: 'No se pudo aplicar el descuento.' });
                    } else {
                      setDraft(updated);
                      setShowDiscountBox(false);
                      setPaymentNotice({
                        ok: true,
                        text: finalFee === 0
                          ? `${draft.name} quedó marcado como ${cat} (100% · \$0) y Al día.`
                          : `Descuento aplicado (${pct}% · ${cat}). Nueva mensualidad: ${formatCLP(finalFee)}.`,
                      });
                    }
                  } catch {
                    setPaymentNotice({ ok: false, text: 'Error al guardar el descuento.' });
                  } finally {
                    setSavingDiscount(false);
                  }
                };
                const removeDiscount = async () => {
                  if (savingDiscount) return;
                  setSavingDiscount(true);
                  setPaymentNotice(null);
                  try {
                    const basePlan = existingDisc.basePlan || String(draft.plan || '2');
                    const restoredFee = getBaseFeeForPlan(basePlan, draft.monthlyFee);
                    const updated: Student = {
                      ...draft,
                      plan: basePlan,
                      monthlyFee: restoredFee,
                    };
                    const res = await onSave(updated);
                    if (res !== false) {
                      setDraft(updated);
                      setShowDiscountBox(false);
                      setPaymentNotice({
                        ok: true,
                        text: `Descuento quitado. Mensualidad restaurada a ${formatCLP(restoredFee)}.`,
                      });
                    }
                  } finally {
                    setSavingDiscount(false);
                  }
                };

                return (
                  <div className="sf-discount-box">
                    <div className="sf-discount-head">
                      <strong>Descuento o Beca</strong>
                      <div className="sf-discount-pills">
                        {[25, 50, 100].map((v) => (
                          <button
                            key={v}
                            type="button"
                            className={`sf-disc-pill${pct === v ? ' is-on' : ''}`}
                            onClick={() => {
                              setDiscPercent(v);
                              if (v === 100 && !discCategory) setDiscCategory('Becados');
                            }}
                          >
                            {v === 100 ? '100% Becado' : `${v}%`}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="sf-grid">
                      <label>
                        Categoría
                        <select
                          value={discCategory}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'NEW') {
                              setAddingDiscCat(true);
                              return;
                            }
                            setAddingDiscCat(false);
                            setDiscCategory(val);
                            if (/becad|profesor/i.test(val)) setDiscPercent(100);
                          }}
                        >
                          <option value="">Seleccionar categoría…</option>
                          {discountCategories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                          <option value="NEW">+ Crear nueva categoría…</option>
                        </select>
                      </label>
                      <label>
                        % Descuento
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={discPercent}
                          onChange={(e) => setDiscPercent(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                        />
                      </label>
                    </div>
                    {addingDiscCat && (
                      <div className="sf-discount-newcat">
                        <input
                          placeholder="Nombre nueva categoría…"
                          value={newDiscCatName}
                          onChange={(e) => setNewDiscCatName(e.target.value)}
                        />
                        <button
                          type="button"
                          className="sf-btn"
                          onClick={async () => {
                            const clean = newDiscCatName.trim();
                            if (!clean) return;
                            await onAddDiscountCategory?.(clean);
                            setDiscCategory(clean);
                            setNewDiscCatName('');
                            setAddingDiscCat(false);
                          }}
                        >
                          Agregar
                        </button>
                      </div>
                    )}
                    <div className="sf-discount-summary">
                      <span>Mensualidad final (base {formatCLP(baseFee)})</span>
                      <strong>{formatCLP(finalFee)}</strong>
                    </div>
                    <div className="sf-discount-foot">
                      {(existingDisc.percent > 0 || Number(draft.monthlyFee) === 0) && (
                        <button type="button" className="sf-btn ghost" disabled={savingDiscount} onClick={removeDiscount}>
                          Quitar descuento
                        </button>
                      )}
                      <button type="button" className="sf-btn" disabled={savingDiscount || !discCategory} onClick={applyDiscount}>
                        {savingDiscount ? 'Guardando…' : 'Aplicar descuento'}
                      </button>
                    </div>
                  </div>
                );
              })()}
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
