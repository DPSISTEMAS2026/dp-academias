import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BadgePercent,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  ExternalLink,
  Gift,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { PlanFees, Student } from './types';
import { appPath } from './brand';
import { isLocalhostRuntime, loadLocalPromotions, saveLocalPromotions } from './localPromoPreview';
import './PromotionsPanel.css';

export type PromotionRedemption = {
  id: number;
  promotion_id: number;
  student_id: string;
  student_name?: string | null;
  student_email?: string | null;
  plan_name?: string | null;
  regular_price?: number | null;
  promo_price?: number | null;
  status: 'registered' | 'paid' | 'cancelled';
  source: 'signup_link' | 'admin_assign';
  valid_until?: string | null;
  created_at: string;
};

export type AcademyPromotion = {
  id: number;
  academia_id: number;
  sede_id?: number | null;
  code: string;
  title: string;
  description?: string | null;
  promo_type: 'multimonth' | 'discount';
  plan_name?: string | null;
  pay_months?: number | null;
  benefit_months?: number | null;
  fixed_total_price?: number | null;
  discount_mode?: 'percent' | 'fixed' | null;
  discount_value?: number | null;
  duration_months?: number | null;
  category_label?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  max_uses?: number | null;
  uses_count: number;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  redemptions?: PromotionRedemption[];
  stats?: {
    totalRedemptions: number;
    paidCount: number;
    registeredCount: number;
    totalRevenue: number;
  };
};

type Props = {
  apiUrl: string;
  academySlug: string;
  academyName: string;
  customDomain?: string;
  sedeId?: number | null;
  fees: PlanFees;
  students: Student[];
  formatCLP: (n: number) => string;
  onRefreshStudents?: () => void;
  onPromotionsChanged?: () => void;
};

type PlanOption = { key: string; label: string; defaultFee: number };

function plansForAcademy(slug: string, fees: PlanFees): PlanOption[] {
  const s = slug.toLowerCase();
  const base =
    s.includes('laserena')
      ? [
          { key: 'Plan Mensual Full', label: 'Plan Mensual Full', defaultFee: 42000 },
          { key: 'Boxeo Online', label: 'Boxeo Online', defaultFee: 34990 },
          { key: 'Boxeo Femenino', label: 'Boxeo Femenino', defaultFee: 35000 },
          { key: 'Plan Clientas Antiguas', label: 'Plan Clientas Antiguas', defaultFee: 35000 },
          { key: 'Pase Diario', label: 'Pase Diario', defaultFee: 5000 },
        ]
      : s.includes('kodomo')
        ? [
            { key: '2', label: 'Mensualidad', defaultFee: 35000 },
            { key: 'verano', label: 'Escuela de Verano', defaultFee: 60000 },
            { key: '1', label: 'Clase individual', defaultFee: 7000 },
          ]
        : s.includes('northside')
          ? [
              { key: 'BJJ', label: 'BJJ', defaultFee: 40000 },
              { key: 'MMA', label: 'MMA', defaultFee: 40000 },
              { key: 'BJJ + MMA', label: 'BJJ + MMA', defaultFee: 60000 },
            ]
          : [
              { key: '2', label: 'Plan 2x Semana', defaultFee: 30000 },
              { key: '3', label: 'Plan 3x Semana', defaultFee: 35000 },
              { key: 'Ilimitado', label: 'Plan Ilimitado', defaultFee: 45000 },
            ];
  return base.map((p) => ({
    ...p,
    defaultFee: Number(fees?.adults?.[p.key] ?? p.defaultFee),
  }));
}

function normalizeCodeInput(raw: string) {
  return raw
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9_-]+/g, '')
    .slice(0, 32);
}

function buildPromoUrl(code: string, academySlug: string, customDomain?: string) {
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (isLocal) {
    const previewKey = academySlug.includes('laserena')
      ? '&preview=laserena'
      : academySlug.includes('kodomo')
        ? '&preview=kodomo'
        : academySlug.includes('navarrete')
          ? '&preview=navarrete'
          : '';
    return `${window.location.origin}${appPath('/registro')}?slug=${encodeURIComponent(academySlug)}${previewKey}&promo=${encodeURIComponent(code)}`;
  }
  if (customDomain) {
    const clean = customDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return `https://${clean}/registro?promo=${encodeURIComponent(code)}`;
  }
  return `${window.location.origin}${appPath('/registro')}?slug=${encodeURIComponent(academySlug)}&promo=${encodeURIComponent(code)}`;
}

function promoStatusInfo(p: AcademyPromotion): { label: string; dotCls: string; activeNow: boolean } {
  if (!p.is_active) return { label: 'Pausada', dotCls: '', activeNow: false };
  const now = Date.now();
  if (p.starts_at && new Date(p.starts_at).getTime() > now) {
    return { label: 'Programada', dotCls: 'is-warn', activeNow: false };
  }
  if (p.ends_at && new Date(p.ends_at).getTime() < now) {
    return { label: 'Vencida', dotCls: '', activeNow: false };
  }
  if (p.max_uses != null && p.uses_count >= p.max_uses) {
    return { label: 'Agotada', dotCls: 'is-warn', activeNow: false };
  }
  return { label: 'Activa', dotCls: 'is-active', activeNow: true };
}

