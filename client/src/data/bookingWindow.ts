export interface BookingWindowRule {
  enabled: boolean;
  openHoursBefore: number;
  closeMinutesBefore: number;
}

const DEFAULT_RULE: BookingWindowRule = {
  enabled: false,
  openHoursBefore: 168,
  closeMinutesBefore: 0,
};

const LASERENA_RULE: BookingWindowRule = {
  enabled: true,
  openHoursBefore: 72, // 3 días antes
  closeMinutesBefore: 30, // hasta 30 minutos antes
};

export function getBookingWindowRule(slug?: string | null): BookingWindowRule {
  if (String(slug || '').toLowerCase() === 'escueladeboxeolaserena') {
    return LASERENA_RULE;
  }
  return DEFAULT_RULE;
}

const DAY_INDEX_MAP: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

const SHORT_DAY_NAMES = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const SHORT_MONTH_NAMES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function normalizeDayName(day: string): string {
  return String(day || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function formatLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatShortClassDate(d: Date): string {
  return `${SHORT_DAY_NAMES[d.getDay()]} ${d.getDate()} ${SHORT_MONTH_NAMES[d.getMonth()]}`;
}

/**
 * Calcula la próxima ocurrencia (fecha/hora local) de un bloque semanal (ej. "Martes", "19:30").
 * Si la clase es hoy y aún no comienza (incluso si falta menos de 30 min), devuelve la de hoy
 * para reflejar el cierre de 30 min; una vez iniciada, avanza 7 días a la próxima semana.
 */
export function getNextClassOccurrence(day: string, startTime: string, now: Date = new Date()): Date | null {
  const targetDow = DAY_INDEX_MAP[normalizeDayName(day)];
  if (targetDow === undefined) return null;

  const [rawH, rawM] = String(startTime || '00:00').split(':').map(Number);
  const hours = Number.isFinite(rawH) ? rawH : 0;
  const minutes = Number.isFinite(rawM) ? rawM : 0;

  let daysAhead = (targetDow - now.getDay() + 7) % 7;
  const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, hours, minutes, 0, 0);

  if (candidate.getTime() <= now.getTime()) {
    candidate.setDate(candidate.getDate() + 7);
  }
  return candidate;
}

export type BookingWindowStatus =
  | {
      state: 'open';
      canBook: boolean;
      canCancel: boolean;
      occurrence: Date;
      classDate: string;
      shortDate: string;
      label: string;
    }
  | {
      state: 'too_early';
      canBook: false;
      canCancel: true;
      occurrence: Date;
      classDate: string;
      shortDate: string;
      opensAt: Date;
      label: string;
    }
  | {
      state: 'closed';
      canBook: false;
      canCancel: false;
      occurrence: Date;
      classDate: string;
      shortDate: string;
      label: string;
    };

export function evaluateBookingWindow(
  day: string,
  startTime: string,
  rule: BookingWindowRule,
  now: Date = new Date()
): BookingWindowStatus | null {
  const occurrence = getNextClassOccurrence(day, startTime, now);
  if (!occurrence) return null;

  const classDate = formatLocalYmd(occurrence);
  const shortDate = formatShortClassDate(occurrence);

  if (!rule.enabled) {
    return {
      state: 'open',
      canBook: true,
      canCancel: true,
      occurrence,
      classDate,
      shortDate,
      label: shortDate,
    };
  }

  const msUntilStart = occurrence.getTime() - now.getTime();
  const minUntilStart = msUntilStart / 60000;
  const hoursUntilStart = msUntilStart / 3600000;

  if (minUntilStart < rule.closeMinutesBefore) {
    return {
      state: 'closed',
      canBook: false,
      canCancel: false,
      occurrence,
      classDate,
      shortDate,
      label: `Cierra ${rule.closeMinutesBefore} min antes`,
    };
  }

  if (hoursUntilStart > rule.openHoursBefore) {
    const opensAt = new Date(occurrence.getTime() - rule.openHoursBefore * 3600000);
    const hh = String(opensAt.getHours()).padStart(2, '0');
    const mm = String(opensAt.getMinutes()).padStart(2, '0');
    return {
      state: 'too_early',
      canBook: false,
      canCancel: true,
      occurrence,
      classDate,
      shortDate,
      opensAt,
      label: `Abre ${formatShortClassDate(opensAt)} · ${hh}:${mm}`,
    };
  }

  return {
    state: 'open',
    canBook: true,
    canCancel: true,
    occurrence,
    classDate,
    shortDate,
    label: shortDate,
  };
}

export function matchesClassBooking(
  sc: { timestamp?: number; day?: string; time?: string; classDate?: string },
  day: string,
  time: string,
  currentWeekStart: number,
  classDate?: string | null
): boolean {
  if (sc.day !== day || sc.time !== time) return false;
  if (sc.classDate && classDate) {
    return sc.classDate === classDate;
  }
  return Number(sc.timestamp || 0) >= currentWeekStart;
}

export function isUpcomingBooking(
  sc: { timestamp?: number; day?: string; time?: string; classDate?: string },
  currentWeekStart: number,
  now: Date = new Date()
): boolean {
  if (sc.classDate) {
    const [y, m, d] = sc.classDate.split('-').map(Number);
    const [hh, mm] = String(sc.time || '23:59').split(':').map(Number);
    if (y && m && d) {
      const endEstimate = new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 23, Number.isFinite(mm) ? mm : 59, 0, 0);
      return endEstimate.getTime() >= now.getTime() - 15 * 60000;
    }
  }
  return Number(sc.timestamp || 0) >= currentWeekStart;
}

const FULL_DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export function getWeekStartTimestamp(date: Date = new Date()): number {
  const d = new Date(date);
  const dow = d.getDay() || 7;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - dow + 1);
  return d.getTime();
}

export interface UpcomingDayOption {
  ymd: string;
  weekday: string;
  shortDay: string;
  shortDate: string;
  isToday: boolean;
  isTomorrow: boolean;
}

export function getUpcomingDays(now: Date = new Date(), count = 7): UpcomingDayOption[] {
  const list: UpcomingDayOption[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    list.push({
      ymd: formatLocalYmd(d),
      weekday: FULL_DAY_NAMES[d.getDay()],
      shortDay: SHORT_DAY_NAMES[d.getDay()],
      shortDate: `${d.getDate()} ${SHORT_MONTH_NAMES[d.getMonth()]}`,
      isToday: i === 0,
      isTomorrow: i === 1,
    });
  }
  return list;
}

export function getEnrolledStudentsForSlot<
  TStudent extends {
    id: string;
    name: string;
    sedeId?: number;
    sede_id?: number;
    scheduledClasses?: { day?: string; time?: string; name?: string; timestamp?: number; classDate?: string }[];
  }
>(
  students: TStudent[],
  slot: { day: string; startTime: string; name?: string; sedeId?: number | null },
  targetYmd: string,
  currentWeekStart: number
): TStudent[] {
  const slotDayNorm = normalizeDayName(slot.day);
  const slotTime = String(slot.startTime || '').trim();
  return students
    .filter((st) => {
      const stSede = st.sedeId ?? st.sede_id;
      if (slot.sedeId && stSede && Number(stSede) !== Number(slot.sedeId)) return false;
      return (st.scheduledClasses || []).some((sc) => {
        if (normalizeDayName(sc.day || '') !== slotDayNorm) return false;
        if (String(sc.time || '').trim() !== slotTime) return false;
        if (sc.classDate && targetYmd) {
          return sc.classDate === targetYmd;
        }
        return Number(sc.timestamp || 0) >= currentWeekStart;
      });
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
