import type { Student } from '../types';

export type StudentBillingState = 'PAID' | 'PENDING' | 'INACTIVE';

export const INACTIVE_DAYS_THRESHOLD = 60;

function parseIsoDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const clean = String(raw).trim().slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return Number.isNaN(dt.getTime()) ? null : dt;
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
} {
  const lastPay = getLastPaymentIso(student);
  const days = daysSinceIso(lastPay);

  if (student.isPaid) {
    return { state: 'PAID', daysWithoutPayment: 0, referenceDate: lastPay };
  }
  if (days !== null && days >= inactiveDays) {
    return { state: 'INACTIVE', daysWithoutPayment: days, referenceDate: lastPay };
  }
  if (lastPay === null) {
    const joinDays = daysSinceIso(student.joinDate);
    if (student.ficha?.crossheroStatus === 'Inactivo' || (joinDays !== null && joinDays >= inactiveDays)) {
      return { state: 'INACTIVE', daysWithoutPayment: joinDays, referenceDate: student.joinDate || null };
    }
  }
  return { state: 'PENDING', daysWithoutPayment: days, referenceDate: lastPay };
}

export function isEligibleForMonthlyReminder(
  student: Student,
  inactiveDays = INACTIVE_DAYS_THRESHOLD
): boolean {
  const { state } = getStudentBillingStatus(student, inactiveDays);
  return state === 'PAID' || state === 'PENDING';
}