function computePreview(
  promoType: 'multimonth' | 'discount',
  baseFee: number,
  payMonths: number,
  benefitMonths: number,
  fixedTotalPrice: number | null,
  discountMode: 'percent' | 'fixed',
  discountValue: number
) {
  if (promoType === 'multimonth') {
    const pm = Math.max(1, payMonths || 2);
    const bm = Math.max(pm, benefitMonths || 3);
    const totalCharge = fixedTotalPrice && fixedTotalPrice > 0 ? fixedTotalPrice : Math.round(baseFee * pm);
    const regularTotal = Math.round(baseFee * bm);
    const savings = Math.max(0, regularTotal - totalCharge);
    return { totalCharge, regularTotal, savings, payMonths: pm, benefitMonths: bm };
  }
  const discounted =
    discountMode === 'fixed'
      ? Math.max(0, Math.round(baseFee - Math.max(0, discountValue)))
      : Math.max(0, Math.round(baseFee * (1 - Math.min(100, Math.max(0, discountValue)) / 100)));
  return {
    discountedMonthly: discounted,
    savings: Math.max(0, baseFee - discounted),
    regularMonthly: baseFee,
  };
}

function formatDateInput(iso?: string | null) {
  if (!iso) return '';
  return String(iso).slice(0, 10);
}

function formatShortCL(iso?: string | null) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dt = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso).slice(0, 10);
  return dt.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' });
}

type FormState = {
  id: number | null;
  promo_type: 'multimonth' | 'discount';
  title: string;
  code: string;
  description: string;
  plan_name: string;
  pay_months: string;
  benefit_months: string;
  fixed_total_price: string;
  discount_mode: 'percent' | 'fixed';
  discount_value: string;
  duration_months: string;
  category_label: string;
  ends_at: string;
  max_uses: string;
  is_active: boolean;
};

