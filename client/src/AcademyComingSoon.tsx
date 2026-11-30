import { useEffect } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { academyLogoSrc, appPath, BRAND } from './brand';
import type { PublicAcademy } from './tenant';
import './AcademyComingSoon.css';

type Props = {
  academy: PublicAcademy;
  apiUrl: string;
  onLogin: () => void;
};

function initialsOf(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function AcademyComingSoon({ academy, apiUrl, onLogin }: Props) {
  const rawLogo = academy.logoUrl ? academyLogoSrc(academy, apiUrl) : '';
  const hasRealLogo = Boolean(academy.logoUrl && rawLogo && !rawLogo.endsWith('/mascota-dp.png'));
  const accent = academy.color || '#006970';
  const name = academy.name || 'Academia';
  const isDark = ['#dc2626', '#b91c1c', '#991b1b', '#d91e18', '#09090b', '#000000', '#111111'].includes(accent.toLowerCase())
    || String(academy.slug || '').toLowerCase().includes('northside');

  useEffect(() => {
    document.title = `${name} · Portal en construcción`;
  }, [name]);

  return (
    <div className={`acs-page${isDark ? ' is-dark' : ''}`} style={{ ['--acs-accent' as string]: accent }}>
      <div className="acs-spacer" />

      <main className="acs-card">
        <div className={`acs-logo-wrap${hasRealLogo ? ' has-img' : ''}`}>
          {hasRealLogo ? (
            <img src={rawLogo} alt={name} />
          ) : (
            <div className="acs-monogram" aria-hidden="true">
              {initialsOf(name)}
            </div>
          )}
        </div>

        <div className="acs-badge">
          <span className="acs-dot" /> Estamos configurando tu academia
        </div>

        <h1 className="acs-title">{name}</h1>
        <p className="acs-subtitle">
          {academy.tagline
            ? `${academy.tagline} · Estamos configurando tu academia y preparando el portal oficial. Mientras tanto, completa tu formulario de registro.`
            : 'Estamos configurando tu academia y preparando el portal oficial. Mientras tanto, completa el formulario de registro para dejar tu perfil guardado.'}
        </p>

        <div className="acs-actions">
          <a href={appPath('/registro')} className="acs-btn acs-btn-primary">
            <UserPlus size={18} /> Completar formulario de registro
          </a>
        </div>

        <p className="acs-family-note">
          ¿Apoderado con hijos en la academia? Puedes registrarlos usando el mismo correo para gestionarlos juntos cuando activemos el portal.
        </p>
      </main>

      <footer className="acs-footer">
        {academy.contactEmail ? (
          <span>
            Contacto: <a href={`mailto:${academy.contactEmail}`}>{academy.contactEmail}</a> ·{' '}
          </span>
        ) : null}
        Impulsado por <a href={BRAND.site} target="_blank" rel="noopener noreferrer">{BRAND.companyShort}</a>
        {' · '}
        <button type="button" onClick={onLogin} className="acs-admin-link">
          <LogIn size={12} /> Acceso administración
        </button>
      </footer>
    </div>
  );
}
