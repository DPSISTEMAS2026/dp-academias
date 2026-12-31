import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, Plus, Save, Trash2, Users, X } from 'lucide-react';
import type { ClassAudience, ClassSlot, Student } from './types';
import { CLASS_NAMES, DAYS, TEACHERS, defaultCapacity, findConflicts, isOpenMat, nextFreeSlot } from './data/schedule';
import { getAcademyDiscipline } from './data/academyDiscipline';
import { getEnrolledStudentsForSlot, getUpcomingDays, getWeekStartTimestamp } from './data/bookingWindow';
import { getStudentBillingStatus, INACTIVE_DAYS_THRESHOLD } from './data/studentStatus';
import { BELT_LABELS } from './data/grades';
import { DEMO_LOCK, DEMO_MSG } from './demo';
import { avatarSrc, BRAND } from './brand';
import PanelTabs from './PanelTabs';
import './SchedulePanel.css';
import './panel-shell.css';

type Props = {
  slots: ClassSlot[];
  sedes: { id: number; name: string }[];
  activeSedeId: number | null;
  saving: boolean;
  onSave: (slots: ClassSlot[]) => void;
  academyName?: string;
  academyLogo?: string;
  academySlug?: string;
  students?: Student[];
  onOpenStudent?: (student: Student) => void;
};

