import { useMemo, useState } from 'react';
import { Award, Cake, Calendar, ChevronDown, Clock, CreditCard, Users } from 'lucide-react';
import type { Belt, ClassSlot, Student } from './types';
import { chileWeekday } from './data/attendance';
import { formatLocalYmd, getEnrolledStudentsForSlot, getWeekStartTimestamp } from './data/bookingWindow';
import { getBillingStartDateIso, getStudentBillingStatus, INACTIVE_DAYS_THRESHOLD } from './data/studentStatus';
import { getAcademyDiscipline } from './data/academyDiscipline';
import { BELT_LABELS, beltOrderForAcademy } from './data/grades';
import { avatarSrc } from './brand';
import PanelTabs from './PanelTabs';
import './DashboardPanel.css';
import './panel-shell.css';

type Props = {
  students: Student[];
  slots: ClassSlot[];
  activeSedeId: number | null;
  academySlug?: string;
  academyStudentCount?: number;
  studentSoftCap?: number;
  onOpenStudent: (student: Student) => void;
  onGo: (tab: 'students' | 'payments' | 'schedule' | 'attendance' | 'grades', paymentFilter?: 'ALL' | 'PENDING') => void;
};

const BELTS: { id: Belt; label: string }[] = [
  { id: 'WHITE', label: 'Blanco' },
  { id: 'BLUE', label: 'Azul' },
  { id: 'PURPLE', label: 'Morado' },
  { id: 'BROWN', label: 'Marrón' },
  { id: 'BLACK', label: 'Negro' },
  { id: 'GRAY', label: 'Gris' },
];

function upcomingBirthdays(students: Student[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return students
    .filter((s) => s.birthDate)
    .map((s) => {
      const parts = s.birthDate!.split('-');
      const bMonth = parseInt(parts[1], 10) - 1;
      const bDay = parseInt(parts[2], 10);
      const next = new Date(today.getFullYear(), bMonth, bDay);
      const isToday = bMonth === today.getMonth() && bDay === today.getDate();
      if (next < today && !isToday) next.setFullYear(today.getFullYear() + 1);
      return { student: s, next, isToday };
    })
    .sort((a, b) => {
      if (a.isToday) return -1;
      if (b.isToday) return 1;
      return a.next.getTime() - b.next.getTime();
    })
    .slice(0, 4);
}

function weeklyBirthdays(students: Student[]) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === 'year')?.value);
  const m = Number(parts.find((p) => p.type === 'month')?.value) - 1;
  const d = Number(parts.find((p) => p.type === 'day')?.value);
  const today = new Date(y, m, d);
  const dow = today.getDay() || 7; // 1=Lun .. 7=Dom
  const monday = new Date(y, m, d - (dow - 1));
  const sunday = new Date(y, m, d + (7 - dow));

  const results: {
    student: Student;
    date: Date;
    isToday: boolean;
    turningAge: number | null;
    dayLabel: string;
  }[] = [];

  for (const s of students) {
    if (!s.birthDate) continue;
    const bp = String(s.birthDate).trim().slice(0, 10).split('-').map(Number);
    if (bp.length !== 3 || !bp[1] || !bp[2]) continue;
    const [bYear, bMonth, bDay] = bp;

    // Probar año del lunes y año del domingo (cubre semanas que cruzan fin de año ej. 29 dic - 4 ene)
    const yearsToTest = monday.getFullYear() === sunday.getFullYear()
      ? [monday.getFullYear()]
      : [monday.getFullYear(), sunday.getFullYear()];

    let matchDate: Date | null = null;
    for (const yr of yearsToTest) {
      const cand = new Date(yr, bMonth - 1, bDay);
      if (cand >= monday && cand <= sunday) {
        matchDate = cand;
        break;
      }
    }
    if (!matchDate) continue;

    const isToday =
      matchDate.getFullYear() === today.getFullYear() &&
      matchDate.getMonth() === today.getMonth() &&
      matchDate.getDate() === today.getDate();
    const turningAge = bYear > 1900 ? matchDate.getFullYear() - bYear : null;
    const dayLabel = isToday
      ? 'Hoy'
      : matchDate.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'short' });

    results.push({ student: s, date: matchDate, isToday, turningAge, dayLabel });
  }

  return results.sort((a, b) => {
    if (a.isToday && !b.isToday) return -1;
    if (!a.isToday && b.isToday) return 1;
    return a.date.getTime() - b.date.getTime();
  });
}

