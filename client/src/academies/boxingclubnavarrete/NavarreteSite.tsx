import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Instagram,
  LogIn,
  Mail,
  MapPin,
  Menu,
  X,
} from 'lucide-react';
import type { AcademySiteProps } from '../index';
import type { ClassSlot } from '../../types';
import { BRAND } from '../../brand';
import './NavarreteSite.css';

type CmsGalleryItem = {
  id?: string | number;
  img: string;
  size?: string;
  caption?: string;
  permalink?: string;
  mediaType?: string;
};

type CmsNewsItem = {
  id?: string | number;
  title: string;
  body: string;
  img?: string;
  link?: string;
  label?: string;
  date?: string;
};

type CmsEventItem = {
  id: string;
  title: string;
  event_date?: string;
  location?: string;
  entry_fee?: number;
};

const INSTAGRAM_URL = 'https://www.instagram.com/team._navarrete?knvt=OG1sMWNtajh1OWtn';
const FAVICON_URL = '/academies/boxingclubnavarrete/Logos/Navarrete-Favicon.png';
const HEADER_MARK_URL = '/academies/boxingclubnavarrete/Logos/Navarrete-N.png';
const MAIN_LOGO_URL = '/academies/boxingclubnavarrete/Logos/Navarrete.png';
const RING_HERO_BG = '/academies/boxingclubnavarrete/ring-hero.jpg';
const APP_MOCKUP_URL = '/academies/boxingclubnavarrete/app-navarrete-mockup.png';

const FALLBACK_SLOTS: ClassSlot[] = [
  { id: 'nav_mar_box', name: 'Boxeo', day: 'Martes', startTime: '20:00', endTime: '22:30', teacher: 'Matías Navarrete', sedeId: 8, audience: 'BOTH', sortOrder: 1, capacity: null },
  { id: 'nav_jue_box', name: 'Boxeo', day: 'Jueves', startTime: '20:00', endTime: '22:30', teacher: 'Matías Navarrete', sedeId: 8, audience: 'BOTH', sortOrder: 2, capacity: null },
  { id: 'nav_sab_box', name: 'Boxeo', day: 'Sábado', startTime: '20:00', endTime: '22:30', teacher: 'Matías Navarrete', sedeId: 8, audience: 'BOTH', sortOrder: 3, capacity: null },
];

const FALLBACK_GALLERY: CmsGalleryItem[] = [
  { img: '/academies/boxingclubnavarrete/Fotos/2.jpg' },
  { img: '/academies/boxingclubnavarrete/Fotos/6.jpg' },
  { img: '/academies/boxingclubnavarrete/Fotos/7.jpg' },
  { img: '/academies/boxingclubnavarrete/Fotos/5.jpg' },
  { img: '/academies/boxingclubnavarrete/Fotos/3.jpg' },
  { img: '/academies/boxingclubnavarrete/Fotos/4.jpg' },
];

function formatCLP(n: number) {
  return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);
}

