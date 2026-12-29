import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Mail, MessageCircle, Send, Trash2, UserPlus, X } from 'lucide-react';
import { appPath } from '../../brand';

type SignupInvite = {
  id: number;
  token: string;
  invitee_name?: string | null;
  invitee_email?: string | null;
  invitee_phone?: string | null;
  plan_name?: string | null;
  expires_at: string;
  used_at?: string | null;
  used_by_student_id?: string | null;
  revoked_at?: string | null;
  created_at: string;
};

type Props = {
  apiUrl: string;
  sedeId?: number | null;
  academySlug: string;
  customDomain?: string;
  onClose: () => void;
};

const LA_SERENA_PLANS = [
  'Plan Mensual Full',
  'Boxeo Online',
  'Boxeo Femenino',
  'Plan Clientas Antiguas',
  'Pase Diario',
] as const;

function buildInviteUrl(token: string, academySlug: string, customDomain?: string) {
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (isLocal) {
    return `${window.location.origin}${appPath('/registro')}?slug=${encodeURIComponent(academySlug)}&preview=laserena&invite=${encodeURIComponent(token)}`;
  }
  if (customDomain) {
    const clean = customDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return `https://${clean}/registro?invite=${encodeURIComponent(token)}`;
  }
  return `${window.location.origin}${appPath('/registro')}?slug=${encodeURIComponent(academySlug)}&invite=${encodeURIComponent(token)}`;
}