export default function SchedulePanel({
  slots,
  sedes,
  activeSedeId,
  saving,
  onSave,
  academyName,
  academyLogo,
  academySlug,
  students = [],
  onOpenStudent,
}: Props) {
  const discipline = getAcademyDiscipline(academySlug);
  const isBoxing = discipline.kind === 'boxing';
  const [draft, setDraft] = useState<ClassSlot[]>(slots);
  const [saveHint, setSaveHint] = useState('');
  const [newIds, setNewIds] = useState<string[]>([]);
  const [flash, setFlash] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [tab, setTab] = useState<'inscritos' | 'clases' | 'pieza'>('inscritos');
  const upcomingDays = useMemo(() => getUpcomingDays(new Date(), 7), []);
  const weekStartTs = useMemo(() => getWeekStartTimestamp(new Date()), []);
  const [selectedYmd, setSelectedYmd] = useState(() => upcomingDays[0]?.ymd || '');
  const [posterOpen, setPosterOpen] = useState(false);
  const [compactPoster, setCompactPoster] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 860,
  );
  const newRowRef = useRef<HTMLTableRowElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(slots);
    setNewIds([]);
  }, [slots]);

  const conflicts = useMemo(() => findConflicts(draft), [draft]);
  const newestId = newIds[0] || '';

  useEffect(() => {
    if (!newestId) return;
    const row = newRowRef.current;
    const input = nameInputRef.current;
    row?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    input?.focus();
    input?.select();
  }, [newestId]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 859px)');
    const apply = () => setCompactPoster(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (!posterOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPosterOpen(false); };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('ig-poster-open');
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('ig-poster-open');
      document.body.style.overflow = prev;
    };
  }, [posterOpen]);

  const setRow = (id: string, patch: Partial<ClassSlot>) => {
    setDraft((prev) => prev.map((row) => {
      if (row.id !== id) return row;
      const next = { ...row, ...patch };
      if (patch.name !== undefined && isOpenMat(patch.name)) next.capacity = null;
      return next;
    }));
  };

  const suggestedClassNames = useMemo(() => {
    const existing = draft.map((s) => s.name.trim()).filter(Boolean);
    const base = isBoxing
      ? ['Boxeo', 'Boxeo Femenino', 'Cardio Boxing', 'Training', 'Combate']
      : discipline.kind === 'judo'
        ? ['Judo Infantil', 'Judo Juvenil', 'Judo Adultos', 'Judo']
        : CLASS_NAMES;
    return Array.from(new Set([...existing, ...base]));
  }, [draft, isBoxing, discipline.kind]);

  const suggestedTeachers = useMemo(() => {
    const existing = draft.map((s) => s.teacher.trim()).filter(Boolean);
    if (existing.length > 0) return Array.from(new Set(existing));
    return isBoxing ? ['Entrenador / Entrenadora'] : TEACHERS;
  }, [draft, isBoxing]);

  const addRow = () => {
    const defaultTeacher = draft.map((s) => s.teacher.trim()).find(Boolean) || (isBoxing ? '' : 'Entrenador 1');
    const created = {
      ...nextFreeSlot(draft, activeSedeId || sedes[0]?.id || 1, draft.length + 1),
      name: '',
      teacher: defaultTeacher,
      capacity: isBoxing ? 16 : 20,
    };
    setDraft((prev) => [created, ...prev]);
    setNewIds((prev) => [created.id, ...prev]);
    setFlash(`Clase añadida: ${created.day} ${created.startTime}–${created.endTime}.`);
    setSaveHint('');
  };

  const removeRow = (id: string) => {
    if (DEMO_LOCK && !String(id).startsWith('tmp-')) {
      setSaveHint(DEMO_MSG.classes);
      return;
    }
    setDraft((prev) => prev.filter((row) => row.id !== id));
    setNewIds((prev) => prev.filter((nid) => nid !== id));
  };

  const addedRows = useMemo(
    () => draft.filter((row) => newIds.includes(row.id)),
    [draft, newIds],
  );

  const handleSave = () => {
    if (draft.some((row) => !row.name.trim())) {
      setSaveHint('Hay una clase sin nombre.');
      return;
    }
    if (conflicts.size > 0) {
      setSaveHint('Hay clases que se pisan.');
      return;
    }
    setSaveHint('');
    setFlash('');
    if (addedRows.length > 0) {
      setConfirmOpen(true);
      return;
    }
    onSave(draft);
  };

  const confirmSave = () => {
    setConfirmOpen(false);
    onSave(draft);
  };

  const posterDays = DAYS;
  const timeRows = useMemo(() => {
    const uniq = Array.from(new Set(draft.map((s) => `${s.startTime}-${s.endTime}`)));
    return uniq.sort();
  }, [draft]);

  const scopedSlots = useMemo(() => {
    if (!activeSedeId) return slots;
    return slots.filter((s) => Number(s.sedeId) === Number(activeSedeId));
  }, [slots, activeSedeId]);

  const dayRosters = useMemo(() => {
    return upcomingDays.map((dayOpt) => {
      const dayClasses = scopedSlots
        .filter((s) => s.day === dayOpt.weekday)
        .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)))
        .map((slot) => ({
          slot,
          enrolled: getEnrolledStudentsForSlot(students, slot, dayOpt.ymd, weekStartTs),
        }));
      const totalEnrolled = dayClasses.reduce((sum, item) => sum + item.enrolled.length, 0);
      return { day: dayOpt, classes: dayClasses, totalEnrolled };
    });
  }, [upcomingDays, scopedSlots, students, weekStartTs]);

  const activeDayRoster = dayRosters.find((d) => d.day.ymd === selectedYmd) || dayRosters[0];

  return (
    <div className="sch-wrap">
      <section className="sch-card">
        <header className="sch-head">
          <div>
            <div className="sch-kicker">Horarios</div>
            <h2>{tab === 'inscritos' ? 'Inscritos' : tab === 'clases' ? 'Clases' : 'Historia'}</h2>
            <p className="sch-count">
              {tab === 'inscritos' && activeDayRoster
                ? `${activeDayRoster.day.weekday} ${activeDayRoster.day.shortDate} · ${activeDayRoster.totalEnrolled} inscrito${activeDayRoster.totalEnrolled === 1 ? '' : 's'}`
                : `${draft.length} clase${draft.length === 1 ? '' : 's'}`}
            </p>
          </div>
          {tab === 'clases' && (
            <div className="sch-actions">
              <button type="button" className="sch-btn" onClick={addRow}>
                <Plus size={15} /> Nueva clase
              </button>
              <button type="button" className="sch-btn primary" disabled={saving} onClick={handleSave}>
                <Save size={15} /> Guardar horario
              </button>
            </div>
          )}
        </header>
        {flash && tab === 'clases' && <div className="sch-flash">{flash}</div>}
        {conflicts.size > 0 && tab === 'clases' && (
          <div className="sch-banner">
            {conflicts.size} clase{conflicts.size === 1 ? '' : 's'} se pisan (misma sede o mismo profesor). No se puede guardar así.
          </div>
        )}
        {saveHint && tab === 'clases' && <div className="sch-banner">{saveHint}</div>}
        <PanelTabs
          name="horarios"
          value={tab}
          onChange={(id) => setTab(id as typeof tab)}
          items={[
            { id: 'inscritos', label: 'Inscritos' },
            { id: 'clases', label: 'Clases' },
            { id: 'pieza', label: 'Historia' },
          ]}
        />
        {tab === 'inscritos' && activeDayRoster && (
          <div className="sch-roster-wrap">
            <div className="sch-day-strip" role="tablist" aria-label="Días">
              {dayRosters.map(({ day, classes, totalEnrolled }) => {
                const isOn = day.ymd === activeDayRoster.day.ymd;
                return (
                  <button
                    key={day.ymd}
                    type="button"
                    role="tab"
                    aria-selected={isOn}
                    className={`sch-day-pill${isOn ? ' is-on' : ''}${classes.length === 0 ? ' is-empty' : ''}`}
                    onClick={() => setSelectedYmd(day.ymd)}
                  >
                    <strong>{day.isToday ? 'Hoy' : day.isTomorrow ? 'Mañana' : day.shortDay}</strong>
                    <span>{day.shortDate}</span>
                    {totalEnrolled > 0 && <em>{totalEnrolled}</em>}
                  </button>
                );
              })}
            </div>

            {activeDayRoster.classes.length === 0 ? (
              <div className="sch-roster-empty">Sin clases este día.</div>
            ) : (
              <div className="sch-roster-list">
                {activeDayRoster.classes.map(({ slot, enrolled }) => {
                  const isFull = Boolean(slot.capacity && enrolled.length >= slot.capacity);
                  return (
                    <article key={slot.id} className="sch-class-card">
                      <div className="sch-class-head">
                        <div className="sch-class-time">
                          <Clock size={13} />
                          <div>
                            <b>{slot.startTime}</b>
                            {slot.endTime && <small>{slot.endTime}</small>}
                          </div>
                        </div>
                        <div className="sch-class-meta">
                          <strong>{slot.name}</strong>
                          <span>{slot.teacher}</span>
                        </div>
                        <span className={`sch-cap-badge${isFull ? ' is-full' : enrolled.length > 0 ? ' is-some' : ''}`}>
                          <Users size={12} /> {enrolled.length}{slot.capacity ? `/${slot.capacity}` : ''}
                        </span>
                      </div>

                      {enrolled.length === 0 ? (
                        <div className="sch-enrolled-none">Sin inscritos.</div>
                      ) : (
                        <div className="sch-enrolled-list">
                          {enrolled.map((st, idx) => {
                            const paidOk = getStudentBillingStatus(st, INACTIVE_DAYS_THRESHOLD).state === 'PAID';
                            return (
                              <button
                                key={st.id}
                                type="button"
                                className="sch-enrolled-row"
                                onClick={() => onOpenStudent?.(st)}
                              >
                                <span className="sch-enrolled-num">{idx + 1}</span>
                                <div className="sch-enrolled-ava">
                                  <img src={avatarSrc(st.avatar)} alt="" />
                                </div>
                                <div className="sch-enrolled-who">
                                  <strong>{st.name}</strong>
                                  <span>
                                    {discipline.usesBelts
                                      ? (BELT_LABELS[st.belt] || st.belt)
                                      : (st.plan || 'Alumno')}
                                  </span>
                                </div>
                                <em className={paidOk ? 'ok' : ''}>{paidOk ? 'Al día' : 'Pendiente'}</em>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {tab === 'clases' && (
        <div className="sch-table-wrap">
          <table className="sch-table">
            <thead>
              <tr>
                <th>Clase</th>
                <th>Día</th>
                <th>Horario</th>
                <th>Profesor</th>
                <th>Sede</th>
                <th>Grupo</th>
                <th>Cupo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr className="sch-add-row">
                <td colSpan={8}>
                  <button type="button" onClick={addRow}>
                    <Plus size={16} /> Añadir clase al horario
                  </button>
                </td>
              </tr>
              {draft.length === 0 && (
                <tr>
                  <td colSpan={8}>Sin clases.</td>
                </tr>
              )}
              {draft.map((row) => {
                const isNew = newIds.includes(row.id);
                return (
                <tr
                  key={row.id}
                  ref={row.id === newestId ? newRowRef : undefined}
                  className={`${conflicts.has(row.id) ? 'is-conflict' : ''} ${isNew ? 'is-new' : ''}`.trim()}
                  title={(conflicts.get(row.id) || []).join(' · ')}
                >
                  <td>
                    <div className="sch-name-cell">
                      {isNew && <span className="sch-new-tag">Nueva</span>}
                      <input
                        ref={row.id === newestId ? nameInputRef : undefined}
                        list="sch-class-names"
                        value={row.name}
                        placeholder="Nombre de la clase"
                        onChange={(e) => setRow(row.id, { name: e.target.value, capacity: defaultCapacity(e.target.value) })}
                      />
                    </div>
                  </td>
                  <td>
                    <select value={row.day} onChange={(e) => setRow(row.id, { day: e.target.value })}>
                      {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </td>
                  <td>
                    <div className="sch-time">
                      <input type="time" value={row.startTime} onChange={(e) => setRow(row.id, { startTime: e.target.value })} />
                      <span>—</span>
                      <input type="time" value={row.endTime} onChange={(e) => setRow(row.id, { endTime: e.target.value })} />
                    </div>
                  </td>
                  <td>
                    <input
                      list="sch-teachers"
                      value={row.teacher}
                      onChange={(e) => setRow(row.id, { teacher: e.target.value })}
                    />
                  </td>
                  <td>
                    <select value={String(row.sedeId)} onChange={(e) => setRow(row.id, { sedeId: Number(e.target.value) })}>
                      {sedes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <select value={row.audience} onChange={(e) => setRow(row.id, { audience: e.target.value as ClassAudience })}>
                      <option value="ADULTS">Adultos</option>
                      <option value="KIDS">Kids</option>
                      <option value="BOTH">Todos</option>
                    </select>
                  </td>
                  <td>
                    <div className="sch-cupo">
                      <select
                        value={row.capacity == null ? 'unlimited' : 'limited'}
                        onChange={(e) => setRow(row.id, { capacity: e.target.value === 'unlimited' ? null : defaultCapacity(row.name) || 20 })}
                      >
                        <option value="limited">Limitado</option>
                        <option value="unlimited">Sin límite</option>
                      </select>
                      {row.capacity != null && (
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={row.capacity}
                          onChange={(e) => setRow(row.id, { capacity: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                        />
                      )}
                    </div>
                  </td>
                  <td>
                    <button type="button" className="sch-icon-btn" onClick={() => removeRow(row.id)} aria-label="Eliminar clase">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
        <datalist id="sch-class-names">
          {suggestedClassNames.map((n) => <option key={n} value={n} />)}
        </datalist>
        <datalist id="sch-teachers">
          {suggestedTeachers.map((n) => <option key={n} value={n} />)}
        </datalist>
        {tab === 'pieza' && (
        <div className="sch-ig">
          <h3>Historia</h3>
          <button type="button" className="sch-ig-hit" onClick={() => setPosterOpen(true)}>
            <IgPoster slots={draft} days={posterDays} times={timeRows} academyName={academyName} academyLogo={academyLogo} compact />
            <span className="sch-ig-tap">Agrandar</span>
          </button>
        </div>
        )}
        {confirmOpen && createPortal(
          <div className="sch-confirm-backdrop" role="dialog" aria-modal="true" aria-label="Confirmar horario" onClick={() => setConfirmOpen(false)}>
            <div className="sch-confirm-box" onClick={(e) => e.stopPropagation()}>
              <h3>Guardar horario</h3>
              <p>
                {addedRows.length === 1
                  ? 'Se agregará 1 clase nueva:'
                  : `Se agregarán ${addedRows.length} clases nuevas:`}
              </p>
              <ul className="sch-confirm-list">
                {addedRows.map((row) => (
                  <li key={row.id}>
                    <strong>{row.name}</strong>
                    <span>{row.day} · {row.startTime}–{row.endTime}</span>
                  </li>
                ))}
              </ul>
              <div className="sch-confirm-actions">
                <button type="button" className="sch-btn" onClick={() => setConfirmOpen(false)}>
                  Cancelar
                </button>
                <button type="button" className="sch-btn primary" disabled={saving} onClick={confirmSave}>
                  Confirmar
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
        {posterOpen && createPortal(
          <div className="sch-ig-lightbox" role="dialog" aria-label="Horario semanal">
            <button type="button" className="sch-ig-close" onClick={() => setPosterOpen(false)} aria-label="Cerrar">
              <X size={18} />
            </button>
            <div className="sch-ig-stage">
              <IgPoster slots={draft} days={posterDays} times={timeRows} academyName={academyName} academyLogo={academyLogo} large compact={compactPoster} />
            </div>
          </div>,
          document.body,
        )}
      </section>
    </div>
  );
}

const DAY_SHORT: Record<string, string> = {
  Lunes: 'LUN',
  Martes: 'MAR',
  Miércoles: 'MIÉ',
  Jueves: 'JUE',
  Viernes: 'VIE',
  Sábado: 'SÁB',
  Domingo: 'DOM',
};

function posterLabel(name: string, compact: boolean) {
  if (!compact) return name;
  return name
    .replace(/Jiu[\s-]?Jitsu/gi, 'JJ')
    .replace(/Kickboxing/gi, 'Kick')
    .replace(/Boxeo/gi, 'Box')
    .replace(/\s+·\s+/g, ' · ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function IgPoster({
  slots,
  days,
  times,
  academyName,
  academyLogo,
  large = false,
  compact = false,
}: {
  slots: ClassSlot[];
  days: string[];
  times: string[];
  academyName?: string;
  academyLogo?: string;
  large?: boolean;
  compact?: boolean;
}) {
  const title = academyName || BRAND.academy;
  const logo = academyLogo || BRAND.logoMark;
  return (
    <article className={`sch-poster${large ? ' is-lg' : ''}${compact ? ' is-compact' : ''}`}>
      <img className="sch-poster-logo" src={logo} alt={title} />
      <div className="sch-poster-academy">{title}</div>
      <div className="sch-grid">
        <div className="head">{compact ? '' : 'Hora'}</div>
        {days.map((d) => <div key={d} className="head">{DAY_SHORT[d] || d.slice(0, 3).toUpperCase()}</div>)}
        {times.map((range) => {
          const [start, end] = range.split('-');
          return (
            <Fragment key={range}>
              <div className="time"><b>{start}</b>{compact ? null : <span>{end}</span>}</div>
              {days.map((day) => {
                const hit = slots.find((s) => s.day === day && s.startTime === start && s.endTime === end);
                return <div key={`${range}-${day}`} className="cell">{hit ? posterLabel(hit.name, compact) : ''}</div>;
              })}
            </Fragment>
          );
        })}
      </div>
      <div className="sch-poster-foot">Horario semanal</div>
    </article>
  );
}
