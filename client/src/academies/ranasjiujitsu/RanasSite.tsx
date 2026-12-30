import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Home,
  Image as ImageIcon,
  Instagram,
  LogIn,
  Menu,
  MessageCircle,
  Newspaper,
  Pause,
  Play,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AcademySiteProps } from '../index';
import { BRAND } from '../../brand';
import './RanasSite.css';

type CmsNewsItem = {
  id?: string | number;
  title: string;
  body: string;
  img?: string;
  link?: string;
  label?: string;
  date?: string;
};

type CmsGalleryItem = {
  id?: string | number;
  img: string;
  size?: string;
  caption?: string;
  permalink?: string;
  mediaType?: string;
};

const INSTAGRAM_URL = 'https://www.instagram.com/ranasjiujitsu/';
const PLAYSTORE_URL = 'https://play.google.com/store/apps/details?id=cl.ranasjiujitsu.ranapp';

// 1. Videos EXCLUSIVOS del Header (Reels 9:16 alojados en Cloudflare R2 — cero tráfico en Netlify/Supabase)
const DEFAULT_HEADER_REELS = [
  'https://pub-6d596121e3d94e2f9ffaee9587030c88.r2.dev/academias/4/hero-reel-1.mp4',
  'https://pub-6d596121e3d94e2f9ffaee9587030c88.r2.dev/academias/4/hero-reel-2.mp4',
  'https://pub-6d596121e3d94e2f9ffaee9587030c88.r2.dev/academias/4/hero-reel-3.mp4',
];

// 2. Noticias EXCLUSIVAS de Diario Deportivo
const FALLBACK_NEWS: CmsNewsItem[] = [
  {
    title: 'Manuel Plaza: penquista suma medallas en tatamis estadounidenses',
    body: 'El profesor Manuel Plaza conquistó cuatro medallas, dos de ellas de oro, en el Oklahoma City International Open. El deportista se formó al alero del destacado instructor Reinaldo Duguet.',
    img: '/academies/ranasjiujitsu/news-manuel-medals.jpeg',
    link: 'https://www.diarioconcepcion.cl/deportes/2023/02/16/manuel-plaza-penquista-suma-medallas-en-tatamis-estadounidenses.html',
    label: 'Logro Internacional',
    date: '16 Feb, 2023',
  },
  {
    title: 'Canal 9 Biobío: BJJ como Herramienta de Formación Integral',
    body: 'En entrevista con Canal 9, Manuel Plaza destacó el impacto del Brazilian Jiu-Jitsu en menores de 5 a 17 años, fomentando el autocontrol y la disciplina como bases del desarrollo personal.',
    img: '/academies/ranasjiujitsu/news-frog-challenge.jpg',
    link: 'https://www.canal9.cl/episodios/nuestra-casa/2025/07/09/llega-la-tercera-version-del-frog-challenge-kids-torneo-de-jiu-jitsu-juvenil-se-toma-concepcion',
    label: 'Entrevista Canal 9',
    date: '09 Jul, 2025',
  },
];

// 3. Fotos EXCLUSIVAS de Galería de Acción
const FALLBACK_GALLERY: CmsGalleryItem[] = [
  { img: '/academies/ranasjiujitsu/tatami-group.jpeg', size: 'large' },
  { img: '/academies/ranasjiujitsu/frog-challenge.jpeg', size: 'small' },
  { img: '/academies/ranasjiujitsu/combat-1.jpeg', size: 'small' },
  { img: '/academies/ranasjiujitsu/combat-2.jpeg', size: 'wide' },
  { img: '/academies/ranasjiujitsu/manuel-plaza.jpeg', size: 'small' },
  { img: '/academies/ranasjiujitsu/frog-face.jpeg', size: 'small' },
];

