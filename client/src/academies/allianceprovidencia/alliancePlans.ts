import type { PlanFees, Student } from '../../types';

export type AllianceSegment = 'adults' | 'kids';
export type AllianceBillingFamily = 'auto_debit' | 'monthly' | 'one_time' | 'pass';
export type AllianceSubscriptionStatus =
  | 'active'
  | 'pending_enrollment'
  | 'past_due'
  | 'paused'
  | 'completed'
  | 'cancelled';

export interface AlliancePlanDef {
  key: string;
  segment: AllianceSegment;
  family: AllianceBillingFamily;
  familyLabel: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  defaultPrice: number;
  unitLabel: string;
  totalReference?: number;
  monthlyEquivalent?: number;
  cyclesTotal: number | null;
  validityDays: number;
  isAutoDebit: boolean;
  recommended?: boolean;
}

export interface AllianceSubscription {
  studentId: string;
  planKey: string;
  segment: AllianceSegment;
  amountClp: number;
  status: AllianceSubscriptionStatus;
  cyclesTotal: number | null;
  cyclesCompleted: number;
  billingDay: number;
  nextChargeDate: string;
  retryCount: number;
  cardBrand: 'Visa' | 'Mastercard' | 'Amex' | 'Débito' | null;
  cardLast4: string | null;
  cardExp: string | null;
  lastError: string | null;
  provider: 'klap';
  updatedAt: string;
}

export interface AllianceAutoPayRules {
  billingDay: number;
  maxRetries: number;
  retryIntervalHours: number;
  preChargeNoticeDays: number;
  autoRenewCommitment: boolean;
  blockBookingAfterDays: number;
  whatsappNoticeEnabled: boolean;
  emailNoticeEnabled: boolean;
}

export const DEFAULT_ALLIANCE_RULES: AllianceAutoPayRules = {
  billingDay: 5,
  maxRetries: 3,
  retryIntervalHours: 48,
  preChargeNoticeDays: 3,
  autoRenewCommitment: true,
  blockBookingAfterDays: 7,
  whatsappNoticeEnabled: true,
  emailNoticeEnabled: true,
};

