import { alliancePlanLabel } from '../academies/allianceprovidencia/alliancePlans';

function isDisciplinePlan(plan?: string | null) {
  return /bjj|mma|ambas|kickboxing|boxeo/i.test(String(plan || ''));
}

export function planWeeklyMax(plan?: string | null) {
  const p = String(plan || '').toLowerCase();
  if (p.startsWith('alliance_') || p.includes('ilimitado') || p.includes('libre') || p.includes('full rana') || isDisciplinePlan(p)) return 99;
  const match = String(plan || '').match(/^(\d+)/);
  return match ? parseInt(match[1], 10) : 2;
}

export function planLabel(plan?: string | null) {
  const p = String(plan || '').trim();
  if (!p) return 'Sin plan';
  const allianceLabel = alliancePlanLabel(p);
  if (allianceLabel) return allianceLabel;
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
