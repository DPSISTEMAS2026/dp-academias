import { useState } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { PlanFees, Student } from '../../types';
import {
  ALLIANCE_PLANS,
  ALLIANCE_PLAN_MAP,
  buildDefaultSubscription,
  computeNextChargeDate,
  formatShortDateES,
  getAlliancePlanPrice,
  loadSavedAllianceRules,
  loadSavedAllianceSubs,
  saveAllianceSubs,
  statusMeta,
  type AllianceSegment,
} from './alliancePlans';
import './AllianceAutoPayPanel.css';

type Props = {
  student: Student;
  fees: PlanFees;
  formatCLP: (n: number) => string;
  onClose: () => void;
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

export default function AllianceStudentBillingModal({
  student,
  fees,
  formatCLP,
  onClose,
  onSyncStudentBilling,
}: Props) {
  const rules = loadSavedAllianceRules();
  const [subsMap, setSubsMap] = useState(() => loadSavedAllianceSubs());
  const sub = subsMap[student.id] || buildDefaultSubscription(student, rules, fees);
  const currentPlan = ALLIANCE_PLAN_MAP[sub.planKey] || ALLIANCE_PLANS[0];

  const [step, setStep] = useState<'overview' | 'plans' | 'enroll'>('overview');
  const [segment, setSegment] = useState<AllianceSegment>(sub.segment);
  const [selectedPlanKey, setSelectedPlanKey] = useState<string>(sub.planKey);
  const [cardBrand, setCardBrand] = useState<'Visa' | 'Mastercard' | 'Amex' | 'Débito'>(sub.cardBrand || 'Visa');
  const [cardLast4, setCardLast4] = useState(sub.cardLast4 || '4821');
  const [cardExp, setCardExp] = useState(sub.cardExp || '09/28');
  const [acceptedMandate, setAcceptedMandate] = useState(true);
  const [savedMsg, setSavedMsg] = useState('');

  const selectedPlan = ALLIANCE_PLAN_MAP[selectedPlanKey] || currentPlan;
  const selectedPrice = getAlliancePlanPrice(selectedPlan.key, fees);
  const st = statusMeta(sub.status);
  const pct = sub.cyclesTotal ? Math.min(100, Math.round((sub.cyclesCompleted / sub.cyclesTotal) * 100)) : 100;

  const handleActivate = () => {
    if (!acceptedMandate) return;
    const cleanLast4 = cardLast4.replace(/\D/g, '').slice(-4).padStart(4, '4');
    const today = new Date().toISOString().slice(0, 10);
    const nextMap = {
      ...subsMap,
      [student.id]: {
        ...sub,
        planKey: selectedPlan.key,
        segment: selectedPlan.segment,
        amountClp: selectedPrice,
        status: 'active' as const,
        cyclesTotal: selectedPlan.cyclesTotal,
        cyclesCompleted: Math.max(1, sub.cyclesCompleted),
        billingDay: rules.billingDay,
        nextChargeDate: computeNextChargeDate(rules.billingDay, 1),
        retryCount: 0,
        cardBrand,
        cardLast4: cleanLast4,
        cardExp: cardExp || '09/28',
        lastError: null,
        updatedAt: new Date().toISOString(),
      },
    };
    saveAllianceSubs(nextMap);
    setSubsMap(nextMap);
    onSyncStudentBilling?.(student.id, {
      plan: selectedPlan.key,
      monthlyFee: selectedPrice,
      isPaid: true,
      lastPaymentDate: today,
      lastPaymentMonth: today.slice(0, 7),
      paymentMethod: `Débito Automático Klap (${cardBrand} •••• ${cleanLast4})`,
    });
    setSavedMsg(`¡Listo! Tu ${selectedPlan.shortLabel} quedó activo con ${cardBrand} •••• ${cleanLast4}.`);
    setStep('overview');
  };

  return (
    <div className="ap-modal-backdrop" onClick={onClose}>
      <div className="ap-modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div className="ap-modal-head">
          <div>
            <div className="ap-kicker">Alliance Providencia · Mi Membresía</div>
            <h3>
              {step === 'overview'
                ? 'Pago Automático y Plan'
                : step === 'plans'
                  ? 'Elige tu Plan 2026'
                  : 'Inscribir Tarjeta (Klap)'}
            </h3>
          </div>
          <button type="button" className="ap-modal-close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {savedMsg && (
          <div
            style={{
              padding: '0.7rem 0.9rem',
              borderRadius: 12,
              background: 'rgba(22, 163, 74, 0.16)',
              border: '1px solid rgba(22, 163, 74, 0.35)',
              color: '#86efac',
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
            }}
          >
            <CheckCircle2 size={15} /> {savedMsg}
          </div>
        )}

        {step === 'overview' && (
          <>
            <div className="ap-card-visual">
              <div className="ap-card-visual-top">
                <span>{currentPlan.familyLabel}</span>
                <span className={`ap-pill ${st.tone}`}>{st.label}</span>
              </div>
              <div>
                <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#fff' }}>{currentPlan.label}</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#e2c27c', marginTop: '0.2rem' }}>
                  {formatCLP(sub.amountClp)}{' '}
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#a19e97' }}>{currentPlan.unitLabel}</span>
                </div>
              </div>

              {sub.cyclesTotal && (
                <div className="ap-cycle-wrap">
                  <div className="ap-cycle-label" style={{ color: '#d4d0c7' }}>
                    <span>Progreso de permanencia</span>
                    <span>Cuota {sub.cyclesCompleted} de {sub.cyclesTotal}</span>
                  </div>
                  <div className="ap-cycle-bar" style={{ background: 'rgba(255,255,255,0.12)' }}>
                    <div className="ap-cycle-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}

              <div className="ap-card-visual-foot">
                <span>
                  {sub.cardLast4 ? `${sub.cardBrand} •••• ${sub.cardLast4} (vence ${sub.cardExp})` : 'Sin tarjeta enrolada'}
                </span>
                <span>Próx. cargo: {formatShortDateES(sub.nextChargeDate)}</span>
              </div>
            </div>

            <div className="ap-modal-notice">
              Todos los planes de <strong>Alliance Providencia</strong> incluyen acceso a clases todos los días con metodología oficial Alliance. Los cobros recurrentes se procesan con valor final sin recargos adicionales vía <strong>Klap</strong>.
            </div>

            <div className="ap-modal-actions">
              <button type="button" className="ap-btn dark" onClick={() => setStep('plans')}>
                <Sparkles size={14} /> Cambiar Plan 2026
              </button>
              <button type="button" className="ap-btn primary" onClick={() => setStep('enroll')}>
                <CreditCard size={14} /> {sub.cardLast4 ? 'Actualizar Tarjeta' : 'Activar Débito Automático'}
              </button>
            </div>
          </>
        )}

        {step === 'plans' && (
          <>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                className={`ap-btn ${segment === 'adults' ? 'primary' : 'dark'}`}
                onClick={() => setSegment('adults')}
              >
                Adultos
              </button>
              <button
                type="button"
                className={`ap-btn ${segment === 'kids' ? 'primary' : 'dark'}`}
                onClick={() => setSegment('kids')}
              >
                Kids & Juveniles
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '46vh', overflowY: 'auto' }}>
              {ALLIANCE_PLANS.filter((p) => p.segment === segment && (p.family === 'auto_debit' || p.family === 'monthly' || p.family === 'one_time')).map((p) => {
                const price = getAlliancePlanPrice(p.key, fees);
                const active = selectedPlanKey === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setSelectedPlanKey(p.key)}
                    style={{
                      textAlign: 'left',
                      padding: '0.85rem 1rem',
                      borderRadius: 14,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      border: active ? '1.5px solid #c9a14e' : '1px solid rgba(255,255,255,0.12)',
                      background: active ? 'rgba(201, 161, 78, 0.14)' : '#17181f',
                      color: '#f3f1ec',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.8rem',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span>{p.shortLabel}</span>
                        {p.recommended && (
                          <span style={{ fontSize: '0.6rem', background: '#c9a14e', color: '#0b0b0b', padding: '0.12rem 0.45rem', borderRadius: 99, fontWeight: 900 }}>
                            RECOMENDADO
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#a19e97', marginTop: '0.15rem' }}>{p.subtitle}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#e2c27c' }}>{formatCLP(price)}</div>
                      <div style={{ fontSize: '0.68rem', color: '#a19e97' }}>{p.unitLabel}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="ap-modal-actions">
              <button type="button" className="ap-btn dark" onClick={() => setStep('overview')}>
                Volver
              </button>
              <button type="button" className="ap-btn primary" onClick={() => setStep('enroll')}>
                Continuar con {selectedPlan.shortLabel}
              </button>
            </div>
          </>
        )}

        {step === 'enroll' && (
          <>
            <div className="ap-card-visual">
              <div className="ap-card-visual-top">
                <span>KLAP CHECKOUT · VISTA PREVIA</span>
                <span>{cardBrand}</span>
              </div>
              <div className="ap-card-visual-num">
                •••• •••• •••• {cardLast4.replace(/\D/g, '').slice(-4).padStart(4, '4')}
              </div>
              <div className="ap-card-visual-foot">
                <span>{selectedPlan.shortLabel}</span>
                <span>{formatCLP(selectedPrice)} {selectedPlan.unitLabel}</span>
              </div>
            </div>

            <div className="ap-modal-row">
              <div className="ap-modal-field">
                <label>Tipo / Marca (simulación)</label>
                <select value={cardBrand} onChange={(e) => setCardBrand(e.target.value as typeof cardBrand)}>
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
                  value={cardLast4}
                  onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              </div>
            </div>

            <div className="ap-modal-field">
              <label>Vencimiento (MM/AA)</label>
              <input type="text" maxLength={5} value={cardExp} onChange={(e) => setCardExp(e.target.value.slice(0, 5))} />
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.75rem', color: '#d4d0c7', cursor: 'pointer', lineHeight: 1.4 }}>
              <input
                type="checkbox"
                checked={acceptedMandate}
                onChange={(e) => setAcceptedMandate(e.target.checked)}
                style={{ marginTop: '0.15rem', accentColor: '#c9a14e' }}
              />
              <span>
                Autorizo el cargo automático mensual de <strong>{formatCLP(selectedPrice)}</strong> cada día <strong>{rules.billingDay}</strong> para mi plan <strong>{selectedPlan.label}</strong> en Alliance Providencia.
              </span>
            </label>

            <div className="ap-modal-notice">
              <strong>En Fase 2 (Klap conectado):</strong> esta pantalla redirigirá al checkout encriptado PCI-DSS de Klap. Nunca ingreses una tarjeta real aquí mientras esté en modo vista previa.
            </div>

            <div className="ap-modal-actions">
              <button type="button" className="ap-btn dark" onClick={() => setStep('overview')}>
                Volver
              </button>
              <button type="button" className="ap-btn primary" disabled={!acceptedMandate} onClick={handleActivate}>
                <ShieldCheck size={15} /> Autorizar Débito Automático
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