export const ALLIANCE_PLANS: AlliancePlanDef[] = [
  // ── ADULTOS ──
  {
    key: 'alliance_adult_auto_annual',
    segment: 'adults',
    family: 'auto_debit',
    familyLabel: 'Débito Automático',
    label: 'Anual Débito Automático · Adultos',
    shortLabel: 'Débito Anual · Adultos',
    subtitle: '12 cargos mensuales automáticos · Acceso todos los días',
    defaultPrice: 70000,
    unitLabel: '/mes',
    totalReference: 840000,
    cyclesTotal: 12,
    validityDays: 30,
    isAutoDebit: true,
    recommended: true,
  },
  {
    key: 'alliance_adult_auto_semiannual',
    segment: 'adults',
    family: 'auto_debit',
    familyLabel: 'Débito Automático',
    label: 'Semestral Débito Automático · Adultos',
    shortLabel: 'Débito Semestral · Adultos',
    subtitle: '6 cargos mensuales automáticos · Acceso todos los días',
    defaultPrice: 72500,
    unitLabel: '/mes',
    totalReference: 435000,
    cyclesTotal: 6,
    validityDays: 30,
    isAutoDebit: true,
  },
  {
    key: 'alliance_adult_monthly',
    segment: 'adults',
    family: 'monthly',
    familyLabel: 'Sin Permanencia',
    label: 'Mensual Sin Permanencia · Adultos',
    shortLabel: 'Mensual · Adultos',
    subtitle: 'Pago mes a mes · Sin compromiso de permanencia',
    defaultPrice: 75000,
    unitLabel: '/mes',
    cyclesTotal: null,
    validityDays: 30,
    isAutoDebit: false,
  },
  {
    key: 'alliance_adult_upfront_annual',
    segment: 'adults',
    family: 'one_time',
    familyLabel: 'Pago Único',
    label: 'Anual Pago Único · Adultos',
    shortLabel: 'Pago Único Anual · Adultos',
    subtitle: '12 meses pagados por adelantado',
    defaultPrice: 810000,
    unitLabel: 'único',
    monthlyEquivalent: 67500,
    cyclesTotal: 1,
    validityDays: 365,
    isAutoDebit: false,
  },
  {
    key: 'alliance_adult_upfront_semiannual',
    segment: 'adults',
    family: 'one_time',
    familyLabel: 'Pago Único',
    label: 'Semestral Pago Único · Adultos',
    shortLabel: 'Pago Único Semestral · Adultos',
    subtitle: '6 meses pagados por adelantado',
    defaultPrice: 426000,
    unitLabel: 'único',
    monthlyEquivalent: 71000,
    cyclesTotal: 1,
    validityDays: 180,
    isAutoDebit: false,
  },
  {
    key: 'alliance_adult_upfront_quarterly',
    segment: 'adults',
    family: 'one_time',
    familyLabel: 'Pago Único',
    label: 'Trimestral Pago Único · Adultos',
    shortLabel: 'Pago Único Trimestral · Adultos',
    subtitle: '3 meses pagados por adelantado',
    defaultPrice: 216000,
    unitLabel: 'único',
    monthlyEquivalent: 72000,
    cyclesTotal: 1,
    validityDays: 90,
    isAutoDebit: false,
  },
  {
    key: 'alliance_adult_pass_biweekly',
    segment: 'adults',
    family: 'pass',
    familyLabel: 'Pases',
    label: 'Pase Bi-semanal · Adultos',
    shortLabel: 'Pase 2 semanas · Adultos',
    subtitle: 'Dos semanas continuas de entrenamiento',
    defaultPrice: 37500,
    unitLabel: 'pase',
    cyclesTotal: 1,
    validityDays: 14,
    isAutoDebit: false,
  },
  {
    key: 'alliance_adult_pass_weekly',
    segment: 'adults',
    family: 'pass',
    familyLabel: 'Pases',
    label: 'Pase Semanal · Adultos',
    shortLabel: 'Pase 1 semana · Adultos',
    subtitle: 'Una semana de entrenamiento ilimitado',
    defaultPrice: 18750,
    unitLabel: 'pase',
    cyclesTotal: 1,
    validityDays: 7,
    isAutoDebit: false,
  },
  {
    key: 'alliance_adult_pass_daily',
    segment: 'adults',
    family: 'pass',
    familyLabel: 'Pases',
    label: 'Clase Diaria · Adultos',
    shortLabel: 'Clase Diaria · Adultos',
    subtitle: 'Acceso a una clase (drop-in)',
    defaultPrice: 10000,
    unitLabel: 'clase',
    cyclesTotal: 1,
    validityDays: 1,
    isAutoDebit: false,
  },

  // ── KIDS & JUVENILES ──
  {
    key: 'alliance_kids_auto_annual',
    segment: 'kids',
    family: 'auto_debit',
    familyLabel: 'Débito Automático',
    label: 'Anual Débito Automático · Kids & Juveniles',
    shortLabel: 'Débito Anual · Kids/Juv',
    subtitle: '12 cargos mensuales automáticos · Programa Kids & Juveniles',
    defaultPrice: 63000,
    unitLabel: '/mes',
    totalReference: 756000,
    cyclesTotal: 12,
    validityDays: 30,
    isAutoDebit: true,
    recommended: true,
  },
  {
    key: 'alliance_kids_auto_semiannual',
    segment: 'kids',
    family: 'auto_debit',
    familyLabel: 'Débito Automático',
    label: 'Semestral Débito Automático · Kids & Juveniles',
    shortLabel: 'Débito Semestral · Kids/Juv',
    subtitle: '6 cargos mensuales automáticos · Programa Kids & Juveniles',
    defaultPrice: 65250,
    unitLabel: '/mes',
    totalReference: 391500,
    cyclesTotal: 6,
    validityDays: 30,
    isAutoDebit: true,
  },
  {
    key: 'alliance_kids_monthly',
    segment: 'kids',
    family: 'monthly',
    familyLabel: 'Sin Permanencia',
    label: 'Mensual Sin Permanencia · Kids & Juveniles',
    shortLabel: 'Mensual · Kids/Juv',
    subtitle: 'Pago mes a mes · Sin permanencia',
    defaultPrice: 67500,
    unitLabel: '/mes',
    cyclesTotal: null,
    validityDays: 30,
    isAutoDebit: false,
  },
  {
    key: 'alliance_kids_upfront_annual',
    segment: 'kids',
    family: 'one_time',
    familyLabel: 'Pago Único',
    label: 'Anual Pago Único · Kids & Juveniles',
    shortLabel: 'Pago Único Anual · Kids/Juv',
    subtitle: '12 meses pagados por adelantado',
    defaultPrice: 729000,
    unitLabel: 'único',
    monthlyEquivalent: 60750,
    cyclesTotal: 1,
    validityDays: 365,
    isAutoDebit: false,
  },
  {
    key: 'alliance_kids_upfront_semiannual',
    segment: 'kids',
    family: 'one_time',
    familyLabel: 'Pago Único',
    label: 'Semestral Pago Único · Kids & Juveniles',
    shortLabel: 'Pago Único Semestral · Kids/Juv',
    subtitle: '6 meses pagados por adelantado',
    defaultPrice: 383000,
    unitLabel: 'único',
    monthlyEquivalent: 63833,
    cyclesTotal: 1,
    validityDays: 180,
    isAutoDebit: false,
  },
  {
    key: 'alliance_kids_upfront_quarterly',
    segment: 'kids',
    family: 'one_time',
    familyLabel: 'Pago Único',
    label: 'Trimestral Pago Único · Kids & Juveniles',
    shortLabel: 'Pago Único Trimestral · Kids/Juv',
    subtitle: '3 meses pagados por adelantado',
    defaultPrice: 194400,
    unitLabel: 'único',
    monthlyEquivalent: 64800,
    cyclesTotal: 1,
    validityDays: 90,
    isAutoDebit: false,
  },
  {
    key: 'alliance_kids_pass_biweekly',
    segment: 'kids',
    family: 'pass',
    familyLabel: 'Pases',
    label: 'Pase Bi-semanal · Kids & Juveniles',
    shortLabel: 'Pase 2 semanas · Kids/Juv',
    subtitle: 'Dos semanas continuas de entrenamiento',
    defaultPrice: 33750,
    unitLabel: 'pase',
    cyclesTotal: 1,
    validityDays: 14,
    isAutoDebit: false,
  },
  {
    key: 'alliance_kids_pass_weekly',
    segment: 'kids',
    family: 'pass',
    familyLabel: 'Pases',
    label: 'Pase Semanal · Kids & Juveniles',
    shortLabel: 'Pase 1 semana · Kids/Juv',
    subtitle: 'Una semana de entrenamiento',
    defaultPrice: 16875,
    unitLabel: 'pase',
    cyclesTotal: 1,
    validityDays: 7,
    isAutoDebit: false,
  },
  {
    key: 'alliance_kids_pass_daily',
    segment: 'kids',
    family: 'pass',
    familyLabel: 'Pases',
    label: 'Clase Diaria · Kids & Juveniles',
    shortLabel: 'Clase Diaria · Kids/Juv',
    subtitle: 'Acceso a una clase (drop-in)',
    defaultPrice: 10000,
    unitLabel: 'clase',
    cyclesTotal: 1,
    validityDays: 1,
    isAutoDebit: false,
  },
];

