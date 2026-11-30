import { ArrowRight, UserPlus } from 'lucide-react';
import type { AcademySiteProps } from '../index';
import { academyLogoSrc, appPath } from '../../brand';
import { GalleryWidget, NewsWidget, ScheduleWidget } from '../../SiteWidgets';
import { OpenEventsCard } from '../../EventPublic';
import './NorthsideSite.css';

export default function NorthsideSite({ academy, apiUrl, onLogin }: AcademySiteProps) {
  const accent = academy.color || '#DC2626';
  const logo = academy.logoUrl
    ? academyLogoSrc(academy, apiUrl)
    : '/academies/northsidefightclub/logo.jpg';
  const name = academy.name || 'Northside Fight Club';

  return (
    <div className="ns-site" style={{ ['--ns-accent' as string]: accent }}>
      <header className="ns-nav">
        <div className="ns-nav-inner">
          <div className="ns-brand">
            <img src={logo} alt={name} />
            <div>
              <strong>{name}</strong>
              <span>Brazilian Jiu-Jitsu</span>
            </div>
          </div>
          <div className="ns-nav-actions">
            <a href={appPath('/registro')} className="ns-btn ns-btn-outline">
              <UserPlus size={15} /> Crear perfil
            </a>
            <button type="button" onClick={onLogin} className="ns-btn ns-btn-primary">
              Acceso Alumnos <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      <section className="ns-hero">
        <div className="ns-hero-inner">
          <span className="ns-kicker">{name}</span>
          <h1>Entrena Jiu-Jitsu y MMA con nosotros.</h1>
          <p>
            Horarios actualizados, eventos, noticias del club y portal exclusivo para alumnos. Crea tu perfil para reservar clases y llevar tu progreso al día.
          </p>
          <div className="ns-hero-cta">
            <a href={appPath('/registro')} className="ns-btn ns-btn-primary">
              <UserPlus size={16} /> Inscribirme / Crear perfil
            </a>
            <button type="button" onClick={onLogin} className="ns-btn ns-btn-outline">
              Ya soy alumno · Ingresar
            </button>
          </div>
        </div>
      </section>

      <main className="ns-main">
        <section className="ns-section">
          <h2>Eventos abiertos</h2>
          <OpenEventsCard apiUrl={apiUrl} />
        </section>
        <section className="ns-section">
          <h2>Horarios semanales</h2>
          <ScheduleWidget apiUrl={apiUrl} />
        </section>
        <section className="ns-section">
          <h2>Noticias del club</h2>
          <NewsWidget apiUrl={apiUrl} />
        </section>
        <section className="ns-section">
          <h2>Galería</h2>
          <GalleryWidget apiUrl={apiUrl} />
        </section>
      </main>

      <footer className="ns-foot">
        {name} · Plataforma gestionada con DP Sistemas
      </footer>
    </div>
  );
}
