import { useEffect, useState } from 'react';
import { ExternalLink, Instagram, RefreshCw, Trash2, CheckCircle2 } from 'lucide-react';

type IgPost = {
  id: string;
  caption?: string;
  mediaType?: string;
  imageUrl: string;
  permalink?: string;
  timestamp?: string | null;
};

type IgState = {
  connected: boolean;
  igUserId?: string | null;
  username?: string | null;
  accountName?: string | null;
  followersCount?: number | null;
  postsCount?: number;
  posts?: IgPost[];
  lastSyncedAt?: string | null;
};

type Props = {
  apiUrl: string;
  authToken?: string | null;
  demoLocked?: boolean;
  onDemoBlocked?: () => void;
};

export default function InstagramGalleryCard({ apiUrl, authToken, demoLocked, onDemoBlocked }: Props) {
  const [state, setState] = useState<IgState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [oauthReady, setOauthReady] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [igUserId, setIgUserId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const authHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) authHeaders.Authorization = `Bearer ${authToken}`;

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/api/admin/instagram`, { headers: authHeaders });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setState(data);
        if (data.igUserId) setIgUserId(String(data.igUserId));
      } else {
        setState({ connected: false, posts: [] });
      }
    } catch {
      setState({ connected: false, posts: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    fetch(`${apiUrl}/api/admin/instagram/oauth-url`, { headers: authHeaders })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setOauthReady(Boolean(d?.configured && d?.url)))
      .catch(() => setOauthReady(false));
  }, [apiUrl, authToken]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.data?.type !== 'dp-instagram-oauth') return;
      if (ev.data.ok) {
        setFeedback({ kind: 'ok', text: ev.data.message || 'Instagram conectado correctamente.' });
        loadStatus();
      } else {
        setFeedback({ kind: 'err', text: ev.data.message || 'No se pudo conectar Instagram.' });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const handleOAuthConnect = async () => {
    if (demoLocked) { onDemoBlocked?.(); return; }
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch(`${apiUrl}/api/admin/instagram/oauth-url`, { headers: authHeaders });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        setShowForm(true);
        return;
      }
      window.open(data.url, 'dp_instagram_oauth', 'width=620,height=720,scrollbars=yes');
    } catch {
      setShowForm(true);
    } finally {
      setBusy(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (demoLocked) { onDemoBlocked?.(); return; }
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch(`${apiUrl}/api/admin/instagram`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ igUserId: igUserId.trim(), accessToken: accessToken.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo conectar Instagram.');
      setState(data);
      setAccessToken('');
      setShowForm(false);
      setFeedback({ kind: 'ok', text: `Conectado a @${data.username || igUserId} (${data.postsCount || 0} publicaciones).` });
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Error conectando Instagram.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch(`${apiUrl}/api/admin/instagram/sync`, {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar el feed.');
      setState(data);
      setFeedback({ kind: 'ok', text: `Feed actualizado (${data.postsCount || 0} publicaciones).` });
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Error sincronizando.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    if (demoLocked) { onDemoBlocked?.(); return; }
    if (!window.confirm('¿Desconectar Instagram de la galería del sitio?')) return;
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch(`${apiUrl}/api/admin/instagram`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error('No se pudo desconectar.');
      setState({ connected: false, posts: [] });
      setFeedback({ kind: 'ok', text: 'Instagram desconectado.' });
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Error desconectando.' });
    } finally {
      setBusy(false);
    }
  };

  const syncedLabel = state?.lastSyncedAt
    ? new Date(state.lastSyncedAt).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
    : null;

  return (
    <div
      className="glass"
      style={{
        padding: '1.4rem 1.5rem',
        borderRadius: '1.4rem',
        background: 'var(--panel-card)',
        border: '1px solid var(--panel-border)',
        marginBottom: '2rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: '0.95rem',
              background: 'var(--logo-green-soft)',
              color: 'var(--logo-green)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Instagram size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '1rem', fontWeight: 900 }}>Galería automática desde Instagram</strong>
              {state?.connected && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.18rem 0.6rem',
                    borderRadius: '999px',
                    background: 'var(--logo-green-soft)',
                    color: 'var(--logo-green)',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                  }}
                >
                  <CheckCircle2 size={12} /> @{state.username || state.igUserId}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--panel-muted)', marginTop: 2 }}>
              {loading
                ? 'Comprobando conexión…'
                : state?.connected
                  ? `${state.posts?.length || 0} publicaciones sincronizadas${syncedLabel ? ` · Última actualización: ${syncedLabel}` : ''} · Se actualiza cada 4 horas.`
                  : 'Conecta el Instagram oficial de la academia para alimentar la galería web automáticamente.'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {state?.connected && (
            <>
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={handleSync}
                style={{ padding: '0.48rem 0.95rem', fontSize: '0.74rem', background: 'var(--logo-green)' }}
              >
                <RefreshCw size={13} /> Actualizar ahora
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowForm((v) => !v)}
                style={{
                  padding: '0.48rem 0.9rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  borderRadius: '0.7rem',
                  border: '1px solid var(--panel-border)',
                  background: 'transparent',
                  color: 'inherit',
                  cursor: 'pointer',
                }}
              >
                Cambiar cuenta
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDisconnect}
                title="Desconectar Instagram"
                style={{
                  padding: '0.48rem 0.7rem',
                  borderRadius: '0.7rem',
                  border: '1px solid rgba(239,68,68,0.35)',
                  background: 'rgba(239,68,68,0.08)',
                  color: '#ef4444',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
          {!state?.connected && !loading && (
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={oauthReady ? handleOAuthConnect : () => setShowForm((v) => !v)}
              style={{ padding: '0.5rem 1.05rem', fontSize: '0.75rem', background: 'var(--logo-green)' }}
            >
              <Instagram size={14} /> {oauthReady ? 'Conectar con Instagram' : (showForm ? 'Cerrar' : 'Conectar Instagram')}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          style={{
            marginTop: '0.9rem',
            padding: '0.65rem 0.9rem',
            borderRadius: '0.75rem',
            fontSize: '0.8rem',
            fontWeight: 700,
            background: feedback.kind === 'ok' ? 'var(--logo-green-soft)' : 'rgba(239,68,68,0.1)',
            color: feedback.kind === 'ok' ? 'var(--logo-green)' : '#ef4444',
          }}
        >
          {feedback.text}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleConnect} style={{ marginTop: '1rem', display: 'grid', gap: '0.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, marginBottom: 4, opacity: 0.75 }}>
              ID de cuenta Instagram (Meta)
            </label>
            <input
              required
              value={igUserId}
              onChange={(e) => setIgUserId(e.target.value)}
              placeholder="Ej: 17841442090789386"
              style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '0.7rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'inherit', fontSize: '0.84rem' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, marginBottom: 4, opacity: 0.75 }}>
              Token de acceso (SUAT)
            </label>
            <input
              required
              type="password"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="EAA..."
              style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '0.7rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'inherit', fontSize: '0.84rem' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              type="submit"
              disabled={busy}
              className="btn-primary"
              style={{ width: '100%', padding: '0.62rem 1rem', fontSize: '0.78rem', background: 'var(--logo-green)' }}
            >
              {busy ? 'Conectando…' : 'Guardar y sincronizar'}
            </button>
          </div>
        </form>
      )}

      {state?.connected && Array.isArray(state.posts) && state.posts.length > 0 && (
        <div style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.65rem' }}>
          {state.posts.slice(0, 8).map((post) => (
            <a
              key={post.id}
              href={post.permalink || '#'}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                position: 'relative',
                display: 'block',
                aspectRatio: '1 / 1',
                borderRadius: '0.85rem',
                overflow: 'hidden',
                border: '1px solid var(--panel-border)',
              }}
            >
              <img src={post.imageUrl} alt={post.caption || 'Instagram'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
              <span
                style={{
                  position: 'absolute',
                  right: 6,
                  bottom: 6,
                  background: 'rgba(0,0,0,0.65)',
                  color: '#fff',
                  borderRadius: '0.45rem',
                  padding: '0.18rem 0.35rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <ExternalLink size={11} />
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