export const ALLIANCE_PLAN_MAP: Record<string, AlliancePlanDef> = Object.fromEntries(
  ALLIANCE_PLANS.map((p) => [p.key, p])
);

export function isAllianceSlug(slug?: string | null): boolean {
  return String(slug || '').toLowerCase() === 'allianceprovidencia';
}

export function alliancePlanByKey(key?: string | null): AlliancePlanDef | null {
  if (!key) return null;
  return ALLIANCE_PLAN_MAP[key] || null;
}

export function alliancePlanLabel(plan?: string | null): string | null {
  const found = alliancePlanByKey(plan);
  return found ? found.shortLabel : null;
}

export function getAlliancePlanPrice(planKey: string, fees?: PlanFees | null): number {
  const plan = ALLIANCE_PLAN_MAP[planKey];
  if (!plan) return 70000;
  const bucket = plan.segment === 'kids' ? fees?.kids : fees?.adults;
  const custom = bucket?.[planKey];
  return typeof custom === 'number' && custom > 0 ? custom : plan.defaultPrice;
}

export function inferSegmentForStudent(student: Student): AllianceSegment {
  const disc = String(student.discipline || '').toLowerCase();
  if (disc.includes('kids') || disc.includes('juvenil')) return 'kids';
  if (student.belt === 'GRAY') return 'kids';
  if (student.birthDate) {
    const year = parseInt(student.birthDate.slice(0, 4), 10);
    if (Number.isFinite(year) && new Date().getFullYear() - year < 18) return 'kids';
  }
  return 'adults';
}

export function inferPlanKeyForStudent(student: Student): string {
  if (student.plan && ALLIANCE_PLAN_MAP[student.plan]) return student.plan;
  const segment = inferSegmentForStudent(student);
  const fee = Number(student.monthlyFee) || 0;
  if (segment === 'kids') {
    if (fee > 0 && fee <= 63500) return 'alliance_kids_auto_annual';
    if (fee > 63500 && fee <= 66000) return 'alliance_kids_auto_semiannual';
    return 'alliance_kids_monthly';
  }
  if (fee > 0 && fee <= 71000) return 'alliance_adult_auto_annual';
  if (fee > 71000 && fee <= 73500) return 'alliance_adult_auto_semiannual';
  return 'alliance_adult_monthly';
}

