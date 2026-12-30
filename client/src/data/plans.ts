import type { Student } from '../types';
import { alliancePlanLabel } from '../academies/allianceprovidencia/alliancePlans';

function isDisciplinePlan(plan?: string | null) {
  return /bjj|mma|ambas|kickboxing|boxeo/i.test(String(plan || ''));
}

export function planWeeklyMax(plan?: string | null) {
  const p = String(plan || '').toLowerCase();
  if (p.includes('online')) return 0;
  if (p.includes('pase diario') || p.includes('clase individual')) return 1;
  if (
    p.startsWith('alliance_') ||
    p.includes('ilimitado') ||
    p.includes('libre') ||
    p.includes('full') ||
    p.includes('clientas antiguas') ||
    isDisciplinePlan(p)
  ) {
    return 99;
  }
  const match = String(plan || '').match(/^(\d+)/);
  return match ? parseInt(match[1], 10) : 2;
}

export function planLabel(plan?: string | null) {
  const p = String(plan || '').trim();
  if (!p) return 'Sin plan';
  const allianceLabel = alliancePlanLabel(p);
  if (allianceLabel) return allianceLabel;
  if (/plan mensual full|boxeo online|boxeo femenino|clientas antiguas|pase diario/i.test(p)) {
    return p;
  }
  if (isDisciplinePlan(p)) {
    const low = p.toLowerCase();
    if ((low.includes('bjj') && low.includes('mma')) || low.includes('ambas')) return 'Plan BJJ + MMA';
    if (low.includes('mma')) return 'Plan MMA';
    if (low.includes('bjj')) return 'Plan BJJ';
    return p;
  }
  if (/full\s*rana/i.test(p)) return 'Full Rana';
  if (/ilimitado|libre/i.test(p)) return 'Plan Libre';
  if (/individual/i.test(p)) return 'Clase Individual';
  const n = planWeeklyMax(p);
  if (n >= 99) return 'Plan Libre';
  return `Plan ${n} clases`;
}

export type BookingAccessResult = {
  allowed: boolean;
  reason?: 'payment_overdue' | 'online_only' | 'plan_class_mismatch';
  shortLabel?: string;
  message?: string;
};

