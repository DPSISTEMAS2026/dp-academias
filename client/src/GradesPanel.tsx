import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import type { Belt, GradeEvent, Student } from './types';
import {
  BELT_HEX,
  BELT_LABELS,
  JUDO_KYU_LABELS,
  addMonths,
  beltOrderForAcademy,
  beltPathFor,
  beltTextColor,
  formatShortDate,
  isJudoAcademy,
  stripeLabel,
  withProgress,
} from './data/grades';
import PanelTabs from './PanelTabs';
import './GradesPanel.css';
import './panel-shell.css';

type Props = {
  students: Student[];
  academySlug?: string | null;
  onSave: (student: Student) => Promise<boolean> | void;
};

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nextBeltFor(student: Student, academySlug?: string | null): Belt | null {
  const path = beltPathFor(student, academySlug);
  const idx = path.indexOf(student.belt);
  if (idx < 0 || idx >= path.length - 1) return null;
  return path[idx + 1];
}

export default function GradesPanel({ students, academySlug, onSave }: Props) {
  const [belt, setBelt] = useState('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const judo = isJudoAcademy(academySlug);
  const beltList = beltOrderForAcademy(academySlug);

  const rows = useMemo(
    () => students.map(withProgress).filter((s) => belt === 'ALL' || s.belt === belt),
    [students, belt]
  );

  const commitStudent = async (next: Student) => {
    const id = String(next.id);
    setSavingId(id);
    try {
      await onSave(next);
      setSavedId(id);
      window.setTimeout(() => {
        setSavedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } finally {
      setSavingId((cur) => (cur === id ? null : cur));
    }
  };

  const handleAddStripe = (student: Student) => {
    const base = withProgress(student);
    const currentStripes = Math.min(4, Math.max(0, base.progress?.stripes || 0));
    if (currentStripes >= 4) return;
    const nextStripes = currentStripes + 1;
    const date = todayIso();
    const label = `Cinturón ${BELT_LABELS[base.belt].toLowerCase()} · ${stripeLabel(nextStripes)}`;
    const entry: GradeEvent = {
      id: `stripe-${Date.now()}`,
      label,
      belt: base.belt,
      stripes: nextStripes,
      date,
    };
    const nextHistory = [...(base.progress?.history || []), entry];
    const next: Student = {
      ...base,
      lastGrade: stripeLabel(nextStripes),
      graduationDate: date,
      progress: {
        ...base.progress!,
        stripes: nextStripes,
        history: nextHistory,
      },
    };
    void commitStudent(next);
  };

  const handlePromoteBelt = (student: Student) => {
    const base = withProgress(student);
    const nextBelt = nextBeltFor(base, academySlug);
    if (!nextBelt) return;
    const ok = window.confirm(
      `¿Ascender a ${base.name} a cinturón ${BELT_LABELS[nextBelt]}? Se guardará en el registro y sus grados volverán a 0.`
    );
    if (!ok) return;
    const date = todayIso();
    const nextEval = addMonths(date, 6);
    const entry: GradeEvent = {
      id: `belt-${Date.now()}`,
      label: `Ascenso a cinturón ${BELT_LABELS[nextBelt].toLowerCase()}`,
      belt: nextBelt,
      stripes: 0,
      date,
    };
    const nextHistory = [...(base.progress?.history || []), entry];
    const next: Student = {
      ...base,
      belt: nextBelt,
      lastGrade: '',
      graduationDate: date,
      evaluationDate: nextEval,
      progress: {
        ...base.progress!,
        stripes: 0,
        evaluationDate: nextEval,
        history: nextHistory,
      },
    };
    void commitStudent(next);
  };

  const handleChangeBeltManual = (student: Student, newBelt: Belt) => {
    const base = withProgress(student);
    if (base.belt === newBelt) return;
    const date = todayIso();
    const entry: GradeEvent = {
      id: `belt-${Date.now()}`,
      label: `Cinturón ${BELT_LABELS[newBelt].toLowerCase()}`,
      belt: newBelt,
      stripes: 0,
      date,
    };
    const next: Student = {
      ...base,
      belt: newBelt,
      lastGrade: '',
      graduationDate: date,
      progress: {
        ...base.progress!,
        stripes: 0,
        history: [...(base.progress?.history || []), entry],
      },
    };
    void commitStudent(next);
  };

  const handleRemoveHistoryEvent = (student: Student, eventId: string) => {
    const base = withProgress(student);
    const nextHistory = (base.progress?.history || []).filter((ev) => ev.id !== eventId);
    const lastSameBelt = [...nextHistory].reverse().find((ev) => ev.belt === base.belt);
    const nextStripes = lastSameBelt ? Math.min(4, Math.max(0, lastSameBelt.stripes || 0)) : 0;
    const next: Student = {
      ...base,
      lastGrade: nextStripes > 0 ? stripeLabel(nextStripes) : '',
      progress: {
        ...base.progress!,
        stripes: nextStripes,
        history: nextHistory,
      },
    };
    void commitStudent(next);
  };

  const patchDates = (student: Student, field: 'joinDate' | 'evaluationDate', value: string) => {
    const base = withProgress(student);
    const next: Student = {
      ...base,
      joinDate: field === 'joinDate' ? value : base.joinDate,
      evaluationDate: field === 'evaluationDate' ? value : (base.evaluationDate || base.progress?.evaluationDate),
      progress: {
        ...base.progress!,
        evaluationDate: field === 'evaluationDate' ? value : (base.progress?.evaluationDate || ''),
      },
    };
    void commitStudent(next);
  };

  return (
    <div className="gr-wrap">
      <section className="gr-card">
        <div className="gr-head">
          <div>
            <div className="gr-kicker">Grados</div>
            <h2>Cinturones y graduaciones</h2>
          </div>
        </div>
        <PanelTabs
          name="grados"
          value={belt}
          onChange={setBelt}
          items={[
            { id: 'ALL', label: 'Todos' },
            ...beltList.map((b) => ({ id: b, label: BELT_LABELS[b] })),
          ]}
        />
        <div className="gr-table-head">
          <span>Alumno</span>
          <span>Grados y ascenso</span>
          <span>Ingreso</span>
          <span>Evaluación</span>
        </div>
        {rows.length === 0 && (
          <div className="gr-empty">No hay alumnos en este cinturón.</div>
        )}
        {rows.map((s) => {
          const id = String(s.id);
          const stripes = Math.min(4, Math.max(0, s.progress?.stripes || 0));
          const evalDate = s.progress?.evaluationDate || s.evaluationDate || '';
          const nextBelt = nextBeltFor(s, academySlug);
          const history = s.progress?.history || [];
          const isOpen = expandedId === id;
          const isBusy = savingId === id;
          const isSaved = savedId === id;

          return (
            <div className="gr-item" key={id}>
              <div className="gr-row">
                <div className="gr-student">
                  <div className="gr-name-line">
                    <span className="gr-name">{s.name}</span>
                    {isSaved && <span className="gr-saved">Guardado</span>}
                  </div>
                  <div className="gr-rank-line">
                    <span
                      className={`gr-belt-pill belt-${s.belt}`}
                      style={{
                        background: BELT_HEX[s.belt],
                        color: beltTextColor(s.belt),
                        borderColor: (s.belt === 'WHITE' || s.belt === 'YELLOW') ? 'rgba(22,22,22,0.18)' : 'transparent',
                      }}
                    >
                      {BELT_LABELS[s.belt]}{judo && JUDO_KYU_LABELS[s.belt] ? ` · ${JUDO_KYU_LABELS[s.belt]}` : ''}
                    </span>
                    <span className="gr-stripes" aria-label={stripeLabel(stripes)}>
                      {[0, 1, 2, 3].map((n) => (
                        <i key={n} className={n < stripes ? 'on' : ''} />
                      ))}
                    </span>
                    <span className="gr-stripe-text">{stripeLabel(stripes)}</span>
                  </div>
                  <button
                    type="button"
                    className="gr-hist-toggle"
                    onClick={() => setExpandedId(isOpen ? null : id)}
                  >
                    {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    Registro ({history.length})
                  </button>
                </div>

                <div className="gr-actions">
                  <button
                    type="button"
                    className="gr-btn gr-btn-stripe"
                    disabled={isBusy || stripes >= 4}
                    onClick={() => handleAddStripe(s)}
                    title={stripes >= 4 ? 'Ya tiene 4 grados' : `Otorgar ${stripeLabel(stripes + 1)}`}
                  >
                    <Plus size={14} />
                    {stripes >= 4 ? '4/4 grados' : '+ Grado'}
                  </button>
                  <button
                    type="button"
                    className="gr-btn gr-btn-promote"
                    disabled={isBusy || !nextBelt}
                    onClick={() => handlePromoteBelt(s)}
                    title={nextBelt ? `Ascender a cinturón ${BELT_LABELS[nextBelt]}` : 'Cinturón máximo'}
                  >
                    {nextBelt ? (
                      <>
                        {BELT_LABELS[nextBelt]} <ArrowRight size={14} />
                      </>
                    ) : (
                      'Máximo'
                    )}
                  </button>
                </div>

                <label className="gr-date">
                  <span>Ingreso</span>
                  <input
                    type="date"
                    value={s.joinDate || ''}
                    onChange={(e) => patchDates(s, 'joinDate', e.target.value)}
                  />
                </label>

                <label className="gr-date">
                  <span>Evaluación</span>
                  <input
                    type="date"
                    value={evalDate}
                    onChange={(e) => patchDates(s, 'evaluationDate', e.target.value)}
                  />
                </label>
              </div>

              {isOpen && (
                <div className="gr-drawer">
                  <div className="gr-drawer-top">
                    <span className="gr-drawer-title">Historial de grados</span>
                    <label className="gr-manual-belt">
                      <span>Cinturón:</span>
                      <select
                        value={s.belt}
                        disabled={isBusy}
                        onChange={(e) => handleChangeBeltManual(s, e.target.value as Belt)}
                      >
                        {beltList.map((b) => (
                          <option key={b} value={b}>{BELT_LABELS[b]}{judo && JUDO_KYU_LABELS[b] ? ` (${JUDO_KYU_LABELS[b]})` : ''}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {history.length === 0 ? (
                    <div className="gr-drawer-empty">Sin registros aún.</div>
                  ) : (
                    <div className="gr-hist-list">
                      {[...history].reverse().map((ev) => (
                        <div className="gr-hist-item" key={ev.id}>
                          <div className="gr-hist-left">
                            <span
                              className="gr-hist-dot"
                              style={{
                                background: BELT_HEX[ev.belt] || '#94a3b8',
                                borderColor: ev.belt === 'WHITE' ? 'rgba(22,22,22,0.25)' : 'transparent',
                              }}
                            />
                            <strong>{ev.label}</strong>
                          </div>
                          <div className="gr-hist-right">
                            <span>{formatShortDate(ev.date)}</span>
                            <button
                              type="button"
                              className="gr-hist-del"
                              title="Eliminar registro"
                              disabled={isBusy}
                              onClick={() => handleRemoveHistoryEvent(s, ev.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