function buildWaInviteHref(inviteUrl: string, name?: string | null, phone?: string | null, plan?: string | null) {
  const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
  const greeting = name ? `¡Hola ${name.trim()}!` : '¡Hola!';
  const planText = plan ? ` (${plan})` : '';
  const text = `${greeting} Te envío tu invitación personal para completar tu ficha de alumno en Escuela de Boxeo La Serena${planText}:\n\n${inviteUrl}\n\nEste enlace es de un solo uso. ¡Nos vemos en el ring!`;
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function inviteStatus(inv: SignupInvite): { label: string; color: string; bg: string; active: boolean } {
  if (inv.used_at) return { label: 'Registrado', color: 'var(--panel-ok-text, #15803d)', bg: 'var(--panel-green-bg, #dcfce7)', active: false };
  if (inv.revoked_at) return { label: 'Revocada', color: 'var(--panel-muted, #64748b)', bg: 'var(--panel-surface, #f1f5f9)', active: false };
  if (new Date(inv.expires_at).getTime() < Date.now()) {
    return { label: 'Expirada', color: '#d49a4c', bg: 'rgba(212, 154, 76, 0.14)', active: false };
  }
  return { label: 'Pendiente', color: 'var(--panel-red-text, #b91c1c)', bg: 'var(--panel-red-bg, #fee2e2)', active: true };
}

export default function LaSerenaInviteModal({
  apiUrl,
  sedeId,
  academySlug,
  customDomain,
  onClose,
}: Props) {
  const [inviteeName, setInviteeName] = useState('');
  const [inviteePhone, setInviteePhone] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [planName, setPlanName] = useState<string>('Plan Mensual Full');
  const [sendEmail, setSendEmail] = useState(true);

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<{
    invite: SignupInvite;
    url: string;
    emailSent: boolean;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [invites, setInvites] = useState<SignupInvite[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const loadInvites = async () => {
    setLoadingList(true);
    try {
      const res = await fetch(`${apiUrl}/api/admin/signup-invites`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.invites)) {
        setInvites(data.invites);
      }
    } catch {
      /* noop */
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadInvites();
  }, [apiUrl]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      window.prompt('Copia este enlace de invitación:', text);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const res = await fetch(`${apiUrl}/api/admin/signup-invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sedeId,
          inviteeName: inviteeName.trim(),
          inviteePhone: inviteePhone.trim(),
          inviteeEmail: inviteeEmail.trim(),
          planName,
          sendEmail: Boolean(sendEmail && inviteeEmail.trim()),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo generar la invitación.');
      const url = buildInviteUrl(data.invite.token, academySlug, customDomain);
      setCreated({
        invite: data.invite,
        url,
        emailSent: Boolean(data.emailSent),
      });
      setInviteeName('');
      setInviteePhone('');
      setInviteeEmail('');
      loadInvites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error generando invitación.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: number) => {
    try {
      const res = await fetch(`${apiUrl}/api/admin/signup-invites/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setInvites((prev) =>
          prev.map((inv) => (inv.id === id ? { ...inv, revoked_at: new Date().toISOString() } : inv))
        );
      }
    } catch {
      /* noop */
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(10, 10, 12, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '580px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'var(--panel-card-surface, var(--panel-card, #ffffff))',
          color: 'var(--panel-text, #0f172a)',
          border: '1px solid var(--panel-border, #e2e8f0)',
          borderRadius: '18px',
          padding: '1.4rem',
          boxShadow: 'var(--panel-card-shadow, 0 24px 60px rgba(0, 0, 0, 0.35))',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: 'var(--logo-green-soft, rgba(200, 30, 43, 0.14))',
                color: 'var(--logo-green, #c95d65)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <UserPlus size={19} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 900, color: 'var(--panel-text, #0f172a)' }}>
                Invitación individual de registro
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--panel-muted, #64748b)' }}>
                Enlace personal de un solo uso · Vigencia 7 días · Sin registro abierto en la web
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: '1px solid var(--panel-border, #e2e8f0)',
              background: 'transparent',
              color: 'var(--panel-muted, #64748b)',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleCreate} style={{ display: 'grid', gap: '0.8rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--panel-muted, #475569)' }}>
                Nombre del alumno (opcional)
              </label>
              <input
                value={inviteeName}
                onChange={(e) => setInviteeName(e.target.value)}
                placeholder="Ej: Camila Rojas"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '0.68rem 0.85rem',
                  borderRadius: '10px',
                  border: '1px solid var(--panel-border, #cbd5e1)',
                  background: 'var(--panel-surface, #f8fafc)',
                  color: 'var(--panel-text, #0f172a)',
                  fontSize: '0.88rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--panel-muted, #475569)' }}>
                Plan preseleccionado
              </label>
              <select
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '0.68rem 0.85rem',
                  borderRadius: '10px',
                  border: '1px solid var(--panel-border, #cbd5e1)',
                  background: 'var(--panel-surface, #f8fafc)',
                  color: 'var(--panel-text, #0f172a)',
                  fontSize: '0.88rem',
                }}
              >
                {LA_SERENA_PLANS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--panel-muted, #475569)' }}>
                WhatsApp (opcional)
              </label>
              <input
                value={inviteePhone}
                onChange={(e) => setInviteePhone(e.target.value)}
                placeholder="+56 9 1234 5678"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '0.68rem 0.85rem',
                  borderRadius: '10px',
                  border: '1px solid var(--panel-border, #cbd5e1)',
                  background: 'var(--panel-surface, #f8fafc)',
                  color: 'var(--panel-text, #0f172a)',
                  fontSize: '0.88rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--panel-muted, #475569)' }}>
                Correo (opcional)
              </label>
              <input
                type="email"
                value={inviteeEmail}
                onChange={(e) => setInviteeEmail(e.target.value)}
                placeholder="alumno@correo.cl"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '0.68rem 0.85rem',
                  borderRadius: '10px',
                  border: '1px solid var(--panel-border, #cbd5e1)',
                  background: 'var(--panel-surface, #f8fafc)',
                  color: 'var(--panel-text, #0f172a)',
                  fontSize: '0.88rem',
                }}
              />
            </div>
          </div>

          {inviteeEmail.trim().includes('@') && (
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--panel-muted, #475569)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                style={{ accentColor: 'var(--logo-green, #c95d65)' }}
              />
              <Mail size={14} /> Enviar enlace automáticamente al correo del alumno
            </label>
          )}

          {error && (
            <div style={{ padding: '0.65rem 0.85rem', borderRadius: 10, background: 'var(--panel-red-bg, #fef2f2)', border: '1px solid var(--panel-red-border, #fecaca)', color: 'var(--panel-red-text, #991b1b)', fontSize: '0.82rem', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={creating}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              padding: '0.8rem 1.2rem',
              borderRadius: '12px',
              border: 0,
              background: 'linear-gradient(180deg, #a63438 0%, #8b282c 100%)',
              color: '#f3f2ee',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), 0 4px 12px rgba(0,0,0,0.28)',
              fontWeight: 800,
              fontSize: '0.88rem',
              cursor: creating ? 'wait' : 'pointer',
              opacity: creating ? 0.7 : 1,
            }}
          >
            <Send size={15} />
            {creating ? 'Generando enlace…' : 'Generar invitación individual'}
          </button>
        </form>

        {created && (
          <div
            style={{
              marginTop: '1rem',
              padding: '1rem',
              borderRadius: '12px',
              background: 'var(--logo-green-soft, rgba(212, 106, 114, 0.1))',
              border: '1px solid var(--panel-red-border, rgba(212, 106, 114, 0.28))',
            }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--logo-green, #d46a72)', marginBottom: '0.45rem' }}>
              ✓ Invitación lista{created.emailSent ? ' · Enviada por correo' : ''}
            </div>
            <div
              style={{
                fontSize: '0.75rem',
                fontFamily: 'monospace',
                wordBreak: 'break-all',
                padding: '0.55rem 0.7rem',
                borderRadius: '8px',
                background: 'var(--panel-card, #ffffff)',
                border: '1px solid var(--panel-border, #e2e8f0)',
                marginBottom: '0.75rem',
              }}
            >
              {created.url}
            </div>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <a
                href={buildWaInviteHref(
                  created.url,
                  created.invite.invitee_name,
                  created.invite.invitee_phone,
                  created.invite.plan_name
                )}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  flex: 1,
                  minWidth: '170px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.68rem 0.9rem',
                  borderRadius: '10px',
                  background: '#16a34a',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  textDecoration: 'none',
                }}
              >
                <MessageCircle size={15} /> Enviar por WhatsApp
              </a>
              <button
                type="button"
                onClick={() => copyText('latest', created.url)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.68rem 0.95rem',
                  borderRadius: '10px',
                  border: '1px solid var(--panel-border, #cbd5e1)',
                  background: 'var(--panel-card, #ffffff)',
                  color: 'var(--panel-text, #0f172a)',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                {copiedId === 'latest' ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
                {copiedId === 'latest' ? 'Copiado' : 'Copiar link'}
              </button>
            </div>
          </div>
        )}

        <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--panel-border, #e2e8f0)' }}>
          <div style={{ fontSize: '0.76rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--panel-muted, #64748b)', marginBottom: '0.65rem' }}>
            Invitaciones recientes ({invites.length})
          </div>
          {loadingList ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--panel-muted, #64748b)' }}>Cargando invitaciones…</div>
          ) : invites.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--panel-muted, #64748b)' }}>
              Aún no has enviado invitaciones individuales.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {invites.slice(0, 12).map((inv) => {
                const st = inviteStatus(inv);
                const url = buildInviteUrl(inv.token, academySlug, customDomain);
                return (
                  <div
                    key={inv.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.65rem',
                      padding: '0.65rem 0.8rem',
                      borderRadius: '10px',
                      background: 'var(--panel-surface, #f8fafc)',
                      border: '1px solid var(--panel-border, #e2e8f0)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.84rem', color: 'var(--panel-text, #0f172a)' }}>
                          {inv.invitee_name || inv.invitee_email || inv.invitee_phone || 'Invitación sin nombre'}
                        </strong>
                        <span
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            padding: '0.15rem 0.5rem',
                            borderRadius: '999px',
                            background: st.bg,
                            color: st.color,
                          }}
                        >
                          {st.label}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--panel-muted, #64748b)', marginTop: 2 }}>
                        {inv.plan_name || 'Plan por elegir'} · {new Date(inv.created_at).toLocaleDateString('es-CL')}
                      </div>
                    </div>

                    {st.active && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                        <a
                          href={buildWaInviteHref(url, inv.invitee_name, inv.invitee_phone, inv.plan_name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Enviar por WhatsApp"
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            background: 'rgba(22, 163, 74, 0.14)',
                            color: '#15803d',
                            display: 'grid',
                            placeItems: 'center',
                            textDecoration: 'none',
                          }}
                        >
                          <MessageCircle size={14} />
                        </a>
                        <button
                          type="button"
                          onClick={() => copyText(String(inv.id), url)}
                          title="Copiar enlace"
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            border: '1px solid var(--panel-border, #cbd5e1)',
                            background: 'var(--panel-card, #ffffff)',
                            color: 'var(--panel-text, #0f172a)',
                            display: 'grid',
                            placeItems: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          {copiedId === String(inv.id) ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevoke(inv.id)}
                          title="Revocar invitación"
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            border: '1px solid var(--panel-red-border, rgba(212, 106, 114, 0.28))',
                            background: 'var(--panel-red-bg, rgba(212, 106, 114, 0.1))',
                            color: 'var(--panel-red-text, #df8087)',
                            display: 'grid',
                            placeItems: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
