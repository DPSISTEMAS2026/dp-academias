import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Play, SlidersHorizontal, Trash2, Upload, Youtube } from 'lucide-react';
import type { Belt, Student, Video } from './types';
import { getAcademyDiscipline } from './data/academyDiscipline';
import { BELT_LABELS, beltOrderForAcademy } from './data/grades';
import PanelTabs from './PanelTabs';
import { uploadAcademyFile, uploadAcademyImage } from './uploadAcademyImage';
import {
  extractYouTubeId,
  formatVideoAccessLabel,
  inspectLocalVideo,
  isDirectVideoUrl,
  isStudentEligibleForVideo,
  normalizePlanKey,
  sortVideosBySequence,
  uploadAcademyVideo,
} from './videoMedia';
import './LibraryPanel.css';
import './panel-shell.css';

type ProgressRow = {
  studentId: string;
  videoId?: string;
  progress: number;
  views: number;
  saved: boolean;
};

type PromotionSummary = {
  id: number;
  code: string;
  title: string;
  promo_type: 'multimonth' | 'discount';
  is_active: boolean;
};

type Props = {
  apiUrl: string;
  videos: Video[];
  students: Student[];
  academySlug?: string;
  promotions?: PromotionSummary[];
  onVideosChange: (next: Video[]) => void;
  onPlayVideo?: (video: Video) => void;
};

const LASERENA_PLANS = [
  'Plan Mensual Full',
  'Boxeo Online',
  'Boxeo Femenino',
  'Plan Clientas Antiguas',
  'Pase Diario',
];

const emptyForm = (defaultDiscipline = 'Jiu-Jitsu', usesBelts = true): Omit<Video, 'id'> => ({
  title: '',
  description: '',
  url: '',
  thumbnail: '',
  targetAudience: 'BOTH',
  category: 'Técnicas',
  format: 'video',
  discipline: defaultDiscipline,
  belts: usesBelts ? ['WHITE', 'BLUE'] : [],
  allowedPlans: [],
  allowedStudents: [],
  unlockAfterVideoId: null,
  sortOrder: 0,
  authorizedOnly: true,
  duration: '',
});

