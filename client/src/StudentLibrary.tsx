import { useEffect, useMemo, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import type { Student, Video } from './types';
import { getAcademyDiscipline } from './data/academyDiscipline';
import { isStudentEligibleForVideo, sortVideosBySequence } from './videoMedia';
import PanelTabs from './PanelTabs';
import './LibraryPanel.css';
import './panel-shell.css';

type Props = {
  apiUrl: string;
  student: Student;
  videos: Video[];
  academySlug?: string;
  refreshTick?: number;
  onOpen: (video: Video) => void;
};

type Mine = { progress: number; views: number; saved: boolean };

export default function StudentLibrary({ apiUrl, student, videos, academySlug, refreshTick = 0, onOpen }: Props) {
  const discipline = getAcademyDiscipline(academySlug);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | 'video' | 'document'>('all');
  const [mine, setMine] = useState<Record<string, Mine>>({});

  const eligibleOrdered = useMemo(() => {
    const eligible = videos.filter((v) => isStudentEligibleForVideo(v, student));
    return sortVideosBySequence(eligible);
  }, [videos, student]);

  const byId = useMemo(() => new Map(videos.map((v) => [v.id, v])), [videos]);

  const visible = useMemo(() => {
    const query = q.trim().toLowerCase();
    return eligibleOrdered.filter((v) => {
      if (kind !== 'all' && (v.format || 'video') !== kind) return false;
      if (query && !`${v.title} ${v.category} ${v.discipline}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [eligibleOrdered, kind, q]);

  useEffect(() => {
    fetch(`${apiUrl}/api/material-progress?studentId=${student.id}`)
      .then((r) => r.json())
      .then((rows) => {
        const map: Record<string, Mine> = {};
        (Array.isArray(rows) ? rows : []).forEach((row: any) => {
          map[row.videoId] = { progress: row.progress || 0, views: row.views || 0, saved: !!row.saved };
        });
        setMine(map);
      })
      .catch(() => {});
  }, [apiUrl, student.id, videos, refreshTick]);

  const open = async (video: Video) => {
    const cur = mine[video.id] || { progress: 0, views: 0, saved: false };
    const next = { ...cur, views: cur.views + 1, progress: Math.max(cur.progress, 25) };
    setMine((m) => ({ ...m, [video.id]: next }));
    await fetch(`${apiUrl}/api/material-progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: student.id, videoId: video.id, ...next }),
    }).catch(() => {});
    onOpen(video);
  };

  const mark = async (video: Video, progress: number) => {
    const cur = mine[video.id] || { progress: 0, views: 0, saved: false };
    const next = { ...cur, progress };
    setMine((m) => ({ ...m, [video.id]: next }));
    await fetch(`${apiUrl}/api/material-progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: student.id, videoId: video.id, ...next }),
    }).catch(() => {});
  };

  const doneCount = eligibleOrdered.filter((v) => (mine[v.id]?.progress || 0) >= 100).length;

  return (
    <section className="lb-card" style={{ marginBottom: '1.5rem' }}>
      <div className="lb-head">
        <div>
          <div className="lb-kicker">Biblioteca</div>
          <h2>Material</h2>
        </div>
        {eligibleOrdered.length > 0 && (
          <span className="lb-tag">{doneCount} / {eligibleOrdered.length}</span>
        )}
      </div>
      <PanelTabs
        name="biblioteca-alumno"
        value={kind}
        onChange={(id) => setKind(id as typeof kind)}
        items={[
          { id: 'all', label: 'Todos' },
          { id: 'video', label: 'Videos' },
          { id: 'document', label: 'Documentos' },
        ]}
      />
      <div className="lb-body">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" />
      </div>
      {visible.map((v) => {
        const row = mine[v.id];
        const pct = row?.progress || 0;
        const prereq = v.unlockAfterVideoId ? byId.get(v.unlockAfterVideoId) : undefined;
        const isLocked = Boolean(prereq && (mine[prereq.id]?.progress || 0) < 100);
        return (
          <div key={v.id} className={`lb-item${isLocked ? ' is-locked' : ''}`} style={{ display: 'block' }}>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => { if (!isLocked) void open(v); }}
              style={{
                display: 'flex',
                gap: 12,
                width: '100%',
                background: 'none',
                border: 'none',
                textAlign: 'left',
                cursor: isLocked ? 'not-allowed' : 'pointer',
                padding: 0,
                color: 'inherit',
              }}
            >
              {v.thumbnail ? <img src={v.thumbnail} alt="" /> : <div className="lb-thumb" />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>
                  {isLocked && <Lock size={13} style={{ marginRight: 5, verticalAlign: '-1px' }} />}
                  {v.title}
                </strong>
                <span>
                  {v.format === 'document' ? 'Documento' : 'Video'}
                  {v.duration ? ` · ${v.duration}` : ''} · {v.discipline || discipline.defaultDiscipline}
                </span>
                {isLocked && prereq ? (
                  <div>
                    <span className="lb-lock-pill">
                      <Lock size={11} /> Completa: {prereq.title}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="lb-bar" style={{ marginTop: 8, width: '100%' }}><i style={{ width: `${pct}%` }} /></div>
                    <span>{pct >= 100 ? 'Completado' : pct > 0 ? `${pct}%` : 'Pendiente'}</span>
                  </>
                )}
              </div>
            </button>
            {!isLocked && (
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button type="button" className="lb-btn" onClick={() => void open(v)}>
                  {pct > 0 && pct < 100 ? 'Continuar' : 'Ver'}
                </button>
                <button
                  type="button"
                  className="lb-btn ghost"
                  onClick={() => void mark(v, 100)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  {pct >= 100 ? <><Check size={14} /> Completado</> : 'Completar'}
                </button>
              </div>
            )}
          </div>
        );
      })}
      {visible.length === 0 && <div className="lb-body">Sin material disponible.</div>}
    </section>
  );
}