function resolveImg(src?: string | null, apiUrl?: string) {
  if (!src) return '/academies/ranasjiujitsu/tatami-group.jpeg';
  if (/^https?:\/\//i.test(src) || src.startsWith('/academies/')) return src;
  if (src.startsWith('/assets/news_frog')) return '/academies/ranasjiujitsu/news-frog-challenge.jpg';
  if (src.startsWith('/assets/news_manuel')) return '/academies/ranasjiujitsu/news-manuel-medals.jpeg';
  if (src.startsWith('/uploads/') && apiUrl) return `${apiUrl}${src}`;
  return src;
}

function HeaderReelPlayer({
  src,
  isActive,
  muted,
  paused,
  onEnded,
}: {
  src: string;
  isActive: boolean;
  muted: boolean;
  paused: boolean;
  onEnded: () => void;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = muted;
    if (isActive && !paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isActive, muted, paused]);

  return (
    <video
      ref={ref}
      src={src}
      playsInline
      muted={muted}
      preload={isActive ? 'metadata' : 'none'}
      onEnded={onEnded}
    />
  );
}

export default function RanasSite({ academy, apiUrl, onLogin }: AcademySiteProps) {
  const slug = academy.slug || 'ranasjiujitsu';
  const logo = academy.logoUrl || '/academies/ranasjiujitsu/logo.jpeg';

  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Estado aislado por módulo
  const [reels, setReels] = useState<string[]>(DEFAULT_HEADER_REELS);
  const [activeReel, setActiveReel] = useState(0);
  const [reelMuted, setReelMuted] = useState(true);
  const [reelPaused, setReelPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const [news, setNews] = useState<CmsNewsItem[]>(FALLBACK_NEWS);
  const [newsIdx, setNewsIdx] = useState(0);

  const [gallery, setGallery] = useState<CmsGalleryItem[]>(FALLBACK_GALLERY);
  const [igUsername, setIgUsername] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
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

  const [showRanapp, setShowRanapp] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [siteCfg, setSiteCfg] = useState<{
    instagram?: string;
    whatsapp?: string;
    address?: string;
    heroSubtitle?: string;
    texts?: Record<string, string>;
    hiddenSections?: string[];
  }>({});

  useEffect(() => {
    document.title = 'Ranas Jiu Jitsu | Academia de Brazilian Jiu Jitsu en Concepción';
    const prevIcon = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
    const prevHref = prevIcon?.getAttribute('href') || null;
    if (prevIcon) {
      prevIcon.setAttribute('href', logo);
    } else {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = logo;
      document.head.appendChild(link);
    }
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (prevIcon && prevHref) prevIcon.setAttribute('href', prevHref);
    };
  }, [logo]);

  // Bloquear scroll del body cuando el menú lateral móvil está abierto
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [drawerOpen]);

  // Carga aislada de los módulos públicos del sitio web de Ranas:
  // 1) /api/hero-videos (Videos del header)
  // 2) /api/news (Noticias)
  // 3) /api/instagram (Galería autoactualizable desde Instagram; fallback a /api/gallery)
  useEffect(() => {
    let active = true;
    const headers = { 'X-Academy-Slug': slug };

    const fetchIg = async () => {
      try {
        const res = await fetch(`${apiUrl}/api/instagram?limit=12`, { headers });
        if (res.ok) return await res.json();
      } catch {
        // fallback dev middleware
      }
      if (import.meta.env.DEV) {
        try {
          const devRes = await fetch('/__dev-instagram');
          if (devRes.ok) return await devRes.json();
        } catch {
          // ignore
        }
      }
      return null;
    };

    Promise.all([
      fetch(`${apiUrl}/api/hero-videos`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/news`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetchIg(),
      fetch(`${apiUrl}/api/gallery`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/site-config`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([heroVidData, newsData, igData, galData, cfgData]) => {
      if (!active) return;
      if (cfgData && typeof cfgData === 'object') setSiteCfg(cfgData);
      if (Array.isArray(heroVidData) && heroVidData.length > 0) {
        const valid = heroVidData.filter((u: any) => typeof u === 'string' && /^https?:\/\//i.test(u));
        if (valid.length > 0) setReels(valid);
      }
      if (Array.isArray(newsData) && newsData.length > 0) {
        const cleanNews = newsData.filter((n: any) => n && n.title && !String(n.title).startsWith('SYSTEM_'));
        if (cleanNews.length > 0) setNews(cleanNews);
      }
      if (igData?.connected && Array.isArray(igData.posts) && igData.posts.length > 0) {
        setIgUsername(igData.username || null);
        setGallery(
          igData.posts.map((p: any, idx: number) => ({
            id: p.id,
            img: p.imageUrl,
            size: idx === 0 ? 'large' : idx === 3 ? 'wide' : 'small',
            caption: p.caption || '',
            permalink: p.permalink || '',
            mediaType: p.mediaType || 'IMAGE',
          }))
        );
      } else if (Array.isArray(galData) && galData.length > 0) {
        setGallery(galData);
      }
    });

    return () => { active = false; };
  }, [apiUrl, slug]);

  const totalReels = reels.length || 1;
  const goPrevReel = () => { setReelPaused(false); setActiveReel((i) => (i - 1 + totalReels) % totalReels); };
  const goNextReel = () => { setReelPaused(false); setActiveReel((i) => (i + 1) % totalReels); };

  const currentNews = news[newsIdx % news.length] || FALLBACK_NEWS[0];

  const cfgTexts = siteCfg.texts || {};
  const hiddenSections = new Set(Array.isArray(siteCfg.hiddenSections) ? siteCfg.hiddenSections : []);
  const isSectionVisible = (id: string) => !hiddenSections.has(id);

  const activeAddress = siteCfg.address?.trim() || 'Orompello 1421, Concepción';
  const activeHeroLocation = cfgTexts.heroLocation?.trim() || 'Concepción • Chile • Orompello 1421';
  const activeHeroSubtitle = siteCfg.heroSubtitle?.trim() || '';
  const activeAppDesc =
    cfgTexts.appDesc?.trim() ||
    'Horarios, pagos de mensualidad, grados y biblioteca privada de técnicas desde la app oficial de Ranas Jiu-Jitsu.';
  const activeFooterDesc =
    cfgTexts.footerDesc?.trim() ||
    'El epicentro del Jiu Jitsu de alto nivel en Concepción. Orompello 1421. Maestría técnica y comunidad.';
  const activeWaDisplay = siteCfg.whatsapp?.trim() || '+56 9 3960 1560';
  const activeWaDigits = activeWaDisplay.replace(/\D/g, '') || '56939601560';
  const activeWaUrl = `https://wa.me/${activeWaDigits}?text=${encodeURIComponent(
    'Hola, quiero información sobre las clases en Ranas Jiu-Jitsu Concepción.'
  )}`;
  const activeEmail = cfgTexts.email?.trim() || 'manuelplazaarenas@gmail.com';
  const activeIgUrl = siteCfg.instagram?.trim() || INSTAGRAM_URL;
  const activeIgLabel = (() => {
    const m = activeIgUrl.match(/instagram\.com\/([^/?#]+)/i);
    return m && m[1] ? `Instagram @${m[1]}` : 'Instagram @ranasjiujitsu';
  })();

  return (
    <div className="rn-root">
      {/* Navbar Web + Compacta Móvil */}
      <div className="rn-nav-wrap">
        <nav className={`rn-nav ${scrolled ? 'is-scrolled' : ''}`}>
          <a href="#inicio" className="rn-brand">
            <img src={logo} alt="Ranas Jiu Jitsu" />
            <span className="rn-brand-text">
              RANAS <span>JIU JITSU</span>
            </span>
          </a>

          <div className="rn-nav-links">
            <a href="#inicio">Inicio</a>
            {isSectionVisible('noticias') && <a href="#noticias">Noticias</a>}
            {isSectionVisible('galeria') && <a href="#galeria">Galería</a>}
            {isSectionVisible('contacto') && <a href="#contacto">Contacto</a>}
          </div>

          <div className="rn-nav-actions">
            <button type="button" className="rn-btn-ranapp" onClick={() => setShowRanapp(true)}>
              <Smartphone size={14} /> Descargar Ranapp
            </button>
            <button type="button" className="rn-btn-login" onClick={onLogin}>
              Entrar
            </button>
            <button
              type="button"
              className="rn-menu-btn"
              aria-label="Abrir menú lateral"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={18} />
            </button>
          </div>
        </nav>
      </div>

      {/* Menú Lateral Desplegable Móvil (Slide-over Drawer) */}
      <div
        className={`rn-drawer-backdrop ${drawerOpen ? 'is-open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />
      <aside className={`rn-side-drawer ${drawerOpen ? 'is-open' : ''}`} aria-hidden={!drawerOpen}>
        <div className="rn-drawer-head">
          <div className="rn-brand">
            <img src={logo} alt="Ranas Jiu Jitsu" />
            <div>
              <div className="rn-brand-text">RANAS <span>JIU JITSU</span></div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b' }}>{activeAddress}</div>
            </div>
          </div>
          <button
            type="button"
            className="rn-drawer-close"
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="rn-drawer-nav">
          <a href="#inicio" className="rn-drawer-link" onClick={() => setDrawerOpen(false)}>
            <span className="rn-drawer-link-icon"><Home size={18} /></span>
            Inicio
          </a>
          {isSectionVisible('noticias') && (
          <a href="#noticias" className="rn-drawer-link" onClick={() => setDrawerOpen(false)}>
            <span className="rn-drawer-link-icon"><Newspaper size={18} /></span>
            Noticias
          </a>
          )}
          {isSectionVisible('galeria') && (
          <a href="#galeria" className="rn-drawer-link" onClick={() => setDrawerOpen(false)}>
            <span className="rn-drawer-link-icon"><ImageIcon size={18} /></span>
            Galería
          </a>
          )}
          {isSectionVisible('contacto') && (
          <a href="#contacto" className="rn-drawer-link" onClick={() => setDrawerOpen(false)}>
            <span className="rn-drawer-link-icon"><MessageCircle size={18} /></span>
            Contacto
          </a>
          )}
        </nav>

        <div className="rn-drawer-foot">
          <button
            type="button"
            className="rn-btn-cartoon"
            style={{ width: '100%', padding: '0.78rem 1rem', fontSize: '0.96rem' }}
            onClick={() => { setDrawerOpen(false); onLogin(); }}
          >
            <LogIn size={17} /> Entrar al Portal
          </button>
          <button
            type="button"
            className="rn-btn-outline"
            style={{ width: '100%', padding: '0.72rem 1rem', fontSize: '0.8rem' }}
            onClick={() => { setDrawerOpen(false); setShowRanapp(true); }}
          >
            <Smartphone size={16} /> Descargar Ranapp
          </button>
          <div className="rn-drawer-social">
            <a href={activeWaUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={15} color="#05a86a" /> WhatsApp
            </a>
            <a href={activeIgUrl} target="_blank" rel="noopener noreferrer">
              <Instagram size={15} color="#05a86a" /> Instagram
            </a>
          </div>
        </div>
      </aside>

      {/* 1. HEADER / HERO + SLIDER 3D DE VIDEOS REELS */}
      <section id="inicio" className="rn-hero">
        <div className="rn-container">
          <div className="rn-hero-grid">
            <div>
              <span className="rn-hero-loc">{activeHeroLocation}</span>
              <h1 className="rn-hero-title">
                ÚNETE AL <br />
                <span className="is-green">PODER</span> <br />
                <span className="is-outline">ANFIBIO.</span>
              </h1>
              <p className="rn-hero-sub">
                {activeHeroSubtitle || (
                  <>Domina el arte suave bajo el linaje de <strong>Manuel Plaza</strong>. Excelencia técnica y el máximo rendimiento deportivo en el corazón de Concepción.</>
                )}
              </p>

              <div className="rn-hero-ctas">
                <a href={activeWaUrl} target="_blank" rel="noopener noreferrer" className="rn-btn-cartoon">
                  <MessageCircle size={18} /> Contacto
                </a>
                <a href={activeIgUrl} target="_blank" rel="noopener noreferrer" className="rn-btn-outline">
                  <Instagram size={17} /> Instagram
                </a>
              </div>
            </div>

            {/* Slider 3D interactivo para los Videos del Header */}
            <div className="rn-reels-wrap">
              <div
                className="rn-reels-stage"
                onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
                onTouchEnd={(e) => {
                  if (touchStartX.current === null) return;
                  const dx = touchStartX.current - e.changedTouches[0].clientX;
                  touchStartX.current = null;
                  if (dx > 45) goNextReel();
                  else if (dx < -45) goPrevReel();
                }}
              >
                {reels.map((src, idx) => {
                  const diff = (idx - activeReel + totalReels) % totalReels;
                  const isCenter = diff === 0;
                  const isNext = diff === 1;
                  const isPrev = diff === totalReels - 1 && totalReels > 2;
                  const posClass = isCenter
                    ? 'is-center'
                    : isNext
                      ? 'is-next'
                      : isPrev
                        ? 'is-prev'
                        : 'is-hidden';

                  return (
                    <div
                      key={src + idx}
                      className={`rn-reel-card ${posClass}`}
                      onClick={() => {
                        if (isCenter) setReelPaused((p) => !p);
                        else {
                          setReelPaused(false);
                          setActiveReel(idx);
                        }
                      }}
                    >
                      <HeaderReelPlayer
                        src={src}
                        isActive={isCenter}
                        muted={reelMuted}
                        paused={reelPaused}
                        onEnded={goNextReel}
                      />

                      {isCenter && (
                        <>
                          <div className="rn-reel-bars">
                            {reels.map((_, bIdx) => (
                              <div
                                key={bIdx}
                                className={`rn-reel-bar ${bIdx < activeReel ? 'is-done' : bIdx === activeReel ? 'is-now' : ''}`}
                              />
                            ))}
                          </div>
                          <span className="rn-reel-badge">Reel {idx + 1} / {totalReels}</span>
                          <div className="rn-reel-actions">
                            <button
                              type="button"
                              className="rn-reel-btn"
                              aria-label={reelPaused ? 'Reproducir' : 'Pausar'}
                              onClick={(e) => { e.stopPropagation(); setReelPaused((p) => !p); }}
                            >
                              {reelPaused ? <Play size={17} /> : <Pause size={17} />}
                            </button>
                            <button
                              type="button"
                              className="rn-reel-btn"
                              aria-label={reelMuted ? 'Activar sonido' : 'Silenciar'}
                              onClick={(e) => { e.stopPropagation(); setReelMuted((m) => !m); }}
                            >
                              {reelMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rn-reel-controls">
                <button type="button" className="rn-nav-circle" aria-label="Video anterior" onClick={goPrevReel}>
                  <ChevronLeft size={20} strokeWidth={3} />
                </button>
                <div className="rn-dots">
                  {reels.map((r, idx) => (
                    <button
                      key={r + idx}
                      type="button"
                      aria-label={`Reel ${idx + 1}`}
                      className={`rn-dot ${idx === activeReel ? 'is-active' : ''}`}
                      onClick={() => { setReelPaused(false); setActiveReel(idx); }}
                    />
                  ))}
                </div>
                <button type="button" className="rn-nav-circle" aria-label="Siguiente video" onClick={goNextReel}>
                  <ChevronRight size={20} strokeWidth={3} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. NOTICIAS — DIARIO DEPORTIVO (Aislado: /api/news) */}
      {isSectionVisible('noticias') && (
      <section id="noticias" className="rn-section is-alt">
        <div className="rn-container">
          <div className="rn-news-grid">
            <div className="rn-newspaper">
              <div className="rn-newspaper-head">
                <strong>DIARIO DEPORTIVO</strong>
                <span>{currentNews.date || 'Ranas Jiu-Jitsu'}</span>
              </div>
              <img src={resolveImg(currentNews.img, apiUrl)} alt={currentNews.title} loading="lazy" />
              <div className="rn-newspaper-foot">
                <h4>{currentNews.title}</h4>
                <span className="rn-news-pill">{currentNews.label || 'Destacado'}</span>
              </div>
            </div>

            <div className="rn-news-right">
              <span className="rn-kicker">{currentNews.label || 'Prensa & Logros'}</span>
              <h3>{currentNews.title}</h3>
              <p>{currentNews.body}</p>

              <div className="rn-hero-ctas">
                {currentNews.link && (
                  <a href={currentNews.link} target="_blank" rel="noopener noreferrer" className="rn-btn-cartoon">
                    Leer Noticia Completa <ExternalLink size={16} />
                  </a>
                )}
                {news.length > 1 && (
                  <div className="rn-dots" style={{ marginLeft: '0.5rem' }}>
                    {news.map((item, idx) => (
                      <button
                        key={item.title + idx}
                        type="button"
                        aria-label={`Noticia ${idx + 1}`}
                        className={`rn-dot ${idx === newsIdx % news.length ? 'is-active' : ''}`}
                        onClick={() => setNewsIdx(idx)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 3. GALERÍA DE ACCIÓN (Aislado: /api/gallery + Lightbox) */}
      {isSectionVisible('galeria') && (
      <section id="galeria" className="rn-section">
        <div className="rn-container">
          <div className="rn-sec-head is-center">
            <span className="rn-kicker">{igUsername ? `@${igUsername}` : 'Experiencia Ranas'}</span>
            <h2 className="rn-h2">Galería de <span>Acción.</span></h2>
            {igUsername && (
              <div style={{ marginTop: '0.75rem' }}>
                <a
                  href={`https://www.instagram.com/${igUsername}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rn-btn-outline"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <Instagram size={16} /> @{igUsername}
                </a>
              </div>
            )}
          </div>

          <div className="rn-ig-wrap">
            {igUsername && gallery.length > 4 && (
              <div className="rn-ig-controls">
                <button type="button" className="rn-nav-circle" aria-label="Posts anteriores" onClick={() => scrollIgRail(-1)}>
                  <ChevronLeft size={20} strokeWidth={3} />
                </button>
                <button type="button" className="rn-nav-circle" aria-label="Siguientes posts" onClick={() => scrollIgRail(1)}>
                  <ChevronRight size={20} strokeWidth={3} />
                </button>
              </div>
            )}
            <div ref={igRailRef} className={`rn-gallery-rail${igUsername ? ' is-instagram' : ''}`}>
              {gallery.map((item, idx) => (
                <button
                  key={`${item.id || item.img}-${idx}`}
                  type="button"
                  className={`rn-cartoon-card rn-gallery-item${!igUsername && item.size === 'large' ? ' is-large' : !igUsername && item.size === 'wide' ? ' is-wide' : ''}`}
                  onClick={() => setLightboxIdx(idx)}
                >
                  <img src={resolveImg(item.img, apiUrl)} alt={item.caption || `Ranas Jiu Jitsu ${idx + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 4. APP OFICIAL — RANAPP DESARROLLADA POR DP SISTEMAS */}
      {isSectionVisible('contacto') && (
      <section id="contacto" className="rn-section is-alt">
        <div className="rn-container">
          <div className="rn-cartoon-card rn-app-showcase">
            <div className="rn-app-copy">
              <span className="rn-kicker">Ranapp · Desarrollada por DP Sistemas</span>
              <h2>
                Tu academia en tu <span>celular.</span>
              </h2>
              <p>
                {activeAppDesc}
              </p>
              <div className="rn-hero-ctas">
                <button type="button" className="rn-btn-cartoon" onClick={() => setShowRanapp(true)}>
                  <Smartphone size={18} /> Descargar Ranapp
                </button>
                <button type="button" className="rn-btn-outline" onClick={onLogin}>
                  <LogIn size={17} /> Ingresar al Portal
                </button>
              </div>
              <div className="rn-app-credit">
                Tecnología y desarrollo por{' '}
                <a href="https://dpsistemas.cl" target="_blank" rel="noopener noreferrer">
                  {BRAND.company}
                </a>
              </div>
            </div>

            <div className="rn-app-phone-wrap">
              <div className="rn-phone-frame" aria-hidden="true">
                <div className="rn-phone-notch" />
                <div className="rn-phone-screen">
                  <img src={logo} alt="" className="rn-phone-logo" />
                  <div className="rn-phone-card">
                    <div className="rn-phone-title">Acceso</div>
                    <div className="rn-phone-field">
                      <span>CORREO ELECTRÓNICO</span>
                      <div>alumno@ranasjiujitsu.cl</div>
                    </div>
                    <div className="rn-phone-field">
                      <span>CONTRASEÑA</span>
                      <div>••••••••</div>
                    </div>
                    <div className="rn-phone-btn">INICIAR SESIÓN</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* FOOTER clásico negro de Ranas */}
      <footer className="rn-footer">
        <div className="rn-container">
          <div className="rn-footer-grid">
            <div>
              <div className="rn-brand" style={{ marginBottom: '0.85rem', color: '#fff' }}>
                <img src={logo} alt="Ranas Jiu Jitsu" />
                <span className="rn-brand-text" style={{ fontSize: '1.25rem', color: '#fff' }}>
                  RANAS <span>JIU JITSU</span>
                </span>
              </div>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.65)', fontSize: '0.88rem', lineHeight: 1.6, maxWidth: 340 }}>
                {activeFooterDesc}
              </p>
            </div>

            <div>
              <h4>COMUNIDAD</h4>
              <div className="rn-footer-list">
                <a href="#inicio">Inicio</a>
                {isSectionVisible('noticias') && <a href="#noticias">Noticias</a>}
                {isSectionVisible('galeria') && <a href="#galeria">Galería</a>}
                <button type="button" onClick={onLogin}>Portal Alumnos</button>
              </div>
            </div>

            <div>
              <h4>CONTACTO</h4>
              <div className="rn-footer-list">
                <a href={activeWaUrl} target="_blank" rel="noopener noreferrer">{activeWaDisplay}</a>
                <a href={`mailto:${activeEmail}`}>{activeEmail}</a>
                <span>{activeAddress}</span>
                <a href={activeIgUrl} target="_blank" rel="noopener noreferrer">{activeIgLabel}</a>
              </div>
            </div>

            <div>
              <h4>LEGAL & APP</h4>
              <div className="rn-footer-list">
                <button type="button" onClick={() => setShowRanapp(true)}>Descargar Ranapp</button>
                <button type="button" onClick={() => setLegalModal('terms')}>Términos y Condiciones</button>
                <button type="button" onClick={() => setLegalModal('privacy')}>Políticas de Privacidad</button>
              </div>
            </div>
          </div>

          <div className="rn-footer-copy" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', alignItems: 'center' }}>
            <div>© 2026 RANAS JIU JITSU • CONCEPCIÓN, CHILE</div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.62)', letterSpacing: '0.02em' }}>
              Plataforma de gestión desarrollada por{' '}
              <a
                href={BRAND.site}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#05a86a', fontWeight: 800, textDecoration: 'none' }}
              >
                {BRAND.company}
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Lightbox Galería */}
      {lightboxIdx !== null && gallery[lightboxIdx] && (
        <div className="rn-backdrop" onClick={() => setLightboxIdx(null)}>
          <button type="button" className="rn-modal-close" aria-label="Cerrar" onClick={() => setLightboxIdx(null)}>
            <X size={20} />
          </button>
          <button
            type="button"
            className="rn-nav-circle"
            style={{ position: 'absolute', left: '1rem' }}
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
              alt={gallery[lightboxIdx].caption || 'Foto Ranas Jiu Jitsu'}
              className="rn-lightbox-img"
            />
            {gallery[lightboxIdx].permalink && (
              <a
                href={gallery[lightboxIdx].permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="rn-btn-cartoon"
                style={{ fontSize: '0.85rem', padding: '0.55rem 1.1rem' }}
              >
                <Instagram size={16} /> Ver en Instagram <ExternalLink size={14} />
              </a>
            )}
          </div>
          <button
            type="button"
            className="rn-nav-circle"
            style={{ position: 'absolute', right: '1rem' }}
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

      {/* Modal Ranapp */}
      {showRanapp && (
        <div className="rn-backdrop" onClick={() => setShowRanapp(false)}>
          <div className="rn-modal" style={{ maxWidth: 400, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="rn-modal-close" onClick={() => setShowRanapp(false)}>
              <X size={18} />
            </button>
            <img
              src={logo}
              alt="Ranapp"
              style={{ width: 78, height: 78, borderRadius: '50%', border: '3px solid #05a86a', marginBottom: '0.85rem' }}
            />
            <h3 className="rn-font-cartoon" style={{ margin: '0 0 0.35rem', fontSize: '1.75rem', color: '#0f172a' }}>RANAPP</h3>
            <p style={{ margin: '0 0 1.25rem', color: '#475569', fontSize: '0.92rem', lineHeight: 1.5 }}>
              La experiencia de tu dojo directamente en tu bolsillo. Exclusivo para alumnos de Ranas Jiu-Jitsu.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <a href={PLAYSTORE_URL} target="_blank" rel="noopener noreferrer" className="rn-btn-cartoon" style={{ width: '100%' }}>
                <Smartphone size={17} /> Descargar en Google Play
              </a>
              <button
                type="button"
                className="rn-btn-outline"
                style={{ width: '100%' }}
                onClick={() => { setShowRanapp(false); onLogin(); }}
              >
                Ingresar desde el navegador (iPhone / Web)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modales legales */}
      {legalModal && (
        <div className="rn-backdrop" onClick={() => setLegalModal(null)}>
          <div className="rn-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="rn-modal-close" onClick={() => setLegalModal(null)}>
              <X size={18} />
            </button>
            <h3 className="rn-font-cartoon" style={{ margin: '0 0 1rem', color: '#05a86a', fontSize: '1.5rem' }}>
              {legalModal === 'terms' ? 'Términos y Condiciones' : 'Políticas de Privacidad'}
            </h3>
            {legalModal === 'terms' ? (
              <div style={{ color: '#334155', fontSize: '0.92rem', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <p><strong>1. Uso de la aplicación:</strong> Destinada exclusivamente a los alumnos y miembros administrativos de Ranas Jiu Jitsu para gestión de clases, progreso y mensualidades.</p>
                <p><strong>2. Membresías y pagos:</strong> Los pagos online son procesados de forma segura por Mercado Pago. La academia no almacena datos de tarjetas.</p>
                <p><strong>3. Cancelación:</strong> Puedes solicitar la cancelación de tu membresía en cualquier momento directamente en el dojo o por correo.</p>
              </div>
            ) : (
              <div style={{ color: '#334155', fontSize: '0.92rem', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <p><strong>1. Datos recopilados:</strong> Nombre, correo, teléfono, fecha de nacimiento y foto de perfil voluntaria para gestión interna del dojo.</p>
                <p><strong>2. Protección:</strong> Tus datos se almacenan en bases de datos seguras y nunca se venden ni comparten con terceros ajenos a Ranas Jiu Jitsu.</p>
                <p><strong>3. Eliminación:</strong> Puedes solicitar la eliminación total de tus datos escribiendo a manuelplazaarenas@gmail.com.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