export default function LibraryPanel({ apiUrl, videos, students, academySlug, promotions = [], onVideosChange, onPlayVideo }: Props) {
  const discipline = getAcademyDiscipline(academySlug);
  const isLaSerena = String(academySlug || '').toLowerCase() === 'escueladeboxeolaserena';
  const beltChoices = beltOrderForAcademy(academySlug).map((id) => ({ id, label: BELT_LABELS[id] || id }));

  const orderedVideos = useMemo(() => sortVideosBySequence(videos), [videos]);
  const promoChoices = useMemo(
    () => (promotions || []).map((p) => ({ value: `promo:${p.code}`, label: p.title, code: p.code, active: p.is_active })),
    [promotions]
  );

  const planChoices = useMemo(() => {
    const base = isLaSerena ? [...LASERENA_PLANS] : [];
    const seen = new Set(base.map(normalizePlanKey));
    for (const s of students) {
      const clean = String(s.plan || '')
        .replace(/\s*\(Desc\.\s*\d+%\s*-\s*[^)]+\)\s*$/i, '')
        .trim();
      const key = normalizePlanKey(clean);
      if (clean && key && !seen.has(key)) {
        seen.add(key);
        base.push(clean);
      }
    }
    return base;
  }, [students, isLaSerena]);

  const [form, setForm] = useState(() => emptyForm(discipline.defaultDiscipline, discipline.usesBelts));
  const [videoSource, setVideoSource] = useState<'youtube' | 'upload'>('youtube');
  const [selectedId, setSelectedId] = useState(orderedVideos[0]?.id || '');
  const [allProgress, setAllProgress] = useState<ProgressRow[]>([]);
  const [hint, setHint] = useState('');
  const [hintError, setHintError] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [tab, setTab] = useState<'seguimiento' | 'alumnos' | 'publicar'>(videos.length > 0 ? 'seguimiento' : 'publicar');

  // Filtros de seguimiento y buscadores de alumnos
  const [trackFilter, setTrackFilter] = useState<'all' | 'done' | 'progress' | 'unseen'>('all');
  const [trackQuery, setTrackQuery] = useState('');
  const [formStudentQuery, setFormStudentQuery] = useState('');
  const [studentSummaryQuery, setStudentSummaryQuery] = useState('');

  // Edición de acceso/prerrequisito en material ya publicado
  const [editingAccess, setEditingAccess] = useState(false);
  const [editDraft, setEditDraft] = useState<{
    allowedPlans: string[];
    allowedStudents: string[];
    unlockAfterVideoId: string | null;
    authorizedOnly: boolean;
  }>({ allowedPlans: [], allowedStudents: [], unlockAfterVideoId: null, authorizedOnly: true });
  const [editStudentQuery, setEditStudentQuery] = useState('');
  const [savingAccess, setSavingAccess] = useState(false);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      discipline: discipline.disciplineOptions.includes(prev.discipline || '')
        ? prev.discipline
        : discipline.defaultDiscipline,
      belts: discipline.usesBelts ? prev.belts : [],
    }));
  }, [academySlug]);

  const selected = orderedVideos.find((v) => v.id === selectedId) || orderedVideos[0];

  useEffect(() => {
    fetch(`${apiUrl}/api/material-progress`)
      .then((r) => r.json())
      .then((d) => setAllProgress(Array.isArray(d) ? d : []))
      .catch(() => setAllProgress([]));
  }, [apiUrl, videos.length]);

  useEffect(() => {
    setEditingAccess(false);
  }, [selected?.id]);

  const progressByVideoStudent = useMemo(() => {
    const map = new Map<string, ProgressRow>();
    for (const row of allProgress) {
      if (row.videoId && row.studentId) {
        map.set(`${row.videoId}::${row.studentId}`, row);
      }
    }
    return map;
  }, [allProgress]);

  const tracking = useMemo(() => {
    if (!selected) return [];
    return students
      .filter((s) => isStudentEligibleForVideo(selected, s))
      .map((s) => {
        const row = progressByVideoStudent.get(`${selected.id}::${s.id}`);
        const pct = row?.progress || 0;
        const state: 'done' | 'progress' | 'unseen' = pct >= 100 ? 'done' : pct > 0 ? 'progress' : 'unseen';
        return {
          student: s,
          progress: pct,
          views: row?.views || 0,
          state,
          status: state === 'done' ? 'Completado' : state === 'progress' ? 'En progreso' : 'Sin ver',
        };
      });
  }, [students, progressByVideoStudent, selected]);

  const filteredTracking = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    return tracking.filter((r) => {
      if (trackFilter !== 'all' && r.state !== trackFilter) return false;
      if (q && !`${r.student.name} ${r.student.plan || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tracking, trackFilter, trackQuery]);

  const studentSummary = useMemo(() => {
    const q = studentSummaryQuery.trim().toLowerCase();
    return students
      .map((s) => {
        const assigned = orderedVideos.filter((v) => isStudentEligibleForVideo(v, s));
        if (assigned.length === 0) return null;
        let done = 0;
        let views = 0;
        let nextTitle = '';
        for (const v of assigned) {
          const row = progressByVideoStudent.get(`${v.id}::${s.id}`);
          const pct = row?.progress || 0;
          views += row?.views || 0;
          if (pct >= 100) done += 1;
          else if (!nextTitle) nextTitle = v.title;
        }
        const pctTotal = Math.round((done / assigned.length) * 100);
        return { student: s, assigned: assigned.length, done, pctTotal, views, nextTitle };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .filter((x) => !q || `${x.student.name} ${x.student.plan || ''}`.toLowerCase().includes(q))
      .sort((a, b) => b.pctTotal - a.pctTotal || a.student.name.localeCompare(b.student.name));
  }, [students, orderedVideos, progressByVideoStudent, studentSummaryQuery]);

  const views = tracking.reduce((a, r) => a + r.views, 0);
  const doneCount = tracking.filter((r) => r.state === 'done').length;
  const inProgressCount = tracking.filter((r) => r.state === 'progress').length;

  const toggleBelt = (belt: Belt) => {
    const cur = form.belts || [];
    setForm({ ...form, belts: cur.includes(belt) ? cur.filter((b) => b !== belt) : [...cur, belt] });
  };

  const toggleFormPlan = (plan: string) => {
    const cur = form.allowedPlans || [];
    setForm({ ...form, allowedPlans: cur.includes(plan) ? cur.filter((p) => p !== plan) : [...cur, plan] });
  };

  const toggleFormStudent = (id: string) => {
    const cur = form.allowedStudents || [];
    setForm({ ...form, allowedStudents: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const handleVideoFileSelect = async (file: File) => {
    setHint('');
    setHintError(false);
    setUploadingVideo(true);
    setUploadProgress(2);
    try {
      const meta = await inspectLocalVideo(file);
      let thumbUrl = '';
      if (meta.thumbnailBlob) {
        thumbUrl = await uploadAcademyImage(apiUrl, meta.thumbnailBlob, 'thumb.jpg').catch(() => '');
      }
      const uploaded = await uploadAcademyVideo(apiUrl, file, {
        academySlug,
        onProgress: (pct) => setUploadProgress(pct),
      });
      const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setForm((prev) => ({
        ...prev,
        title: prev.title || baseTitle,
        url: uploaded.url,
        thumbnail: thumbUrl || prev.thumbnail,
        duration: meta.duration || prev.duration || '',
      }));
      setHint('Video cargado.');
      setHintError(false);
    } catch (err: any) {
      setHint(err?.message || 'No se pudo subir el video.');
      setHintError(true);
    } finally {
      setUploadingVideo(false);
    }
  };

  const publish = async () => {
    const cleanTitle = form.title.trim();
    const cleanUrl = form.url.trim();
    if (!cleanTitle || !cleanUrl) {
      setHint('Faltan título y enlace o archivo.');
      setHintError(true);
      return;
    }
    const ytId = extractYouTubeId(cleanUrl);
    if (form.format === 'video' && !ytId && !isDirectVideoUrl(cleanUrl)) {
      setHint('Enlace de YouTube o video no válido.');
      setHintError(true);
      return;
    }
    setPublishing(true);
    try {
      const nextOrder = orderedVideos.reduce((m, v) => Math.max(m, Number(v.sortOrder) || 0), 0) + 1;
      const payload = {
        ...form,
        title: cleanTitle,
        url: cleanUrl,
        sortOrder: nextOrder,
        duration: form.duration?.trim() || (form.format === 'document' ? 'PDF' : ''),
        thumbnail: form.thumbnail || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : ''),
      };
      const res = await fetch(`${apiUrl}/api/videos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setHint(data.error || 'No se pudo publicar.');
        setHintError(true);
        return;
      }
      onVideosChange([...videos, data]);
      setSelectedId(data.id);
      setForm(emptyForm(discipline.defaultDiscipline, discipline.usesBelts));
      setFormStudentQuery('');
      setUploadProgress(0);
      setHint('Publicado.');
      setHintError(false);
    } catch {
      setHint('Error de red al publicar.');
      setHintError(true);
    } finally {
      setPublishing(false);
    }
  };

  const openEditAccess = (video: Video) => {
    setEditDraft({
      allowedPlans: [...(video.allowedPlans || [])],
      allowedStudents: [...(video.allowedStudents || [])],
      unlockAfterVideoId: video.unlockAfterVideoId || null,
      authorizedOnly: video.authorizedOnly !== false,
    });
    setEditStudentQuery('');
    setEditingAccess((v) => !v);
  };

  const saveEditAccess = async () => {
    if (!selected) return;
    setSavingAccess(true);
    try {
      const res = await fetch(`${apiUrl}/api/videos/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editDraft),
      });
      const updated = await res.json();
      if (!res.ok) {
        setHint(updated.error || 'No se pudo guardar.');
        setHintError(true);
        return;
      }
      onVideosChange(videos.map((v) => (v.id === selected.id ? updated : v)));
      setEditingAccess(false);
    } finally {
      setSavingAccess(false);
    }
  };

  const handleDelete = async (video: Video) => {
    if (!window.confirm(`¿Eliminar "${video.title}"?`)) return;
    setDeletingId(video.id);
    try {
      const res = await fetch(`${apiUrl}/api/videos/${video.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setHint(data.error || 'No se pudo eliminar.');
        setHintError(true);
        return;
      }
      const next = videos
        .filter((v) => v.id !== video.id)
        .map((v) => (v.unlockAfterVideoId === video.id ? { ...v, unlockAfterVideoId: null } : v));
      onVideosChange(next);
      setSelectedId(next[0]?.id || '');
      if (next.length === 0) setTab('publicar');
    } finally {
      setDeletingId(null);
    }
  };

  const yt = extractYouTubeId(form.url);
  const directVid = isDirectVideoUrl(form.url);
  const prereqVideo = selected?.unlockAfterVideoId
    ? orderedVideos.find((v) => v.id === selected.unlockAfterVideoId)
    : null;

  const filteredFormStudents = useMemo(() => {
    const q = formStudentQuery.trim().toLowerCase();
    return students
      .filter((s) => !q || `${s.name} ${s.plan || ''}`.toLowerCase().includes(q))
      .slice(0, 60);
  }, [students, formStudentQuery]);

  const filteredEditStudents = useMemo(() => {
    const q = editStudentQuery.trim().toLowerCase();
    return students
      .filter((s) => !q || `${s.name} ${s.plan || ''}`.toLowerCase().includes(q))
      .slice(0, 60);
  }, [students, editStudentQuery]);

  return (
    <div className="lb-wrap">
      {orderedVideos.length > 0 && (
        <div className="dp-picker">
          {orderedVideos.map((v, idx) => (
            <button
              key={v.id}
              type="button"
              className={`dp-chip${selected?.id === v.id ? ' is-on' : ''}`}
              onClick={() => {
                setSelectedId(v.id);
                setTab('seguimiento');
              }}
            >
              <strong>
                {v.unlockAfterVideoId && <Lock size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />}
                {idx + 1}. {v.title}
              </strong>
              <span>
                {v.allowedPlans?.length
                  ? v.allowedPlans.map((p) => formatVideoAccessLabel(p, promotions)).join(', ')
                  : v.allowedStudents?.length
                    ? `${v.allowedStudents.length} alumno${v.allowedStudents.length === 1 ? '' : 's'}`
                    : 'Todos'}
                {v.duration ? ` · ${v.duration}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      <section className="lb-card">
        <div className="lb-head">
          <div>
            <div className="lb-kicker">Biblioteca</div>
            <h2>
              {tab === 'publicar'
                ? 'Publicar material'
                : tab === 'alumnos'
                  ? 'Avance por alumno'
                  : (selected?.title || 'Seguimiento')}
            </h2>
            {tab === 'seguimiento' && selected && (
              <div className="lb-access-tags">
                {(selected.allowedPlans || []).map((p) => (
                  <span key={p} className="lb-tag">{formatVideoAccessLabel(p, promotions)}</span>
                ))}
                {(selected.allowedStudents || []).length > 0 && (
                  <span className="lb-tag">
                    {selected.allowedStudents!.length} alumno{selected.allowedStudents!.length === 1 ? '' : 's'}
                  </span>
                )}
                {!(selected.allowedPlans || []).length && !(selected.allowedStudents || []).length && (
                  <span className="lb-tag">Todos</span>
                )}
                {prereqVideo && (
                  <span className="lb-tag is-lock">
                    <Lock size={11} /> Tras: {prereqVideo.title}
                  </span>
                )}
              </div>
            )}
          </div>
          {tab === 'seguimiento' && selected && (
            <div className="lb-head-actions">
              {(selected.format || 'video') === 'video' && onPlayVideo && (
                <button type="button" className="lb-mini-btn" onClick={() => onPlayVideo(selected)}>
                  <Play size={14} /> Ver
                </button>
              )}
              {(selected.format || 'video') === 'document' && (
                <button
                  type="button"
                  className="lb-mini-btn"
                  onClick={() => {
                    const href = selected.url.startsWith('http') ? selected.url : `${apiUrl}${selected.url}`;
                    window.open(href, '_blank');
                  }}
                >
                  Abrir
                </button>
              )}
              <button type="button" className="lb-mini-btn" onClick={() => openEditAccess(selected)}>
                <SlidersHorizontal size={14} /> Acceso
              </button>
              <button
                type="button"
                className="lb-mini-btn danger"
                disabled={deletingId === selected.id}
                onClick={() => handleDelete(selected)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>

        <PanelTabs
          name="biblioteca"
          value={tab}
          onChange={(id) => setTab(id as typeof tab)}
          items={[
            { id: 'seguimiento', label: `Seguimiento (${orderedVideos.length})` },
            { id: 'alumnos', label: 'Por alumno' },
            { id: 'publicar', label: 'Publicar' },
          ]}
        />

        {tab === 'publicar' && (
          <div className="lb-body">
            <div className="lb-fields">
              <label>Título
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={discipline.videoPlaceholder} />
              </label>
              <label>Formato
                <select
                  value={form.format}
                  onChange={(e) => {
                    const nextFmt = e.target.value as Video['format'];
                    setForm({ ...form, format: nextFmt, url: '', thumbnail: '', duration: nextFmt === 'document' ? 'PDF' : '' });
                    setHint('');
                  }}
                >
                  <option value="video">Video</option>
                  <option value="document">Documento</option>
                </select>
              </label>
              <label>Disciplina
                <select value={form.discipline} onChange={(e) => setForm({ ...form, discipline: e.target.value })}>
                  {discipline.disciplineOptions.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>
              <label>Categoría
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option>Técnicas</option>
                  <option>Preparación</option>
                  <option>Reglamento</option>
                </select>
              </label>

              {form.format === 'video' ? (
                <div className="lb-source-box" style={{ gridColumn: '1 / -1' }}>
                  <div className="lb-source-tabs" role="tablist" aria-label="Origen del video">
                    <button
                      type="button"
                      className={videoSource === 'youtube' ? 'on' : ''}
                      onClick={() => { setVideoSource('youtube'); setHint(''); }}
                    >
                      <Youtube size={15} /> YouTube
                    </button>
                    <button
                      type="button"
                      className={videoSource === 'upload' ? 'on' : ''}
                      onClick={() => { setVideoSource('upload'); setHint(''); }}
                    >
                      <Upload size={15} /> Subir video
                    </button>
                  </div>

                  {videoSource === 'youtube' ? (
                    <div className="lb-source-panel">
                      <label>
                        Enlace de YouTube
                        <input
                          value={form.url}
                          onChange={(e) => setForm({ ...form, url: e.target.value, thumbnail: '' })}
                          placeholder="https://youtube.com/..."
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="lb-source-panel">
                      <label className="lb-upload-zone">
                        <span>{uploadingVideo ? `Subiendo… ${uploadProgress}%` : 'Seleccionar video (MP4, MOV, WebM · máx. 50 MB)'}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*"
                          disabled={uploadingVideo}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) void handleVideoFileSelect(file);
                          }}
                        />
                      </label>
                      {uploadingVideo && (
                        <div className="lb-upload-progress">
                          <i style={{ width: `${uploadProgress}%` }} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <label style={{ gridColumn: '1 / -1' }}>Enlace
                    <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value, duration: form.duration || 'PDF' })} placeholder="https://..." />
                  </label>
                  <label style={{ gridColumn: '1 / -1' }}>
                    Archivo (PDF o imagen)
                    <input type="file" accept=".pdf,image/*" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      if (file.type.startsWith('image/')) {
                        try {
                          const url = await uploadAcademyFile(apiUrl, file);
                          setForm((f) => ({ ...f, url, duration: 'Imagen' }));
                          setHint('Imagen cargada.');
                          setHintError(false);
                        } catch (err: any) {
                          setHint(err?.message || 'Error al subir.');
                          setHintError(true);
                        }
                        return;
                      }
                      const res = await fetch(`${apiUrl}/api/upload`, { method: 'POST', headers: { 'X-Filename': file.name }, body: file });
                      const data = await res.json().catch(() => ({}));
                      if (res.ok) {
                        setForm((f) => ({ ...f, url: data.url, duration: 'PDF' }));
                        setHint('PDF cargado.');
                        setHintError(false);
                      } else {
                        setHint(data.error || 'Error al subir.');
                        setHintError(true);
                      }
                    }} />
                  </label>
                </>
              )}

              <label>Duración
                <input value={form.duration || ''} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="06:24" />
              </label>

              <label>Desbloquear tras completar
                <select
                  value={form.unlockAfterVideoId || ''}
                  onChange={(e) => setForm({ ...form, unlockAfterVideoId: e.target.value || null })}
                >
                  <option value="">Disponible de inmediato</option>
                  {orderedVideos.map((v, i) => (
                    <option key={v.id} value={v.id}>{i + 1}. {v.title}</option>
                  ))}
                </select>
              </label>
            </div>

            {/* Control de acceso por plan y por alumno */}
            <div className="lb-access-box">
              <div className="lb-access-head">
                <span className="lb-kicker">Acceso por plan</span>
                {((form.allowedPlans || []).length > 0 || (form.allowedStudents || []).length > 0) && (
                  <button
                    type="button"
                    className="lb-clear-link"
                    onClick={() => setForm({ ...form, allowedPlans: [], allowedStudents: [] })}
                  >
                    Dejar para todos
                  </button>
                )}
              </div>
              <div className="lb-belts">
                <button
                  type="button"
                  className={!(form.allowedPlans || []).length && !(form.allowedStudents || []).length ? 'on' : ''}
                  onClick={() => setForm({ ...form, allowedPlans: [], allowedStudents: [] })}
                >
                  Todos
                </button>
                {planChoices.map((plan) => (
                  <button
                    type="button"
                    key={plan}
                    className={(form.allowedPlans || []).includes(plan) ? 'on' : ''}
                    onClick={() => toggleFormPlan(plan)}
                  >
                    {plan}
                  </button>
                ))}
              </div>

              {promoChoices.length > 0 && (
                <>
                  <div className="lb-access-head" style={{ marginTop: 10 }}>
                    <span className="lb-kicker">Promociones y convenios</span>
                  </div>
                  <div className="lb-belts">
                    {promoChoices.map((pr) => (
                      <button
                        type="button"
                        key={pr.value}
                        className={(form.allowedPlans || []).includes(pr.value) ? 'on' : ''}
                        onClick={() => toggleFormPlan(pr.value)}
                      >
                        {pr.label}{!pr.active ? ' (pausada)' : ''}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="lb-access-head" style={{ marginTop: 10 }}>
                <span className="lb-kicker">
                  Alumnos específicos {(form.allowedStudents || []).length > 0 ? `(${form.allowedStudents!.length})` : ''}
                </span>
              </div>
              <input
                value={formStudentQuery}
                onChange={(e) => setFormStudentQuery(e.target.value)}
                placeholder="Buscar alumno..."
              />
              <div className="lb-student-picker">
                {filteredFormStudents.map((s) => {
                  const checked = (form.allowedStudents || []).includes(String(s.id));
                  return (
                    <button
                      type="button"
                      key={s.id}
                      className={`lb-student-opt${checked ? ' on' : ''}`}
                      onClick={() => toggleFormStudent(String(s.id))}
                    >
                      <span className="lb-check">{checked && <Check size={12} />}</span>
                      <strong>{s.name}</strong>
                      <em>{s.plan || ''}</em>
                    </button>
                  );
                })}
              </div>
            </div>

            {discipline.usesBelts && (
              <div>
                <div className="lb-kicker" style={{ marginBottom: 8 }}>Cinturones</div>
                <div className="lb-belts">
                  {beltChoices.map((b) => (
                    <button type="button" key={b.id} className={(form.belts || []).includes(b.id) ? 'on' : ''} onClick={() => toggleBelt(b.id)}>{b.label}</button>
                  ))}
                </div>
              </div>
            )}

            <div className="lb-preview">
              {yt ? (
                <img src={`https://img.youtube.com/vi/${yt}/hqdefault.jpg`} alt="" />
              ) : directVid ? (
                <video src={form.url} poster={form.thumbnail || undefined} controls playsInline muted preload="metadata" />
              ) : (
                <span>{form.format === 'document' ? 'Documento' : 'Vista previa'}</span>
              )}
              {form.duration && <span>{form.duration}</span>}
            </div>

            <label className="lb-toggle">
              Solo alumnos al día
              <input type="checkbox" checked={form.authorizedOnly !== false} onChange={(e) => setForm({ ...form, authorizedOnly: e.target.checked })} />
            </label>

            <button type="button" className="lb-btn" disabled={uploadingVideo || publishing} onClick={publish}>
              {uploadingVideo ? `Subiendo (${uploadProgress}%)…` : publishing ? 'Publicando…' : 'Publicar'}
            </button>
            {hint && (
              <p style={{ margin: 0, fontWeight: 700, color: hintError ? '#d45a5a' : 'var(--logo-green, #006970)', fontSize: 13 }}>
                {hint}
              </p>
            )}
          </div>
        )}

        {tab === 'seguimiento' && !selected && (
          <div className="lb-body">
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--panel-muted, #64748b)' }}>Sin material.</p>
            <button type="button" className="lb-btn" onClick={() => setTab('publicar')}>Publicar</button>
          </div>
        )}

        {tab === 'seguimiento' && selected && (
          <>
            {editingAccess && (
              <div className="lb-body" style={{ paddingBottom: 0 }}>
                <div className="lb-access-box">
                  <div className="lb-access-head">
                    <span className="lb-kicker">Acceso por plan</span>
                    {(editDraft.allowedPlans.length > 0 || editDraft.allowedStudents.length > 0) && (
                      <button
                        type="button"
                        className="lb-clear-link"
                        onClick={() => setEditDraft({ ...editDraft, allowedPlans: [], allowedStudents: [] })}
                      >
                        Dejar para todos
                      </button>
                    )}
                  </div>
                  <div className="lb-belts">
                    <button
                      type="button"
                      className={!editDraft.allowedPlans.length && !editDraft.allowedStudents.length ? 'on' : ''}
                      onClick={() => setEditDraft({ ...editDraft, allowedPlans: [], allowedStudents: [] })}
                    >
                      Todos
                    </button>
                    {planChoices.map((plan) => (
                      <button
                        type="button"
                        key={plan}
                        className={editDraft.allowedPlans.includes(plan) ? 'on' : ''}
                        onClick={() =>
                          setEditDraft((prev) => ({
                            ...prev,
                            allowedPlans: prev.allowedPlans.includes(plan)
                              ? prev.allowedPlans.filter((p) => p !== plan)
                              : [...prev.allowedPlans, plan],
                          }))
                        }
                      >
                        {plan}
                      </button>
                    ))}
                  </div>

                  {promoChoices.length > 0 && (
                    <>
                      <div className="lb-access-head" style={{ marginTop: 10 }}>
                        <span className="lb-kicker">Promociones y convenios</span>
                      </div>
                      <div className="lb-belts">
                        {promoChoices.map((pr) => (
                          <button
                            type="button"
                            key={pr.value}
                            className={editDraft.allowedPlans.includes(pr.value) ? 'on' : ''}
                            onClick={() =>
                              setEditDraft((prev) => ({
                                ...prev,
                                allowedPlans: prev.allowedPlans.includes(pr.value)
                                  ? prev.allowedPlans.filter((p) => p !== pr.value)
                                  : [...prev.allowedPlans, pr.value],
                              }))
                            }
                          >
                            {pr.label}{!pr.active ? ' (pausada)' : ''}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <div className="lb-access-head" style={{ marginTop: 10 }}>
                    <span className="lb-kicker">
                      Alumnos específicos {editDraft.allowedStudents.length > 0 ? `(${editDraft.allowedStudents.length})` : ''}
                    </span>
                  </div>
                  <input
                    value={editStudentQuery}
                    onChange={(e) => setEditStudentQuery(e.target.value)}
                    placeholder="Buscar alumno..."
                  />
                  <div className="lb-student-picker">
                    {filteredEditStudents.map((s) => {
                      const sid = String(s.id);
                      const checked = editDraft.allowedStudents.includes(sid);
                      return (
                        <button
                          type="button"
                          key={sid}
                          className={`lb-student-opt${checked ? ' on' : ''}`}
                          onClick={() =>
                            setEditDraft((prev) => ({
                              ...prev,
                              allowedStudents: prev.allowedStudents.includes(sid)
                                ? prev.allowedStudents.filter((x) => x !== sid)
                                : [...prev.allowedStudents, sid],
                            }))
                          }
                        >
                          <span className="lb-check">{checked && <Check size={12} />}</span>
                          <strong>{s.name}</strong>
                          <em>{s.plan || ''}</em>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lb-fields" style={{ marginTop: 10 }}>
                    <label>Desbloquear tras completar
                      <select
                        value={editDraft.unlockAfterVideoId || ''}
                        onChange={(e) => setEditDraft({ ...editDraft, unlockAfterVideoId: e.target.value || null })}
                      >
                        <option value="">Disponible de inmediato</option>
                        {orderedVideos
                          .filter((v) => v.id !== selected.id)
                          .map((v, i) => (
                            <option key={v.id} value={v.id}>{i + 1}. {v.title}</option>
                          ))}
                      </select>
                    </label>
                    <label className="lb-toggle" style={{ alignSelf: 'end', paddingBottom: 8 }}>
                      Solo alumnos al día
                      <input
                        type="checkbox"
                        checked={editDraft.authorizedOnly}
                        onChange={(e) => setEditDraft({ ...editDraft, authorizedOnly: e.target.checked })}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10 }}>
                    <button type="button" className="lb-btn ghost" onClick={() => setEditingAccess(false)}>Cancelar</button>
                    <button type="button" className="lb-btn" disabled={savingAccess} onClick={saveEditAccess}>
                      {savingAccess ? 'Guardando…' : 'Guardar acceso'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="lb-stats is-four">
              <div className="lb-stat"><b>{tracking.length}</b><span>Con acceso</span></div>
              <div className="lb-stat"><b>{doneCount}</b><span>Completados</span></div>
              <div className="lb-stat"><b>{inProgressCount}</b><span>En progreso</span></div>
              <div className="lb-stat"><b>{views}</b><span>Vistas</span></div>
            </div>

            <div className="lb-filter-row">
              <div className="lb-belts">
                {([
                  ['all', `Todos (${tracking.length})`],
                  ['done', `Completados (${doneCount})`],
                  ['progress', `En progreso (${inProgressCount})`],
                  ['unseen', `Sin ver (${tracking.length - doneCount - inProgressCount})`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={trackFilter === key ? 'on' : ''}
                    onClick={() => setTrackFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                className="lb-search-sm"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Buscar alumno..."
              />
            </div>

            <table className="lb-table">
              <thead>
                <tr><th>Alumno</th><th>Estado</th><th>Progreso</th><th>Vistas</th></tr>
              </thead>
              <tbody>
                {filteredTracking.length === 0 && (
                  <tr><td colSpan={4} style={{ color: 'var(--panel-muted, #64748b)' }}>Sin registros.</td></tr>
                )}
                {filteredTracking.map((row) => (
                  <tr key={row.student.id}>
                    <td>
                      <strong>{row.student.name}</strong>
                      {row.student.plan && <div className="lb-sub">{row.student.plan}</div>}
                    </td>
                    <td><span className={`lb-pill${row.state === 'done' ? '' : ' warn'}`}>{row.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="lb-bar"><i style={{ width: `${row.progress}%` }} /></div>
                        {row.progress}%
                      </div>
                    </td>
                    <td>{row.views}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {tab === 'alumnos' && (
          <>
            <div className="lb-body" style={{ paddingBottom: '0.5rem' }}>
              <input
                value={studentSummaryQuery}
                onChange={(e) => setStudentSummaryQuery(e.target.value)}
                placeholder="Buscar alumno o plan..."
              />
            </div>
            <table className="lb-table">
              <thead>
                <tr><th>Alumno</th><th>Avance</th><th>Progreso</th><th>Siguiente</th></tr>
              </thead>
              <tbody>
                {studentSummary.length === 0 && (
                  <tr><td colSpan={4} style={{ color: 'var(--panel-muted, #64748b)' }}>Sin registros.</td></tr>
                )}
                {studentSummary.map((row) => (
                  <tr key={row.student.id}>
                    <td>
                      <strong>{row.student.name}</strong>
                      {row.student.plan && <div className="lb-sub">{row.student.plan}</div>}
                    </td>
                    <td><b>{row.done} / {row.assigned}</b></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="lb-bar"><i style={{ width: `${row.pctTotal}%` }} /></div>
                        {row.pctTotal}%
                      </div>
                    </td>
                    <td>
                      <span className={`lb-pill${row.nextTitle ? ' warn' : ''}`}>
                        {row.nextTitle || 'Completado'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </div>
  );
}