function todayChileIso(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function diffDaysIso(fromIso: string, toIso: string) {
  const a = new Date(`${fromIso.slice(0, 10)}T12:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T12:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.floor((b - a) / 86400000);
}

export function evaluateStudentBookingAccess(
  student: Student | null | undefined,
  academySlug?: string | null,
  slot?: { name?: string; startTime?: string } | null,
  now = new Date()
): BookingAccessResult {
  if (!student) return { allowed: false, reason: 'payment_overdue', shortLabel: 'Sin sesión', message: 'Inicia sesión para reservar.' };
  const slug = String(academySlug || '').toLowerCase();
  const isLaSerena = slug.includes('laserena');
  const planLow = String(student.plan || '').trim().toLowerCase();
  const todayIso = todayChileIso(now);

  // 1. Bloqueo por pago vencido (>30 días desde último pago) — respeta becados ($0), vigencias exactas (ej. Promo 3x2) y fecha futura de inicio de cobro
  if (isLaSerena) {
    const isBecado = Number(student.monthlyFee) === 0;
    const rawValidUntil = student.ficha?.validUntil ? String(student.ficha.validUntil).slice(0, 10) : '';
    const hasActiveValidUntil = /^\d{4}-\d{2}-\d{2}$/.test(rawValidUntil) && todayIso <= rawValidUntil;
    const rawBillingStart = (student.ficha?.billingStartDate ?? student.billingStartDate)
      ? String(student.ficha?.billingStartDate ?? student.billingStartDate).slice(0, 10)
      : '';
    const isBeforeBillingStart = /^\d{4}-\d{2}-\d{2}$/.test(rawBillingStart) && todayIso < rawBillingStart;

    if (!isBecado && !hasActiveValidUntil && !isBeforeBillingStart) {
      const rawLastPay = student.lastPaymentDate ? String(student.lastPaymentDate).slice(0, 10) : '';
      const daysSincePay = rawLastPay && /^\d{4}-\d{2}-\d{2}$/.test(rawLastPay)
        ? diffDaysIso(rawLastPay, todayIso)
        : null;
      const overdueByDate = daysSincePay === null ? !student.isPaid : daysSincePay > 30;
      if (overdueByDate) {
        return {
          allowed: false,
          reason: 'payment_overdue',
          shortLabel: 'Pago vencido',
          message: 'Tu último pago fue hace más de 30 días. Regulariza tu mensualidad para volver a reservar clases.',
        };
      }
    }

    // 2. Plan Boxeo Online: sin reservas presenciales
    if (planLow.includes('online')) {
      return {
        allowed: false,
        reason: 'online_only',
        shortLabel: 'Solo online',
        message: 'Tu plan Boxeo Online incluye acceso a la Biblioteca de videos, no reservas presenciales.',
      };
    }

    // 3. Reglas por clase según plan (si se evaluó una clase puntual)
    if (slot) {
      const classNameLow = String(slot.name || '').toLowerCase();
      const startHour = parseInt(String(slot.startTime || '').split(':')[0] || '', 10);

      if (planLow.includes('femenino') && !classNameLow.includes('femenino')) {
        return {
          allowed: false,
          reason: 'plan_class_mismatch',
          shortLabel: 'Solo Femenino',
          message: 'Tu plan Boxeo Femenino permite reservar únicamente los bloques de Boxeo Femenino.',
        };
      }

      if (planLow.includes('clientas antiguas') && Number.isFinite(startHour) && startHour >= 13) {
        return {
          allowed: false,
          reason: 'plan_class_mismatch',
          shortLabel: 'Solo AM',
          message: 'Tu Plan Clientas Antiguas cubre únicamente los bloques de horario AM.',
        };
      }
    }
  }

  return { allowed: true };
}

export const RANAS_PLANS = [
  { key: '1', label: 'Clase Individual', subtitle: '1 clase suelta', defaultFee: 5000 },
  { key: '1x', label: '1x Semana', subtitle: '1 clase por semana', defaultFee: 20000 },
  { key: '2', label: '2x Semana', subtitle: '2 clases por semana', defaultFee: 35000 },
  { key: '3', label: '3x Semana', subtitle: '3 clases por semana', defaultFee: 40000 },
  { key: '4', label: '4x Semana', subtitle: '4 clases por semana', defaultFee: 45000 },
  { key: 'Ilimitado', label: 'Full Rana', subtitle: 'Acceso ilimitado a todas las clases', defaultFee: 50000 },
] as const;

export function normalizeRanasPlan(raw?: string | number | null, monthlyFee?: number | null): string {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('full rana') || s.includes('ilimitado') || s.includes('libre')) return 'Ilimitado';
  if (s.includes('individual')) return '1';
  if (s === '1x' || s.startsWith('1x') || s.startsWith('1 x')) return '1x';
  if (s === '1') return (monthlyFee && monthlyFee >= 15000) ? '1x' : '1';
  if (s.startsWith('4')) return '4';
  if (s.startsWith('3')) return '3';
  if (s.startsWith('2')) return '2';
  return '2';
}

export function chileWeekStartDate(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(d);
  const y = Number(parts.find((x) => x.type === 'year')?.value);
  const m = Number(parts.find((x) => x.type === 'month')?.value);
  const day = Number(parts.find((x) => x.type === 'day')?.value);
  const wd = new Date(Date.UTC(y, m - 1, day)).getUTCDay() || 7;
  const monday = new Date(Date.UTC(y, m - 1, day - (wd - 1)));
  return monday.toISOString().slice(0, 10);
}

export const DEMO_PLANS = ['2', '3', 'Ilimitado'] as const;