export default function DashboardPanel({ students, slots, activeSedeId, academySlug, academyStudentCount, studentSoftCap, onOpenStudent, onGo }: Props) {
  const slugLower = String(academySlug || '').toLowerCase();
  const showWeeklyBirthdays = slugLower.startsWith('ranas') || slugLower === 'escueladeboxeolaserena';
  const discipline = getAcademyDiscipline(academySlug);
  const academyBelts = beltOrderForAcademy(academySlug).map((id) => ({
    id,
    label: BELT_LABELS[id] || BELTS.find((b) => b.id === id)?.label || id,
  }));
  const paidStudents = students.filter((s) => getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === 'PAID');
  const paid = paidStudents.length;
  const pending = students.filter((s) => getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === 'PENDING');
  const todayName = chileWeekday();
  const todaySlots = useMemo(() => {
    return slots
      .filter((s) => s.day === todayName)
      .filter((s) => !activeSedeId || Number(s.sedeId) === Number(activeSedeId))
      .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
  }, [slots, todayName, activeSedeId]);
  const births = upcomingBirthdays(students);
  const weekBirths = useMemo(() => (showWeeklyBirthdays ? weeklyBirthdays(students) : []), [students, showWeeklyBirthdays]);
  const maxBelt = Math.max(1, ...academyBelts.map((b) => students.filter((s) => s.belt === b.id).length));
  const planBreakdown = useMemo(() => {
    if (discipline.usesBelts) return [];
    const counts = new Map<string, number>();
    for (const s of paidStudents) {
      const promoTitle = s.ficha?.activePromo?.title
        || (String(s.ficha?.crossheroPlan || '').toLowerCase().includes('promo') ? s.ficha?.crossheroPlan : '');
      const k = promoTitle
        ? `${String(s.plan || 'Plan').trim()} · ${promoTitle}`
        : (String(s.plan || 'Sin plan').trim() || 'Sin plan');
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [discipline.usesBelts, paidStudents]);
  const maxPlan = Math.max(1, ...planBreakdown.map(([, n]) => n));

  const expiringSoon = useMemo(() => {
    const nowParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const todayMs = new Date(`${nowParts}T12:00:00Z`).getTime();
    return paidStudents
      .map((s) => {
        const vu = s.ficha?.validUntil ? String(s.ficha.validUntil).slice(0, 10) : '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(vu)) return null;
        const diff = Math.round((new Date(`${vu}T12:00:00Z`).getTime() - todayMs) / 86400000);
        if (diff < 0 || diff > 7) return null;
        return { student: s, validUntil: vu, daysLeft: diff };
      })
      .filter((x): x is { student: Student; validUntil: string; daysLeft: number } => Boolean(x))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [paidStudents]);

  const startingBillingSoon = useMemo(() => {
    const nowParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const todayMs = new Date(`${nowParts}T12:00:00Z`).getTime();
    return students
      .map((s) => {
        if (s.isPaid) return null;
        const bStart = getBillingStartDateIso(s);
        if (!bStart) return null;
        const diff = Math.round((new Date(`${bStart}T12:00:00Z`).getTime() - todayMs) / 86400000);
        if (diff < 0 || diff > 7) return null;
        return { student: s, billingStartDate: bStart, daysLeft: diff };
      })
      .filter((x): x is { student: Student; billingStartDate: string; daysLeft: number } => Boolean(x))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [students]);

  const [tab, setTab] = useState<'hoy' | 'pagos' | 'academia'>('hoy');
  const [openSlotId, setOpenSlotId] = useState<string | null>(null);
  const todayYmd = useMemo(() => formatLocalYmd(new Date()), []);
  const weekStartTs = useMemo(() => getWeekStartTimestamp(new Date()), []);
  void studentSoftCap;
  void academyStudentCount;

  return (
    <div className="dash-wrap">
      <div className="dash-kpis">
        <button type="button" className="dash-kpi" onClick={() => onGo('students')}>
          <Users size={18} />
          <b>{students.length}</b>
          <span>Alumnos</span>
        </button>
        <button type="button" className="dash-kpi" onClick={() => onGo('payments')}>
          <Award size={18} />
          <b>{paid}</b>
          <span>Al día</span>
        </button>
        <button type="button" className={`dash-kpi${pending.length ? ' warn' : ''}`} onClick={() => onGo('students', 'PENDING')}>
          <CreditCard size={18} />
          <b>{pending.length}</b>
          <span>Pendientes</span>
        </button>
        <button type="button" className="dash-kpi" onClick={() => onGo('schedule')}>
          <Calendar size={18} />
          <b>{todaySlots.length}</b>
          <span>Clases hoy</span>
        </button>
      </div>

      {showWeeklyBirthdays && (
        <section className="dp-card dash-bday-card">
          <div className="dp-head">
            <div>
              <div className="dp-kicker">Cumpleaños</div>
              <h2>Esta semana</h2>
            </div>
            <span className="dash-bday-count">
              <Cake size={14} /> {weekBirths.length}
            </span>
          </div>
          {weekBirths.length === 0 ? (
            <div className="dash-empty">No hay cumpleaños esta semana.</div>
          ) : (
            <div>
              {weekBirths.map((row) => (
                <button key={row.student.id} type="button" className="dash-row" onClick={() => onOpenStudent(row.student)}>
                  <div className="dash-ava"><img src={avatarSrc(row.student.avatar)} alt="" /></div>
                  <div className="dash-who">
                    <strong>{row.student.name}</strong>
                    <span>
                      {discipline.usesBelts
                        ? (BELT_LABELS[row.student.belt] || BELTS.find((b) => b.id === row.student.belt)?.label || row.student.belt)
                        : (row.student.plan || 'Alumno')}
                      {row.turningAge ? ` · Cumple ${row.turningAge} años` : ''}
                    </span>
                  </div>
                  <em className={row.isToday ? 'ok dash-bday-today' : 'dash-bday-day'}>
                    {row.isToday ? '🎂 Hoy' : row.dayLabel}
                  </em>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="dp-card">
        <div className="dp-head">
          <div>
            <div className="dp-kicker">Resumen</div>
            <h2>{tab === 'hoy' ? 'Clases de hoy' : tab === 'pagos' ? 'Mensualidades' : 'Academia'}</h2>
          </div>
        </div>
        <PanelTabs
          name="resumen"
          value={tab}
          onChange={(id) => setTab(id as typeof tab)}
          items={[
            { id: 'hoy', label: 'Hoy' },
            { id: 'pagos', label: `Pendientes (${pending.length})` },
            { id: 'academia', label: discipline.usesBelts ? 'Grados' : 'Planes' },
          ]}
        />
        {tab === 'hoy' && (
          <div>
            {todaySlots.length === 0 && <div className="dash-empty">Sin clases hoy.</div>}
            {todaySlots.slice(0, 12).map((slot) => {
              const enrolled = getEnrolledStudentsForSlot(students, slot, todayYmd, weekStartTs);
              const isOpen = openSlotId === slot.id;
              const isFull = Boolean(slot.capacity && enrolled.length >= slot.capacity);
              return (
                <div key={slot.id} className="dash-slot-group">
                  <button
                    type="button"
                    className={`dash-row dash-slot-btn${isOpen ? ' is-open' : ''}`}
                    onClick={() => setOpenSlotId(isOpen ? null : slot.id)}
                  >
                    <div className="dash-time"><Clock size={14} /> {slot.startTime}</div>
                    <div className="dash-who">
                      <strong>{slot.name}</strong>
                      <span>{slot.teacher}</span>
                    </div>
                    <span className={`dash-slot-cap${isFull ? ' is-full' : enrolled.length > 0 ? ' is-some' : ''}`}>
                      <Users size={12} /> {enrolled.length}{slot.capacity ? `/${slot.capacity}` : ''}
                    </span>
                    <ChevronDown size={15} className={`dash-slot-chev${isOpen ? ' is-open' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="dash-roster">
                      {enrolled.length === 0 ? (
                        <div className="dash-roster-empty">Sin inscritos.</div>
                      ) : (
                        enrolled.map((st) => {
                          const paidOk = getStudentBillingStatus(st, INACTIVE_DAYS_THRESHOLD).state === 'PAID';
                          return (
                            <button
                              key={st.id}
                              type="button"
                              className="dash-roster-item"
                              onClick={() => onOpenStudent(st)}
                            >
                              <div className="dash-ava"><img src={avatarSrc(st.avatar)} alt="" /></div>
                              <div className="dash-who">
                                <strong>{st.name}</strong>
                                <span>
                                  {discipline.usesBelts
                                    ? (BELT_LABELS[st.belt] || BELTS.find((b) => b.id === st.belt)?.label || st.belt)
                                    : (st.plan || 'Alumno')}
                                </span>
                              </div>
                              <em className={paidOk ? 'ok' : ''}>{paidOk ? 'Al día' : 'Pendiente'}</em>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="dp-body">
              <button type="button" className="dash-link" onClick={() => onGo('schedule')}>Ver horarios</button>
            </div>
          </div>
        )}
        {tab === 'pagos' && (
          <div>
            {expiringSoon.length > 0 && (
              <div style={{ padding: '0.65rem 1rem 0.35rem', borderBottom: '1px solid var(--panel-border-light, rgba(0,0,0,0.06))' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#f59e0b', marginBottom: '0.35rem' }}>
                  Vencen en los próximos 7 días ({expiringSoon.length})
                </div>
                {expiringSoon.slice(0, 6).map((row) => (
                  <button key={row.student.id} type="button" className="dash-row" onClick={() => onOpenStudent(row.student)} style={{ paddingInline: 0 }}>
                    <div className="dash-ava"><img src={avatarSrc(row.student.avatar)} alt="" /></div>
                    <div className="dash-who">
                      <strong>{row.student.name}</strong>
                      <span>
                        {row.student.ficha?.activePromo?.title || row.student.plan || 'Plan'} · {row.validUntil}
                      </span>
                    </div>
                    <em style={{ color: '#f59e0b' }}>{row.daysLeft === 0 ? 'Vence hoy' : `En ${row.daysLeft}d`}</em>
                  </button>
                ))}
              </div>
            )}
            {startingBillingSoon.length > 0 && (
              <div style={{ padding: '0.65rem 1rem 0.35rem', borderBottom: '1px solid var(--panel-border-light, rgba(0,0,0,0.06))' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#0369a1', marginBottom: '0.35rem' }}>
                  Inician cobro en los próximos 7 días ({startingBillingSoon.length})
                </div>
                {startingBillingSoon.slice(0, 6).map((row) => (
                  <button key={row.student.id} type="button" className="dash-row" onClick={() => onOpenStudent(row.student)} style={{ paddingInline: 0 }}>
                    <div className="dash-ava"><img src={avatarSrc(row.student.avatar)} alt="" /></div>
                    <div className="dash-who">
                      <strong>{row.student.name}</strong>
                      <span>
                        {row.student.plan || 'Plan'} · Desde {row.billingStartDate}
                      </span>
                    </div>
                    <em style={{ color: '#0369a1' }}>{row.daysLeft === 0 ? 'Desde hoy' : `En ${row.daysLeft}d`}</em>
                  </button>
                ))}
              </div>
            )}
            {pending.length === 0 && expiringSoon.length === 0 && startingBillingSoon.length === 0 && <div className="dash-empty">Nadie con pago pendiente.</div>}
            {pending.slice(0, 8).map((s) => (
              <button key={s.id} type="button" className="dash-row" onClick={() => onOpenStudent(s)}>
                <div className="dash-ava"><img src={avatarSrc(s.avatar)} alt="" /></div>
                <div className="dash-who">
                  <strong>{s.name}</strong>
                  <span>{discipline.usesBelts ? (BELT_LABELS[s.belt] || BELTS.find((b) => b.id === s.belt)?.label || s.belt) : (s.plan || 'Sin plan')}</span>
                </div>
                <em>Pendiente</em>
              </button>
            ))}
            <div className="dp-body">
              <button type="button" className="dash-link" onClick={() => onGo('payments')}>Ver finanzas</button>
            </div>
          </div>
        )}
        {tab === 'academia' && (
          <div className="dp-body">
            {discipline.usesBelts ? (
              <div className="dash-belts">
                {academyBelts.map((b) => {
                  const n = students.filter((s) => s.belt === b.id).length;
                  return (
                    <div key={b.id} className="dash-belt">
                      <span className={`dash-dot belt-${b.id.toLowerCase()}`} />
                      <strong>{b.label}</strong>
                      <i style={{ width: `${(n / maxBelt) * 100}%` }} />
                      <em>{n}</em>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="dash-belts">
                {planBreakdown.length === 0 ? (
                  <div className="dash-empty">Sin planes activos registrados aún.</div>
                ) : (
                  planBreakdown.map(([planName, n]) => (
                    <div key={planName} className="dash-belt">
                      <span className="dash-dot" style={{ background: 'var(--logo-green, #006970)' }} />
                      <strong>{planName}</strong>
                      <i style={{ width: `${(n / maxPlan) * 100}%` }} />
                      <em>{n}</em>
                    </div>
                  ))
                )}
              </div>
            )}
            {births.map((row) => (
              <button key={row.student.id} type="button" className="dash-row" onClick={() => onOpenStudent(row.student)}>
                <div className="dash-who">
                  <strong>{row.student.name}</strong>
                  <span>{row.isToday ? 'Cumple hoy' : row.next.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}</span>
                </div>
              </button>
            ))}
            <button type="button" className="dash-link" onClick={() => onGo(discipline.usesBelts ? 'grades' : 'payments')}>
              {discipline.usesBelts ? 'Ver grados' : 'Ver finanzas'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
