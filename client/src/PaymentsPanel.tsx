import { useEffect, useState } from 'react';
import type { AutomationConfig, PlanFees, Student } from './types';
import { DEMO_PLANS, RANAS_PLANS, planLabel } from './data/plans';
import {
  INACTIVE_DAYS_THRESHOLD,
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
}: Props) {
  const slugLower = String(academySlug || '').toLowerCase();
  const isRanas = slugLower === 'ranasjiujitsu';
  const isRanasChiguayante = slugLower === 'ranaschiguayante';
  const isKodomo = slugLower.includes('kodomo');
  const [draftFees, setDraftFees] = useState<PlanFees>(fees);
  const [draftAuto, setDraftAuto] = useState<AutomationConfig>({
    reminderEnabled: true,
    mercadoPago: true,
    transfer: true,
    patEnabled: isKodomo,
    patCycleMode: isKodomo ? '30_days_from_first_payment' : 'fixed_day',
    whatsappMonthlyReminder: true,
    whatsappExcludeInactiveDays: INACTIVE_DAYS_THRESHOLD,
    ...automation,
  });
  const [hint, setHint] = useState('');
  const [tab, setTab] = useState<'planes' | 'cobros'>('cobros');
  const [mpStatus, setMpStatus] = useState<MpStatus | null>(null);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpMsg, setMpMsg] = useState('');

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
            {tab === 'planes' ? 'Planes y mensualidades' : 'Control de pagos'}
          </h2>
        </div>
        <PanelTabs
          name="finanzas"
          value={tab}
          onChange={(id) => setTab(id as typeof tab)}
          items={[
            { id: 'cobros', label: 'Cobros' },
            { id: 'planes', label: 'Planes' },
          ]}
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
            <button type="button" className="pay-save" onClick={save}>Guardar configuración</button>
            {hint ? <div className="pay-hint">{hint}</div> : null}
          </div>
        )}

        {tab === 'cobros' && (
          <div>
            <div className="pay-stats pay-stats-3">
              <div className="pay-stat ok">
                <span>Al día</span>
                <strong>{paid.length}</strong>
              </div>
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
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{planLabel(s.plan)}</td>
                      <td>{dueLabel(draftAuto.reminderDay, draftAuto.patCycleMode)}</td>
                      <td>{formatCLP(s.monthlyFee || 0)}</td>
                      <td>
                        <span
                          className={`pay-pill ${
                            billing.state === 'PAID'
                              ? 'ok'
                              : billing.state === 'INACTIVE'
                                ? 'muted'
                                : 'bad'
                          }`}
                        >
                          {billing.state === 'PAID'
                            ? 'Al día'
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
