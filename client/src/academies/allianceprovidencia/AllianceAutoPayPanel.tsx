import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { AutomationConfig, PlanFees, Student } from '../../types';
import PanelTabs from '../../PanelTabs';
import {
  ALLIANCE_PLANS,
  ALLIANCE_PLAN_MAP,
  buildDefaultSubscription,
  computeNextChargeDate,
  formatShortDateES,
  getAlliancePlanPrice,
  loadSavedAllianceRules,
  loadSavedAllianceSubs,
  saveAllianceRules,
  saveAllianceSubs,
  statusMeta,
  type AllianceAutoPayRules,
  type AllianceSegment,
  type AllianceSubscription,
} from './alliancePlans';
import './AllianceAutoPayPanel.css';
import '../../panel-shell.css';

type Props = {
  students: Student[];
  fees: PlanFees;
  automation: AutomationConfig;
  formatCLP: (n: number) => string;
  onSaveFees: (fees: PlanFees) => void;
  onSaveAutomation: (auto: AutomationConfig) => void;
  onRegisterPayment: (studentId: string, date?: string) => void;
  onSyncStudentBilling?: (
    studentId: string,
    patch: {
      plan?: string;
      monthlyFee?: number;
      isPaid?: boolean;
      lastPaymentDate?: string;
      lastPaymentMonth?: string;
      paymentMethod?: string;
    }
  ) => void;
};

type FilterId = 'all' | 'active' | 'pending_enrollment' | 'past_due' | 'paused' | 'adults' | 'kids';

