import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Link2,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Unlink,
  X,
} from 'lucide-react';
import type { AutomationConfig, PlanFees, Student } from '../../types';
import { MpLogo } from '../../MpLogo';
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
  type AllianceAutoPayRules,
  type AllianceSegment,
  type AllianceSubscription,
} from './alliancePlans';
import './AllianceAutoPayPanel.css';

type MpStatus = {
  connected: boolean;
  mode: 'oauth' | 'manual' | 'none';
  sedeId: number;
  sedeName: string;
  email: string | null;
  userId: string | null;
  connectedAt: string | null;
  oauthConfigured: boolean;
  canManage: boolean;
};

type Props = {
  students: Student[];
  fees: PlanFees;
  automation: AutomationConfig;
  formatCLP: (n: number) => string;
  apiUrl?: string;
  sedeId?: number | null;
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

type FilterId = 'all' | 'active' | 'pending' | 'paused';

const FAMILY_LABELS: Record<string, string> = {
  auto_debit: 'Débito Automático (PAT)',
  monthly: 'Mensual sin permanencia',
  upfront: 'Pago único adelantado',
  pass: 'Pases por período',
};

function cleanStatusPill(status: AllianceSubscription['status']): { label: string; cls: string } {
  switch (status) {
    case 'active':
      return { label: 'PAT activo', cls: 'is-active' };
    case 'past_due':
      return { label: 'Reintento', cls: 'is-warn' };
    case 'paused':
      return { label: 'Pausado', cls: 'is-muted' };
    case 'completed':
      return { label: 'Completado', cls: 'is-active' };
    default:
      return { label: 'Pendiente', cls: 'is-pending' };
  }
}

export default function AllianceAutoPayPanel({
  students,
  fees,
  automation,
  formatCLP,
  apiUrl = '',
  sedeId = null,
  onSaveFees,
  onSaveAutomation,
  onRegisterPayment,
  onSyncStudentBilling,
}: Props) {
  const [tab, setTab] = useState<'ledger' | 'plans' | 'gateway'>('ledger');
  const [filter, setFilter] = useState<FilterId>('all');
  const [search, setSearch] = useState('');
  const [planSegment, setPlanSegment] = useState<AllianceSegment>('adults');
  const [notice, setNotice] = useState('');

  const [draftFees, setDraftFees] = useState<PlanFees>(fees);
  const [rules, setRules] = useState<AllianceAutoPayRules>(() => ({
    ...loadSavedAllianceRules(),
    billingDay: automation?.reminderDay || loadSavedAllianceRules().billingDay,
  }));
  const [subsMap, setSubsMap] = useState<Record<string, AllianceSubscription>>(() => loadSavedAllianceSubs());

  // Mercado Pago live status
  const [mpStatus, setMpStatus] = useState<MpStatus | null>(null);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpMsg, setMpMsg] = useState('');

  // Slide-over drawer for a single student
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [drawerPlanKey, setDrawerPlanKey] = useState<string>('alliance_adult_auto_annual');
  const [drawerBusy, setDrawerBusy] = useState<'pat' | 'single' | null>(null);
  const [generatedLink, setGeneratedLink] = useState<{ kind: 'pat' | 'single'; url: string; amount: number } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showSimTools, setShowSimTools] = useState(false);

  useEffect(() => {
    setDraftFees(fees);
  }, [fees]);

  const loadMpStatus = () => {
    if (!apiUrl) return;
    const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
    fetch(`${apiUrl}/api/admin/mercadopago/status${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data === 'object') setMpStatus(data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadMpStatus();
  }, [apiUrl, sedeId]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!event.data || event.data.type !== 'dp-mp-oauth') return;
      setMpBusy(false);
      setMpMsg(event.data.message || (event.data.ok ? 'Mercado Pago conectado.' : 'No se pudo conectar Mercado Pago.'));
      if (event.data.ok) loadMpStatus();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [apiUrl, sedeId]);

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

  const metrics = useMemo(() => {
    const rows = students.map((s) => ({ student: s, sub: resolvedSubs[s.id] }));
    const active = rows.filter((x) => x.sub.status === 'active');
    const pending = rows.filter((x) => x.sub.status === 'pending_enrollment' || x.sub.status === 'past_due' || !x.student.isPaid);
    const mrr = active.reduce((sum, x) => sum + (x.sub.amountClp || 0), 0);
    return {
      mrr,
      activeCount: active.length,
      pendingCount: pending.length,
      totalCount: students.length,
    };
  }, [students, resolvedSubs]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .map((student) => ({ student, sub: resolvedSubs[student.id] }))
      .filter(({ student, sub }) => {
        if (filter === 'active' && sub.status !== 'active') return false;
        if (filter === 'pending' && sub.status !== 'pending_enrollment' && sub.status !== 'past_due' && student.isPaid) return false;
        if (filter === 'paused' && sub.status !== 'paused') return false;
        if (!q) return true;
        const plan = ALLIANCE_PLAN_MAP[sub.planKey];
        return (
          student.name.toLowerCase().includes(q) ||
          (student.email || '').toLowerCase().includes(q) ||
          (plan?.shortLabel || '').toLowerCase().includes(q)
        );
      });
  }, [students, resolvedSubs, filter, search]);

  const selectedStudent = useMemo(
    () => (selectedStudentId ? students.find((s) => s.id === selectedStudentId) || null : null),
    [selectedStudentId, students]
  );
  const selectedSub = selectedStudent ? resolvedSubs[selectedStudent.id] : null;

  const openDrawer = (student: Student) => {
    const sub = resolvedSubs[student.id];
    setSelectedStudentId(student.id);
    setDrawerPlanKey(sub.planKey);
    setGeneratedLink(null);
    setCopiedLink(false);
    setShowSimTools(false);
    setDrawerBusy(null);
  };

  const handleConnectMp = async () => {
    if (!apiUrl || mpBusy) return;
    setMpBusy(true);
    setMpMsg('');
    try {
      const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
      const res = await fetch(`${apiUrl}/api/admin/mercadopago/oauth-url${qs}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setMpMsg(data.error || 'No se pudo iniciar OAuth de Mercado Pago.');
        setMpBusy(false);
        return;
      }
      const popup = window.open(data.url, 'dp-mp-oauth', 'width=560,height=720,menubar=no,toolbar=no');
      if (!popup) window.location.href = data.url;
    } catch {
      setMpMsg('Error de red al conectar Mercado Pago.');
      setMpBusy(false);
    }
  };

  const handleDisconnectMp = async () => {
    if (!apiUrl || mpBusy) return;
    if (!window.confirm('¿Desconectar la cuenta de Mercado Pago de esta sede?')) return;
    setMpBusy(true);
    setMpMsg('');
    try {
      const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
      const res = await fetch(`${apiUrl}/api/admin/mercadopago/disconnect${qs}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      setMpMsg(res.ok ? 'Cuenta de Mercado Pago desconectada.' : (data.error || 'No se pudo desconectar.'));
      if (res.ok) loadMpStatus();
    } catch {
      setMpMsg('Error de red al desconectar.');
    } finally {
      setMpBusy(false);
    }
  };

  const handleCreateRealPat = async () => {
    if (!selectedStudent || !apiUrl || drawerBusy) return;
    const plan = ALLIANCE_PLAN_MAP[drawerPlanKey] || ALLIANCE_PLANS[0];
    const amount = getAlliancePlanPrice(plan.key, draftFees);
    setDrawerBusy('pat');
    setGeneratedLink(null);
    setNotice('');
    try {
      const res = await fetch(`${apiUrl}/api/mp/create-subscription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          planLabel: `${plan.shortLabel} (${plan.segment === 'kids' ? 'Kids & Juv.' : 'Adultos'})`,
          amount,
          payerEmail: selectedStudent.email,
          sedeId: sedeId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.init_point) {
        setNotice(data.error || 'No se pudo crear la suscripción PAT en Mercado Pago.');
        return;
      }
      updateSub(selectedStudent.id, (prev) => ({
        ...prev,
        planKey: plan.key,
        segment: plan.segment,
        amountClp: amount,
        cyclesTotal: plan.cyclesTotal,
      }));
      setGeneratedLink({ kind: 'pat', url: data.init_point, amount });
      setNotice(`Link PAT real generado para ${selectedStudent.name} (${formatCLP(amount)}/mes).`);
    } catch {
      setNotice('Error de conexión al generar suscripción PAT.');
    } finally {
      setDrawerBusy(null);
    }
  };

  const handleCreateRealSingleCheckout = async () => {
    if (!selectedStudent || !apiUrl || drawerBusy) return;
    const plan = ALLIANCE_PLAN_MAP[drawerPlanKey] || ALLIANCE_PLANS[0];
    const amount = getAlliancePlanPrice(plan.key, draftFees);
    setDrawerBusy('single');
    setGeneratedLink(null);
    setNotice('');
    try {
      const res = await fetch(`${apiUrl}/api/mp/pos-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          customerName: selectedStudent.name,
          payerEmail: selectedStudent.email,
          sedeId: sedeId || undefined,
          items: [{ title: `Alliance Providencia · ${plan.shortLabel}`, quantity: 1, unit_price: amount }],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.init_point) {
        setNotice(data.error || 'No se pudo generar el link de pago en Mercado Pago.');
        return;
      }
      setGeneratedLink({ kind: 'single', url: data.init_point, amount });
      setNotice(`Link de cobro generado para ${selectedStudent.name} (${formatCLP(amount)}).`);
    } catch {
      setNotice('Error de conexión al generar el link de pago.');
    } finally {
      setDrawerBusy(null);
    }
  };

  const handleSaveStudentPlan = () => {
    if (!selectedStudent) return;
    const plan = ALLIANCE_PLAN_MAP[drawerPlanKey] || ALLIANCE_PLANS[0];
    const price = getAlliancePlanPrice(plan.key, draftFees);
    updateSub(selectedStudent.id, (prev) => ({
      ...prev,
      planKey: plan.key,
      segment: plan.segment,
      amountClp: price,
      cyclesTotal: plan.cyclesTotal,
    }));
    onSyncStudentBilling?.(selectedStudent.id, { plan: plan.key, monthlyFee: price });
    setNotice(`Plan actualizado para ${selectedStudent.name}: ${plan.shortLabel} (${formatCLP(price)}).`);
  };

  const handleManualPayStudent = () => {
    if (!selectedStudent) return;
    const today = new Date().toISOString().slice(0, 10);
    const plan = ALLIANCE_PLAN_MAP[drawerPlanKey] || ALLIANCE_PLANS[0];
    const price = getAlliancePlanPrice(plan.key, draftFees);
    updateSub(selectedStudent.id, (prev) => ({
      ...prev,
      status: 'active',
      cyclesCompleted: prev.cyclesTotal ? Math.min(prev.cyclesTotal, prev.cyclesCompleted + 1) : prev.cyclesCompleted + 1,
      nextChargeDate: computeNextChargeDate(rules.billingDay, 1),
      retryCount: 0,
      lastError: null,
    }));
    onSyncStudentBilling?.(selectedStudent.id, {
      plan: plan.key,
      monthlyFee: price,
      isPaid: true,
      lastPaymentDate: today,
      lastPaymentMonth: today.slice(0, 7),
      paymentMethod: 'Cobro registrado en Finanzas',
    });
    onRegisterPayment(selectedStudent.id, today);
    setNotice(`Pago registrado para ${selectedStudent.name} (${formatCLP(price)}).`);
  };

  const handleTogglePause = () => {
    if (!selectedStudent || !selectedSub) return;
    const willPause = selectedSub.status !== 'paused';
    updateSub(selectedStudent.id, (prev) => ({
      ...prev,
      status: willPause ? 'paused' : prev.cardLast4 ? 'active' : 'pending_enrollment',
      lastError: willPause ? 'Pausado administrativamente' : null,
    }));
    setNotice(willPause ? `Suscripción pausada para ${selectedStudent.name}.` : `Suscripción reactivada para ${selectedStudent.name}.`);
  };

  const handleSimulateCharge = () => {
    if (!selectedStudent || !selectedSub) return;
    const today = new Date().toISOString().slice(0, 10);
    const nextCycle = selectedSub.cyclesTotal
      ? Math.min(selectedSub.cyclesTotal, selectedSub.cyclesCompleted + 1)
      : selectedSub.cyclesCompleted + 1;
    updateSub(selectedStudent.id, (prev) => ({
      ...prev,
      status: 'active',
      cyclesCompleted: nextCycle,
      cardBrand: prev.cardBrand || 'Visa',
      cardLast4: prev.cardLast4 || '4242',
      cardExp: prev.cardExp || '09/28',
      nextChargeDate: computeNextChargeDate(rules.billingDay, 1),
      retryCount: 0,
      lastError: null,
    }));
    onSyncStudentBilling?.(selectedStudent.id, {
      plan: selectedSub.planKey,
      monthlyFee: selectedSub.amountClp,
      isPaid: true,
      lastPaymentDate: today,
      lastPaymentMonth: today.slice(0, 7),
      paymentMethod: 'Débito Automático PAT (Simulado)',
    });
    setNotice(`Cargo PAT simulado aprobado para ${selectedStudent.name} (${formatCLP(selectedSub.amountClp)}).`);
  };

  const handleSimulateDecline = () => {
    if (!selectedStudent || !selectedSub) return;
    const nextRetry = Math.min(rules.maxRetries, (selectedSub.retryCount || 0) + 1);
    updateSub(selectedStudent.id, (prev) => ({
      ...prev,
      status: 'past_due',
      retryCount: nextRetry,
      lastError: `Reintento ${nextRetry}/${rules.maxRetries} programado en ${rules.retryIntervalHours} h`,
    }));
    onSyncStudentBilling?.(selectedStudent.id, { isPaid: false });
    setNotice(`Rechazo simulado en ${selectedStudent.name} (intento ${nextRetry}/${rules.maxRetries}).`);
  };

  const handleCopyGenerated = () => {
    if (!generatedLink) return;
    navigator.clipboard?.writeText(generatedLink.url).then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }).catch(() => {});
  };

  const handleShareWhatsapp = () => {
    if (!selectedStudent || !generatedLink) return;
    const digits = String(selectedStudent.phone || '').replace(/\D/g, '');
    const phone = digits.length === 9 && digits.startsWith('9') ? `56${digits}` : digits;
    const label = generatedLink.kind === 'pat' ? 'activar tu Pago Automático mensual (PAT)' : 'pagar tu cuota mensual';
    const msg = `Hola ${selectedStudent.name.split(' ')[0]}, te enviamos el enlace seguro de Mercado Pago de Alliance Providencia para ${label} (${formatCLP(generatedLink.amount)}):\n${generatedLink.url}`;
    const href = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const handleSavePlans = () => {
    onSaveFees(draftFees);
    setNotice('Tarifas de Planes 2026 guardadas.');
  };

  const handleSaveRules = () => {
    saveAllianceRules(rules);
    onSaveAutomation({
      ...automation,
      reminderEnabled: true,
      reminderDay: rules.billingDay,
      mercadoPago: true,
      patEnabled: true,
    });
    setNotice(`Reglas de cobro guardadas (día ${rules.billingDay} · ${rules.maxRetries} reintentos).`);
  };

  const plansForSegment = useMemo(
    () => ALLIANCE_PLANS.filter((p) => p.segment === planSegment),
    [planSegment]
  );

  return (
    <div className="al-fin">
      {/* Encabezado limpio + 3 cifras ejecutivas sin ruido */}
      <section className="al-fin-hero">
        <div className="al-fin-hero-left">
          <div className="al-fin-mp-bar">
            <span className={`al-fin-dot${mpStatus?.connected ? ' is-on' : ''}`} />
            <span className="al-fin-mp-label">
              {mpStatus?.connected
                ? `Mercado Pago conectado${mpStatus.email ? ` · ${mpStatus.email}` : ''}`
                : 'Mercado Pago sin conectar'}
            </span>
            <button
              type="button"
              className="al-fin-link-btn"
              onClick={() => setTab('gateway')}
            >
              {mpStatus?.connected ? 'Configurar' : 'Conectar'}
            </button>
          </div>
          <h2>Cobros, PAT y planes</h2>
        </div>

        <div className="al-fin-kpis">
          <div className="al-fin-kpi">
            <span>Recurrente / mes</span>
            <strong>{formatCLP(metrics.mrr)}</strong>
          </div>
          <div className="al-fin-kpi">
            <span>PAT activos</span>
            <strong>
              {metrics.activeCount}
              <small> / {metrics.totalCount}</small>
            </strong>
          </div>
          <div className="al-fin-kpi">
            <span>Pendientes</span>
            <strong className={metrics.pendingCount > 0 ? 'is-accent' : ''}>{metrics.pendingCount}</strong>
          </div>
        </div>
      </section>

      {/* Navegación limpia de 3 pestañas con subrayado */}
      <nav className="al-fin-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'ledger'}
          className={tab === 'ledger' ? 'is-on' : ''}
          onClick={() => setTab('ledger')}
        >
          Cobros y PAT
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'plans'}
          className={tab === 'plans' ? 'is-on' : ''}
          onClick={() => setTab('plans')}
        >
          Planes 2026
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'gateway'}
          className={tab === 'gateway' ? 'is-on' : ''}
          onClick={() => setTab('gateway')}
        >
          Pasarela y reglas
        </button>
      </nav>

      {notice && (
        <div className="al-fin-toast" role="status">
          <CheckCircle2 size={15} />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Cerrar aviso">
            <X size={14} />
          </button>
        </div>
      )}

      {/* PESTAÑA 1: TABLA LIMPIA DE COBROS Y PAT */}
      {tab === 'ledger' && (
        <section className="al-fin-card">
          <div className="al-fin-toolbar">
            <label className="al-fin-search">
              <Search size={15} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar alumno o plan..."
              />
            </label>

            <div className="al-fin-filters">
              {(
                [
                  ['all', 'Todos'],
                  ['active', 'PAT activo'],
                  ['pending', 'Pendientes'],
                  ['paused', 'Pausados'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={filter === id ? 'is-on' : ''}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="al-fin-table-wrap">
            <table className="al-fin-table">
              <thead>
                <tr>
                  <th>Alumno</th>
                  <th>Monto</th>
                  <th>Estado</th>
                  <th className="al-hide-sm">Próximo cobro</th>
                  <th className="is-right">Acción</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="al-fin-empty">
                      No hay alumnos que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map(({ student, sub }) => {
                    const plan = ALLIANCE_PLAN_MAP[sub.planKey];
                    const pill = cleanStatusPill(sub.status);
                    return (
                      <tr key={student.id} className="al-fin-row-click" onClick={() => openDrawer(student)}>
                        <td>
                          <div className="al-fin-student">
                            <strong>{student.name}</strong>
                            <span>
                              {plan?.shortLabel || 'Sin plan'}
                              {sub.segment === 'kids' ? ' · Kids' : ''}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="al-fin-amount">
                            <strong>{formatCLP(sub.amountClp)}</strong>
                            {sub.cyclesTotal && sub.cyclesTotal > 1 ? (
                              <span>
                                Cuota {sub.cyclesCompleted}/{sub.cyclesTotal}
                              </span>
                            ) : (
                              <span>Mensual</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className={`al-fin-pill ${pill.cls}`}>{pill.label}</span>
                        </td>
                        <td className="al-hide-sm">
                          <div className="al-fin-next">
                            <strong>{formatShortDateES(sub.nextChargeDate)}</strong>
                            <span>
                              {sub.cardLast4 ? `${sub.cardBrand || 'Tarjeta'} •••• ${sub.cardLast4}` : 'Sin tarjeta'}
                            </span>
                          </div>
                        </td>
                        <td className="is-right">
                          <button
                            type="button"
                            className="al-fin-row-btn"
                            onClick={(e) => { e.stopPropagation(); openDrawer(student); }}
                          >
                            Gestionar
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* PESTAÑA 2: PLANES 2026 (TABLA LIMPIA SIN TARJETAS RECARGADAS) */}
      {tab === 'plans' && (
        <section className="al-fin-card">
          <div className="al-fin-toolbar">
            <div className="al-fin-seg">
              <button
                type="button"
                className={planSegment === 'adults' ? 'is-on' : ''}
                onClick={() => setPlanSegment('adults')}
              >
                Adultos
              </button>
              <button
                type="button"
                className={planSegment === 'kids' ? 'is-on' : ''}
                onClick={() => setPlanSegment('kids')}
              >
                Kids y Juveniles
              </button>
            </div>
            <button type="button" className="al-fin-primary-btn" onClick={handleSavePlans}>
              Guardar tarifas
            </button>
          </div>

          <div className="al-fin-table-wrap">
            <table className="al-fin-table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Modalidad</th>
                  <th className="is-right">Valor CLP</th>
                </tr>
              </thead>
              <tbody>
                {plansForSegment.map((plan) => {
                  const val = getAlliancePlanPrice(plan.key, draftFees);
                  return (
                    <tr key={plan.key}>
                      <td>
                        <div className="al-fin-student">
                          <strong>{plan.shortLabel}</strong>
                          <span>{plan.cyclesTotal && plan.cyclesTotal > 1 ? `${plan.cyclesTotal} cuotas mensuales` : plan.subtitle}</span>
                        </div>
                      </td>
                      <td>
                        <span className="al-fin-subtext">{plan.familyLabel || FAMILY_LABELS[plan.family] || plan.family}</span>
                      </td>
                      <td className="is-right">
                        <div className="al-fin-price-input">
                          <span>$</span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={val}
                            onChange={(e) =>
                              setDraftFees((prev) => ({
                                ...prev,
                                [plan.key]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* PESTAÑA 3: PASARELA MERCADO PAGO + REGLAS PAT */}
      {tab === 'gateway' && (
        <div className="al-fin-two-col">
          <section className="al-fin-card al-fin-pad">
            <div className="al-fin-card-head">
              <MpLogo height={34} />
              <span className={`al-fin-pill ${mpStatus?.connected ? 'is-active' : 'is-pending'}`}>
                {mpStatus?.connected ? 'Conectado' : 'Pendiente'}
              </span>
            </div>

            <dl className="al-fin-dl">
              <div>
                <dt>Sede</dt>
                <dd>{mpStatus?.sedeName || 'Sede Providencia'}</dd>
              </div>
              <div>
                <dt>Cuenta activa</dt>
                <dd>{mpStatus?.email || (mpStatus?.connected ? `ID ${mpStatus.userId}` : 'No vinculada')}</dd>
              </div>
              <div>
                <dt>Suscripciones PAT</dt>
                <dd>Habilitado (cobro recurrente mensual)</dd>
              </div>
            </dl>

            <div className="al-fin-gateway-actions">
              <button
                type="button"
                className="al-fin-primary-btn"
                disabled={mpBusy}
                onClick={handleConnectMp}
              >
                <Link2 size={15} />
                {mpBusy ? 'Abriendo…' : mpStatus?.connected ? 'Cambiar cuenta (OAuth)' : 'Conectar Mercado Pago'}
              </button>
              {mpStatus?.connected && (
                <button
                  type="button"
                  className="al-fin-ghost-btn"
                  disabled={mpBusy}
                  onClick={handleDisconnectMp}
                >
                  <Unlink size={14} /> Desconectar
                </button>
              )}
            </div>

            {mpMsg && <p className="al-fin-msg">{mpMsg}</p>}
          </section>

          <section className="al-fin-card al-fin-pad">
            <div className="al-fin-card-head">
              <div className="al-fin-card-title">
                <SlidersHorizontal size={16} />
                <h3>Reglas de cobro automático</h3>
              </div>
            </div>

            <div className="al-fin-form-rows">
              <label>
                <span>Día de cobro mensual</span>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={rules.billingDay}
                  onChange={(e) => setRules({ ...rules, billingDay: Math.max(1, Math.min(28, Number(e.target.value) || 5)) })}
                />
              </label>

              <label>
                <span>Reintentos ante rechazo</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={rules.maxRetries}
                  onChange={(e) => setRules({ ...rules, maxRetries: Math.max(1, Math.min(5, Number(e.target.value) || 3)) })}
                />
              </label>

              <label>
                <span>Aviso previo (días)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={rules.preChargeNoticeDays}
                  onChange={(e) => setRules({ ...rules, preChargeNoticeDays: Math.max(1, Math.min(10, Number(e.target.value) || 3)) })}
                />
              </label>

              <div className="al-fin-switch-row">
                <span>Renovar automáticamente al finalizar ciclo</span>
                <button
                  type="button"
                  className={`al-fin-toggle${rules.autoRenewCommitment ? ' is-on' : ''}`}
                  onClick={() => setRules({ ...rules, autoRenewCommitment: !rules.autoRenewCommitment })}
                >
                  {rules.autoRenewCommitment ? 'Activo' : 'Manual'}
                </button>
              </div>
            </div>

            <button type="button" className="al-fin-primary-btn" onClick={handleSaveRules}>
              Guardar reglas
            </button>
          </section>
        </div>
      )}

      {/* DRAWER LATERAL LIMPIO POR ALUMNO (CERO SOBRECARGA EN LA TABLA) */}
      {selectedStudent && selectedSub && (
        <div className="al-fin-backdrop" onClick={() => setSelectedStudentId(null)}>
          <aside className="al-fin-drawer" onClick={(e) => e.stopPropagation()} aria-label="Gestión de cobro del alumno">
            <header className="al-fin-drawer-head">
              <div>
                <span className={`al-fin-pill ${cleanStatusPill(selectedSub.status).cls}`}>
                  {cleanStatusPill(selectedSub.status).label}
                </span>
                <h3>{selectedStudent.name}</h3>
                <p>{selectedStudent.email || 'Sin correo registrado'}</p>
              </div>
              <button
                type="button"
                className="al-fin-icon-btn"
                onClick={() => setSelectedStudentId(null)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </header>

            <div className="al-fin-drawer-body">
              <div className="al-fin-block">
                <label className="al-fin-field">
                  <span>Plan asignado</span>
                  <select
                    value={drawerPlanKey}
                    onChange={(e) => setDrawerPlanKey(e.target.value)}
                  >
                    <optgroup label="Adultos">
                      {ALLIANCE_PLANS.filter((p) => p.segment === 'adults').map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.shortLabel} — {formatCLP(getAlliancePlanPrice(p.key, draftFees))}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Kids y Juveniles">
                      {ALLIANCE_PLANS.filter((p) => p.segment === 'kids').map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.shortLabel} — {formatCLP(getAlliancePlanPrice(p.key, draftFees))}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>

                <div className="al-fin-inline-actions">
                  <button type="button" className="al-fin-ghost-btn" onClick={handleSaveStudentPlan}>
                    Actualizar plan
                  </button>
                  <button type="button" className="al-fin-ghost-btn" onClick={handleTogglePause}>
                    {selectedSub.status === 'paused' ? (
                      <>
                        <PlayCircle size={14} /> Reactivar
                      </>
                    ) : (
                      <>
                        <PauseCircle size={14} /> Pausar
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="al-fin-block">
                <span className="al-fin-block-title">Cobro con Mercado Pago</span>
                <div className="al-fin-action-stack">
                  <button
                    type="button"
                    className="al-fin-primary-btn is-full"
                    disabled={drawerBusy !== null}
                    onClick={handleCreateRealPat}
                  >
                    {drawerBusy === 'pat' ? <Loader2 size={15} className="al-spin" /> : <RefreshCw size={15} />}
                    Activar PAT mensual (Mercado Pago)
                  </button>

                  <button
                    type="button"
                    className="al-fin-outline-btn is-full"
                    disabled={drawerBusy !== null}
                    onClick={handleCreateRealSingleCheckout}
                  >
                    {drawerBusy === 'single' ? <Loader2 size={15} className="al-spin" /> : <CreditCard size={15} />}
                    Generar link cobro único (Mercado Pago)
                  </button>

                  <button
                    type="button"
                    className="al-fin-ghost-btn is-full"
                    onClick={handleManualPayStudent}
                  >
                    <Check size={15} /> Registrar pago manual hoy
                  </button>
                </div>

                {generatedLink && (
                  <div className="al-fin-link-box">
                    <div className="al-fin-link-meta">
                      <strong>
                        {generatedLink.kind === 'pat' ? 'Suscripción PAT lista' : 'Link de cobro listo'} · {formatCLP(generatedLink.amount)}
                      </strong>
                      <span>Mercado Pago en vivo</span>
                    </div>
                    <div className="al-fin-link-btns">
                      <a
                        href={generatedLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="al-fin-primary-btn"
                      >
                        <ExternalLink size={14} /> Abrir
                      </a>
                      <button type="button" className="al-fin-ghost-btn" onClick={handleCopyGenerated}>
                        {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                        {copiedLink ? 'Copiado' : 'Copiar'}
                      </button>
                      <button type="button" className="al-fin-ghost-btn" onClick={handleShareWhatsapp}>
                        <Send size={14} /> WhatsApp
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="al-fin-sim-wrap">
                <button
                  type="button"
                  className="al-fin-link-btn"
                  onClick={() => setShowSimTools((v) => !v)}
                >
                  {showSimTools ? 'Ocultar herramientas de demostración' : 'Herramientas de demostración'}
                </button>
                {showSimTools && (
                  <div className="al-fin-inline-actions" style={{ marginTop: '0.7rem' }}>
                    <button type="button" className="al-fin-ghost-btn" onClick={handleSimulateCharge}>
                      Simular cobro OK
                    </button>
                    <button type="button" className="al-fin-ghost-btn" onClick={handleSimulateDecline}>
                      Simular rechazo
                    </button>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