function resolveImg(src?: string | null, apiUrl?: string) {
  if (!src) return '/academies/boxingclubnavarrete/Fotos/2.jpg';
  if (/^https?:\/\//i.test(src) || src.startsWith('/academies/')) return src;
  if (src.startsWith('/uploads/') && apiUrl) return `${apiUrl}${src}`;
  return src;
}

export default function NavarreteSite({ academy, apiUrl, onLogin }: AcademySiteProps) {
  const slug = academy.slug || 'boxingclubnavarrete';

  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const [slots, setSlots] = useState<ClassSlot[]>(FALLBACK_SLOTS);
  const [monthlyFee, setMonthlyFee] = useState<number>(15000);
  const [siteCfg, setSiteCfg] = useState<{
    instagram?: string;
    whatsapp?: string;
    address?: string;
    heroSubtitle?: string;
    photos?: Record<string, string>;
    texts?: Record<string, string>;
    hiddenPlans?: string[];
    hiddenSections?: string[];
  }>({});
  const [gallery, setGallery] = useState<CmsGalleryItem[]>(FALLBACK_GALLERY);
  const [igUsername, setIgUsername] = useState<string | null>(null);
  const igRailRef = useRef<HTMLDivElement | null>(null);

  const scrollIgRail = (dir: -1 | 1) => {
    const el = igRailRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.8));
    if (dir === 1 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 12) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (dir === -1 && el.scrollLeft <= 12) {
      el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: dir * step, behavior: 'smooth' });
    }
  };
  const [news, setNews] = useState<CmsNewsItem[]>([]);
  const [events, setEvents] = useState<CmsEventItem[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    document.title = 'Boxing Club Navarrete | Boxeo en Arica';
    const setIcon = (rel: string) => {
      let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.type = 'image/png';
      link.href = FAVICON_URL;
    };
    setIcon('icon');
    setIcon('shortcut icon');
    setIcon('apple-touch-icon');

    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [drawerOpen]);

  // Conexión en vivo a los módulos del panel de Boxing Club Navarrete (aislado por X-Academy-Slug)
  useEffect(() => {
    let active = true;
    const headers = { 'X-Academy-Slug': slug };

    Promise.all([
      fetch(`${apiUrl}/api/schedule`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/public/enrollment-info?slug=${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/instagram?limit=12`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/gallery`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/news`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/events/public`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/site-config`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/public/fees`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([schedData, enrollData, igData, galData, newsData, evData, cfgData, feesData]) => {
      if (!active) return;

      if (cfgData && typeof cfgData === 'object') setSiteCfg(cfgData);
      if (Array.isArray(schedData) && schedData.length > 0) {
        setSlots(schedData);
      }
      const feeObj = feesData?.adults || enrollData?.fees?.adults;
      if (feeObj && typeof feeObj === 'object') {
        const firstFee = Number(feeObj['Ilimitado'] || feeObj['3'] || feeObj['2'] || feeObj['1'] || 15000);
        if (firstFee > 0) setMonthlyFee(firstFee);
      }
      if (igData?.connected && Array.isArray(igData.posts) && igData.posts.length > 0) {
        setIgUsername(igData.username || null);
        setGallery(
          igData.posts.map((p: any) => ({
            id: p.id,
            img: p.imageUrl,
            caption: p.caption || '',
            permalink: p.permalink || '',
            mediaType: p.mediaType || 'IMAGE',
          }))
        );
      } else if (Array.isArray(galData) && galData.length > 0) {
        setGallery(galData);
      }
      if (Array.isArray(newsData) && newsData.length > 0) {
        const clean = newsData.filter((n: any) => n && n.title && !String(n.title).startsWith('SYSTEM_'));
        setNews(clean);
      }
      if (Array.isArray(evData) && evData.length > 0) {
        setEvents(evData);
      }
    });

    return () => { active = false; };
  }, [apiUrl, slug]);

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx, y: ny });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  const cfgPhotos = siteCfg.photos || {};
  const cfgTexts = siteCfg.texts || {};
  const hiddenSections = new Set(Array.isArray(siteCfg.hiddenSections) ? siteCfg.hiddenSections : []);
  const hiddenPlans = new Set(Array.isArray(siteCfg.hiddenPlans) ? siteCfg.hiddenPlans : []);
  const isSectionVisible = (id: string) => !hiddenSections.has(id);
  const showPlanCard = !hiddenPlans.has('Ilimitado');
  const photo = (key: string, fallback: string) => {
    const custom = cfgPhotos[key]?.trim();
    return custom ? resolveImg(custom, apiUrl) : fallback;
  };

  const activeIgUrl = siteCfg.instagram?.trim() || INSTAGRAM_URL;
  const activeIgHandle = (() => {
    const m = activeIgUrl.match(/instagram\.com\/([^/?#]+)/i);
    return m && m[1] ? `@${m[1]}` : '@team._navarrete';
  })();
  const activeHeroTagline = siteCfg.heroSubtitle?.trim() || 'Creando Guerreros · Boxeo en Arica';
  const activePlanTitle = cfgTexts.planTitle?.trim() || 'Plan Mensual Único';
  const activeScheduleSummary = cfgTexts.scheduleSummary?.trim() || 'Martes, Jueves y Sábado · 20:00 a 22:30 hrs';
  const activePlanLevel = cfgTexts.planLevel?.trim() || 'Boxeo · Todos los niveles';
  const activeAddress = siteCfg.address?.trim() || 'Francisco Bilbao 1557, esquina Chapiquiña, Arica';
  const activeEmail = cfgTexts.email?.trim() || 'navarreteaguileramatias@gmail.com';
  const activeMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activeAddress)}`;
  const activeWaDigits = (siteCfg.whatsapp || '').replace(/\D/g, '');
  const activeWaUrl = activeWaDigits
    ? `https://wa.me/${activeWaDigits}?text=${encodeURIComponent('Hola Boxing Club Navarrete, quiero consultar por clases y mensualidad.')}`
    : '';

  return (
    <div className="nv-root">
      {/* Header minimalista propio */}
      <header className={`nv-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="nv-header-inner">
          <a href="#inicio" className="nv-brand">
            <img src={HEADER_MARK_URL} alt="Boxing Club Navarrete" className="nv-brand-mark" />
            <span className="nv-brand-meta">Arica · Chile</span>
          </a>

          <nav className="nv-nav" aria-label="Secciones">
            {isSectionVisible('horarios') && <a href="#horarios">Horarios</a>}
            {isSectionVisible('galeria') && <a href="#galeria">Galería</a>}
            {isSectionVisible('app') && <a href="#app">App</a>}
            {isSectionVisible('novedades') && (news.length > 0 || events.length > 0) && <a href="#novedades">Novedades</a>}
            {isSectionVisible('ubicacion') && <a href="#ubicacion">Ubicación</a>}
          </nav>

          <div className="nv-header-actions">
            <a
              href={activeIgUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="nv-link-ig"
              aria-label="Instagram Boxing Club Navarrete"
              title="Instagram"
            >
              <Instagram size={18} />
            </a>
            <button type="button" className="nv-btn-access" onClick={onLogin}>
              <LogIn size={15} /> Acceso
            </button>
            <button
              type="button"
              className="nv-menu-btn"
              aria-label="Abrir menú"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Menú lateral móvil */}
      <div
        className={`nv-drawer-backdrop ${drawerOpen ? 'is-open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />
      <aside className={`nv-drawer ${drawerOpen ? 'is-open' : ''}`} aria-hidden={!drawerOpen}>
        <div className="nv-drawer-head">
          <div className="nv-brand">
            <img src={HEADER_MARK_URL} alt="Boxing Club Navarrete" className="nv-brand-mark" style={{ height: 34 }} />
            <span className="nv-brand-meta">Boxing Club Navarrete</span>
          </div>
          <button
            type="button"
            className="nv-menu-btn"
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nv-drawer-links">
          <a href="#inicio" onClick={() => setDrawerOpen(false)}>Inicio</a>
          {isSectionVisible('horarios') && <a href="#horarios" onClick={() => setDrawerOpen(false)}>Horarios y Mensualidad</a>}
          {isSectionVisible('galeria') && <a href="#galeria" onClick={() => setDrawerOpen(false)}>Galería</a>}
          {isSectionVisible('novedades') && (news.length > 0 || events.length > 0) && (
            <a href="#novedades" onClick={() => setDrawerOpen(false)}>Novedades</a>
          )}
          {isSectionVisible('ubicacion') && <a href="#ubicacion" onClick={() => setDrawerOpen(false)}>Ubicación</a>}
        </nav>

        <div className="nv-drawer-body">
          <div className="nv-info-row">
            <MapPin size={17} />
            <span>{activeAddress}</span>
          </div>
          <div className="nv-info-row">
            <Clock size={17} />
            <span>{activeScheduleSummary}</span>
          </div>
          {showPlanCard && (
          <div className="nv-info-row">
            <CreditCard size={17} />
            <span>Mensualidad {formatCLP(monthlyFee)}</span>
          </div>
          )}
        </div>

        <div className="nv-drawer-foot">
          <button
            type="button"
            className="nv-btn-access is-red"
            style={{ width: '100%', justifyContent: 'center', padding: '0.8rem 1rem' }}
            onClick={() => { setDrawerOpen(false); onLogin(); }}
          >
            <LogIn size={16} /> Acceso Gestión / Alumnos
          </button>
          <a
            href={activeIgUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="nv-btn-access"
            style={{ width: '100%', justifyContent: 'center', padding: '0.75rem 1rem' }}
          >
            <Instagram size={16} /> {activeIgHandle}
          </a>
        </div>
      </aside>

      {/* BANNER PRINCIPAL — Render 3D Fotorrealista + Foco Parpadeante + Parallax 3D */}
      <section
        id="inicio"
        className="nv-ring-hero"
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
      >
        <div
          className="nv-ring-bg-layer"
          aria-hidden="true"
          style={{
            transform: `translate3d(${(-tilt.x * 16).toFixed(1)}px, ${(-tilt.y * 10).toFixed(1)}px, 0) scale(1.04)`,
          }}
        >
          <img src={photo('hero_ring', RING_HERO_BG)} alt="" className="nv-ring-photo" />
        </div>

        <div className="nv-ring-vignette" aria-hidden="true" />
        <div className="nv-ring-beam" aria-hidden="true" />

        <div
          className="nv-ring-center"
          style={{
            transform: `translate3d(${(tilt.x * 22).toFixed(1)}px, ${(tilt.y * 14).toFixed(1)}px, 0) rotateY(${(tilt.x * 8).toFixed(2)}deg) rotateX(${(-tilt.y * 6).toFixed(2)}deg)`,
          }}
        >
          <div className="nv-logo-stage">
            <img
              src={photo('logo_main', MAIN_LOGO_URL)}
              alt="Boxing Club Navarrete · Arica"
              className="nv-logo-main"
            />
            <div className="nv-logo-shadow" aria-hidden="true" />
          </div>
          <p className="nv-ring-tagline">{activeHeroTagline}</p>
        </div>
      </section>

      {/* ROUND 01 — Horarios en Vivo + Mensualidad (Conectados al panel) */}
      {isSectionVisible('horarios') && (
      <section id="horarios" className="nv-section is-alt">
        <div className="nv-container">
          <div className="nv-sec-head">
            <span className="nv-round-tag">Round 01 · Entrenamiento</span>
            <h2 className="nv-h2">{showPlanCard ? 'Horarios y Mensualidad' : 'Horarios de Entrenamiento'}</h2>
          </div>

          <div className="nv-schedule-layout" style={showPlanCard ? undefined : { gridTemplateColumns: '1fr' }}>
            <div className="nv-slots-list">
              {slots.map((slot) => (
                <div key={slot.id} className="nv-slot-row">
                  <div>
                    <div className="nv-slot-day">{slot.day}</div>
                    <div className="nv-slot-meta">
                      {slot.name} · {slot.teacher || 'Matías Navarrete'}
                    </div>
                  </div>
                  <div className="nv-slot-time">
                    {slot.startTime}{slot.endTime ? ` – ${slot.endTime}` : ''}
                  </div>
                </div>
              ))}
            </div>

            {showPlanCard && (
            <div className="nv-fee-card">
              <div>
                <div className="nv-fee-kicker">{activePlanTitle}</div>
                <div className="nv-fee-amount">
                  {formatCLP(monthlyFee)} <span>/ mes</span>
                </div>
                <ul className="nv-fee-list">
                  <li>{activeScheduleSummary}</li>
                  <li>{activePlanLevel}</li>
                  <li>{activeAddress}</li>
                </ul>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <a
                  href={activeWaUrl || activeIgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nv-btn-access is-red"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.78rem 1rem' }}
                >
                  <Instagram size={16} /> {activeWaUrl ? 'Consultar por WhatsApp' : 'Consultar por Instagram'}
                </a>
                <button
                  type="button"
                  className="nv-btn-access"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.72rem 1rem' }}
                  onClick={onLogin}
                >
                  <LogIn size={15} /> Ya soy alumno · Entrar
                </button>
              </div>
            </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* ROUND 02 — Galería del Gimnasio (Conectada a /api/instagram con fallback a /api/gallery) */}
      {isSectionVisible('galeria') && (
      <section id="galeria" className="nv-section">
        <div className="nv-container">
          <div className="nv-sec-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <span className="nv-round-tag">Round 02 · Sobre el Ring</span>
              <h2 className="nv-h2">Galería del Club</h2>
            </div>
            {igUsername && gallery.length > 4 && (
              <div className="nv-ig-controls">
                <button type="button" className="nv-ig-nav" aria-label="Fotos anteriores" onClick={() => scrollIgRail(-1)}>
                  <ChevronLeft size={18} />
                </button>
                <button type="button" className="nv-ig-nav" aria-label="Siguientes fotos" onClick={() => scrollIgRail(1)}>
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </div>

          <div ref={igRailRef} className={`nv-gallery-rail${igUsername ? ' is-instagram' : ''}`}>
            {gallery.map((item, idx) => (
              <button
                key={`${item.id || item.img}-${idx}`}
                type="button"
                className={`nv-gallery-item${!igUsername && idx === 0 ? ' is-featured' : ''}`}
                onClick={() => setLightboxIdx(idx)}
              >
                <img
                  src={resolveImg(item.img, apiUrl)}
                  alt={item.caption || `Boxing Club Navarrete ${idx + 1}`}
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ROUND 03 — Novedades y Veladas (Aparece en vivo al publicar desde el panel) */}
      {isSectionVisible('novedades') && (news.length > 0 || events.length > 0) && (
        <section id="novedades" className="nv-section is-alt">
          <div className="nv-container">
            <div className="nv-sec-head">
              <span className="nv-round-tag">Round 03 · Cartelera</span>
              <h2 className="nv-h2">Noticias y Veladas</h2>
            </div>

            <div className="nv-cards-grid">
              {events.map((ev) => (
                <article key={ev.id} className="nv-news-card">
                  <div className="nv-news-body">
                    <span className="nv-news-meta">Evento Abierto · {ev.event_date || 'Próximamente'}</span>
                    <h3>{ev.title}</h3>
                    <p>{ev.location || 'Arica, Chile'}</p>
                    <div style={{ marginTop: 'auto', paddingTop: '0.75rem' }}>
                      <a href={`/evento/${ev.id}`} className="nv-btn-access is-red">
                        Ver evento <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>
                </article>
              ))}

              {news.map((item, idx) => (
                <article key={item.id || item.title + idx} className="nv-news-card">
                  {item.img && <img src={resolveImg(item.img, apiUrl)} alt={item.title} loading="lazy" />}
                  <div className="nv-news-body">
                    <span className="nv-news-meta">{item.label || item.date || 'Novedad'}</span>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                    {item.link && (
                      <div style={{ marginTop: 'auto', paddingTop: '0.75rem' }}>
                        <a href={item.link} target="_blank" rel="noopener noreferrer" className="nv-btn-access">
                          Ver más <ExternalLink size={14} />
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Sección App / Portal Móvil con Mockup */}
      {isSectionVisible('app') && (
      <section id="app" className="nv-section is-alt">
        <div className="nv-container">
          <div className="nv-app-grid">
            <div className="nv-app-copy">
              <span className="nv-round-tag">Portal de Alumnos</span>
              <h2 className="nv-h2">Tu club en el celular</h2>
              <ul className="nv-fee-list" style={{ borderTop: 0, paddingTop: 0 }}>
                <li>Mensualidad y pagos en línea</li>
                <li>Horarios y asistencia en vivo</li>
                <li>Perfil y seguimiento de entrenamientos</li>
              </ul>
              <div className="nv-contact-actions" style={{ marginTop: '0.5rem' }}>
                <button type="button" className="nv-btn-access is-red" onClick={onLogin}>
                  <LogIn size={16} /> Entrar al portal
                </button>
              </div>
            </div>

            <div className="nv-app-mockup-wrap">
              <img
                src={photo('app_mockup', APP_MOCKUP_URL)}
                alt="App móvil Boxing Club Navarrete"
                className="nv-app-mockup"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Ubicación & Contacto */}
      {isSectionVisible('ubicacion') && (
      <section id="ubicacion" className="nv-section">
        <div className="nv-container">
          <div className="nv-contact-grid">
            <div>
              <span className="nv-round-tag">Tu Esquina en Arica</span>
              <h2 className="nv-h2" style={{ marginTop: '0.5rem' }}>Boxing Club Navarrete</h2>
              <div className="nv-contact-actions">
                <a
                  href={activeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nv-btn-access is-red"
                >
                  <MapPin size={15} /> Cómo llegar (Maps)
                </a>
                <a
                  href={activeIgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nv-btn-access"
                >
                  <Instagram size={15} /> {activeIgHandle}
                </a>
              </div>
            </div>

            <div className="nv-contact-details">
              <div className="nv-info-row">
                <MapPin size={18} />
                <div>
                  <strong style={{ color: '#fff', display: 'block' }}>Dirección</strong>
                  <span>{activeAddress}</span>
                </div>
              </div>
              <div className="nv-info-row">
                <Clock size={18} />
                <div>
                  <strong style={{ color: '#fff', display: 'block' }}>Horarios</strong>
                  <span>{activeScheduleSummary}</span>
                </div>
              </div>
              <div className="nv-info-row">
                <Mail size={18} />
                <div>
                  <strong style={{ color: '#fff', display: 'block' }}>Correo</strong>
                  <span>{activeEmail}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Pie editorial */}
      <footer className="nv-foot">
        <div className="nv-foot-inner">
          <div>
            <strong>Boxing Club Navarrete</strong> · {activeAddress}
          </div>
          <div>
            Plataforma de gestión desarrollada por{' '}
            <a href={BRAND.site} target="_blank" rel="noopener noreferrer">{BRAND.company}</a>
          </div>
        </div>
      </footer>

      {/* Lightbox Galería */}
      {lightboxIdx !== null && gallery[lightboxIdx] && (
        <div className="nv-lightbox" onClick={() => setLightboxIdx(null)}>
          <button
            type="button"
            className="nv-lightbox-btn"
            style={{ top: '1rem', right: '1rem' }}
            aria-label="Cerrar"
            onClick={() => setLightboxIdx(null)}
          >
            <X size={20} />
          </button>
          <button
            type="button"
            className="nv-lightbox-btn"
            style={{ left: '1rem' }}
            aria-label="Foto anterior"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((lightboxIdx - 1 + gallery.length) % gallery.length);
            }}
          >
            <ChevronLeft size={22} />
          </button>
          <div
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', maxWidth: '88vw' }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={resolveImg(gallery[lightboxIdx].img, apiUrl)}
              alt={gallery[lightboxIdx].caption || 'Boxing Club Navarrete'}
              className="nv-lightbox-img"
            />
            {gallery[lightboxIdx].permalink && (
              <a
                href={gallery[lightboxIdx].permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="nv-btn-access is-red"
              >
                <Instagram size={15} /> Ver en Instagram <ExternalLink size={14} />
              </a>
            )}
          </div>
          <button
            type="button"
            className="nv-lightbox-btn"
            style={{ right: '1rem' }}
            aria-label="Foto siguiente"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((lightboxIdx + 1) % gallery.length);
            }}
          >
            <ChevronRight size={22} />
          </button>
        </div>
      )}
    </div>
  );
}
