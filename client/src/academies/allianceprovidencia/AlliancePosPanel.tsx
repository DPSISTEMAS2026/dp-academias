import { useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  Loader2,
  Minus,
  Plus,
  Receipt,
  Send,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { PlanFees, Student } from '../../types';
import { getAlliancePlanPrice } from './alliancePlans';
import './AlliancePosPanel.css';

type PosCategory = 'passes' | 'plans' | 'store';
type PosMethod = 'mercadopago' | 'pos_card' | 'transfer' | 'cash';

type CatalogItem = {
  id: string;
  category: PosCategory;
  title: string;
  subtitle: string;
  price: number;
  planKey?: string;
};

type CartLine = {
  id: string;
  title: string;
  price: number;
  qty: number;
  planKey?: string;
};

type PosSaleRecord = {
  id: string;
  createdAt: string;
  customerName: string;
  studentId?: string;
  method: PosMethod;
  total: number;
  itemsSummary: string;
  mpUrl?: string;
};

const POS_STORAGE_KEY = 'dp_alliance_pos_sales_v1';

function loadTodaySales(): PosSaleRecord[] {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveSales(rows: PosSaleRecord[]) {
  try {
    localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(rows.slice(0, 60)));
  } catch {
    // ignore storage quota
  }
}

const METHOD_META: Record<PosMethod, { label: string; short: string }> = {
  mercadopago: { label: 'Mercado Pago (Link / QR)', short: 'Mercado Pago' },
  pos_card: { label: 'Tarjeta POS Mesón', short: 'Tarjeta POS' },
  transfer: { label: 'Transferencia', short: 'Transferencia' },
  cash: { label: 'Efectivo', short: 'Efectivo' },
};

type Props = {
  students: Student[];
  fees: PlanFees;
  formatCLP: (n: number) => string;
  apiUrl?: string;
  sedeId?: number | null;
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

export default function AlliancePosPanel({
  students,
  fees,
  formatCLP,
  apiUrl = '',
  sedeId = null,
  onSyncStudentBilling,
}: Props) {
  const [category, setCategory] = useState<PosCategory>('passes');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInEmail, setWalkInEmail] = useState('');
  const [method, setMethod] = useState<PosMethod>('pos_card');
  const [customTitle, setCustomTitle] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [mpCheckout, setMpCheckout] = useState<{ url: string; total: number; customer: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [sales, setSales] = useState<PosSaleRecord[]>(() => loadTodaySales());

  const catalog = useMemo<CatalogItem[]>(
    () => [
      // Pases
      { id: 'pass_day_adult', category: 'passes', title: 'Clase diaria · Adultos', subtitle: '1 clase / visita', price: getAlliancePlanPrice('alliance_adult_pass_daily', fees), planKey: 'alliance_adult_pass_daily' },
      { id: 'pass_week_adult', category: 'passes', title: 'Pase semanal · Adultos', subtitle: '7 días corridos', price: getAlliancePlanPrice('alliance_adult_pass_weekly', fees), planKey: 'alliance_adult_pass_weekly' },
      { id: 'pass_biweek_adult', category: 'passes', title: 'Pase bi-semanal · Adultos', subtitle: '14 días corridos', price: getAlliancePlanPrice('alliance_adult_pass_biweekly', fees), planKey: 'alliance_adult_pass_biweekly' },
      { id: 'pass_day_kids', category: 'passes', title: 'Clase diaria · Kids', subtitle: '1 clase infantil', price: getAlliancePlanPrice('alliance_kids_pass_daily', fees), planKey: 'alliance_kids_pass_daily' },
      { id: 'pass_week_kids', category: 'passes', title: 'Pase semanal · Kids', subtitle: '7 días corridos', price: getAlliancePlanPrice('alliance_kids_pass_weekly', fees), planKey: 'alliance_kids_pass_weekly' },

      // Planes pago mesón
      { id: 'plan_m_adult', category: 'plans', title: 'Plan Mensual · Adultos', subtitle: 'Sin permanencia', price: getAlliancePlanPrice('alliance_adult_monthly', fees), planKey: 'alliance_adult_monthly' },
      { id: 'plan_m_kids', category: 'plans', title: 'Plan Mensual · Kids', subtitle: 'Sin permanencia', price: getAlliancePlanPrice('alliance_kids_monthly', fees), planKey: 'alliance_kids_monthly' },
      { id: 'plan_q_adult', category: 'plans', title: 'Trimestral · Adultos', subtitle: '3 meses pago único', price: getAlliancePlanPrice('alliance_adult_upfront_quarterly', fees), planKey: 'alliance_adult_upfront_quarterly' },
      { id: 'plan_s_adult', category: 'plans', title: 'Semestral · Adultos', subtitle: '6 meses pago único', price: getAlliancePlanPrice('alliance_adult_upfront_semiannual', fees), planKey: 'alliance_adult_upfront_semiannual' },
      { id: 'plan_a_adult', category: 'plans', title: 'Anual · Adultos', subtitle: '12 meses pago único', price: getAlliancePlanPrice('alliance_adult_upfront_annual', fees), planKey: 'alliance_adult_upfront_annual' },

      // Tienda / Indumentaria
      { id: 'store_gi', category: 'store', title: 'Kimono Oficial Alliance', subtitle: 'Uniforme BJJ oficial', price: 115000 },
      { id: 'store_rash', category: 'store', title: 'Rashguard Alliance', subtitle: 'No-Gi manga corta / larga', price: 42000 },
      { id: 'store_belt', category: 'store', title: 'Cinturón BJJ Oficial', subtitle: 'Todos los grados', price: 18000 },
      { id: 'store_tape', category: 'store', title: 'Tape Deportivo', subtitle: 'Rollo dedos / muñeca', price: 4500 },
      { id: 'store_drink', category: 'store', title: 'Agua / Isotónica', subtitle: 'Bebida fría en recepción', price: 2000 },
    ],
    [fees]
  );

  const visibleItems = useMemo(
    () => catalog.filter((item) => item.category === category),
    [catalog, category]
  );

  const selectedStudent = useMemo(
    () => (selectedStudentId ? students.find((s) => s.id === selectedStudentId) || null : null),
    [selectedStudentId, students]
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.price * line.qty, 0),
    [cart]
  );

  const todayKey = new Date().toISOString().slice(0, 10);
  const todaySales = useMemo(
    () => sales.filter((s) => s.createdAt.slice(0, 10) === todayKey),
    [sales, todayKey]
  );

  const todayStats = useMemo(() => {
    const total = todaySales.reduce((s, r) => s + r.total, 0);
    const byMethod: Record<PosMethod, number> = { mercadopago: 0, pos_card: 0, transfer: 0, cash: 0 };
    for (const r of todaySales) byMethod[r.method] = (byMethod[r.method] || 0) + r.total;
    return { total, count: todaySales.length, byMethod };
  }, [todaySales]);

  const addToCart = (item: CatalogItem) => {
    setMpCheckout(null);
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.id === item.id);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x));
      }
      return [...prev, { id: item.id, title: item.title, price: item.price, qty: 1, planKey: item.planKey }];
    });
  };

  const addCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.round(Number(customPrice) || 0);
    if (!customTitle.trim() || num < 100) return;
    setMpCheckout(null);
    setCart((prev) => [
      ...prev,
      { id: `custom_${Date.now()}`, title: customTitle.trim(), price: num, qty: 1 },
    ]);
    setCustomTitle('');
    setCustomPrice('');
  };

  const changeQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => (line.id === id ? { ...line, qty: line.qty + delta } : line))
        .filter((line) => line.qty > 0)
    );
  };

  const recordSale = (mpUrl?: string) => {
    const customerName = selectedStudent?.name || walkInName.trim() || 'Cliente mesón';
    const itemsSummary = cart.map((l) => (l.qty > 1 ? `${l.qty}× ${l.title}` : l.title)).join(' · ');
    const rec: PosSaleRecord = {
      id: `sale_${Date.now()}`,
      createdAt: new Date().toISOString(),
      customerName,
      studentId: selectedStudent?.id,
      method,
      total: cartTotal,
      itemsSummary,
      mpUrl,
    };
    const nextSales = [rec, ...sales];
    setSales(nextSales);
    saveSales(nextSales);

    // Si es un alumno registrado y compró un plan mensual/adelantado, actualizar su estado a Al día
    const planLine = cart.find((l) => l.planKey && !l.planKey.includes('pass_'));
    if (selectedStudent && planLine && method !== 'mercadopago') {
      const today = new Date().toISOString().slice(0, 10);
      onSyncStudentBilling?.(selectedStudent.id, {
        plan: planLine.planKey,
        monthlyFee: planLine.price,
        isPaid: true,
        lastPaymentDate: today,
        lastPaymentMonth: today.slice(0, 7),
        paymentMethod: `POS Recepción · ${METHOD_META[method].short}`,
      });
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0 || busy) return;
    const customerName = selectedStudent?.name || walkInName.trim() || 'Cliente mesón';
    const payerEmail = selectedStudent?.email || walkInEmail.trim();
    setFeedback('');

    if (method === 'mercadopago') {
      if (!apiUrl) {
        setFeedback('No hay conexión al servidor para generar el link de Mercado Pago.');
        return;
      }
      setBusy(true);
      try {
        const res = await fetch(`${apiUrl}/api/mp/pos-checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId: selectedStudent?.id,
            customerName,
            payerEmail,
            sedeId: sedeId || undefined,
            items: cart.map((l) => ({ title: l.title, quantity: l.qty, unit_price: l.price })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.init_point) {
          setFeedback(data.error || 'No se pudo generar el cobro con Mercado Pago.');
          return;
        }
        recordSale(data.init_point);
        setMpCheckout({ url: data.init_point, total: cartTotal, customer: customerName });
        setCart([]);
        setFeedback(`Cobro Mercado Pago creado (${formatCLP(cartTotal)}) para ${customerName}.`);
      } catch {
        setFeedback('Error de red al crear cobro en Mercado Pago.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Venta presencial instantánea (Tarjeta POS, Transferencia o Efectivo)
    recordSale();
    setFeedback(`Venta registrada: ${formatCLP(cartTotal)} · ${METHOD_META[method].short} (${customerName}).`);
    setCart([]);
    setWalkInName('');
    setWalkInEmail('');
  };

  const handleCopyMp = () => {
    if (!mpCheckout) return;
    navigator.clipboard?.writeText(mpCheckout.url).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  const handleWhatsappMp = () => {
    if (!mpCheckout) return;
    const msg = `Hola ${mpCheckout.customer.split(' ')[0]}, te compartimos el link de pago de Alliance Providencia (${formatCLP(mpCheckout.total)}):\n${mpCheckout.url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="al-pos">
      {/* Resumen superior de caja del turno */}
      <section className="al-pos-strip">
        <div className="al-pos-strip-head">
          <span className="al-pos-eyebrow">Recepción · Punto de venta</span>
          <h2>Caja del día</h2>
        </div>
        <div className="al-pos-kpis">
          <div className="al-pos-kpi">
            <span>Total hoy ({todayStats.count})</span>
            <strong>{formatCLP(todayStats.total)}</strong>
          </div>
          <div className="al-pos-kpi">
            <span>Mercado Pago</span>
            <strong>{formatCLP(todayStats.byMethod.mercadopago)}</strong>
          </div>
          <div className="al-pos-kpi">
            <span>Tarjeta POS</span>
            <strong>{formatCLP(todayStats.byMethod.pos_card)}</strong>
          </div>
          <div className="al-pos-kpi">
            <span>Efec. / Transf.</span>
            <strong>{formatCLP(todayStats.byMethod.cash + todayStats.byMethod.transfer)}</strong>
          </div>
        </div>
      </section>

      {feedback && (
        <div className="al-pos-toast" role="status">
          <CheckCircle2 size={15} />
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback('')} aria-label="Cerrar">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Grilla principal: Catálogo (izq) + Ticket cobro (der) */}
      <div className="al-pos-grid">
        <section className="al-pos-card">
          <div className="al-pos-cat-bar">
            {(
              [
                ['passes', 'Pases y clases'],
                ['plans', 'Planes mesón'],
                ['store', 'Tienda'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={category === id ? 'is-on' : ''}
                onClick={() => setCategory(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="al-pos-catalog">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="al-pos-item"
                onClick={() => addToCart(item)}
              >
                <div className="al-pos-item-top">
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                </div>
                <div className="al-pos-item-foot">
                  <b>{formatCLP(item.price)}</b>
                  <i aria-hidden="true">
                    <Plus size={14} />
                  </i>
                </div>
              </button>
            ))}
          </div>

          <form className="al-pos-custom" onSubmit={addCustomItem}>
            <input
              type="text"
              placeholder="Ítem libre (ej. Seminario, Parche...)"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
            <input
              type="number"
              min={100}
              step={500}
              placeholder="Monto CLP"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
            />
            <button type="submit">Agregar</button>
          </form>
        </section>

        {/* Ticket de cobro */}
        <aside className="al-pos-card al-pos-ticket">
          <div className="al-pos-ticket-head">
            <ShoppingBag size={16} />
            <h3>Ticket de venta</h3>
            {cart.length > 0 && (
              <button type="button" className="al-pos-clear" onClick={() => setCart([])}>
                Limpiar
              </button>
            )}
          </div>

          <div className="al-pos-customer">
            <label>
              <span>
                <User size={12} /> Cliente / Alumno
              </span>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                <option value="">Visitante en mesón (sin ficha)</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            {!selectedStudentId && (
              <div className="al-pos-walkin">
                <input
                  type="text"
                  placeholder="Nombre visitante"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                />
                <input
                  type="email"
                  placeholder="Correo comprobante"
                  value={walkInEmail}
                  onChange={(e) => setWalkInEmail(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="al-pos-lines">
            {cart.length === 0 ? (
              <div className="al-pos-empty-cart">
                Selecciona un pase, plan o producto para iniciar la venta.
              </div>
            ) : (
              cart.map((line) => (
                <div key={line.id} className="al-pos-line">
                  <div className="al-pos-line-info">
                    <strong>{line.title}</strong>
                    <span>{formatCLP(line.price)} c/u</span>
                  </div>
                  <div className="al-pos-qty">
                    <button type="button" onClick={() => changeQty(line.id, -1)} aria-label="Quitar uno">
                      {line.qty === 1 ? <Trash2 size={12} /> : <Minus size={12} />}
                    </button>
                    <span>{line.qty}</span>
                    <button type="button" onClick={() => changeQty(line.id, 1)} aria-label="Sumar uno">
                      <Plus size={12} />
                    </button>
                  </div>
                  <b className="al-pos-line-sub">{formatCLP(line.price * line.qty)}</b>
                </div>
              ))
            )}
          </div>

          <div className="al-pos-methods">
            <span>Medio de pago</span>
            <div className="al-pos-method-grid">
              <button
                type="button"
                className={method === 'mercadopago' ? 'is-on' : ''}
                onClick={() => setMethod('mercadopago')}
              >
                <CreditCard size={14} /> Mercado Pago
              </button>
              <button
                type="button"
                className={method === 'pos_card' ? 'is-on' : ''}
                onClick={() => setMethod('pos_card')}
              >
                <Receipt size={14} /> Tarjeta POS
              </button>
              <button
                type="button"
                className={method === 'transfer' ? 'is-on' : ''}
                onClick={() => setMethod('transfer')}
              >
                <Landmark size={14} /> Transferencia
              </button>
              <button
                type="button"
                className={method === 'cash' ? 'is-on' : ''}
                onClick={() => setMethod('cash')}
              >
                <Banknote size={14} /> Efectivo
              </button>
            </div>
          </div>

          <div className="al-pos-total-row">
            <span>Total a cobrar</span>
            <strong>{formatCLP(cartTotal)}</strong>
          </div>

          <button
            type="button"
            className="al-pos-pay-btn"
            disabled={cart.length === 0 || busy}
            onClick={handleCheckout}
          >
            {busy ? <Loader2 size={16} className="al-spin" /> : null}
            {method === 'mercadopago' ? 'Generar cobro Mercado Pago' : `Registrar cobro · ${METHOD_META[method].short}`}
          </button>

          {mpCheckout && (
            <div className="al-pos-mp-result">
              <div className="al-pos-mp-meta">
                <strong>Cobro listo · {formatCLP(mpCheckout.total)}</strong>
                <span>{mpCheckout.customer}</span>
              </div>
              <div className="al-pos-mp-btns">
                <a href={mpCheckout.url} target="_blank" rel="noopener noreferrer" className="is-main">
                  <ExternalLink size={13} /> Abrir
                </a>
                <button type="button" onClick={handleCopyMp}>
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
                <button type="button" onClick={handleWhatsappMp}>
                  <Send size={13} /> WhatsApp
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Movimientos recientes de caja */}
      <section className="al-pos-card">
        <div className="al-pos-ledger-head">
          <h3>Últimas ventas de hoy</h3>
          <span>{todaySales.length} {todaySales.length === 1 ? 'movimiento' : 'movimientos'}</span>
        </div>
        {todaySales.length === 0 ? (
          <div className="al-pos-empty-ledger">Aún no se registran ventas en este turno.</div>
        ) : (
          <div className="al-pos-table-wrap">
            <table className="al-pos-table">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Cliente</th>
                  <th>Detalle</th>
                  <th>Medio</th>
                  <th className="is-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {todaySales.map((row) => (
                  <tr key={row.id}>
                    <td className="is-muted">
                      {new Date(row.createdAt).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td><strong>{row.customerName}</strong></td>
                    <td className="is-muted">{row.itemsSummary}</td>
                    <td>
                      <span className="al-pos-badge">{METHOD_META[row.method].short}</span>
                    </td>
                    <td className="is-right"><strong>{formatCLP(row.total)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