export function computeNextChargeDate(billingDay = 5, monthsAhead = 1): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthsAhead, Math.min(Math.max(billingDay, 1), 28));
  return target.toISOString().slice(0, 10);
}

export function formatShortDateES(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}

const SUBS_STORAGE_KEY = 'dp_alliance_subs_v1';
const RULES_STORAGE_KEY = 'dp_alliance_rules_v1';

export function loadSavedAllianceRules(): AllianceAutoPayRules {
  if (typeof window === 'undefined') return DEFAULT_ALLIANCE_RULES;
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return DEFAULT_ALLIANCE_RULES;
    return { ...DEFAULT_ALLIANCE_RULES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_ALLIANCE_RULES;
  }
}

export function saveAllianceRules(rules: AllianceAutoPayRules) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    /* ignore */
  }
}

export function loadSavedAllianceSubs(): Record<string, AllianceSubscription> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SUBS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAllianceSubs(map: Record<string, AllianceSubscription>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SUBS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

function hashNum(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export function buildDefaultSubscription(
  student: Student,
  rules: AllianceAutoPayRules = DEFAULT_ALLIANCE_RULES,
  fees?: PlanFees | null
): AllianceSubscription {
  const planKey = inferPlanKeyForStudent(student);
  const plan = ALLIANCE_PLAN_MAP[planKey] || ALLIANCE_PLANS[0];
  const amountClp = Number(student.monthlyFee) || getAlliancePlanPrice(planKey, fees);
  const h = hashNum(`${student.id}:${student.name}`);

  const brands: Array<'Visa' | 'Mastercard' | 'Amex'> = ['Visa', 'Mastercard', 'Visa', 'Mastercard', 'Amex'];
  const last4Pool = ['4821', '9014', '3310', '6720', '7742', '5198', '1004', '8455'];
  const expPool = ['08/28', '11/27', '04/29', '09/28', '02/29'];

  // Deterministic realistic demo states aligned with each student's real payment status
  const isFamilyContreras = String(student.email || '').includes('familia.contreras');
  let status: AllianceSubscriptionStatus = 'active';
  let cardBrand: AllianceSubscription['cardBrand'] = isFamilyContreras ? 'Visa' : brands[h % brands.length];
  let cardLast4: string | null = isFamilyContreras ? '7742' : last4Pool[h % last4Pool.length];
  let cardExp: string | null = isFamilyContreras ? '08/28' : expPool[h % expPool.length];
  let retryCount = 0;
  let lastError: string | null = null;

  if (!student.isPaid && plan.isAutoDebit) {
    status = 'past_due';
    retryCount = 2;
    lastError = 'Fondos insuficientes · Próximo reintento automático en 48h';
  } else if (!plan.isAutoDebit && !student.isPaid) {
    status = 'pending_enrollment';
    cardBrand = null;
    cardLast4 = null;
    cardExp = null;
  } else if (!plan.isAutoDebit && student.name.includes('Tomás')) {
    status = 'pending_enrollment';
    cardBrand = null;
    cardLast4 = null;
    cardExp = null;
  }

  const cyclesCompleted =
    plan.cyclesTotal === 12
      ? Math.min(11, Math.max(1, (h % 7) + 2))
      : plan.cyclesTotal === 6
        ? Math.min(5, Math.max(1, (h % 4) + 1))
        : student.isPaid
          ? 2
          : 0;

  return {
    studentId: student.id,
    planKey: plan.key,
    segment: plan.segment,
    amountClp,
    status,
    cyclesTotal: plan.cyclesTotal,
    cyclesCompleted,
    billingDay: rules.billingDay,
    nextChargeDate: computeNextChargeDate(rules.billingDay, status === 'past_due' ? 0 : 1),
    retryCount,
    cardBrand,
    cardLast4,
    cardExp,
    lastError,
    provider: 'klap',
    updatedAt: new Date().toISOString(),
  };
}

export function statusMeta(status: AllianceSubscriptionStatus): { label: string; tone: 'gold' | 'ok' | 'warn' | 'bad' | 'muted' } {
  switch (status) {
    case 'active':
      return { label: 'Débito Activo', tone: 'ok' };
    case 'pending_enrollment':
      return { label: 'Sin enrolar', tone: 'gold' };
    case 'past_due':
      return { label: 'Reintento pago', tone: 'bad' };
    case 'paused':
      return { label: 'Pausada', tone: 'warn' };
    case 'completed':
      return { label: 'Ciclo cumplido', tone: 'muted' };
    case 'cancelled':
      return { label: 'Cancelada', tone: 'muted' };
  }
}
