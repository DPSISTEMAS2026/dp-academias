import { useEffect } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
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
    document.title = `${name} · Estamos configurando tu academia`;
  }, [name]);

  return (
    <div className={`acs-page${isDark ? ' is-dark' : ''}`} style={{ ['--acs-accent' as string]: accent }}>
      <div className="acs-bg-grid" aria-hidden="true" />

      <header className="acs-top-bar">
        <div className="acs-status-pill">
          <span className="acs-pulse" aria-hidden="true" />
          Sitio oficial en preparación
        </div>
      </header>

      <main className="acs-stage">
        <div className="acs-emblem">
          <div className="acs-emblem-glow" aria-hidden="true" />
          {hasRealLogo ? (
            <img src={rawLogo} alt={name} className="acs-logo-img" />
          ) : (
            <div className="acs-monogram" aria-hidden="true">
              {initialsOf(name)}
            </div>
          )}
        </div>

        <p className="acs-kicker">{academy.tagline ? `${name} · ${academy.tagline}` : name}</p>
        <h1 className="acs-title">Estamos configurando tu academia</h1>
        <div className="acs-divider" aria-hidden="true" />
        <p className="acs-subtitle">
          Muy pronto estrenaremos nuestra web oficial y el acceso a perfiles de alumnos.
          Mientras tanto, completa tu registro inicial para dejar tu ficha guardada.
        </p>

        <div className="acs-actions">
          <a href={appPath('/registro')} className="acs-btn-primary">
            Completar formulario de registro <ArrowRight size={18} />
          </a>
        </div>

        <p className="acs-family-note">
          ¿Tienes hijos entrenando en la academia? Dentro del formulario puedes desplegar la opción <strong>Agregar familiar</strong> para inscribirlos juntos.
        </p>
      </main>

      <footer className="acs-footer">
        {academy.contactEmail ? (
          <>
            <span>
              Contacto: <a href={`mailto:${academy.contactEmail}`}>{academy.contactEmail}</a>
            </span>
            <span>·</span>
          </>
        ) : null}
        <span>
          Impulsado por <a href={BRAND.site} target="_blank" rel="noopener noreferrer">{BRAND.companyShort}</a>
        </span>
        <span>·</span>
        <button type="button" onClick={onLogin} className="acs-admin-link">
          <Lock size={12} /> Acceso administración
        </button>
      </footer>
    </div>
  );
}
