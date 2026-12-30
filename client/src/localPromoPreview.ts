import type { AcademyPromotion } from './PromotionsPanel';
import type { PlanFees } from './types';

export function isLocalhostRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

function storageKey(slug: string) {
  return `dp_local_promotions_v1_${String(slug || 'default').toLowerCase()}`;
}

function seedPromotionsFor(slug: string): AcademyPromotion[] {
  const s = String(slug || '').toLowerCase();
  const isLaSerena = s.includes('laserena');
  const now = new Date().toISOString();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  return [
    {
      id: 9001,
      academia_id: isLaSerena ? 9 : 1,
      code: isLaSerena ? '3X2BOXEO' : '3X2PROMO',
      title: 'Promo 3x2 · Paga 2, Entrena 3',
      description: 'Pagas 2 mensualidades al contado y entrenas 3 meses completos con vigencia automática.',
      promo_type: 'multimonth',
      plan_name: isLaSerena ? 'Plan Mensual Full' : 'Ilimitado',
      pay_months: 2,
      benefit_months: 3,
      fixed_total_price: null,
      discount_mode: null,
      discount_value: null,
      duration_months: null,
      category_label: null,
      starts_at: null,
      ends_at: in30Days,
      max_uses: 15,
      uses_count: 0,
      is_active: true,
      created_at: now,
      redemptions: [],
      stats: { totalRedemptions: 0, paidCount: 0, registeredCount: 0, totalRevenue: 0 },
    },
    {
      id: 9002,
      academia_id: isLaSerena ? 9 : 1,
      code: 'CONVENIO15',
      title: 'Convenio Institucional 15% OFF',
      description: 'Tarifa preferencial del 15% de descuento mensual para miembros de instituciones en convenio.',
      promo_type: 'discount',
      plan_name: null,
      pay_months: null,
      benefit_months: null,
      fixed_total_price: null,
      discount_mode: 'percent',
      discount_value: 15,
      duration_months: null,
      category_label: 'Convenio Institucional',
      starts_at: null,
      ends_at: null,
      max_uses: null,
      uses_count: 0,
      is_active: true,
      created_at: now,
      redemptions: [],
      stats: { totalRedemptions: 0, paidCount: 0, registeredCount: 0, totalRevenue: 0 },
    },
  ];
}

export function loadLocalPromotions(slug: string): AcademyPromotion[] {
  if (!isLocalhostRuntime()) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* noop */
  }
  const seeded = seedPromotionsFor(slug);
  saveLocalPromotions(slug, seeded);
  return seeded;
}

export function saveLocalPromotions(slug: string, list: AcademyPromotion[]) {
  if (!isLocalhostRuntime()) return;
  try {
    window.localStorage.setItem(storageKey(slug), JSON.stringify(list));
  } catch {
    /* noop */
  }
}

export function resolveLocalPublicPromotion(slug: string, code: string, fees?: PlanFees) {
  if (!isLocalhostRuntime() || !code) return null;
  const clean = code.trim().toUpperCase();
  const list = loadLocalPromotions(slug);
  const row = list.find((p) => p.code.toUpperCase() === clean);
  if (!row) return { valid: false as const, status: 'invalid' as const };
  if (!row.is_active) return { valid: false as const, status: 'paused' as const, title: row.title, code: row.code };
  if (row.ends_at && new Date(row.ends_at).getTime() < Date.now()) {
    return { valid: false as const, status: 'expired' as const, title: row.title, code: row.code };
  }
  if (row.max_uses != null && row.uses_count >= row.max_uses) {
    return { valid: false as const, status: 'exhausted' as const, title: row.title, code: row.code };
  }
  const basePlan = row.plan_name || (slug.includes('laserena') ? 'Plan Mensual Full' : 'Ilimitado');
  const regularMonthlyFee = Number(fees?.adults?.[basePlan] ?? fees?.adults?.['Ilimitado'] ?? 42000);
  const pricing =
    row.promo_type === 'multimonth'
      ? (() => {
          const pm = Math.max(1, row.pay_months || 2);
          const bm = Math.max(pm, row.benefit_months || 3);
          const totalCharge = row.fixed_total_price && row.fixed_total_price > 0 ? row.fixed_total_price : Math.round(regularMonthlyFee * pm);
          const regularTotal = Math.round(regularMonthlyFee * bm);
          return {
            kind: 'multimonth' as const,
            payMonths: pm,
            benefitMonths: bm,
            regularMonthlyFee,
            totalCharge,
            regularTotal,
            savings: Math.max(0, regularTotal - totalCharge),
            effectiveMonthly: Math.round(totalCharge / bm),
          };
        })()
      : (() => {
          const mode = row.discount_mode === 'fixed' ? 'fixed' : 'percent';
          const val = Number(row.discount_value || 0);
          const discountedMonthly = mode === 'fixed'
            ? Math.max(0, Math.round(regularMonthlyFee - val))
            : Math.max(0, Math.round(regularMonthlyFee * (1 - Math.min(100, val) / 100)));
          return {
            kind: 'discount' as const,
            regularMonthlyFee,
            discountedMonthly,
            savings: Math.max(0, regularMonthlyFee - discountedMonthly),
          };
        })();

  return {
    valid: true as const,
    status: 'valid' as const,
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description || '',
    promoType: row.promo_type,
    planName: row.plan_name || '',
    payMonths: row.pay_months ?? null,
    benefitMonths: row.benefit_months ?? null,
    fixedTotalPrice: row.fixed_total_price ?? null,
    discountMode: row.discount_mode ?? null,
    discountValue: row.discount_value ?? null,
    durationMonths: row.duration_months ?? null,
    categoryLabel: row.category_label || '',
    startsAt: row.starts_at ?? null,
    endsAt: row.ends_at ?? null,
    maxUses: row.max_uses ?? null,
    usesCount: row.uses_count,
    remainingUses: row.max_uses != null ? Math.max(0, row.max_uses - row.uses_count) : null,
    pricing,
  };
}
