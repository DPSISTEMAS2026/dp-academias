import type { Student } from '../types';

export type StudentBillingState = 'PAID' | 'SCHEDULED' | 'PENDING' | 'INACTIVE';

export const INACTIVE_DAYS_THRESHOLD = 60;

function parseIsoDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const clean = String(raw).trim().slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function todayChileIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function getBillingStartDateIso(student: Student | null | undefined): string | null {
  if (!student) return null;
  const raw = student.ficha?.billingStartDate ?? student.billingStartDate;
  if (!raw) return null;
  const clean = String(raw).trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : null;
}

export function getLastPaymentIso(student: Student): string | null {
  const candidates: string[] = [];
  if (student.lastPaymentDate) candidates.push(String(student.lastPaymentDate).slice(0, 10));
  if (Array.isArray(student.history)) {
    for (const h of student.history as Array<{ date?: string; amount?: number; _ficha?: boolean; _progress?: boolean; _competition_info?: boolean }>) {
      if (!h || h._ficha || h._progress || h._competition_info) continue;
      if (h.date && typeof h.date === 'string' && h.date.length >= 10) {
        candidates.push(h.date.slice(0, 10));
      }
    }
  }
  if (!candidates.length) return null;
  candidates.sort();
  return candidates[candidates.length - 1] || null;
}

export function daysSinceIso(iso?: string | null, now = new Date()): number | null {
  const dt = parseIsoDate(iso);
  if (!dt) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - dt.getTime();
  return Math.max(0, Math.floor(diffMs / 86400000));
}

export function getStudentBillingStatus(
  student: Student,
  inactiveDays = INACTIVE_DAYS_THRESHOLD
): {
  state: StudentBillingState;
  daysWithoutPayment: number | null;
  referenceDate: string | null;
  billingStartDate: string | null;
} {
  const lastPay = getLastPaymentIso(student);
  const days = daysSinceIso(lastPay);
  const billingStartDate = getBillingStartDateIso(student);
  const todayIso = todayChileIso();

  if (student.isPaid) {
    return { state: 'PAID', daysWithoutPayment: 0, referenceDate: lastPay, billingStartDate };
  }
  if (billingStartDate && todayIso < billingStartDate && (!lastPay || lastPay < billingStartDate)) {
    return { state: 'SCHEDULED', daysWithoutPayment: 0, referenceDate: billingStartDate, billingStartDate };
  }
  if (days !== null && days >= inactiveDays) {
    return { state: 'INACTIVE', daysWithoutPayment: days, referenceDate: lastPay, billingStartDate };
  }
  if (lastPay === null) {
    const refIso = billingStartDate || student.joinDate || null;
    const refDays = daysSinceIso(refIso);
    if (student.ficha?.crossheroStatus === 'Inactivo' || (refDays !== null && refDays >= inactiveDays)) {
      return { state: 'INACTIVE', daysWithoutPayment: refDays, referenceDate: refIso, billingStartDate };
    }
  }
  return { state: 'PENDING', daysWithoutPayment: days, referenceDate: lastPay || billingStartDate, billingStartDate };
}

export function isEligibleForMonthlyReminder(
  student: Student,
  inactiveDays = INACTIVE_DAYS_THRESHOLD
): boolean {
  const { state } = getStudentBillingStatus(student, inactiveDays);
  return state === 'PAID' || state === 'PENDING';
}
