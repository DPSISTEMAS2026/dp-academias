import { useEffect, useState } from 'react';
import type { AutomationConfig, PlanFees, Student } from './types';
import { DEMO_PLANS, RANAS_PLANS, planLabel } from './data/plans';
import {
  INACTIVE_DAYS_THRESHOLD,
  getBillingStartDateIso,
  getStudentBillingStatus,
} from './data/studentStatus';
import PanelTabs from './PanelTabs';
import { MpLogo } from './MpLogo';
import './PaymentsPanel.css';
import './panel-shell.css';

type Props = {
  students: Student[];
  fees: PlanFees;
  automation: AutomationConfig;
  formatCLP: (n: number) => string;
  onSaveFees: (fees: PlanFees) => void;
  onSaveAutomation: (auto: AutomationConfig) => void;
  onRegisterPayment: (studentId: string, date?: string) => void;
  academySlug?: string;
  apiUrl?: string;
  sedeId?: number | null;
  mpPassFee?: boolean;
  onRefreshStudents?: () => void;
};

type MpSubscriptionRow = {
  id: number;
  student_id: string;
  mp_preapproval_id: string;
  plan_label: string;
  base_amount: number;
  charge_amount: number;
  surcharge_applied: boolean;
  payer_email?: string | null;
  init_point?: string | null;
  status: 'pending' | 'authorized' | 'paused' | 'cancelled';
  next_payment_date?: string | null;
  last_payment_id?: string | null;
  last_payment_date?: string | null;
  last_synced_at?: string | null;
  created_at: string;
};

type MpStatus = {
  connected: boolean;
  mode: 'oauth' | 'manual' | 'none';
  sedeId?: number;
  sedeName?: string;
  email?: string | null;
  userId?: string | null;
  connectedAt?: string | null;
  expiresAt?: string | null;
  oauthConfigured?: boolean;
  redirectUri?: string;
  canManage?: boolean;
};

const RANAS_CHIGUAYANTE_PLANS = [
  { key: '1', label: 'Clase individual', subtitle: '1 clase', defaultFee: 5000 },
  { key: '2', label: 'Plan 2x Semana', subtitle: '2 clases por semana', defaultFee: 30000 },
  { key: '3', label: 'Plan 3x Semana', subtitle: '3 clases por semana', defaultFee: 35000 },
  { key: 'Ilimitado', label: 'Plan Full', subtitle: 'Acceso ilimitado a todas las clases', defaultFee: 40000 },
] as const;

const KODOMO_PLANS = [
  { key: '2', label: 'Mensualidad', subtitle: 'Vencimiento cada 30 días · Sin matrícula', defaultFee: 35000 },
  { key: 'verano', label: 'Escuela de Verano', subtitle: '2 meses · 16 clases', defaultFee: 60000 },
  { key: '1', label: 'Clase individual', subtitle: '1 clase', defaultFee: 7000 },
] as const;

const LASERENA_PLANS = [
  { key: 'Plan Mensual Full', label: 'Plan Mensual Full', subtitle: 'Acceso total presencial · vigencia 1 mes', defaultFee: 42000 },
  { key: 'Boxeo Online', label: 'Boxeo Online', subtitle: 'Modalidad online · precio de lanzamiento', defaultFee: 34990 },
  { key: 'Boxeo Femenino', label: 'Boxeo Femenino', subtitle: 'Bloques femeninos · vigencia 1 mes', defaultFee: 35000 },
  { key: 'Plan Clientas Antiguas', label: 'Plan Clientas Antiguas', subtitle: 'Tarifa preferencial clientas antiguas', defaultFee: 35000 },
  { key: 'Pase Diario', label: 'Pase Diario', subtitle: '1 clase presencial · pago único', defaultFee: 5000 },
] as const;

function formatShortDateCL(iso?: string | null) {
  if (!iso) return '—';
  const raw = String(iso).trim();
  const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const dt = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw.slice(0, 10);
  return dt.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}

function cleanPhoneForWa(phone?: string | null) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('56')) return digits;
  if (digits.length === 9 && digits.startsWith('9')) return `56${digits}`;
  return digits;
}

function dueLabel(day: number, cycleMode?: AutomationConfig['patCycleMode']) {
  if (cycleMode === '30_days_from_first_payment') return 'Cada 30 días';
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), Math.min(Math.max(day, 1), 28));
  return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' });
}

function identified(student: Student) {
  if (!student.isPaid) return '—';
  const last = student.history?.[student.history.length - 1] as { method?: string } | undefined;
  const method = last?.method || '';
  if (/manual|efectivo|cash/i.test(method)) return 'Manual';
  if (/transfer/i.test(method)) return 'Detectada';
  if (/mercado/i.test(method)) return 'Automático';
  return method || 'Sin identificar';
}