export default function AllianceAutoPayPanel({
  students,
  fees,
  automation,
  formatCLP,
  onSaveFees,
  onSaveAutomation,
  onRegisterPayment,
  onSyncStudentBilling,
}: Props) {
  const [tab, setTab] = useState<'suscripciones' | 'planes' | 'cobros'>('suscripciones');
  const [planSegment, setPlanSegment] = useState<AllianceSegment>('adults');
  const [filter, setFilter] = useState<FilterId>('all');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');

  const [draftFees, setDraftFees] = useState<PlanFees>(fees);
  const [rules, setRules] = useState<AllianceAutoPayRules>(() => ({
    ...loadSavedAllianceRules(),
    billingDay: automation?.reminderDay || loadSavedAllianceRules().billingDay,
  }));
  const [subsMap, setSubsMap] = useState<Record<string, AllianceSubscription>>(() => loadSavedAllianceSubs());

  // Modal de enrolamiento / edición de suscripción
  const [modalStudent, setModalStudent] = useState<Student | null>(null);
  const [modalPlanKey, setModalPlanKey] = useState<string>('alliance_adult_auto_annual');
  const [modalBrand, setModalBrand] = useState<'Visa' | 'Mastercard' | 'Amex' | 'Débito'>('Visa');
  const [modalLast4, setModalLast4] = useState('4242');
  const [modalExp, setModalExp] = useState('09/28');

  useEffect(() => {
    setDraftFees(fees);
  }, [fees]);

  // Asegurar que cada alumno tenga una suscripción coherente
  const resolvedSubs = useMemo(() => {
    const out: Record<string, AllianceSubscription> = {};
    for (const s of students) {
      out[s.id] = subsMap[s.id] || buildDefaultSubscription(s, rules, draftFees);
    }
    return out;
  }, [students, subsMap, rules, draftFees]);

  const updateSub = (studentId: string, updater: (prev: AllianceSubscription) => AllianceSubscription) => {
    setSubsMap((prev) => {
      const student = students.find((x) => x.id === studentId);
      const base = prev[studentId] || (student ? buildDefaultSubscription(student, rules, draftFees) : null);
      if (!base) return prev;
      const next = { ...prev, [studentId]: { ...updater(base), updatedAt: new Date().toISOString() } };
      saveAllianceSubs(next);
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToast(msg);
  };

  // KPIs
  const metrics = useMemo(() => {
    const all = students.map((s) => ({ student: s, sub: resolvedSubs[s.id] }));
    const active = all.filter((x) => x.sub.status === 'active');
    const pendingEnroll = all.filter((x) => x.sub.status === 'pending_enrollment');
    const pastDue = all.filter((x) => x.sub.status === 'past_due');
    const mrr = active.reduce((sum, x) => sum + (x.sub.amountClp || 0), 0);
    const totalExpected = all.reduce((sum, x) => sum + (x.sub.amountClp || 0), 0);
    return { activeCount: active.length, pendingEnrollCount: pendingEnroll.length, pastDueCount: pastDue.length, mrr, totalExpected };
  }, [students, resolvedSubs]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .map((student) => ({ student, sub: resolvedSubs[student.id] }))
      .filter(({ student, sub }) => {
        if (filter === 'active' && sub.status !== 'active') return false;
        if (filter === 'pending_enrollment' && sub.status !== 'pending_enrollment') return false;
        if (filter === 'past_due' && sub.status !== 'past_due') return false;
        if (filter === 'paused' && sub.status !== 'paused') return false;
        if (filter === 'adults' && sub.segment !== 'adults') return false;
        if (filter === 'kids' && sub.segment !== 'kids') return false;
        if (!q) return true;
        const plan = ALLIANCE_PLAN_MAP[sub.planKey];
        return (
          student.name.toLowerCase().includes(q) ||
          (student.email || '').toLowerCase().includes(q) ||
          (plan?.label || '').toLowerCase().includes(q)
        );
      });
  }, [students, resolvedSubs, filter, search]);

  const openEnrollModal = (student: Student) => {
    const sub = resolvedSubs[student.id];
    setModalStudent(student);
    setModalPlanKey(sub.planKey);
    setModalBrand(sub.cardBrand || 'Visa');
    setModalLast4(sub.cardLast4 || '4242');
    setModalExp(sub.cardExp || '09/28');
  };

  const handleConfirmEnrollment = () => {
    if (!modalStudent) return;
    const plan = ALLIANCE_PLAN_MAP[modalPlanKey] || ALLIANCE_PLANS[0];
    const price = getAlliancePlanPrice(plan.key, draftFees);
    const cleanLast4 = modalLast4.replace(/\D/g, '').slice(-4).padStart(4, '4');
    const today = new Date().toISOString().slice(0, 10);

    updateSub(modalStudent.id, (prev) => ({
      ...prev,
      planKey: plan.key,
      segment: plan.segment,
      amountClp: price,
      status: 'active',
      cyclesTotal: plan.cyclesTotal,
      cyclesCompleted: Math.max(1, prev.cyclesCompleted),
      billingDay: rules.billingDay,
      nextChargeDate: computeNextChargeDate(rules.billingDay, 1),
      retryCount: 0,
      cardBrand: modalBrand,
      cardLast4: cleanLast4,
      cardExp: modalExp || '09/28',
      lastError: null,
    }));

    onSyncStudentBilling?.(modalStudent.id, {
      plan: plan.key,
      monthlyFee: price,
      isPaid: true,
      lastPaymentDate: today,
      lastPaymentMonth: today.slice(0, 7),
      paymentMethod: `Débito Automático Klap (${modalBrand} •••• ${cleanLast4})`,
    });

    showToast(`Suscripción activada para ${modalStudent.name} (${plan.shortLabel} · ${modalBrand} •••• ${cleanLast4}).`);
    setModalStudent(null);
  };

  const handleSimulateCharge = (student: Student) => {
    const sub = resolvedSubs[student.id];
    const plan = ALLIANCE_PLAN_MAP[sub.planKey];
    const today = new Date().toISOString().slice(0, 10);
    const nextCycle = sub.cyclesTotal ? Math.min(sub.cyclesTotal, sub.cyclesCompleted + 1) : sub.cyclesCompleted + 1;
    const isCompleted = Boolean(sub.cyclesTotal && nextCycle >= sub.cyclesTotal && !rules.autoRenewCommitment);

    updateSub(student.id, (prev) => ({
      ...prev,
      status: isCompleted ? 'completed' : 'active',
      cyclesCompleted: nextCycle,
      retryCount: 0,
      lastError: null,
      nextChargeDate: computeNextChargeDate(rules.billingDay, 1),
    }));

    onSyncStudentBilling?.(student.id, {
      plan: sub.planKey,
      monthlyFee: sub.amountClp,
      isPaid: true,
      lastPaymentDate: today,
      lastPaymentMonth: today.slice(0, 7),
      paymentMethod: `Débito Automático Klap (${sub.cardBrand || 'Tarjeta'} •••• ${sub.cardLast4 || '4242'})`,
    });

    showToast(
      `Cargo automático simulado para ${student.name}: ${formatCLP(sub.amountClp)} aprobado (${plan?.shortLabel || 'Plan'} · Cuota ${nextCycle}${sub.cyclesTotal ? `/${sub.cyclesTotal}` : ''}).`
    );
  };

  const handleSimulateDecline = (student: Student) => {
    const sub = resolvedSubs[student.id];
    const nextRetry = Math.min(rules.maxRetries, (sub.retryCount || 0) + 1);
    updateSub(student.id, (prev) => ({
      ...prev,
      status: 'past_due',
      retryCount: nextRetry,
      lastError: `Intento ${nextRetry}/${rules.maxRetries} rechazado · Reintento automático en ${rules.retryIntervalHours}h`,
    }));
    onSyncStudentBilling?.(student.id, { isPaid: false });
    showToast(`Rechazo simulado en ${student.name} (Intento ${nextRetry}/${rules.maxRetries} · aviso automático activado).`);
  };

  const handleTogglePause = (student: Student) => {
    const sub = resolvedSubs[student.id];
    const willPause = sub.status !== 'paused';
    updateSub(student.id, (prev) => ({
      ...prev,
      status: willPause ? 'paused' : (prev.cardLast4 ? 'active' : 'pending_enrollment'),
      lastError: willPause ? 'Suscripción pausada administrativamente' : null,
    }));
    showToast(willPause ? `Suscripción pausada para ${student.name}.` : `Suscripción reactivada para ${student.name}.`);
  };

  const handleWhatsappEnrollLink = (student: Student) => {
    const sub = resolvedSubs[student.id];
    const plan = ALLIANCE_PLAN_MAP[sub.planKey];
    const cleanPhone = String(student.phone || '').replace(/\D/g, '');
    const msg = `Hola ${student.name}, te enviamos el enlace para activar tu ${plan?.label || 'Débito Automático'} en Alliance Providencia (${formatCLP(sub.amountClp)}/mes) desde tu portal de alumno: https://academias.dpsistemas.cl/acceso`;
    if (cleanPhone.length >= 8) {
      window.open(`https://wa.me/${cleanPhone.startsWith('56') ? cleanPhone : `56${cleanPhone}`}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    } else {
      navigator.clipboard?.writeText(msg).catch(() => {});
    }
    showToast(`Mensaje de enrolamiento preparado para ${student.name}.`);
  };

  const setAlliancePrice = (planKey: string, segment: AllianceSegment, value: number) => {
    setDraftFees((prev) => ({
      ...prev,
      [segment]: {
        ...(prev[segment] || {}),
        [planKey]: value,
      },
    }));
  };

  const handleSavePlansAndRules = () => {
    saveAllianceRules(rules);
    onSaveFees(draftFees);
    onSaveAutomation({
      ...automation,
      reminderDay: rules.billingDay,
      reminderEnabled: rules.whatsappNoticeEnabled || rules.emailNoticeEnabled,
      mercadoPago: false,
      transfer: true,
    });
    showToast('Planes 2026 y reglas del motor de Pago Automático guardados para Alliance Providencia.');
  };

  const segmentPlans = ALLIANCE_PLANS.filter((p) => p.segment === planSegment);
  const families: Array<{ id: 'auto_debit' | 'monthly' | 'one_time' | 'pass'; title: string; badge: string }> = [
    { id: 'auto_debit', title: 'Débito Automático (Pago Recurrente Klap)', badge: 'Cargo mensual automático' },
    { id: 'monthly', title: 'Sin Permanencia', badge: 'Renovación mensual' },
    { id: 'one_time', title: 'Pago Único Adelantado', badge: 'Vigencia multi-mes' },
    { id: 'pass', title: 'Pases Temporales y Drop-In', badge: 'Sin recurrencia' },
  ];

  const paidStudents = students.filter((s) => s.isPaid);
  const pendingStudents = students.filter((s) => !s.isPaid);

  return (
    <div className="ap-wrap">
      <section className="ap-card">
        <div className="ap-head">
          <div>
            <div className="ap-kicker">Finanzas · Alliance Providencia</div>
            <h2>
              {tab === 'suscripciones'
                ? 'Pago Automático y Suscripciones'
                : tab === 'planes'
                  ? 'Planes Oficiales 2026 y Reglas de Cobro'
                  : 'Control de Cobros y Roadmap Klap'}
            </h2>
            <p className="ap-head-sub">
              Módulo financiero aislado de Alliance Providencia · Sin recargos ni flujo de Mercado Pago.
            </p>
          </div>
          <div className="ap-gateway-pill">
            <span className="ap-gateway-dot" />
            Pasarela aislada: Klap API · Fase 1 UI/UX
          </div>
        </div>

        <PanelTabs
          name="finanzas-alliance"
          value={tab}
          onChange={(id) => setTab(id as typeof tab)}
          items={[
            { id: 'suscripciones', label: 'Pago Automático' },
            { id: 'planes', label: 'Planes 2026 (18)' },
            { id: 'cobros', label: 'Cobros del Mes' },
          ]}
        />

        <div className="ap-body">
          {toast && (
            <div className="ap-toast">
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast('')}
                style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', fontWeight: 800 }}
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* ── TAB 1: SUSCRIPCIONES / PAGO AUTOMÁTICO ── */}
          {tab === 'suscripciones' && (
            <>
              <div className="ap-banner">
                <div className="ap-banner-left">
                  <div className="ap-banner-icon">
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <strong>Flujo listo para conectar Klap API (Tokenización PCI-DSS)</strong>
                    <p>
                      Puedes probar el ciclo completo en vivo: enrolar tarjeta de alumno, simular cobro mensual de permanencia (cuotas 6 o 12) y simular rechazo con reintento automático. Ningún dato real de tarjeta se almacena en DP Academias.
                    </p>
                  </div>
                </div>
                <span className="ap-pill gold">Día de cargo: {rules.billingDay} de cada mes</span>
              </div>

              <div className="ap-kpis">
                <div className="ap-kpi gold">
                  <span>MRR Automático</span>
                  <strong>{formatCLP(metrics.mrr)}</strong>
                  <small>De {formatCLP(metrics.totalExpected)} proyectados</small>
                </div>
                <div className="ap-kpi ok">
                  <span>Débitos Activos</span>
                  <strong>{metrics.activeCount}</strong>
                  <small>Tarjetas enroladas al día</small>
                </div>
                <div className="ap-kpi">
                  <span>Sin Enrolar</span>
                  <strong>{metrics.pendingEnrollCount}</strong>
                  <small>Listos para invitar a PAT</small>
                </div>
                <div className="ap-kpi bad">
                  <span>En Reintento</span>
                  <strong>{metrics.pastDueCount}</strong>
                  <small>Cobros rechazados ({rules.maxRetries} intentos)</small>
                </div>
              </div>

              <div className="ap-toolbar">
                <div className="ap-filters">
                  {([
                    ['all', `Todos (${students.length})`],
                    ['active', 'Débito Activo'],
                    ['pending_enrollment', 'Sin enrolar'],
                    ['past_due', 'Reintento'],
                    ['paused', 'Pausadas'],
                    ['adults', 'Adultos'],
                    ['kids', 'Kids & Juv'],
                  ] as Array<[FilterId, string]>).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`ap-filter ${filter === id ? 'active' : ''}`}
                      onClick={() => setFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="ap-search">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Buscar alumno o plan..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="ap-sub-list">
                {filteredRows.map(({ student, sub }) => {
                  const plan = ALLIANCE_PLAN_MAP[sub.planKey];
                  const st = statusMeta(sub.status);
                  const pct = sub.cyclesTotal
                    ? Math.min(100, Math.round((sub.cyclesCompleted / sub.cyclesTotal) * 100))
                    : 100;

                  return (
                    <div key={student.id} className={`ap-sub-row ${sub.status === 'past_due' ? 'is-bad' : ''}`}>
                      <div>
                        <div className="ap-student-name">
                          <span>{student.name}</span>
                          <span className="ap-seg-tag">{sub.segment === 'kids' ? 'Kids & Juv' : 'Adultos'}</span>
                        </div>
                        <div className="ap-student-meta">{student.email || student.phone}</div>
                        {sub.lastError && <div className="ap-error-note">{sub.lastError}</div>}
                      </div>

                      <div>
                        <div className="ap-plan-title">{plan?.shortLabel || sub.planKey}</div>
                        <div className="ap-cycle-wrap">
                          <div className="ap-cycle-label">
                            <span>{plan?.familyLabel || 'Plan'}</span>
                            <span>
                              {sub.cyclesTotal
                                ? `Cuota ${sub.cyclesCompleted} de ${sub.cyclesTotal}`
                                : 'Mes a mes'}
                            </span>
                          </div>
                          {sub.cyclesTotal && (
                            <div className="ap-cycle-bar">
                              <div className="ap-cycle-fill" style={{ width: `${pct}%` }} />
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        {sub.cardLast4 ? (
                          <div className="ap-card-chip">
                            <CreditCard size={13} style={{ color: '#c9a14e' }} />
                            <span>
                              {sub.cardBrand} •••• {sub.cardLast4}
                            </span>
                          </div>
                        ) : (
                          <div className="ap-card-chip empty">Sin tarjeta inscrita</div>
                        )}
                        <div className="ap-charge-date" style={{ marginTop: '0.28rem' }}>
                          {sub.cardExp ? `Vence ${sub.cardExp} · Klap` : 'Requiere enrolamiento'}
                        </div>
                      </div>

                      <div>
                        <div className="ap-charge-amount">{formatCLP(sub.amountClp)}</div>
                        <div className="ap-charge-date">
                          Próx: {sub.status === 'paused' ? 'Pausado' : formatShortDateES(sub.nextChargeDate)}
                        </div>
                        <div style={{ marginTop: '0.3rem' }}>
                          <span className={`ap-pill ${st.tone}`}>
                            {sub.status === 'active' && <CheckCircle2 size={11} />}
                            {sub.status === 'past_due' && <AlertTriangle size={11} />}
                            {sub.status === 'pending_enrollment' && <CalendarClock size={11} />}
                            {st.label}
                          </span>
                        </div>
                      </div>

                      <div className="ap-actions">
                        <button type="button" className="ap-btn primary" onClick={() => openEnrollModal(student)}>
                          <CreditCard size={13} /> {sub.cardLast4 ? 'Plan / Tarjeta' : 'Enrolar'}
                        </button>
                        {sub.cardLast4 && sub.status !== 'paused' && (
                          <button type="button" className="ap-btn dark" onClick={() => handleSimulateCharge(student)} title="Simular cobro automático del mes">
                            <RefreshCw size={13} /> Cobrar mes
                          </button>
                        )}
                        {sub.cardLast4 && sub.status === 'active' && (
                          <button type="button" className="ap-btn danger" onClick={() => handleSimulateDecline(student)} title="Simular tarjeta rechazada">
                            <AlertTriangle size={13} /> Rechazo
                          </button>
                        )}
                        {!sub.cardLast4 && (
                          <button type="button" className="ap-btn" onClick={() => handleWhatsappEnrollLink(student)}>
                            <Send size={13} /> Link WA
                          </button>
                        )}
                        <button type="button" className="ap-btn" onClick={() => handleTogglePause(student)}>
                          {sub.status === 'paused' ? <><PlayCircle size={13} /> Reactivar</> : <><PauseCircle size={13} /> Pausar</>}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ── TAB 2: PLANES 2026 & REGLAS ── */}
          {tab === 'planes' && (
            <>
              <div className="ap-toolbar">
                <div className="ap-seg-switch">
                  <button
                    type="button"
                    className={planSegment === 'adults' ? 'active' : ''}
                    onClick={() => setPlanSegment('adults')}
                  >
                    Adultos (9 planes)
                  </button>
                  <button
                    type="button"
                    className={planSegment === 'kids' ? 'active' : ''}
                    onClick={() => setPlanSegment('kids')}
                  >
                    Kids & Juveniles (9 planes)
                  </button>
                </div>
                <button type="button" className="ap-btn primary" onClick={handleSavePlansAndRules}>
                  <Sparkles size={14} /> Guardar tarifas y reglas
                </button>
              </div>

              {families.map((fam) => {
                const items = segmentPlans.filter((p) => p.family === fam.id);
                return (
                  <div key={fam.id} className="ap-plan-group">
                    <div className="ap-plan-group-title">
                      <span>{fam.title}</span>
                      <span className="ap-seg-tag">{fam.badge}</span>
                    </div>
                    <div className="ap-plan-grid">
                      {items.map((plan) => {
                        const val = getAlliancePlanPrice(plan.key, draftFees);
                        return (
                          <div key={plan.key} className={`ap-plan-card ${plan.recommended ? 'rec' : ''}`}>
                            {plan.recommended && <span className="ap-plan-rec">Recomendado</span>}
                            <strong>{plan.shortLabel}</strong>
                            <p>{plan.subtitle}</p>
                            {plan.cyclesTotal && plan.cyclesTotal > 1 && (
                              <span className="ap-seg-tag" style={{ alignSelf: 'flex-start' }}>
                                Total {plan.cyclesTotal} cuotas: {formatCLP(val * plan.cyclesTotal)}
                              </span>
                            )}
                            {plan.monthlyEquivalent && (
                              <span className="ap-seg-tag" style={{ alignSelf: 'flex-start' }}>
                                Equivale a {formatCLP(plan.monthlyEquivalent)}/mes
                              </span>
                            )}
                            <div className="ap-price-edit">
                              <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--ap-muted)' }}>
                                Valor CLP ({plan.unitLabel})
                              </span>
                              <input
                                type="number"
                                step={500}
                                value={val}
                                onChange={(e) => setAlliancePrice(plan.key, plan.segment, parseInt(e.target.value, 10) || 0)}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="ap-plan-group">
                <div className="ap-plan-group-title">Reglas del Motor de Cobro Automático (Aislado Alliance)</div>
                <div className="ap-rules-grid">
                  <div className="ap-rule-field">
                    <label>Día de cobro mensual (1–28)</label>
                    <input
                      type="number"
                      min={1}
                      max={28}
                      value={rules.billingDay}
                      onChange={(e) => setRules({ ...rules, billingDay: Math.min(28, Math.max(1, parseInt(e.target.value, 10) || 5)) })}
                    />
                  </div>
                  <div className="ap-rule-field">
                    <label>Reintentos ante rechazo</label>
                    <select
                      value={rules.maxRetries}
                      onChange={(e) => setRules({ ...rules, maxRetries: Number(e.target.value) })}
                    >
                      <option value={2}>2 reintentos</option>
                      <option value={3}>3 reintentos (recomendado)</option>
                      <option value={4}>4 reintentos</option>
                    </select>
                  </div>
                  <div className="ap-rule-field">
                    <label>Frecuencia de reintento</label>
                    <select
                      value={rules.retryIntervalHours}
                      onChange={(e) => setRules({ ...rules, retryIntervalHours: Number(e.target.value) })}
                    >
                      <option value={24}>Cada 24 horas</option>
                      <option value={48}>Cada 48 horas (recomendado)</option>
                      <option value={72}>Cada 72 horas</option>
                    </select>
                  </div>
                  <div className="ap-rule-field">
                    <label>Aviso previo antes del cargo</label>
                    <select
                      value={rules.preChargeNoticeDays}
                      onChange={(e) => setRules({ ...rules, preChargeNoticeDays: Number(e.target.value) })}
                    >
                      <option value={1}>1 día antes</option>
                      <option value={3}>3 días antes (recomendado)</option>
                      <option value={5}>5 días antes</option>
                    </select>
                  </div>
                  <div className="ap-rule-field">
                    <label>Al cumplir permanencia (6 o 12 cuotas)</label>
                    <select
                      value={rules.autoRenewCommitment ? 'renew' : 'notify'}
                      onChange={(e) => setRules({ ...rules, autoRenewCommitment: e.target.value === 'renew' })}
                    >
                      <option value="renew">Renovar mensual al mismo valor</option>
                      <option value="notify">Avisar para renovar manualmente</option>
                    </select>
                  </div>
                  <div className="ap-rule-field">
                    <label>Pasarela configurada (aislada)</label>
                    <input type="text" value="Klap API (Pendiente credenciales)" readOnly />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── TAB 3: COBROS DEL MES + ROADMAP ── */}
          {tab === 'cobros' && (
            <>
              <div className="ap-kpis" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                <div className="ap-kpi ok">
                  <span>Al Día este mes</span>
                  <strong>{paidStudents.length}</strong>
                  <small>{formatCLP(paidStudents.reduce((s, a) => s + (a.monthlyFee || 0), 0))} recaudados</small>
                </div>
                <div className="ap-kpi bad">
                  <span>Pendientes</span>
                  <strong>{pendingStudents.length}</strong>
                  <small>{formatCLP(pendingStudents.reduce((s, a) => s + (a.monthlyFee || 0), 0))} por cobrar</small>
                </div>
              </div>

              <div className="ap-sub-list">
                {students.map((s) => {
                  const sub = resolvedSubs[s.id];
                  const plan = ALLIANCE_PLAN_MAP[sub.planKey];
                  const last = s.history?.[s.history.length - 1] as { method?: string; date?: string } | undefined;
                  return (
                    <div key={s.id} className="ap-sub-row" style={{ gridTemplateColumns: '1.4fr 1.1fr 0.9fr 0.9fr auto' }}>
                      <div>
                        <div className="ap-student-name">{s.name}</div>
                        <div className="ap-student-meta">{last?.method || 'Sin movimiento reciente'}</div>
                      </div>
                      <div className="ap-plan-title">{plan?.shortLabel || s.plan || 'Plan Alliance'}</div>
                      <div className="ap-charge-amount">{formatCLP(s.monthlyFee || sub.amountClp)}</div>
                      <div>
                        <span className={`ap-pill ${s.isPaid ? 'ok' : 'bad'}`}>
                          {s.isPaid ? 'Pagado' : 'Pendiente'}
                        </span>
                      </div>
                      <div className="ap-actions">
                        {!s.isPaid ? (
                          <button type="button" className="ap-btn primary" onClick={() => onRegisterPayment(s.id)}>
                            Anotar pago
                          </button>
                        ) : (
                          <span className="ap-pill muted">{last?.date || 'Al día'}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="ap-roadmap">
                <div className="ap-road-card">
                  <span>Fase 2A · Próximo paso</span>
                  <strong>Conexión Klap API (Suscripciones)</strong>
                  <p>Enrolamiento real de tarjetas vía Klap Checkout, cobro recurrente por token y webhooks idempotentes.</p>
                </div>
                <div className="ap-road-card">
                  <span>Fase 2B · Mesón / Recepción</span>
                  <strong>POS Conectado en Recepción</strong>
                  <p>Cobro de mensualidad, matrícula o pase diario desde el mesón con conciliación inmediata en la ficha del alumno.</p>
                </div>
                <div className="ap-road-card">
                  <span>Fase 2C · Finanzas</span>
                  <strong>Conciliación Bancaria</strong>
                  <p>Cruce automático de abonos Klap + transferencias bancarias por RUT y monto, con cierre de caja exportable.</p>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ── MODAL DE ENROLAMIENTO / CAMBIO DE PLAN (VISTA PREVIA KLAP) ── */}
      {modalStudent && (
        <div className="ap-modal-backdrop" onClick={() => setModalStudent(null)}>
          <div className="ap-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ap-modal-head">
              <div>
                <div className="ap-kicker">Enrolamiento Débito Automático · Klap</div>
                <h3>{modalStudent.name}</h3>
              </div>
              <button type="button" className="ap-modal-close" onClick={() => setModalStudent(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="ap-card-visual">
              <div className="ap-card-visual-top">
                <span>ALLIANCE PROVIDENCIA · PAT</span>
                <span>{modalBrand}</span>
              </div>
              <div className="ap-card-visual-num">
                •••• •••• •••• {modalLast4.replace(/\D/g, '').slice(-4).padStart(4, '4')}
              </div>
              <div className="ap-card-visual-foot">
                <span>{modalStudent.name.toUpperCase()}</span>
                <span>VENCE {modalExp || '09/28'}</span>
              </div>
            </div>

            <div className="ap-modal-field">
              <label>Plan Oficial 2026</label>
              <select value={modalPlanKey} onChange={(e) => setModalPlanKey(e.target.value)}>
                <optgroup label="Adultos">
                  {ALLIANCE_PLANS.filter((p) => p.segment === 'adults').map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label} — {formatCLP(getAlliancePlanPrice(p.key, draftFees))} {p.unitLabel}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Kids & Juveniles">
                  {ALLIANCE_PLANS.filter((p) => p.segment === 'kids').map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label} — {formatCLP(getAlliancePlanPrice(p.key, draftFees))} {p.unitLabel}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="ap-modal-row">
              <div className="ap-modal-field">
                <label>Marca tarjeta (simulación)</label>
                <select value={modalBrand} onChange={(e) => setModalBrand(e.target.value as typeof modalBrand)}>
                  <option value="Visa">Visa</option>
                  <option value="Mastercard">Mastercard</option>
                  <option value="Amex">Amex</option>
                  <option value="Débito">Débito</option>
                </select>
              </div>
              <div className="ap-modal-field">
                <label>Últimos 4 dígitos</label>
                <input
                  type="text"
                  maxLength={4}
                  value={modalLast4}
                  onChange={(e) => setModalLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              </div>
            </div>

            <div className="ap-modal-field">
              <label>Vencimiento (MM/AA)</label>
              <input
                type="text"
                maxLength={5}
                value={modalExp}
                onChange={(e) => setModalExp(e.target.value.slice(0, 5))}
              />
            </div>

            <div className="ap-modal-notice">
              <strong>Modo vista previa (sin pasarela activa):</strong> al conectar la API de Klap en Fase 2, el botón abrirá el formulario seguro PCI-DSS de Klap y solo guardaremos el token cifrado + los últimos 4 dígitos.
            </div>

            <div className="ap-modal-actions">
              <button type="button" className="ap-btn" onClick={() => setModalStudent(null)}>
                Cancelar
              </button>
              <button type="button" className="ap-btn primary" onClick={handleConfirmEnrollment}>
                <ShieldCheck size={15} /> Activar Débito Automático
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