export default function PromotionsPanel({
  apiUrl,
  academySlug,
  academyName,
  customDomain,
  sedeId,
  fees,
  students,
  formatCLP,
  onRefreshStudents,
  onPromotionsChanged,
}: Props) {
  const planOptions = useMemo(() => plansForAcademy(academySlug, fees), [academySlug, fees]);
  const defaultPlanKey = planOptions[0]?.key || 'Plan Mensual Full';

  const [promotions, setPromotions] = useState<AcademyPromotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [localPreviewMode, setLocalPreviewMode] = useState(false);
  const [filter, setFilter] = useState<'all' | 'multimonth' | 'discount'>('all');
  const [showAll, setShowAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');

  // Modal crear/editar
  const [formOpen, setFormOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<FormState>({
    id: null,
    promo_type: 'multimonth',
    title: '',
    code: '',
    description: '',
    plan_name: defaultPlanKey,
    pay_months: '2',
    benefit_months: '3',
    fixed_total_price: '',
    discount_mode: 'percent',
    discount_value: '15',
    duration_months: '',
    category_label: '',
    ends_at: '',
    max_uses: '',
    is_active: true,
  });

  // Modal asignar alumno
  const [assignPromo, setAssignPromo] = useState<AcademyPromotion | null>(null);
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [markPaidNow, setMarkPaidNow] = useState(true);
  const [assignDate, setAssignDate] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago' }).format(new Date())
  );
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState('');

  // Modal inscritos
  const [viewingPromo, setViewingPromo] = useState<AcademyPromotion | null>(null);

  const loadPromotions = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch(`${apiUrl}/api/admin/promotions`);
      if (res.status === 404 && isLocalhostRuntime()) {
        setLocalPreviewMode(true);
        setPromotions(loadLocalPromotions(academySlug));
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudieron cargar las promociones.');
      setLocalPreviewMode(false);
      setPromotions(Array.isArray(data.promotions) ? data.promotions : []);
    } catch (err) {
      if (isLocalhostRuntime()) {
        setLocalPreviewMode(true);
        setPromotions(loadLocalPromotions(academySlug));
      } else {
        setLoadError(err instanceof Error ? err.message : 'Error cargando promociones.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPromotions();
  }, [apiUrl, sedeId]);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? '' : prev)), 3200);
  };

  const openBlankModal = (preset?: Partial<FormState>) => {
    setFormError('');
    setShowAdvanced(false);
    setForm({
      id: null,
      promo_type: 'multimonth',
      title: '',
      code: '',
      description: '',
      plan_name: defaultPlanKey,
      pay_months: '2',
      benefit_months: '3',
      fixed_total_price: '',
      discount_mode: 'percent',
      discount_value: '15',
      duration_months: '',
      category_label: '',
      ends_at: '',
      max_uses: '',
      is_active: true,
      ...preset,
    });
    setFormOpen(true);
  };

  const openEditModal = (p: AcademyPromotion) => {
    setFormError('');
    setShowAdvanced(Boolean(p.max_uses || p.ends_at || p.fixed_total_price || p.description));
    setForm({
      id: p.id,
      promo_type: p.promo_type,
      title: p.title,
      code: p.code,
      description: p.description || '',
      plan_name: p.plan_name || '',
      pay_months: String(p.pay_months || 2),
      benefit_months: String(p.benefit_months || 3),
      fixed_total_price: p.fixed_total_price != null ? String(p.fixed_total_price) : '',
      discount_mode: p.discount_mode === 'fixed' ? 'fixed' : 'percent',
      discount_value: String(p.discount_value ?? 15),
      duration_months: p.duration_months != null ? String(p.duration_months) : '',
      category_label: p.category_label || '',
      ends_at: formatDateInput(p.ends_at),
      max_uses: p.max_uses != null ? String(p.max_uses) : '',
      is_active: p.is_active,
    });
    setFormOpen(true);
  };

  const getFeeForPlan = (planName?: string | null) => {
    const key = planName || defaultPlanKey;
    const opt = planOptions.find((o) => o.key === key);
    return Number(fees?.adults?.[key] ?? opt?.defaultFee ?? planOptions[0]?.defaultFee ?? 42000);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Escribe un nombre.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        promo_type: form.promo_type,
        title: form.title.trim(),
        code: normalizeCodeInput(form.code || form.title),
        description: form.description.trim(),
        plan_name: form.plan_name || null,
        pay_months: form.promo_type === 'multimonth' ? Number(form.pay_months) || 2 : null,
        benefit_months: form.promo_type === 'multimonth' ? Number(form.benefit_months) || 3 : null,
        fixed_total_price: form.promo_type === 'multimonth' && form.fixed_total_price.trim()
          ? Number(form.fixed_total_price)
          : null,
        discount_mode: form.promo_type === 'discount' ? form.discount_mode : null,
        discount_value: form.promo_type === 'discount' ? Number(form.discount_value) || 0 : null,
        duration_months: form.promo_type === 'discount' && form.duration_months.trim()
          ? Number(form.duration_months)
          : null,
        category_label: form.promo_type === 'discount' ? (form.category_label.trim() || form.title.trim()) : null,
        starts_at: null,
        ends_at: form.ends_at ? `${form.ends_at}T23:59:59-03:00` : null,
        max_uses: form.max_uses.trim() ? Number(form.max_uses) : null,
        is_active: form.is_active,
      };
      const isEdit = form.id != null;
      if (localPreviewMode) {
        const nextList: AcademyPromotion[] = isEdit
          ? promotions.map((p) => (p.id === form.id ? { ...p, ...payload, code: payload.code || p.code } as AcademyPromotion : p))
          : [
              {
                id: Date.now(),
                academia_id: 9,
                ...payload,
                code: payload.code || `PROMO${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
                uses_count: 0,
                created_at: new Date().toISOString(),
                redemptions: [],
                stats: { totalRedemptions: 0, paidCount: 0, registeredCount: 0, totalRevenue: 0 },
              } as AcademyPromotion,
              ...promotions,
            ];
        setPromotions(nextList);
        saveLocalPromotions(academySlug, nextList);
        setFormOpen(false);
        showToast(isEdit ? 'Cambios guardados.' : 'Promoción creada.');
        return;
      }
      const res = await fetch(
        isEdit ? `${apiUrl}/api/admin/promotions/${form.id}` : `${apiUrl}/api/admin/promotions`,
        {
          method: isEdit ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo guardar.');
      setFormOpen(false);
      await loadPromotions();
      onPromotionsChanged?.();
      showToast(isEdit ? 'Cambios guardados.' : 'Promoción creada.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error guardando.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (p: AcademyPromotion) => {
    if (localPreviewMode) {
      const nextList = promotions.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x));
      setPromotions(nextList);
      saveLocalPromotions(academySlug, nextList);
      showToast(!p.is_active ? 'Promoción activada.' : 'Promoción pausada.');
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/api/admin/promotions/${p.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !p.is_active }),
      });
      if (res.ok) {
        setPromotions((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x)));
        onPromotionsChanged?.();
        showToast(!p.is_active ? 'Promoción activada.' : 'Promoción pausada.');
      }
    } catch {
      /* noop */
    }
  };

  const handleDelete = async (p: AcademyPromotion) => {
    if (!window.confirm(`¿Eliminar "${p.title}"?`)) return;
    if (localPreviewMode) {
      const nextList = promotions.filter((x) => x.id !== p.id);
      setPromotions(nextList);
      saveLocalPromotions(academySlug, nextList);
      showToast('Eliminada.');
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/api/admin/promotions/${p.id}`, { method: 'DELETE' });
      if (res.ok) {
        setPromotions((prev) => prev.filter((x) => x.id !== p.id));
        onPromotionsChanged?.();
        showToast('Eliminada.');
      }
    } catch {
      /* noop */
    }
  };

  const copyLink = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      window.prompt('Copia este link:', url);
    }
  };

  const buildWaShareUrl = (p: AcademyPromotion, url: string) => {
    const planFee = getFeeForPlan(p.plan_name);
    let offerLine = p.title;
    if (p.promo_type === 'multimonth') {
      const pr = computePreview('multimonth', planFee, p.pay_months || 2, p.benefit_months || 3, p.fixed_total_price ?? null, 'percent', 0);
      offerLine = `${p.title}: paga ${formatCLP(pr.totalCharge || 0)} y entrena ${pr.benefitMonths} meses.`;
    } else {
      const discText = p.discount_mode === 'fixed' ? `${formatCLP(p.discount_value || 0)} OFF` : `${p.discount_value || 0}% OFF`;
      offerLine = `${p.title} (${discText}).`;
    }
    const text = `¡Hola! Te dejo el link para inscribirte en ${academyName} con ${offerLine}\n\n${url}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignPromo || !selectedStudentId) return;
    setAssigning(true);
    setAssignError('');
    if (localPreviewMode) {
      const targetSt = students.find((s) => s.id === selectedStudentId);
      const planFee = getFeeForPlan(assignPromo.plan_name || targetSt?.plan);
      const calc = computePreview(
        assignPromo.promo_type,
        planFee,
        assignPromo.pay_months || 2,
        assignPromo.benefit_months || 3,
        assignPromo.fixed_total_price ?? null,
        assignPromo.discount_mode === 'fixed' ? 'fixed' : 'percent',
        assignPromo.discount_value || 0
      );
      const nextRedemption: PromotionRedemption = {
        id: Date.now(),
        promotion_id: assignPromo.id,
        student_id: selectedStudentId,
        student_name: targetSt?.name || selectedStudentId,
        student_email: targetSt?.email || '',
        plan_name: assignPromo.plan_name || targetSt?.plan || defaultPlanKey,
        regular_price: assignPromo.promo_type === 'multimonth' ? (calc.regularTotal || planFee) : planFee,
        promo_price: assignPromo.promo_type === 'multimonth' ? (calc.totalCharge || 0) : (calc.discountedMonthly || 0),
        status: assignPromo.promo_type === 'multimonth' && markPaidNow ? 'paid' : 'registered',
        source: 'admin_assign',
        valid_until: assignPromo.promo_type === 'multimonth' && markPaidNow
          ? new Date(Date.now() + (assignPromo.benefit_months || 3) * 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
          : null,
        created_at: new Date().toISOString(),
      };
      const nextList = promotions.map((p) => {
        if (p.id !== assignPromo.id) return p;
        const reds = [nextRedemption, ...(p.redemptions || [])];
        const paidCount = reds.filter((r) => r.status === 'paid').length;
        const totalRevenue = reds.filter((r) => r.status === 'paid').reduce((a, r) => a + (r.promo_price || 0), 0);
        return {
          ...p,
          uses_count: (p.uses_count || 0) + 1,
          redemptions: reds,
          stats: { totalRedemptions: (p.uses_count || 0) + 1, paidCount, registeredCount: reds.length - paidCount, totalRevenue },
        };
      });
      setPromotions(nextList);
      saveLocalPromotions(academySlug, nextList);
      setAssignPromo(null);
      setSelectedStudentId('');
      setStudentQuery('');
      setAssigning(false);
      showToast(`Aplicado a ${targetSt?.name || 'alumno'}.`);
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/api/admin/promotions/${assignPromo.id}/assign-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: selectedStudentId,
          markPaidNow: assignPromo.promo_type === 'multimonth' ? markPaidNow : false,
          paymentDate: assignDate,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo aplicar.');
      setAssignPromo(null);
      setSelectedStudentId('');
      setStudentQuery('');
      await loadPromotions();
      onRefreshStudents?.();
      showToast(`Aplicado a ${data.student?.name || 'alumno'}.`);
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Error aplicando.');
    } finally {
      setAssigning(false);
    }
  };

  const filteredPromos = useMemo(() => {
    return promotions.filter((p) => (filter === 'all' ? true : p.promo_type === filter));
  }, [promotions, filter]);

  const MAX_INITIAL = 4;
  const visiblePromos = showAll ? filteredPromos : filteredPromos.slice(0, MAX_INITIAL);
  const hiddenCount = Math.max(0, filteredPromos.length - visiblePromos.length);

  const kpis = useMemo(() => {
    const active = promotions.filter((p) => promoStatusInfo(p).activeNow).length;
    const inscritos = promotions.reduce((acc, p) => acc + Number(p.stats?.totalRedemptions ?? p.uses_count ?? 0), 0);
    const revenue = promotions.reduce((acc, p) => acc + Number(p.stats?.totalRevenue || 0), 0);
    return { active, inscritos, revenue };
  }, [promotions]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    const list = students || [];
    if (!q) return list.slice(0, 15);
    return list
      .filter((s) => s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q))
      .slice(0, 20);
  }, [students, studentQuery]);

  const formBaseFee = getFeeForPlan(form.plan_name || defaultPlanKey);
  const formPreview = computePreview(
    form.promo_type,
    formBaseFee,
    Number(form.pay_months) || 2,
    Number(form.benefit_months) || 3,
    form.fixed_total_price.trim() ? Number(form.fixed_total_price) : null,
    form.discount_mode,
    Number(form.discount_value) || 0
  );

  return (
    <div className="pr-wrap">
      {notice && (
        <div className="pr-toast">
          <span>✓ {notice}</span>
          <button type="button" onClick={() => setNotice('')} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer' }}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Barra superior: KPIs compactos + botón principal */}
      <div className="pr-topbar">
        <div className="pr-stats-strip">
          <div className="pr-stat">
            <strong>{kpis.active}</strong>
            <span>Activas</span>
          </div>
          <div className="pr-stat-sep" />
          <div className="pr-stat">
            <strong>{kpis.inscritos}</strong>
            <span>Inscritos</span>
          </div>
          <div className="pr-stat-sep" />
          <div className="pr-stat">
            <strong>{formatCLP(kpis.revenue)}</strong>
            <span>Recaudado</span>
          </div>
          {localPreviewMode && <span className="pr-local-pill">Vista local</span>}
        </div>

        <div className="pr-quick-create">
          <button
            type="button"
            className="pr-btn-soft"
            onClick={() =>
              openBlankModal({
                promo_type: 'multimonth',
                title: 'Promo 3x2',
                code: '3X2BOXEO',
                plan_name: defaultPlanKey,
                pay_months: '2',
                benefit_months: '3',
              })
            }
          >
            <Gift size={14} /> + 3x2
          </button>
          <button
            type="button"
            className="pr-btn-soft"
            onClick={() =>
              openBlankModal({
                promo_type: 'discount',
                title: 'Convenio 15%',
                code: 'CONVENIO15',
                plan_name: '',
                discount_mode: 'percent',
                discount_value: '15',
                category_label: 'Convenio 15%',
              })
            }
          >
            <BadgePercent size={14} /> + Convenio
          </button>
          <button type="button" className="pr-btn-primary" onClick={() => openBlankModal()}>
            <Plus size={16} /> Nueva
          </button>
        </div>
      </div>

      {/* Filtros simples */}
      <div className="pr-actions-bar">
        <div className="pr-filters">
          {[
            { id: 'all', label: `Todas (${promotions.length})` },
            { id: 'multimonth', label: 'Packs (3x2)' },
            { id: 'discount', label: 'Convenios' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`pr-filter${filter === f.id ? ' is-on' : ''}`}
              onClick={() => setFilter(f.id as any)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loadError && <div className="pr-error">{loadError}</div>}

      {/* Lista de tarjetas limpias */}
      {loading ? (
        <div className="pr-empty">Cargando…</div>
      ) : filteredPromos.length === 0 ? (
        <div className="pr-empty">
          <h3>Sin promociones creadas</h3>
          <div className="pr-empty-actions">
            <button
              type="button"
              className="pr-btn-primary"
              onClick={() =>
                openBlankModal({
                  promo_type: 'multimonth',
                  title: 'Promo 3x2',
                  code: '3X2BOXEO',
                  plan_name: defaultPlanKey,
                  pay_months: '2',
                  benefit_months: '3',
                })
              }
            >
              <Gift size={15} /> Crear 3x2
            </button>
            <button
              type="button"
              className="pr-btn-soft"
              onClick={() =>
                openBlankModal({
                  promo_type: 'discount',
                  title: 'Convenio 15%',
                  code: 'CONVENIO15',
                  plan_name: '',
                  discount_mode: 'percent',
                  discount_value: '15',
                  category_label: 'Convenio 15%',
                })
              }
            >
              <BadgePercent size={15} /> Crear convenio
            </button>
          </div>
        </div>
      ) : (
        <div className="pr-grid">
          {visiblePromos.map((p) => {
            const st = promoStatusInfo(p);
            const url = buildPromoUrl(p.code, academySlug, customDomain);
            const planFee = getFeeForPlan(p.plan_name);
            const isMulti = p.promo_type === 'multimonth';
            const calc = computePreview(
              p.promo_type,
              planFee,
              p.pay_months || 2,
              p.benefit_months || 3,
              p.fixed_total_price ?? null,
              p.discount_mode === 'fixed' ? 'fixed' : 'percent',
              p.discount_value || 0
            );
            const used = Number(p.stats?.totalRedemptions ?? p.uses_count ?? 0);

            return (
              <article key={p.id} className={`pr-card${st.activeNow ? '' : ' is-paused'}`}>
                <div className="pr-card-head">
                  <div className="pr-card-badges">
                    <span className="pr-pill-hero">
                      {isMulti ? <Gift size={12} /> : <BadgePercent size={12} />}
                      {isMulti
                        ? `${p.benefit_months}x${p.pay_months}`
                        : p.discount_mode === 'fixed'
                          ? `-${formatCLP(p.discount_value || 0)}`
                          : `${p.discount_value || 0}% OFF`}
                    </span>
                    <span className={`pr-status-dot ${st.dotCls}`}>{st.label}</span>
                  </div>
                  <div className="pr-card-icons">
                    <button
                      type="button"
                      className="pr-icon-btn"
                      onClick={() => handleToggleActive(p)}
                      title={p.is_active ? 'Pausar' : 'Activar'}
                    >
                      {p.is_active ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    <button type="button" className="pr-icon-btn" onClick={() => openEditModal(p)} title="Editar">
                      <Edit3 size={14} />
                    </button>
                    <button type="button" className="pr-icon-btn is-danger" onClick={() => handleDelete(p)} title="Eliminar">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="pr-card-title">{p.title}</h3>
                  {isMulti ? (
                    <>
                      <div className="pr-price-row">
                        <span className="pr-price-main">{formatCLP(calc.totalCharge || 0)}</span>
                        {(calc.regularTotal || 0) > (calc.totalCharge || 0) && (
                          <span className="pr-price-old">{formatCLP(calc.regularTotal || 0)}</span>
                        )}
                        {calc.savings > 0 && <span className="pr-price-save">Ahorra {formatCLP(calc.savings)}</span>}
                      </div>
                      <div className="pr-plan-line">
                        {p.benefit_months} meses · {p.plan_name || defaultPlanKey}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="pr-price-row">
                        <span className="pr-price-main">
                          {p.plan_name
                            ? `${formatCLP(calc.discountedMonthly || 0)}/mes`
                            : p.discount_mode === 'fixed'
                              ? `-${formatCLP(p.discount_value || 0)}/mes`
                              : `${p.discount_value || 0}% OFF`}
                        </span>
                        {p.plan_name && <span className="pr-price-old">{formatCLP(planFee)}</span>}
                      </div>
                      <div className="pr-plan-line">
                        {p.plan_name || 'Todos los planes'}
                        {p.duration_months ? ` · ${p.duration_months} meses` : ''}
                      </div>
                    </>
                  )}
                </div>

                <div className="pr-meta-strip">
                  <button type="button" className="pr-meta-btn" onClick={() => setViewingPromo(p)}>
                    <Users size={13} /> {p.max_uses ? `${used}/${p.max_uses} cupos` : `${used} inscritos`}
                  </button>
                  {p.ends_at && <span>Hasta {formatShortCL(p.ends_at)}</span>}
                  <span>#{p.code}</span>
                </div>

                <div className="pr-card-cta-row">
                  <a href={buildWaShareUrl(p, url)} target="_blank" rel="noopener noreferrer" className="pr-btn-wa">
                    <MessageCircle size={13} /> Enviar
                  </a>
                  <button type="button" className="pr-btn-soft" onClick={() => copyLink(String(p.id), url)}>
                    {copiedId === String(p.id) ? <Check size={13} color="#22c55e" /> : <Copy size={13} />}
                    {copiedId === String(p.id) ? 'Listo' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    className="pr-btn-soft"
                    onClick={() => {
                      setAssignPromo(p);
                      setAssignError('');
                      setSelectedStudentId('');
                      setStudentQuery('');
                      setMarkPaidNow(true);
                    }}
                  >
                    <UserPlus size={13} /> Alumno
                  </button>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="pr-icon-btn" title="Abrir link de registro">
                    <ExternalLink size={14} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {hiddenCount > 0 && (
        <button type="button" className="pr-btn-soft pr-show-more" onClick={() => setShowAll(true)}>
          Ver {hiddenCount} más
        </button>
      )}
      {showAll && filteredPromos.length > MAX_INITIAL && (
        <button type="button" className="pr-btn-soft pr-show-more" onClick={() => setShowAll(false)}>
          Mostrar menos
        </button>
      )}

      {/* Modal Crear / Editar simplificado */}
      {formOpen && (
        <div className="pr-backdrop" onClick={(e) => e.target === e.currentTarget && setFormOpen(false)}>
          <div className="pr-modal">
            <div className="pr-modal-head">
              <h3>{form.id ? 'Editar promoción' : 'Nueva promoción'}</h3>
              <button type="button" className="pr-icon-btn" onClick={() => setFormOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="pr-seg">
                <button
                  type="button"
                  className={form.promo_type === 'multimonth' ? 'is-on' : ''}
                  onClick={() => setForm((f) => ({ ...f, promo_type: 'multimonth', plan_name: f.plan_name || defaultPlanKey }))}
                >
                  <Gift size={14} /> Pack meses
                </button>
                <button
                  type="button"
                  className={form.promo_type === 'discount' ? 'is-on' : ''}
                  onClick={() => setForm((f) => ({ ...f, promo_type: 'discount' }))}
                >
                  <BadgePercent size={14} /> Convenio / %
                </button>
              </div>

              {/* Atajos rápidos */}
              <div className="pr-presets">
                {form.promo_type === 'multimonth' ? (
                  <>
                    {[
                      { label: '3x2', pm: '2', bm: '3', title: 'Promo 3x2', code: '3X2BOXEO' },
                      { label: '2x1', pm: '1', bm: '2', title: 'Promo 2x1', code: '2X1BOXEO' },
                      { label: '6x5', pm: '5', bm: '6', title: 'Promo 6x5', code: '6X5BOXEO' },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        className="pr-preset-chip"
                        onClick={() => setForm((f) => ({ ...f, pay_months: pr.pm, benefit_months: pr.bm, title: f.id ? f.title : pr.title, code: f.id ? f.code : pr.code }))}
                      >
                        {pr.label}
                      </button>
                    ))}
                  </>
                ) : (
                  <>
                    {[
                      { label: '10% OFF', mode: 'percent' as const, val: '10' },
                      { label: '15% OFF', mode: 'percent' as const, val: '15' },
                      { label: '20% OFF', mode: 'percent' as const, val: '20' },
                      { label: '-$5.000', mode: 'fixed' as const, val: '5000' },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        className="pr-preset-chip"
                        onClick={() => setForm((f) => ({ ...f, discount_mode: pr.mode, discount_value: pr.val }))}
                      >
                        {pr.label}
                      </button>
                    ))}
                  </>
                )}
              </div>

              <div className="pr-form">
                <div className="pr-field is-full">
                  <label>Nombre</label>
                  <input
                    value={form.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((f) => ({
                        ...f,
                        title: val,
                        code: f.id ? f.code : normalizeCodeInput(val).slice(0, 16),
                      }));
                    }}
                    placeholder={form.promo_type === 'multimonth' ? 'Ej: Promo 3x2 Verano' : 'Ej: Convenio ULS'}
                    required
                  />
                </div>

                <div className="pr-field is-full">
                  <label>Plan</label>
                  <select value={form.plan_name} onChange={(e) => setForm((f) => ({ ...f, plan_name: e.target.value }))}>
                    {form.promo_type === 'discount' && <option value="">Todos los planes</option>}
                    {planOptions.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label} · {formatCLP(p.defaultFee)}
                      </option>
                    ))}
                  </select>
                </div>

                {form.promo_type === 'multimonth' ? (
                  <div className="pr-form-pair">
                    <div className="pr-field">
                      <label>Paga (meses)</label>
                      <input type="number" inputMode="numeric" min={1} max={24} value={form.pay_months} onChange={(e) => setForm((f) => ({ ...f, pay_months: e.target.value }))} required />
                    </div>
                    <div className="pr-field">
                      <label>Entrena (meses)</label>
                      <input type="number" inputMode="numeric" min={1} max={24} value={form.benefit_months} onChange={(e) => setForm((f) => ({ ...f, benefit_months: e.target.value }))} required />
                    </div>
                  </div>
                ) : (
                  <div className="pr-form-pair">
                    <div className="pr-field">
                      <label>Tipo</label>
                      <select value={form.discount_mode} onChange={(e) => setForm((f) => ({ ...f, discount_mode: e.target.value as 'percent' | 'fixed' }))}>
                        <option value="percent">% Descuento</option>
                        <option value="fixed">$ Monto fijo</option>
                      </select>
                    </div>
                    <div className="pr-field">
                      <label>{form.discount_mode === 'percent' ? 'Porcentaje (%)' : 'Descuento ($)'}</label>
                      <input type="number" inputMode="numeric" min={1} max={form.discount_mode === 'percent' ? 100 : 500000} value={form.discount_value} onChange={(e) => setForm((f) => ({ ...f, discount_value: e.target.value }))} required />
                    </div>
                  </div>
                )}
              </div>

              {/* Resumen en 1 línea */}
              <div className="pr-summary-pill">
                {form.promo_type === 'multimonth' ? (
                  <>
                    <strong>Paga {formatCLP(formPreview.totalCharge || 0)} · {formPreview.benefitMonths} meses</strong>
                    {formPreview.savings > 0 && <span>Ahorra {formatCLP(formPreview.savings)}</span>}
                  </>
                ) : (
                  <>
                    <strong>
                      {form.plan_name
                        ? `${formatCLP(formPreview.discountedMonthly || 0)}/mes`
                        : form.discount_mode === 'fixed'
                          ? `-${formatCLP(Number(form.discount_value) || 0)}/mes`
                          : `${Number(form.discount_value) || 0}% OFF`}
                    </strong>
                    <span>Ahorra {formatCLP(formPreview.savings)}/mes</span>
                  </>
                )}
              </div>

              {/* Opciones avanzadas colapsables */}
              <button type="button" className="pr-more-toggle" onClick={() => setShowAdvanced((v) => !v)}>
                {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                {showAdvanced ? 'Ocultar opciones' : 'Cupos, fecha límite y código'}
              </button>

              {showAdvanced && (
                <div className="pr-form" style={{ marginTop: '0.6rem' }}>
                  <div className="pr-field">
                    <label>Código del link</label>
                    <input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: normalizeCodeInput(e.target.value) }))} placeholder="3X2BOXEO" />
                  </div>
                  <div className="pr-field">
                    <label>Cupos máx.</label>
                    <input type="number" min={1} value={form.max_uses} onChange={(e) => setForm((f) => ({ ...f, max_uses: e.target.value }))} placeholder="Sin límite" />
                  </div>
                  <div className="pr-field">
                    <label>Válida hasta</label>
                    <input type="date" value={form.ends_at} onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))} />
                  </div>
                  {form.promo_type === 'multimonth' ? (
                    <div className="pr-field">
                      <label>Precio fijo total ($)</label>
                      <input type="number" min={0} step={500} value={form.fixed_total_price} onChange={(e) => setForm((f) => ({ ...f, fixed_total_price: e.target.value }))} placeholder="Automático" />
                    </div>
                  ) : (
                    <div className="pr-field">
                      <label>Duración (meses)</label>
                      <input type="number" min={1} value={form.duration_months} onChange={(e) => setForm((f) => ({ ...f, duration_months: e.target.value }))} placeholder="Siempre" />
                    </div>
                  )}
                  <div className="pr-field is-full">
                    <label>Nota corta (opcional)</label>
                    <input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Ej: Presentar credencial" />
                  </div>
                </div>
              )}

              {formError && <div className="pr-error">{formError}</div>}

              <div className="pr-modal-foot">
                <button type="button" className="pr-btn-soft" onClick={() => setFormOpen(false)}>Cancelar</button>
                <button type="submit" className="pr-btn-primary" disabled={saving}>
                  {saving ? 'Guardando…' : form.id ? 'Guardar' : 'Crear link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Aplicar a Alumno */}
      {assignPromo && (
        <div className="pr-backdrop" onClick={(e) => e.target === e.currentTarget && setAssignPromo(null)}>
          <div className="pr-modal">
            <div className="pr-modal-head">
              <h3>Aplicar {assignPromo.title}</h3>
              <button type="button" className="pr-icon-btn" onClick={() => setAssignPromo(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit}>
              <div className="pr-field">
                <div style={{ position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: 11, top: 12, color: 'var(--panel-muted, #64748b)' }} />
                  <input
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Buscar alumno…"
                    style={{ paddingLeft: '2.1rem' }}
                  />
                </div>
              </div>

              <div className="pr-student-list">
                {filteredStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`pr-student-row${selectedStudentId === s.id ? ' is-selected' : ''}`}
                    onClick={() => setSelectedStudentId(s.id)}
                  >
                    <div>
                      <strong style={{ fontSize: '0.86rem', display: 'block' }}>{s.name}</strong>
                      <span style={{ fontSize: '0.73rem', color: 'var(--panel-muted, #64748b)' }}>
                        {s.plan || 'Sin plan'} · {formatCLP(s.monthlyFee || 0)}
                      </span>
                    </div>
                    {selectedStudentId === s.id && <Check size={16} color="var(--logo-green, #006970)" />}
                  </button>
                ))}
              </div>

              {assignPromo.promo_type === 'multimonth' && (
                <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={markPaidNow}
                      onChange={(e) => setMarkPaidNow(e.target.checked)}
                      style={{ accentColor: 'var(--logo-green, #006970)' }}
                    />
                    Ya pagó · activar {assignPromo.benefit_months} meses hoy
                  </label>
                  {markPaidNow && (
                    <div className="pr-field">
                      <input type="date" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} />
                    </div>
                  )}
                </div>
              )}

              {assignError && <div className="pr-error">{assignError}</div>}

              <div className="pr-modal-foot">
                <button type="button" className="pr-btn-soft" onClick={() => setAssignPromo(null)}>Cancelar</button>
                <button type="submit" className="pr-btn-primary" disabled={assigning || !selectedStudentId}>
                  {assigning ? 'Aplicando…' : 'Aplicar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Inscritos */}
      {viewingPromo && (
        <div className="pr-backdrop" onClick={(e) => e.target === e.currentTarget && setViewingPromo(null)}>
          <div className="pr-modal">
            <div className="pr-modal-head">
              <h3>{viewingPromo.title} · Inscritos</h3>
              <button type="button" className="pr-icon-btn" onClick={() => setViewingPromo(null)}>
                <X size={16} />
              </button>
            </div>

            {!viewingPromo.redemptions || viewingPromo.redemptions.length === 0 ? (
              <div style={{ padding: '1.2rem 0', textAlign: 'center', fontSize: '0.85rem', color: 'var(--panel-muted, #64748b)' }}>
                Aún sin inscritos.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {viewingPromo.redemptions.map((r) => (
                  <div key={r.id} className="pr-red-row">
                    <div>
                      <strong style={{ fontSize: '0.86rem', display: 'block' }}>{r.student_name || r.student_id}</strong>
                      <span style={{ fontSize: '0.73rem', color: 'var(--panel-muted, #64748b)' }}>
                        {formatShortCL(r.created_at)}{r.valid_until ? ` · Hasta ${formatShortCL(r.valid_until)}` : ''}
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong style={{ fontSize: '0.86rem', display: 'block' }}>{formatCLP(r.promo_price || 0)}</strong>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: r.status === 'paid' ? '#22c55e' : '#f59e0b' }}>
                        {r.status === 'paid' ? 'Pagado' : 'Pendiente'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