export default function PaymentsPanel({
  students,
  fees,
  automation,
  formatCLP,
  onSaveFees,
  onSaveAutomation,
  onRegisterPayment,
  academySlug,
  apiUrl = '',
  sedeId = null,
  mpPassFee = true,
  onRefreshStudents,
}: Props) {
  const slugLower = String(academySlug || '').toLowerCase();
  const isRanas = slugLower === 'ranasjiujitsu';
  const isRanasChiguayante = slugLower === 'ranaschiguayante';
  const isKodomo = slugLower.includes('kodomo');
  const isLaSerena = slugLower === 'escueladeboxeolaserena';
  const isAlliance = slugLower === 'allianceprovidencia';
  const [draftFees, setDraftFees] = useState<PlanFees>(fees);
  const [draftAuto, setDraftAuto] = useState<AutomationConfig>({
    reminderEnabled: true,
    mercadoPago: true,
    transfer: true,
    patEnabled: !isAlliance,
    patCycleMode: '30_days_from_first_payment',
    whatsappMonthlyReminder: false,
    whatsappExcludeInactiveDays: INACTIVE_DAYS_THRESHOLD,
    ...automation,
  });
  const canUseSubscriptions = !isAlliance && (draftAuto.patEnabled !== false || isLaSerena);
  const [hint, setHint] = useState('');
  const [tab, setTab] = useState<'planes' | 'cobros' | 'suscripciones'>('cobros');
  const [mpStatus, setMpStatus] = useState<MpStatus | null>(null);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpMsg, setMpMsg] = useState('');

  // Suscripciones recurrentes (Mercado Pago PAT / Preapproval) multi-academia
  const [subscriptions, setSubscriptions] = useState<MpSubscriptionRow[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [subStudentId, setSubStudentId] = useState('');
  const [subAmount, setSubAmount] = useState<number>(40000);
  const [subPlanLabel, setSubPlanLabel] = useState('Plan Mensual');
  const [subBusyId, setSubBusyId] = useState<string | null>(null);
  const [subNotice, setSubNotice] = useState('');
  const [subError, setSubError] = useState('');
  const [createdSubLink, setCreatedSubLink] = useState<{
    studentName: string;
    phone?: string;
    planLabel: string;
    chargeAmount: number;
    initPoint: string;
  } | null>(null);
  const [waSummary, setWaSummary] = useState<{
    configured: boolean;
    excludedAcademy?: boolean;
    academyName?: string;
    loginUrl?: string;
    templateName: string;
    candidatesCount: number;
    alreadySentThisCycle: number;
    samplePreview: string;
    candidates?: Array<{ studentId: string; studentName: string; planName: string; dueLabel: string; stage?: string; loginUrl?: string; preview?: string }>;
    logs: Array<{ id: number; student_name?: string; phone: string; due_date?: string; status: string; sent_at: string }>;
  } | null>(null);
  const [waTestPhone, setWaTestPhone] = useState('');
  const [waTestBusy, setWaTestBusy] = useState(false);
  const [waTestMsg, setWaTestMsg] = useState('');
  const [waRunBusy, setWaRunBusy] = useState(false);
  const [showWaLogs, setShowWaLogs] = useState(false);
  const [showWaCandidates, setShowWaCandidates] = useState(false);

  useEffect(() => { setDraftFees(fees); }, [fees]);
  useEffect(() => {
    setDraftAuto((prev) => ({ ...prev, ...automation }));
  }, [automation]);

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

  const loadSubscriptions = () => {
    if (!apiUrl || !canUseSubscriptions) return;
    setSubsLoading(true);
    const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
    fetch(`${apiUrl}/api/mp/subscriptions${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.subscriptions)) {
          setSubscriptions(data.subscriptions);
        }
      })
      .catch(() => {})
      .finally(() => setSubsLoading(false));
  };

  const loadWaSummary = () => {
    if (!apiUrl) return;
    const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
    fetch(`${apiUrl}/api/admin/whatsapp/summary${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data === 'object' && !data.error) setWaSummary(data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadMpStatus();
    loadWaSummary();
    if (canUseSubscriptions) loadSubscriptions();
  }, [apiUrl, sedeId, canUseSubscriptions]);

  const handleSendWaTest = async () => {
    if (!apiUrl || !waTestPhone.trim() || waTestBusy) return;
    setWaTestBusy(true);
    setWaTestMsg('');
    try {
      const res = await fetch(`${apiUrl}/api/admin/whatsapp/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: waTestPhone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar la prueba.');
      setWaTestMsg(
        data.mode === 'LIVE_API'
          ? '✓ WhatsApp de prueba enviado por Meta API.'
          : '✓ Simulación lista (falta conectar el chip prepago en Meta/Render).'
      );
      loadWaSummary();
    } catch (err) {
      setWaTestMsg(err instanceof Error ? err.message : 'Error al probar WhatsApp.');
    } finally {
      setWaTestBusy(false);
    }
  };

  const handleRunWaRemindersNow = async () => {
    if (!apiUrl || waRunBusy || !waSummary || waSummary.candidatesCount <= 0) return;
    const acLabel = waSummary.academyName || 'esta academia';
    if (!window.confirm(`¿Enviar ${waSummary.candidatesCount} recordatorio(s) de WhatsApp de ${acLabel} ahora?`)) return;
    setWaRunBusy(true);
    setWaTestMsg('');
    try {
      const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
      const res = await fetch(`${apiUrl}/api/admin/whatsapp/run-reminders${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: false }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudieron enviar los recordatorios.');
      setWaTestMsg(
        `✓ Envío completado (${acLabel}): ${data.sent ?? 0} enviados${data.failed ? `, ${data.failed} fallidos` : ''}.`
      );
      loadWaSummary();
    } catch (err) {
      setWaTestMsg(err instanceof Error ? err.message : 'Error al enviar recordatorios.');
    } finally {
      setWaRunBusy(false);
    }
  };

  const handleSelectSubStudent = (sid: string) => {
    setSubStudentId(sid);
    setSubError('');
    const st = students.find((x) => String(x.id) === String(sid));
    if (st) {
      setSubPlanLabel(st.plan || 'Plan Mensual Full');
      setSubAmount(Number(st.monthlyFee || 0) || 42000);
    }
  };

  const handleCreateSubscription = async () => {
    if (!apiUrl || !subStudentId || subBusyId) return;
    const st = students.find((x) => String(x.id) === String(subStudentId));
    if (!st) return;
    setSubBusyId('create');
    setSubError('');
    setSubNotice('');
    setCreatedSubLink(null);
    try {
      const res = await fetch(`${apiUrl}/api/mp/create-subscription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: st.id,
          planLabel: subPlanLabel || st.plan || 'Plan Mensual Full',
          amount: Number(subAmount || st.monthlyFee || 42000),
          payerEmail: st.email || undefined,
          sedeId: sedeId || undefined,
          withSurcharge: mpPassFee,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.init_point) {
        setSubError(data.error || 'No se pudo generar la suscripción en Mercado Pago.');
        return;
      }
      setCreatedSubLink({
        studentName: st.name,
        phone: st.phone,
        planLabel: subPlanLabel || st.plan || 'Plan Mensual',
        chargeAmount: Number(data.amount || subAmount),
        initPoint: data.init_point,
      });
      setSubNotice(`Link de suscripción generado para ${st.name}. Compártelo para que active el pago automático.`);
      loadSubscriptions();
    } catch {
      setSubError('Error de red al conectar con el servidor de suscripciones.');
    } finally {
      setSubBusyId(null);
    }
  };

  const handleSyncSubscription = async (preapprovalId: string) => {
    if (!apiUrl || subBusyId) return;
    setSubBusyId(`sync:${preapprovalId}`);
    setSubError('');
    setSubNotice('');
    try {
      const res = await fetch(`${apiUrl}/api/mp/subscriptions/${encodeURIComponent(preapprovalId)}/sync`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubError(data.error || 'No se pudo sincronizar con Mercado Pago.');
        return;
      }
      const applied = Number(data.appliedPayments || 0);
      setSubNotice(
        applied > 0
          ? `Suscripción sincronizada (${data.subscription?.status || 'ok'}) y ${applied} cobro(s) aplicados.`
          : `Estado actualizado desde Mercado Pago: ${data.subscription?.status || 'ok'}.`
      );
      loadSubscriptions();
      if (applied > 0 && onRefreshStudents) onRefreshStudents();
    } catch {
      setSubError('Error de red al sincronizar la suscripción.');
    } finally {
      setSubBusyId(null);
    }
  };

  const handleUpdateSubscription = async (preapprovalId: string, action: 'pause' | 'resume' | 'cancel', studentName: string) => {
    if (!apiUrl || subBusyId) return;
    const confirmText =
      action === 'cancel'
        ? `¿Cancelar definitivamente la suscripción mensual de ${studentName}? Dejará de cobrarse automáticamente en Mercado Pago.`
        : action === 'pause'
          ? `¿Pausar temporalmente los cobros automáticos de ${studentName}?`
          : `¿Reactivar la suscripción mensual automática de ${studentName}?`;
    if (!window.confirm(confirmText)) return;

    setSubBusyId(`${action}:${preapprovalId}`);
    setSubError('');
    setSubNotice('');
    try {
      const res = await fetch(`${apiUrl}/api/mp/subscriptions/${encodeURIComponent(preapprovalId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubError(data.error || 'No se pudo actualizar la suscripción en Mercado Pago.');
        return;
      }
      setSubNotice(`Suscripción de ${studentName} actualizada correctamente.`);
      loadSubscriptions();
    } catch {
      setSubError('Error de red al actualizar la suscripción.');
    } finally {
      setSubBusyId(null);
    }
  };

  const openWaSubscription = (studentName: string, phone: string | undefined, plan: string, amount: number, link: string) => {
    const firstName = studentName.split(' ')[0] || studentName;
    const acName = waSummary?.academyName || 'tu academia';
    const text = `Hola ${firstName}, aquí tienes tu enlace de suscripción mensual automática en ${acName} (${plan} · ${formatCLP(amount)}/mes vía Mercado Pago): ${link}`;
    const num = cleanPhoneForWa(phone);
    const url = num
      ? `https://wa.me/${num}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const latestSubByStudent = new Map<string, MpSubscriptionRow>();
  if (canUseSubscriptions) {
    for (const sub of subscriptions) {
      const key = String(sub.student_id);
      if (!latestSubByStudent.has(key)) latestSubByStudent.set(key, sub);
    }
  }
  const activeSubs = subscriptions.filter((s) => s.status === 'authorized');
  const pendingSubs = subscriptions.filter((s) => s.status === 'pending');
  const stoppedSubs = subscriptions.filter((s) => s.status === 'paused' || s.status === 'cancelled');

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

  const handleConnectMp = async () => {
    if (!apiUrl || mpBusy) return;
    setMpBusy(true);
    setMpMsg('');
    try {
      const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
      const res = await fetch(`${apiUrl}/api/admin/mercadopago/oauth-url${qs}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMpMsg(data.error || 'No se pudo iniciar la conexión con Mercado Pago.');
        setMpBusy(false);
        return;
      }
      if (!data.configured || !data.url) {
        setMpMsg('OAuth pendiente de activar en el servidor (faltan MP_CLIENT_ID y MP_CLIENT_SECRET en Render).');
        setMpBusy(false);
        return;
      }
      const popup = window.open(data.url, 'dp-mp-oauth', 'width=560,height=720,menubar=no,toolbar=no');
      if (!popup) {
        window.location.href = data.url;
      }
    } catch {
      setMpMsg('Error de red al conectar con Mercado Pago.');
      setMpBusy(false);
    }
  };

  const handleDisconnectMp = async () => {
    if (!apiUrl || mpBusy) return;
    if (!window.confirm('¿Desconectar la cuenta de Mercado Pago de esta sede? Los alumnos no podrán pagar online hasta volver a conectarla.')) return;
    setMpBusy(true);
    setMpMsg('');
    try {
      const qs = sedeId ? `?sedeId=${encodeURIComponent(String(sedeId))}` : '';
      const res = await fetch(`${apiUrl}/api/admin/mercadopago/disconnect${qs}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMpMsg(data.error || 'No se pudo desconectar.');
      } else {
        setMpMsg('Cuenta de Mercado Pago desconectada.');
        loadMpStatus();
      }
    } catch {
      setMpMsg('Error de red al desconectar.');
    } finally {
      setMpBusy(false);
    }
  };

  const inactiveThreshold = draftAuto.whatsappExcludeInactiveDays || INACTIVE_DAYS_THRESHOLD;
  const paid = students.filter((s) => getStudentBillingStatus(s, inactiveThreshold).state === 'PAID');
  const scheduled = students.filter((s) => getStudentBillingStatus(s, inactiveThreshold).state === 'SCHEDULED');
  const pending = students.filter((s) => getStudentBillingStatus(s, inactiveThreshold).state === 'PENDING');
  const inactive = students.filter((s) => getStudentBillingStatus(s, inactiveThreshold).state === 'INACTIVE');

  const setPlanPrice = (key: string, value: number) => {
    setDraftFees((prev) => ({
      ...prev,
      adults: { ...prev.adults, [key]: value },
      kids: { ...prev.kids, [key]: value },
    }));
  };

  const save = () => {
    onSaveFees(draftFees);
    onSaveAutomation(draftAuto);
    setHint('Configuración guardada.');
  };

  return (
    <div className="pay-wrap">
      <section className="pay-card">
        <div className="pay-head">
          <div className="pay-kicker">Finanzas</div>
          <h2>
            {tab === 'planes'
              ? 'Planes y mensualidades'
              : tab === 'suscripciones'
                ? 'Suscripciones automáticas'
                : 'Control de pagos'}
          </h2>
        </div>
        <PanelTabs
          name="finanzas"
          value={tab}
          onChange={(id) => setTab(id as typeof tab)}
          items={
            canUseSubscriptions
              ? [
                  { id: 'cobros', label: 'Cobros' },
                  { id: 'suscripciones', label: `Suscripciones${activeSubs.length ? ` (${activeSubs.length})` : ''}` },
                  { id: 'planes', label: 'Planes' },
                ]
              : [
                  { id: 'cobros', label: 'Cobros' },
                  { id: 'planes', label: 'Planes' },
                ]
          }
        />

        {tab === 'planes' && (
          <div className="pay-body">
            {isRanas ? (
              RANAS_PLANS.map((plan) => (
                <div className="pay-plan" key={plan.key}>
                  <div>
                    <strong>{plan.label}</strong>
                    <span>{plan.subtitle}</span>
                  </div>
                  <input
                    type="number"
                    step={1000}
                    value={draftFees.adults[plan.key] ?? plan.defaultFee}
                    onChange={(e) => setPlanPrice(plan.key, parseInt(e.target.value, 10) || 0)}
                  />
                </div>
              ))
            ) : isRanasChiguayante ? (
              RANAS_CHIGUAYANTE_PLANS.map((plan) => (
                <div className="pay-plan" key={plan.key}>
                  <div>
                    <strong>{plan.label}</strong>
                    <span>{plan.subtitle}</span>
                  </div>
                  <input
                    type="number"
                    step={1000}
                    value={draftFees.adults[plan.key] ?? plan.defaultFee}
                    onChange={(e) => setPlanPrice(plan.key, parseInt(e.target.value, 10) || 0)}
                  />
                </div>
              ))
            ) : isKodomo ? (
              KODOMO_PLANS.map((plan) => (
                <div className="pay-plan" key={plan.key}>
                  <div>
                    <strong>{plan.label}</strong>
                    <span>{plan.subtitle}</span>
                  </div>
                  <input
                    type="number"
                    step={1000}
                    value={draftFees.adults[plan.key] ?? plan.defaultFee}
                    onChange={(e) => setPlanPrice(plan.key, parseInt(e.target.value, 10) || 0)}
                  />
                </div>
              ))
            ) : isLaSerena ? (
              LASERENA_PLANS.map((plan) => (
                <div className="pay-plan" key={plan.key}>
                  <div>
                    <strong>{plan.label}</strong>
                    <span>{plan.subtitle}</span>
                  </div>
                  <input
                    type="number"
                    step={1000}
                    value={draftFees.adults[plan.key] ?? plan.defaultFee}
                    onChange={(e) => setPlanPrice(plan.key, parseInt(e.target.value, 10) || 0)}
                  />
                </div>
              ))
            ) : (
              DEMO_PLANS.map((key) => (
                <div className="pay-plan" key={key}>
                  <div>
                    <strong>{planLabel(key)}</strong>
                    <span>{key === 'Ilimitado' ? 'Reservas ilimitadas' : `${key} clases por semana`}</span>
                  </div>
                  <input
                    type="number"
                    step={1000}
                    value={draftFees.adults[key] ?? 0}
                    onChange={(e) => setPlanPrice(key, parseInt(e.target.value, 10) || 0)}
                  />
                </div>
              ))
            )}
            <div className="pay-row">
              <label>Ciclo de vencimiento</label>
              <select
                className="pay-select"
                value={draftAuto.patCycleMode || 'fixed_day'}
                onChange={(e) => setDraftAuto({ ...draftAuto, patCycleMode: e.target.value as AutomationConfig['patCycleMode'] })}
              >
                <option value="fixed_day">Día fijo del mes (día {draftAuto.reminderDay})</option>
                <option value="30_days_from_first_payment">30 días desde el primer pago</option>
              </select>
            </div>
            {(draftAuto.patCycleMode || 'fixed_day') === 'fixed_day' && (
              <div className="pay-row">
                <label>Vencimiento (día {draftAuto.reminderDay})</label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={draftAuto.reminderDay}
                  onChange={(e) => setDraftAuto({ ...draftAuto, reminderDay: Math.min(28, Math.max(1, parseInt(e.target.value, 10) || 5)) })}
                />
              </div>
            )}
            <div className="pay-row">
              <label className="pay-mp-label"><MpLogo height={28} /></label>
              <button
                type="button"
                className={`pay-toggle ${draftAuto.mercadoPago !== false ? 'on' : 'off'}`}
                onClick={() => setDraftAuto({ ...draftAuto, mercadoPago: draftAuto.mercadoPago === false })}
              >
                {draftAuto.mercadoPago !== false ? 'Habilitado' : 'Off'}
              </button>
            </div>
            {apiUrl && (
              <div className="pay-mp-connect">
                <div className="pay-mp-connect-info">
                  <strong>
                    {mpStatus?.connected
                      ? (mpStatus.mode === 'oauth' ? 'Cuenta Mercado Pago conectada (OAuth)' : 'Mercado Pago activo (Token manual)')
                      : 'Conecta tu cuenta de Mercado Pago'}
                  </strong>
                  <span>
                    {mpStatus?.connected
                      ? (mpStatus.email || mpStatus.userId
                          ? `${mpStatus.email || 'Cuenta vinculada'}${mpStatus.userId ? ` · ID ${mpStatus.userId}` : ''}`
                          : 'Los pagos online caen directo en la cuenta configurada de esta sede.')
                      : 'Vincula tu cuenta en 1 clic para recibir pagos de mensualidades y eventos directo en tu Mercado Pago.'}
                  </span>
                </div>
                {mpStatus?.canManage ? (
                  <div className="pay-mp-connect-actions">
                    <button
                      type="button"
                      className="pay-mp-btn"
                      disabled={mpBusy}
                      onClick={handleConnectMp}
                    >
                      {mpBusy
                        ? 'Abriendo…'
                        : mpStatus?.connected
                          ? (mpStatus.mode === 'oauth' ? 'Reconectar cuenta' : 'Activar conexión 1-clic')
                          : 'Conectar Mercado Pago'}
                    </button>
                    {mpStatus?.connected && (
                      <button
                        type="button"
                        className="pay-mp-btn-ghost"
                        disabled={mpBusy}
                        onClick={handleDisconnectMp}
                      >
                        Desconectar
                      </button>
                    )}
                  </div>
                ) : mpStatus ? (
                  <div style={{ fontSize: '0.78rem', opacity: 0.72, fontWeight: 600 }}>
                    Solo el administrador titular autorizado puede vincular o cambiar la cuenta de Mercado Pago.
                  </div>
                ) : null}
                {mpMsg ? <div className="pay-mp-msg">{mpMsg}</div> : null}
              </div>
            )}
            <div className="pay-row">
              <label>Transferencia</label>
              <button
                type="button"
                className={`pay-toggle ${draftAuto.transfer !== false ? 'on' : 'off'}`}
                onClick={() => setDraftAuto({ ...draftAuto, transfer: draftAuto.transfer === false })}
              >
                {draftAuto.transfer !== false ? 'Habilitado' : 'Off'}
              </button>
            </div>
            {!isAlliance && (
              <div className="pay-row">
                <label>Pago automático mensual (PAT)</label>
                <button
                  type="button"
                  className={`pay-toggle ${draftAuto.patEnabled !== false ? 'on' : 'off'}`}
                  onClick={() => setDraftAuto({ ...draftAuto, patEnabled: draftAuto.patEnabled === false })}
                >
                  {draftAuto.patEnabled !== false ? 'Habilitado' : 'Off'}
                </button>
              </div>
            )}

            {apiUrl && !isAlliance && !waSummary?.excludedAcademy && (
              <div className="pay-wa-box">
                <div className="pay-wa-head">
                  <div>
                    <strong>Recordatorio WhatsApp (−3 días y vencido)</strong>
                    <span className="pay-wa-sub">
                      09:30 hrs · Excluye admins, becados, PAT e inactivos
                      {waSummary?.academyName ? ` · ${waSummary.academyName}` : ''}
                    </span>
                  </div>
                  <span className={`pay-wa-pill ${waSummary?.configured ? 'is-ok' : 'is-wait'}`}>
                    {waSummary?.configured ? 'API conectada' : 'Pendiente chip Meta'}
                  </span>
                </div>

                <div className="pay-row" style={{ padding: 0, border: 'none' }}>
                  <label>Envío automático</label>
                  <button
                    type="button"
                    className={`pay-toggle ${draftAuto.whatsappMonthlyReminder === true ? 'on' : 'off'}`}
                    onClick={() =>
                      setDraftAuto({ ...draftAuto, whatsappMonthlyReminder: draftAuto.whatsappMonthlyReminder !== true })
                    }
                  >
                    {draftAuto.whatsappMonthlyReminder === true ? 'Activo' : 'Off'}
                  </button>
                </div>

                <div className="pay-row" style={{ padding: 0, border: 'none' }}>
                  <label>Excluir inactivos (&gt; días sin pago)</label>
                  <input
                    type="number"
                    min={15}
                    max={180}
                    value={draftAuto.whatsappExcludeInactiveDays ?? INACTIVE_DAYS_THRESHOLD}
                    onChange={(e) =>
                      setDraftAuto({
                        ...draftAuto,
                        whatsappExcludeInactiveDays: Math.min(180, Math.max(15, parseInt(e.target.value, 10) || 60)),
                      })
                    }
                  />
                </div>

                {waSummary && (
                  <>
                    <div className="pay-wa-metrics">
                      <div className="pay-wa-metric ok">
                        <span>Por avisar hoy</span>
                        <strong>{waSummary.candidatesCount}</strong>
                      </div>
                      <div className="pay-wa-metric muted">
                        <span>Enviados en ciclo</span>
                        <strong>{waSummary.alreadySentThisCycle}</strong>
                      </div>
                    </div>

                    <div className="pay-wa-preview">
                      <span>Vista previa del mensaje{waSummary.loginUrl ? ` · ${waSummary.loginUrl}` : ''}</span>
                      <p>{waSummary.samplePreview}</p>
                    </div>

                    {waSummary.candidates && waSummary.candidates.length > 0 && (
                      <div>
                        <button
                          type="button"
                          className="pay-wa-logs-toggle"
                          onClick={() => setShowWaCandidates((v) => !v)}
                        >
                          {showWaCandidates ? 'Ocultar destinatarios de hoy' : `Revisar destinatarios de hoy (${waSummary.candidates.length})`}
                        </button>
                        {showWaCandidates && (
                          <div className="pay-wa-logs">
                            {waSummary.candidates.slice(0, 15).map((c) => (
                              <div key={`${c.studentId}-${c.stage || 'pre3'}`} className="pay-wa-log-row">
                                <strong>{c.studentName}</strong>
                                <span>
                                  {c.planName} · {c.stage === 'overdue' ? 'Vencido' : 'Por vencer'} ({c.dueLabel})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {waSummary.candidatesCount > 0 && waSummary.configured && (
                      <button
                        type="button"
                        className="pay-mp-btn"
                        disabled={waRunBusy}
                        onClick={handleRunWaRemindersNow}
                        style={{ width: '100%' }}
                      >
                        {waRunBusy
                          ? 'Enviando recordatorios…'
                          : `Enviar avisos de hoy (${waSummary.candidatesCount})`}
                      </button>
                    )}

                    <div className="pay-wa-test-row">
                      <input
                        type="tel"
                        placeholder="Tu WhatsApp de prueba (+56 9 ...)"
                        value={waTestPhone}
                        onChange={(e) => setWaTestPhone(e.target.value)}
                      />
                      <button
                        type="button"
                        className="pay-mp-btn-ghost"
                        disabled={waTestBusy || !waTestPhone.trim()}
                        onClick={handleSendWaTest}
                      >
                        {waTestBusy ? 'Enviando…' : 'Probar'}
                      </button>
                    </div>
                    {waTestMsg && <div className="pay-mp-msg">{waTestMsg}</div>}

                    {waSummary.logs.length > 0 && (
                      <div>
                        <button
                          type="button"
                          className="pay-wa-logs-toggle"
                          onClick={() => setShowWaLogs((v) => !v)}
                        >
                          {showWaLogs ? 'Ocultar historial' : `Ver últimos envíos (${waSummary.logs.length})`}
                        </button>
                        {showWaLogs && (
                          <div className="pay-wa-logs">
                            {waSummary.logs.slice(0, 8).map((l) => (
                              <div key={l.id} className="pay-wa-log-row">
                                <strong>{l.student_name || l.phone}</strong>
                                <span>
                                  {formatShortDateCL(l.sent_at)} · {l.status === 'sent' ? 'Enviado' : l.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <button type="button" className="pay-save" onClick={save}>Guardar configuración</button>
            {hint ? <div className="pay-hint">{hint}</div> : null}
          </div>
        )}

        {tab === 'suscripciones' && canUseSubscriptions && (
          <div className="pay-body">
            <div className="pay-stats pay-stats-3 pay-stats-inline">
              <div className="pay-stat ok">
                <span>Activas (PAT)</span>
                <strong>{activeSubs.length}</strong>
              </div>
              <div className="pay-stat note">
                <span>Pendientes de activar</span>
                <strong>{pendingSubs.length}</strong>
              </div>
              <div className="pay-stat muted">
                <span>Pausadas / Canceladas</span>
                <strong>{stoppedSubs.length}</strong>
              </div>
            </div>

            {mpStatus && !mpStatus.connected && (
              <div className="pay-sub-alert">
                <div>
                  <strong>Conecta Mercado Pago para activar suscripciones</strong>
                  <span>Las suscripciones mensuales se cobran directo en la cuenta Mercado Pago de la escuela.</span>
                </div>
                <button type="button" className="pay-mp-btn" onClick={() => setTab('planes')}>
                  Ir a conectar Mercado Pago
                </button>
              </div>
            )}

            <div className="pay-sub-creator">
              <div className="pay-sub-creator-head">
                <div>
                  <div className="pay-pat-kicker">Cobro recurrente mensual · Mercado Pago</div>
                  <h3>Generar enlace de suscripción para un alumno</h3>
                </div>
                <MpLogo height={24} />
              </div>

              <div className="pay-sub-form">
                <label className="pay-sub-field">
                  <span>Alumno</span>
                  <select
                    className="pay-select"
                    value={subStudentId}
                    onChange={(e) => handleSelectSubStudent(e.target.value)}
                  >
                    <option value="">Selecciona un alumno…</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} · {planLabel(st.plan)} ({formatCLP(st.monthlyFee || 0)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="pay-sub-field">
                  <span>Plan</span>
                  <input
                    type="text"
                    className="pay-input"
                    value={subPlanLabel}
                    onChange={(e) => setSubPlanLabel(e.target.value)}
                    placeholder="Plan Mensual Full"
                  />
                </label>

                <label className="pay-sub-field pay-sub-field-sm">
                  <span>Monto base (CLP)</span>
                  <input
                    type="number"
                    step={1000}
                    min={1000}
                    className="pay-input"
                    value={subAmount}
                    onChange={(e) => setSubAmount(parseInt(e.target.value, 10) || 0)}
                  />
                </label>

                <button
                  type="button"
                  className="pay-save pay-sub-submit"
                  disabled={!subStudentId || subBusyId === 'create' || (mpStatus ? !mpStatus.connected : false)}
                  onClick={handleCreateSubscription}
                >
                  {subBusyId === 'create' ? 'Creando…' : 'Crear suscripción'}
                </button>
              </div>

              <p className="pay-sub-footnote">
                {mpPassFee
                  ? 'Se aplica recargo automático de comisión Mercado Pago al monto cobrado mensualmente.'
                  : 'Se cobra el monto base exacto cada mes desde la fecha de activación del alumno.'}
              </p>

              {subError && <div className="pay-sub-feedback is-error">{subError}</div>}
              {subNotice && <div className="pay-sub-feedback is-ok">{subNotice}</div>}

              {createdSubLink && (
                <div className="pay-sub-linkbox">
                  <div className="pay-sub-linkbox-info">
                    <strong>Enlace listo para {createdSubLink.studentName}</strong>
                    <span>
                      {createdSubLink.planLabel} · {formatCLP(createdSubLink.chargeAmount)} / mes
                    </span>
                    <code>{createdSubLink.initPoint}</code>
                  </div>
                  <div className="pay-sub-linkbox-actions">
                    <button
                      type="button"
                      className="pay-sub-btn"
                      onClick={() => {
                        navigator.clipboard?.writeText(createdSubLink.initPoint);
                        setSubNotice('Enlace de suscripción copiado al portapapeles.');
                      }}
                    >
                      Copiar link
                    </button>
                    <button
                      type="button"
                      className="pay-sub-btn is-wa"
                      onClick={() =>
                        openWaSubscription(
                          createdSubLink.studentName,
                          createdSubLink.phone,
                          createdSubLink.planLabel,
                          createdSubLink.chargeAmount,
                          createdSubLink.initPoint
                        )
                      }
                    >
                      Enviar por WhatsApp
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pay-sub-table-head">
              <strong>Historial de suscripciones ({subscriptions.length})</strong>
              <button
                type="button"
                className="pay-sub-btn"
                disabled={subsLoading}
                onClick={loadSubscriptions}
              >
                {subsLoading ? 'Actualizando…' : 'Refrescar lista'}
              </button>
            </div>

            {subscriptions.length === 0 ? (
              <div className="pay-sub-empty">
                Aún no hay suscripciones creadas. Selecciona un alumno arriba o permite que la active desde su portal.
              </div>
            ) : (
              <table className="pay-table">
                <thead>
                  <tr>
                    <th>Alumno</th>
                    <th>Plan</th>
                    <th>Cobro mensual</th>
                    <th>Estado</th>
                    <th>Últ. cobro / Próx.</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((sub) => {
                    const st = students.find((x) => String(x.id) === String(sub.student_id));
                    const stName = st?.name || sub.payer_email || sub.student_id;
                    const pillClass =
                      sub.status === 'authorized'
                        ? 'ok'
                        : sub.status === 'pending'
                          ? 'note'
                          : sub.status === 'paused'
                            ? 'muted'
                            : 'bad';
                    const statusLabel =
                      sub.status === 'authorized'
                        ? 'Activa'
                        : sub.status === 'pending'
                          ? 'Pendiente'
                          : sub.status === 'paused'
                            ? 'Pausada'
                            : 'Cancelada';
                    const rowBusy = subBusyId?.endsWith(`:${sub.mp_preapproval_id}`);
                    return (
                      <tr key={sub.id}>
                        <td>
                          <div>{stName}</div>
                          {sub.payer_email && <div className="pay-sub-email">{sub.payer_email}</div>}
                        </td>
                        <td>{sub.plan_label}</td>
                        <td>
                          <div>{formatCLP(sub.charge_amount)}</div>
                          {sub.surcharge_applied && sub.charge_amount !== sub.base_amount && (
                            <div className="pay-sub-email">Base {formatCLP(sub.base_amount)}</div>
                          )}
                        </td>
                        <td>
                          <span className={`pay-pill ${pillClass}`}>{statusLabel}</span>
                        </td>
                        <td>
                          <div className="pay-sub-dates">
                            <span>Últ: {sub.last_payment_date ? formatShortDateCL(sub.last_payment_date) : '—'}</span>
                            <span>Próx: {formatShortDateCL(sub.next_payment_date)}</span>
                          </div>
                        </td>
                        <td>
                          <div className="pay-sub-actions">
                            <button
                              type="button"
                              className="pay-sub-btn"
                              disabled={Boolean(rowBusy)}
                              onClick={() => handleSyncSubscription(sub.mp_preapproval_id)}
                            >
                              {rowBusy && subBusyId?.startsWith('sync:') ? '…' : 'Sincronizar'}
                            </button>
                            {sub.status === 'pending' && sub.init_point && (
                              <>
                                <button
                                  type="button"
                                  className="pay-sub-btn"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(sub.init_point || '');
                                    setSubNotice(`Link de ${stName} copiado.`);
                                  }}
                                >
                                  Copiar
                                </button>
                                <button
                                  type="button"
                                  className="pay-sub-btn is-wa"
                                  onClick={() =>
                                    openWaSubscription(stName, st?.phone, sub.plan_label, sub.charge_amount, sub.init_point || '')
                                  }
                                >
                                  WhatsApp
                                </button>
                              </>
                            )}
                            {sub.status === 'authorized' && (
                              <button
                                type="button"
                                className="pay-sub-btn"
                                disabled={Boolean(rowBusy)}
                                onClick={() => handleUpdateSubscription(sub.mp_preapproval_id, 'pause', stName)}
                              >
                                Pausar
                              </button>
                            )}
                            {sub.status === 'paused' && (
                              <button
                                type="button"
                                className="pay-sub-btn is-ok"
                                disabled={Boolean(rowBusy)}
                                onClick={() => handleUpdateSubscription(sub.mp_preapproval_id, 'resume', stName)}
                              >
                                Reactivar
                              </button>
                            )}
                            {(sub.status === 'authorized' || sub.status === 'paused' || sub.status === 'pending') && (
                              <button
                                type="button"
                                className="pay-sub-btn is-danger"
                                disabled={Boolean(rowBusy)}
                                onClick={() => handleUpdateSubscription(sub.mp_preapproval_id, 'cancel', stName)}
                              >
                                Cancelar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'cobros' && (
          <div>
            <div className="pay-stats pay-stats-3" style={scheduled.length > 0 ? { gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' } : undefined}>
              <div className="pay-stat ok">
                <span>Al día</span>
                <strong>{paid.length}</strong>
              </div>
              {scheduled.length > 0 && (
                <div className="pay-stat">
                  <span>Programados</span>
                  <strong style={{ color: '#0369a1' }}>{scheduled.length}</strong>
                </div>
              )}
              <div className="pay-stat bad">
                <span>Pendientes</span>
                <strong>{pending.length}</strong>
              </div>
              <div className="pay-stat muted">
                <span>Inactivos ({inactiveThreshold}+ d)</span>
                <strong>{inactive.length}</strong>
              </div>
            </div>
            <table className="pay-table">
              <thead>
                <tr>
                  <th>Alumno</th>
                  <th>Plan</th>
                  <th>Vence</th>
                  <th>Monto</th>
                  <th>Estado</th>
                  <th>Pago</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const billing = getStudentBillingStatus(s, inactiveThreshold);
                  const studentSub = canUseSubscriptions ? latestSubByStudent.get(String(s.id)) : undefined;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div>{s.name}</div>
                        {studentSub && (studentSub.status === 'authorized' || studentSub.status === 'pending') && (
                          <span className={`pay-sub-mini ${studentSub.status === 'authorized' ? 'is-ok' : 'is-pending'}`}>
                            {studentSub.status === 'authorized' ? 'PAT activo' : 'PAT pendiente'}
                          </span>
                        )}
                      </td>
                      <td>
                        <div>{planLabel(s.plan)}</div>
                        {(() => {
                          const pLbl = s.ficha?.activePromo?.title
                            || s.ficha?.pendingPromo?.title
                            || s.ficha?.appliedPromo?.categoryLabel
                            || (String(s.ficha?.crossheroPlan || '').toLowerCase().includes('promo') ? s.ficha?.crossheroPlan : '');
                          if (!pLbl) return null;
                          return <span className="pay-sub-mini is-ok">{pLbl}</span>;
                        })()}
                      </td>
                      <td>
                        {(() => {
                          const bStart = getBillingStartDateIso(s);
                          if (s.ficha?.validUntil) return formatShortDateCL(String(s.ficha.validUntil));
                          if (bStart && !s.isPaid) return `Desde ${formatShortDateCL(bStart)}`;
                          return dueLabel(draftAuto.reminderDay, draftAuto.patCycleMode);
                        })()}
                      </td>
                      <td>{formatCLP(s.monthlyFee || 0)}</td>
                      <td>
                        <span
                          className={`pay-pill ${
                            billing.state === 'PAID'
                              ? 'ok'
                              : billing.state === 'SCHEDULED'
                                ? 'note'
                                : billing.state === 'INACTIVE'
                                  ? 'muted'
                                  : 'bad'
                          }`}
                        >
                          {billing.state === 'PAID'
                            ? 'Al día'
                            : billing.state === 'SCHEDULED' && billing.billingStartDate
                              ? `Cobro ${formatShortDateCL(billing.billingStartDate)}`
                              : billing.state === 'INACTIVE'
                                ? `Inactivo${billing.daysWithoutPayment ? ` · ${billing.daysWithoutPayment}d` : ''}`
                                : 'Pendiente'}
                        </span>
                      </td>
                      <td>
                        {s.isPaid ? (
                          <span className={`pay-pill ${identified(s) === 'Manual' ? 'note' : 'ok'}`}>
                            {identified(s)}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="pay-ghost"
                            onClick={() => {
                              onRegisterPayment(s.id);
                            }}
                          >
                            Anotar pago
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
