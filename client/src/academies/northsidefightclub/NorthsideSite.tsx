import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Instagram,
  MessageCircle,
  Play,
  X,
} from 'lucide-react';
import type { AcademySiteProps } from '../index';
import { academyLogoSrc, appPath, BRAND } from '../../brand';
import './NorthsideSite.css';

type PhotoLightbox = { title: string; src: string } | null;

type CmsSiteConfig = {
  instagram?: string;
  motto?: string;
  aboutTitle?: string;
  aboutBody?: string;
  address?: string;
  whatsapp?: string;
  photos?: Record<string, string>;
  texts?: Record<string, string>;
  hiddenPlans?: string[];
  hiddenSections?: string[];
  heroSlides?: Array<{
    id: string;
    tabTitle?: string;
    kicker?: string;
    titleTop: string;
    titleAccent?: string;
    desc?: string;
    bg: string;
    igUrl?: string;
    igLabel?: string;
  }>;
};

type CmsGalleryItem = { id?: number | string; img: string; size?: string };
type CmsNewsItem = { id?: number | string; title: string; body?: string; img?: string; date?: string; label?: string; link?: string };
type CmsProductItem = { id: string; name: string; description?: string; price?: string; img: string };
type CmsProductsPayload = { enabled: boolean; whatsapp: string; items: CmsProductItem[] };
type CmsEventItem = {
  id: number | string;
  slug: string;
  title: string;
  description?: string;
  date?: string;
  startTime?: string;
  address?: string;
  paid?: boolean;
  price?: number;
};

const IG_PROFILE = 'https://www.instagram.com/northside_fight_club/';

const DEFAULT_PRODUCTS: CmsProductItem[] = [
  {
    id: 'default-rashguard',
    name: 'Rashguard Oficial Northside',
    description: 'Indumentaria oficial de Northside Fight Club para entrenamiento BJJ NoGi y MMA. Consulta disponibilidad, tallas y encargos.',
    price: 'Consultar disponibilidad',
    img: '/academies/northsidefightclub/media/rashguard-nsfc.jpg',
  },
];

function resolveMediaUrl(src: string | undefined, apiUrl: string): string {
  if (!src) return '';
  if (/^(https?:|data:|\/academies\/)/i.test(src)) return src;
  if (src.startsWith('/')) return `${apiUrl}${src}`;
  return src;
}

function buildWhatsappUrl(phone: string, productName: string): string {
  const digits = phone.replace(/\D/g, '');
  const text = encodeURIComponent(`Hola, quiero consultar por el producto: ${productName}`);
  return digits ? `https://wa.me/${digits}?text=${text}` : IG_PROFILE;
}

const HERO_SLIDES = [
  {
    id: 'dojo',
    num: '01',
    tabTitle: 'El Dojo',
    kicker: 'Antofagasta · BJJ & MMA',
    titleTop: 'NORTHSIDE',
    titleAccent: 'FIGHT CLUB',
    desc: '«La obsesión vence al talento». Jiu-Jitsu Brasileño y MMA en Antofagasta.',
    bg: '/academies/northsidefightclub/media/ns-foto-a-3.jpg',
    bgPos: 'center 35%',
    bgPosMobile: 'center 35%',
    ctaText: 'Inscribirme',
    ctaHref: '/registro',
    igUrl: 'https://www.instagram.com/northside_fight_club/reel/C8R3DX9uQBP/',
    igLabel: 'Ver video del dojo en Instagram',
  },
  {
    id: 'competencia',
    num: '02',
    tabTitle: 'MMA & Jaula',
    kicker: 'Open Fight Latam · Equipo de Competencia',
    titleTop: 'FORJADOS EN',
    titleAccent: 'COMPETENCIA',
    desc: 'Presencia real en la jaula y en el tatami: preparación técnica, lucha y esquina de competencia.',
    bg: '/academies/northsidefightclub/media/ns-foto-b-4.jpg',
    bgPos: 'center 25%',
    bgPosMobile: 'center 25%',
    ctaText: 'Súmate al equipo',
    ctaHref: '/registro',
    igUrl: 'https://www.instagram.com/openfightlatam/reel/DfCnE35tSnX/',
    igLabel: 'Ver esquina MMA en Instagram',
  },
  {
    id: 'planes',
    num: '03',
    tabTitle: 'BJJ & NoGi',
    kicker: 'Lunes a Sábado · Promo $60.000',
    titleTop: 'DOS DISCIPLINAS',
    titleAccent: 'UN SOLO CLUB',
    desc: 'Entrena BJJ ($40.000), MMA ($40.000) o ambas disciplinas por $60.000/mes con tu perfil en nuestra app de alumnos.',
    bg: '/academies/northsidefightclub/media/ns-foto-b-1.jpg',
    bgPos: 'center 30%',
    bgPosMobile: 'center 30%',
    ctaText: 'Crear mi perfil',
    ctaHref: '/registro',
    igUrl: 'https://www.instagram.com/northside_fight_club/reel/De7KV7qqEno/',
    igLabel: 'Ver campeonato en Instagram',
  },
];

const WEEKLY_SCHEDULE = [
  {
    day: 'Lunes',
    classes: [
      { time: '19:00 hrs', name: 'MMA', type: 'mma' },
      { time: '20:30 hrs', name: 'BJJ con Kimono', type: 'bjj' },
    ],
  },
  {
    day: 'Martes',
    classes: [
      { time: '19:00 hrs', name: 'BJJ', type: 'bjj' },
      { time: '20:30 hrs', name: 'MMA', type: 'mma' },
    ],
  },
  {
    day: 'Miércoles',
    classes: [
      { time: '19:00 hrs', name: 'MMA', type: 'mma' },
      { time: '20:30 hrs', name: 'BJJ con Kimono', type: 'bjj' },
    ],
  },
  {
    day: 'Jueves',
    classes: [
      { time: '19:00 hrs', name: 'BJJ NoGi', type: 'bjj' },
      { time: '20:30 hrs', name: 'MMA', type: 'mma' },
    ],
  },
  {
    day: 'Viernes',
    classes: [
      { time: '20:00 hrs', name: 'Solo BJJ Sparring / Luchas', type: 'bjj' },
    ],
  },
  {
    day: 'Sábado',
    classes: [
      { time: '10:00 hrs', name: 'Solo Sparring / Luchas', type: 'mma' },
    ],
  },
];

const EVENTS = [
  {
    tag: '9 y 10 de enero · Antofagasta',
    title: '@yona_nogi en Antofagasta',
    body: 'Dos jornadas especiales con @yona_nogi junto a Northside Fight Club. Consulta detalles y cupos por mensaje directo.',
    reelUrl: 'https://www.instagram.com/northside_fight_club/reel/DgLUWjeKqmX/',
    embedUrl: 'https://www.instagram.com/reel/DgLUWjeKqmX/embed/',
    cta: 'Ver anuncio',
  },
  {
    tag: 'Seminario · MMA y BJJ',
    title: 'Pablo «Gallo» Villaseca',
    body: 'Seminario formativo en Antofagasta dedicado a las artes marciales mixtas y al jiu-jitsu brasileño junto al mestre Pablo Villaseca.',
    reelUrl: 'https://www.instagram.com/northside_fight_club/reel/DfXOV-wKCHD/',
    embedUrl: 'https://www.instagram.com/reel/DfXOV-wKCHD/embed/',
    cta: 'Ver convocatoria',
  },
  {
    tag: 'Comunidad del club',
    title: 'Fiesta de fin de año Northside',
    body: 'Un vistazo a la comunidad de Northside fuera del tatami: compañerismo, familia y cierre de temporada.',
    reelUrl: 'https://www.instagram.com/northside_fight_club/reel/DfhQGHtqDC0/',
    embedUrl: 'https://www.instagram.com/reel/DfhQGHtqDC0/embed/',
    cta: 'Ver reel',
  },
];

export default function NorthsideSite({ academy, apiUrl, onLogin }: AcademySiteProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [lightbox, setLightbox] = useState<PhotoLightbox>(null);
  const [cmsGallery, setCmsGallery] = useState<CmsGalleryItem[]>([]);
  const [cmsNews, setCmsNews] = useState<CmsNewsItem[]>([]);
  const [cmsVideos, setCmsVideos] = useState<string[]>([]);
  const [cmsEvents, setCmsEvents] = useState<CmsEventItem[]>([]);
  const [cmsProducts, setCmsProducts] = useState<CmsProductsPayload>({ enabled: false, whatsapp: '', items: [] });
  const [cmsSiteConfig, setCmsSiteConfig] = useState<CmsSiteConfig>({});
  const [cmsFees, setCmsFees] = useState<Record<string, number>>({});
  const [cmsSchedule, setCmsSchedule] = useState<Array<{ day: string; startTime: string; endTime?: string; name: string }>>([]);
  const [productIdx, setProductIdx] = useState(0);
  const galleryRailRef = useRef<HTMLDivElement | null>(null);
  const scrollGallery = (dir: -1 | 1) => {
    const el = galleryRailRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };
  const [mobileDayIdx, setMobileDayIdx] = useState(() => {
    const jsDay = new Date().getDay(); // 0=Dom, 1=Lun .. 6=Sab
    return jsDay >= 1 && jsDay <= 6 ? jsDay - 1 : 0;
  });

  const rawAccent = academy.color || '#B82626';
  const accent = ['#dc2626', '#d91e18'].includes(rawAccent.toLowerCase()) ? '#B82626' : rawAccent;
  const logo = academy.logoUrl
    ? academyLogoSrc(academy, apiUrl)
    : '/academies/northsidefightclub/logo.png';
  const name = academy.name || 'Northside Fight Club';

  useEffect(() => {
    document.title = `${name} | Jiu-Jitsu Brasileño y MMA en Antofagasta`;
    // Favicon dinámico con el escudo transparente de Northside
    const setIcon = (rel: string) => {
      let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.type = 'image/png';
      link.href = logo;
    };
    setIcon('icon');
    setIcon('shortcut icon');
    setIcon('apple-touch-icon');

    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [name, logo]);

  useEffect(() => {
    let active = true;
    const headers = { 'X-Academy-Slug': academy.slug || 'northsidefightclub' };
    Promise.all([
      fetch(`${apiUrl}/api/gallery`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/news`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/hero-videos`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/products`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/events/public`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/site-config`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/public/fees`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/schedule`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]).then(([gallery, news, videos, products, events, siteCfg, feesData, scheduleData]) => {
      if (!active) return;
      if (Array.isArray(gallery)) setCmsGallery(gallery);
      if (Array.isArray(news)) setCmsNews(news);
      if (Array.isArray(videos)) setCmsVideos(videos);
      if (Array.isArray(events)) setCmsEvents(events);
      if (siteCfg && typeof siteCfg === 'object') setCmsSiteConfig(siteCfg);
      if (feesData?.adults && typeof feesData.adults === 'object') setCmsFees(feesData.adults);
      if (Array.isArray(scheduleData) && scheduleData.length > 0) setCmsSchedule(scheduleData);
      if (products && typeof products === 'object') {
        setCmsProducts({
          enabled: Boolean(products.enabled),
          whatsapp: String(products.whatsapp || ''),
          items: Array.isArray(products.items) ? products.items : [],
        });
      }
    });
    return () => { active = false; };
  }, [apiUrl, academy.slug]);

  const activeSlides =
    cmsSiteConfig.heroSlides && cmsSiteConfig.heroSlides.length > 0
      ? cmsSiteConfig.heroSlides.map((s, idx) => ({
          id: s.id || `cms-slide-${idx}`,
          num: String(idx + 1).padStart(2, '0'),
          tabTitle: s.tabTitle || s.titleTop,
          kicker: s.kicker || `${name} · Antofagasta`,
          titleTop: s.titleTop,
          titleAccent: s.titleAccent || '',
          desc: s.desc || '',
          bg: resolveMediaUrl(s.bg, apiUrl),
          bgPos: 'center 26%',
          bgPosMobile: 'center 24%',
          ctaText: 'Inscribirme',
          ctaHref: '/registro',
          igUrl: s.igUrl || cmsSiteConfig.instagram || IG_PROFILE,
          igLabel: s.igLabel || 'Ver en Instagram',
        }))
      : HERO_SLIDES;

  useEffect(() => {
    if (lightbox) return;
    const t = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % activeSlides.length);
    }, 7500);
    return () => window.clearInterval(t);
  }, [lightbox, activeSlides.length]);

  const slide = activeSlides[slideIdx % activeSlides.length];
  const igProfile = cmsSiteConfig.instagram || IG_PROFILE;
  const mottoText = cmsSiteConfig.motto || '«La obsesión vence al talento»';
  const aboutTitle = cmsSiteConfig.aboutTitle || 'Disciplina, respeto y superación en cada round.';
  const aboutBody =
    cmsSiteConfig.aboutBody ||
    'Northside Fight Club reúne a quienes buscan aprender Jiu-Jitsu Brasileño (Kimono y NoGi) y MMA en un ambiente serio, cercano y exigente. Ya sea para empezar desde cero, entrenar en familia o prepararte para competir, aquí encuentras un equipo real en el tatami y en la jaula.';
  const productItems = cmsProducts.items.length > 0 ? cmsProducts.items : DEFAULT_PRODUCTS;
  const activeProduct = productItems[productIdx % productItems.length];
  const effectiveWhatsapp = cmsProducts.whatsapp.trim() || cmsSiteConfig.whatsapp?.trim() || '';
  const hasWhatsapp = Boolean(effectiveWhatsapp.replace(/\D/g, ''));

  const cfgPhotos = cmsSiteConfig.photos || {};
  const photo = (key: string, fallback: string) => resolveMediaUrl(cfgPhotos[key], apiUrl) || fallback;
  const hiddenSections = new Set(Array.isArray(cmsSiteConfig.hiddenSections) ? cmsSiteConfig.hiddenSections : []);
  const hiddenPlans = new Set(Array.isArray(cmsSiteConfig.hiddenPlans) ? cmsSiteConfig.hiddenPlans : []);
  const isSectionVisible = (id: string) => !hiddenSections.has(id);
  const isPlanVisible = (planKey: string) => !hiddenPlans.has(planKey);
  const activeAddress = cmsSiteConfig.address?.trim() || 'Antofagasta, Chile';
  const fmtFee = (planKey: string, fallback: number) => {
    const raw = Number(cmsFees?.[planKey]);
    const val = Number.isFinite(raw) && raw > 0 ? raw : fallback;
    return `$${val.toLocaleString('es-CL')}`;
  };

  const liveScheduleDays = (() => {
    if (cmsSchedule.length === 0) return WEEKLY_SCHEDULE;
    const order = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const norm = (s: string) =>
      String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const mapped = order
      .map((dayLabel) => {
        const key = norm(dayLabel);
        const daySlots = cmsSchedule
          .filter((sl) => norm(sl.day) === key)
          .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')))
          .map((sl) => ({
            time: sl.endTime ? `${sl.startTime} – ${sl.endTime}` : sl.startTime,
            name: sl.name,
            type: /bjj|jiu/i.test(sl.name) ? ('bjj' as const) : ('mma' as const),
          }));
        return { day: dayLabel, classes: daySlots };
      })
      .filter((d) => d.classes.length > 0);
    return mapped.length > 0 ? mapped : WEEKLY_SCHEDULE;
  })();

  return (
    <div className="ns-site" style={{ ['--ns-red' as string]: accent }}>
      {/* MENÚ PRINCIPAL */}
      <header className={`ns-topbar${scrolled ? ' is-scrolled' : ''}`}>
        <div className="ns-topbar-inner">
          <a href="#inicio" className="ns-brand">
            <img src={logo} alt={name} />
            <span className="ns-brand-wordmark">Northside</span>
          </a>

          <nav className="ns-nav" aria-label="Navegación principal">
            {isSectionVisible('identidad') && <a href="#identidad">Academia</a>}
            {isSectionVisible('galeria') && <a href="#galeria">Galería</a>}
            {isSectionVisible('horarios') && <a href="#horarios">Horarios</a>}
            {isSectionVisible('app') && <a href="#app-alumnos">App</a>}
            {isSectionVisible('eventos') && <a href="#eventos">Eventos</a>}
            {isSectionVisible('indumentaria') && <a href="#indumentaria">Productos</a>}
          </nav>

          <div className="ns-nav-cta">
            <button type="button" onClick={onLogin} className="ns-nav-login">
              Acceso
            </button>
            <a href={appPath('/registro')} className="ns-nav-join">
              Inscribirme <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      </header>

      {/* SLIDER PRINCIPAL FULL-BLEED (listo para fotos 1080p) */}
      <section id="inicio" className="ns-hero">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            className="ns-slide-bg"
            style={{
              backgroundImage: `url('${slide.bg}')`,
              ['--bg-pos' as string]: slide.bgPos,
              ['--bg-pos-mobile' as string]: slide.bgPosMobile,
            }}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
          />
        </AnimatePresence>
        <div className="ns-slide-vignette" aria-hidden="true" />

        <div className="ns-hero-stage">
          <div className="ns-hero-bottom">
            <AnimatePresence mode="wait">
              <motion.div
                key={slide.id}
                className="ns-hero-copy"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.45 }}
              >
                <div className="ns-slide-index">
                  <span className="ns-slide-kicker">{slide.kicker}</span>
                </div>
                <h1 className="ns-hero-headline">
                  <span>{slide.titleTop}</span>
                  <span>{slide.titleAccent}</span>
                </h1>
                <p className="ns-hero-line">{slide.desc}</p>
              </motion.div>
            </AnimatePresence>

            <div className="ns-hero-rail">
              <a href={appPath(slide.ctaHref)} className="ns-action-link">
                <span>{slide.ctaText}</span>
                <span className="ns-action-circle" aria-hidden="true">
                  <ArrowRight size={20} />
                </span>
              </a>
              <a
                href={slide.igUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ns-ig-subtle"
              >
                <Instagram size={14} /> {slide.igLabel} <ArrowUpRight size={13} />
              </a>
            </div>
          </div>

          <div className="ns-hero-controls">
            <div className="ns-progress-tracks">
              {activeSlides.map((s, idx) => (
                <button
                  key={`${s.id}-${idx === (slideIdx % activeSlides.length) ? slideIdx : 'idle'}`}
                  type="button"
                  className={`ns-track-btn${idx === (slideIdx % activeSlides.length) ? ' is-active' : ''}`}
                  onClick={() => setSlideIdx(idx)}
                >
                  <div className="ns-track-bar">
                    <div className="ns-track-fill" />
                  </div>
                  <span>{s.tabTitle}</span>
                </button>
              ))}
            </div>
            <div className="ns-slider-arrows">
              <button
                type="button"
                className="ns-arrow-btn"
                onClick={() => setSlideIdx((prev) => (prev - 1 + activeSlides.length) % activeSlides.length)}
                aria-label="Anterior"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="ns-arrow-btn"
                onClick={() => setSlideIdx((prev) => (prev + 1) % activeSlides.length)}
                aria-label="Siguiente"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN 2: IDENTIDAD / ACADEMIA */}
      {isSectionVisible('identidad') && (
      <section id="identidad" className="ns-brand-band">
        <div className="ns-brand-band-inner">
          <div className="ns-editorial-bar">
            <span>La Academia</span>
            <span>{activeAddress} · BJJ &amp; MMA</span>
          </div>

          <div className="ns-identity-grid">
            <div className="ns-emblem-stage">
              <div className="ns-emblem-watermark" aria-hidden="true">NSFC</div>
              <div className="ns-emblem-main-wrap">
                <img src={logo} alt={name} className="ns-crest-main" />
              </div>
              <div className="ns-emblem-foot">
                <img
                  src="/academies/northsidefightclub/media/escudo-antofagasta.jpg"
                  alt="Escudo Northside Fight Club Antofagasta"
                  className="ns-crest-alt"
                />
                <div className="ns-emblem-motto">
                  <strong>{mottoText}</strong>
                  <span>{name} · {activeAddress}</span>
                </div>
              </div>
            </div>

            <div className="ns-identity-copy">
              <div>
                <h2 className="ns-identity-title">
                  {aboutTitle}
                </h2>
                <p className="ns-identity-lead">
                  {aboutBody}
                </p>

                <div className="ns-pillars">
                  <div className="ns-pillar-row">
                    <div className="ns-pillar-body">
                      <strong>Jiu-Jitsu Brasileño</strong>
                      <span>Kimono, NoGi y jornadas de luchas</span>
                    </div>
                  </div>
                  <div className="ns-pillar-row">
                    <div className="ns-pillar-body">
                      <strong>Artes Marciales Mixtas</strong>
                      <span>Técnica, lucha y esquina de competencia</span>
                    </div>
                  </div>
                  <div className="ns-pillar-row">
                    <div className="ns-pillar-body">
                      <strong>Comunidad Northside</strong>
                      <span>Principiantes, familias y competidores</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="ns-identity-foot">
                <a href={appPath('/registro')} className="ns-action-link">
                  <span>Inscribirme en el club</span>
                  <span className="ns-action-circle" aria-hidden="true">
                    <ArrowRight size={20} />
                  </span>
                </a>
                <a
                  href={igProfile}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ns-ig-subtle"
                >
                  <Instagram size={14} /> @northside_fight_club <ArrowUpRight size={13} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      <main className="ns-container">
        {/* SECCIÓN 3: GALERÍA, VIDEOS Y NOTICIAS (CONECTADA AL PANEL DE GESTIÓN) */}
        {isSectionVisible('galeria') && (
        <section id="galeria" className="ns-section">
          <div className="ns-editorial-bar">
            <span>Galería y Noticias</span>
            <span>Tatami · Competencia · Panel del Club</span>
          </div>

          <div className="ns-sec-top">
            <h2 className="ns-editorial-h2">En el tatami y en competencia</h2>
            <div className="ns-gal-head-actions">
              <a
                href="https://www.instagram.com/northside_fight_club/reel/C8R3DX9uQBP/"
                target="_blank"
                rel="noopener noreferrer"
                className="ns-ig-subtle"
              >
                <Instagram size={14} /> Ver video del dojo <ArrowUpRight size={13} />
              </a>
              <div className="ns-slider-arrows">
                <button
                  type="button"
                  className="ns-arrow-btn"
                  onClick={() => scrollGallery(-1)}
                  aria-label="Fotos anteriores"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="ns-arrow-btn"
                  onClick={() => scrollGallery(1)}
                  aria-label="Siguientes fotos"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>

          <div ref={galleryRailRef} className="ns-gallery-rail" aria-label="Galería deslizable">
            {/* Si el administrador tiene noticias o fotos cargadas en el Panel de Gestión, se muestran 1:1 desde la BD */}
            {cmsNews.length === 0 && cmsGallery.length === 0 ? (
              <>
                <a
                  className="ns-gal-item is-wide"
                  href="https://www.instagram.com/openfightlatam/reel/DfAMHYrtFPQ/"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <img src={photo('gal_1', '/academies/northsidefightclub/media/ns-foto-a-2.jpg')} alt="Anthony Tircio Ganador Open Fight Latam" style={{ objectPosition: 'center 18%' }} />
                  <div className="ns-gal-overlay">
                    <span className="ns-gal-tag">Instagram · Open Fight Latam ↗</span>
                    <div className="ns-gal-caption">
                      <strong>Anthony Tircio · Ganador OFL</strong>
                      <span>Victoria por decisión unánime con Mixio Becerra en la esquina.</span>
                    </div>
                  </div>
                </a>

                <div
                  className="ns-gal-item is-tall"
                  onClick={() =>
                    setLightbox({
                      title: 'En la jaula — Northside Fight Club',
                      src: photo('gal_2', '/academies/northsidefightclub/media/ns-foto-a-1.jpg'),
                    })
                  }
                >
                  <img src={photo('gal_2', '/academies/northsidefightclub/media/ns-foto-a-1.jpg')} alt="Jaula MMA Northside Fight Club" style={{ objectPosition: 'center 25%' }} />
                  <div className="ns-gal-overlay">
                    <span className="ns-gal-tag">MMA · Competencia</span>
                    <div className="ns-gal-caption">
                      <strong>Presencia en la jaula</strong>
                      <span>Preparación de combate y equipo competitivo.</span>
                    </div>
                  </div>
                </div>

                <div
                  className="ns-gal-item is-third"
                  onClick={() =>
                    setLightbox({
                      title: 'Equipo de competencia Northside',
                      src: photo('gal_3', '/academies/northsidefightclub/media/ns-foto-a-4.jpg'),
                    })
                  }
                >
                  <img src={photo('gal_3', '/academies/northsidefightclub/media/ns-foto-a-4.jpg')} alt="Equipo Northside Fight Club" style={{ objectPosition: 'center 22%' }} />
                  <div className="ns-gal-overlay">
                    <span className="ns-gal-tag">Equipo Northside</span>
                    <div className="ns-gal-caption">
                      <strong>Viajes y torneos</strong>
                      <span>Representando a Antofagasta.</span>
                    </div>
                  </div>
                </div>

                <div
                  className="ns-gal-item is-third"
                  onClick={() =>
                    setLightbox({
                      title: 'Competencia BJJ NoGi — Northside',
                      src: photo('gal_4', '/academies/northsidefightclub/media/ns-foto-b-2.jpg'),
                    })
                  }
                >
                  <img src={photo('gal_4', '/academies/northsidefightclub/media/ns-foto-b-2.jpg')} alt="Competencia NoGi Northside" style={{ objectPosition: 'center 20%' }} />
                  <div className="ns-gal-overlay">
                    <span className="ns-gal-tag">BJJ NoGi</span>
                    <div className="ns-gal-caption">
                      <strong>Lucha y grappling</strong>
                      <span>Competencia activa todo el año.</span>
                    </div>
                  </div>
                </div>

                <div
                  className="ns-gal-item is-third"
                  onClick={() =>
                    setLightbox({
                      title: 'Jiu-Jitsu Fest — Northside Fight Club',
                      src: photo('gal_5', '/academies/northsidefightclub/media/ns-foto-b-3.jpg'),
                    })
                  }
                >
                  <img src={photo('gal_5', '/academies/northsidefightclub/media/ns-foto-b-3.jpg')} alt="Jiu-Jitsu Fest Northside" style={{ objectPosition: 'center 22%' }} />
                  <div className="ns-gal-overlay">
                    <span className="ns-gal-tag">Jiu-Jitsu Fest</span>
                    <div className="ns-gal-caption">
                      <strong>Tatami y kimono</strong>
                      <span>Disciplina en cada combate.</span>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Noticias / Publicaciones con foto + link subidas desde el Panel de Gestión */}
                {cmsNews.map((item, idx) => {
                  const imgSrc = resolveMediaUrl(item.img, apiUrl);
                  if (!imgSrc) return null;
                  const hasLink = Boolean(item.link && item.link !== '#');
                  const cardClass = `ns-gal-item ${idx === 0 ? 'is-wide' : 'is-third'}`;
                  const inner = (
                    <>
                      <img src={imgSrc} alt={item.title} style={{ objectPosition: 'center 22%' }} />
                      <div className="ns-gal-overlay">
                        <span className="ns-gal-tag">
                          {item.label || 'Noticia'}{hasLink ? ' ↗' : ''}
                        </span>
                        <div className="ns-gal-caption">
                          <strong>{item.title}</strong>
                          {item.body && <span>{item.body}</span>}
                        </div>
                      </div>
                    </>
                  );
                  return hasLink ? (
                    <a
                      key={`cms-news-tile-${item.id ?? idx}`}
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cardClass}
                      style={{ textDecoration: 'none' }}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div
                      key={`cms-news-tile-${item.id ?? idx}`}
                      className={cardClass}
                      onClick={() => setLightbox({ title: item.title, src: imgSrc })}
                    >
                      {inner}
                    </div>
                  );
                })}

                {/* Fotos dinámicas subidas desde el Panel de Gestión */}
                {cmsGallery.map((photo, idx) => {
                  const src = resolveMediaUrl(photo.img, apiUrl);
                  if (!src) return null;
                  return (
                    <div
                      key={`cms-gal-${photo.id ?? idx}`}
                      className={`ns-gal-item ${photo.size === 'wide' ? 'is-wide' : photo.size === 'tall' ? 'is-tall' : 'is-third'}`}
                      onClick={() => setLightbox({ title: `${name} · Galería`, src })}
                    >
                      <img src={src} alt={`${name} galería ${idx + 1}`} style={{ objectPosition: 'center 22%' }} />
                      <div className="ns-gal-overlay">
                        <span className="ns-gal-tag">Galería del club</span>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* Videos de YouTube subidos desde el Panel de Gestión */}
          {cmsVideos.length > 0 && (
            <div className="ns-cms-feed">
              {cmsVideos.map((url, idx) => (
                <a
                  key={`cms-vid-${idx}`}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ns-cms-video-row"
                >
                  <span className="ns-cms-play"><Play size={15} /></span>
                  <div>
                    <strong>Video del club #{idx + 1}</strong>
                    <span>Abrir video en YouTube</span>
                  </div>
                  <ArrowUpRight size={16} />
                </a>
              ))}
            </div>
          )}
        </section>
        )}

        {/* SECCIÓN 4: HORARIOS Y VALORES */}
        {isSectionVisible('horarios') && (
        <section id="horarios" className="ns-section">
          <div className="ns-editorial-bar">
            <span>Horarios y Valores</span>
            <span>Lunes a Sábado · BJJ &amp; MMA</span>
          </div>

          <div className="ns-sec-top">
            <h2 className="ns-editorial-h2">Horarios y mensualidades</h2>
            <a href={appPath('/registro')} className="ns-action-link">
              <span>Ir al formulario</span>
              <span className="ns-action-circle" aria-hidden="true">
                <ArrowRight size={18} />
              </span>
            </a>
          </div>

          {/* Selector compacto por día en móvil (evita scroll largo) */}
          <div className="ns-mobile-days" role="tablist" aria-label="Días de la semana">
            {liveScheduleDays.map((d, idx) => (
              <button
                key={d.day}
                type="button"
                role="tab"
                aria-selected={idx === (mobileDayIdx % liveScheduleDays.length)}
                className={`ns-mobile-day-btn${idx === (mobileDayIdx % liveScheduleDays.length) ? ' is-active' : ''}`}
                onClick={() => setMobileDayIdx(idx)}
              >
                {d.day.slice(0, 3)}
              </button>
            ))}
          </div>

          <div className="ns-schedule-board">
            {liveScheduleDays.map((d, idx) => (
              <div key={d.day} className={`ns-day-col${idx === (mobileDayIdx % liveScheduleDays.length) ? ' is-mobile-active' : ''}`}>
                <div className="ns-day-head">{d.day}</div>
                <div className="ns-day-body">
                  {d.classes.map((c) => (
                    <div key={`${d.day}-${c.time}-${c.name}`} className={`ns-class-chip${c.type === 'bjj' ? ' is-bjj' : ''}`}>
                      <small>{c.time}</small>
                      <strong>{c.name}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="ns-prices-grid">
            {isPlanVisible('BJJ') && (
            <article className="ns-price-card">
              <div>
                <span className="ns-price-tag">Mensualidad</span>
                <h3>Brazilian Jiu-Jitsu</h3>
                <div className="ns-price-val">{fmtFee('BJJ', 40000)} <small>/ mes</small></div>
                <p>Clases de BJJ con kimono, NoGi y sesiones de sparring semanal.</p>
              </div>
              <a href={appPath('/registro')} className="ns-ig-subtle">
                Elegir BJJ <ArrowUpRight size={13} />
              </a>
            </article>
            )}

            {isPlanVisible('MMA') && (
            <article className="ns-price-card">
              <div>
                <span className="ns-price-tag">Mensualidad</span>
                <h3>MMA</h3>
                <div className="ns-price-val">{fmtFee('MMA', 40000)} <small>/ mes</small></div>
                <p>Clases de Artes Marciales Mixtas de lunes a jueves más sparring de sábado.</p>
              </div>
              <a href={appPath('/registro')} className="ns-ig-subtle">
                Elegir MMA <ArrowUpRight size={13} />
              </a>
            </article>
            )}

            {isPlanVisible('Ambas') && (
            <article className="ns-price-card is-featured">
              <div>
                <span className="ns-price-tag">Promoción</span>
                <h3>Ambas Disciplinas</h3>
                <div className="ns-price-val">{fmtFee('Ambas', 60000)} <small>/ mes</small></div>
                <p>Entrena BJJ y MMA en todos los horarios semanales de la academia.</p>
              </div>
              <a href={appPath('/registro')} className="ns-action-link">
                <span>Elegir promo</span>
                <span className="ns-action-circle ns-action-circle-sm" aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
              </a>
            </article>
            )}

            {isPlanVisible('Inscripción') && (
            <article className="ns-price-card">
              <div>
                <span className="ns-price-tag">Ingreso inicial</span>
                <h3>Inscripción</h3>
                <div className="ns-price-val">{fmtFee('Inscripción', 15000)} <small>único</small></div>
                <p>Matrícula inicial y activación de tu ficha oficial en nuestra app de alumnos.</p>
              </div>
              <a href={appPath('/registro')} className="ns-ig-subtle">
                Crear ficha <ArrowUpRight size={13} />
              </a>
            </article>
            )}

            {isPlanVisible('Clase Libre') && (
            <article className="ns-price-card">
              <div>
                <span className="ns-price-tag">Pago en la academia</span>
                <h3>Clase Libre</h3>
                <div className="ns-price-val">{fmtFee('Clase Libre', 7000)} <small>/ clase</small></div>
                <p>Asiste a una clase suelta de BJJ o MMA sin compromiso mensual. Se paga directamente en la academia.</p>
              </div>
              <span className="ns-ig-subtle" style={{ cursor: 'default' }}>
                Pago presencial en la academia
              </span>
            </article>
            )}
          </div>
        </section>
        )}

        {/* SECCIÓN 5: APP DE ALUMNOS */}
        {isSectionVisible('app') && (
        <section id="app-alumnos" className="ns-section">
          <div className="ns-editorial-bar">
            <span>App Alumnos</span>
            <span>Portal Oficial · Seguimiento y Pagos</span>
          </div>

          <div className="ns-app-showcase">
            <div className="ns-identity-copy">
              <div>
                <h2 className="ns-editorial-h2">Tu perfil de alumno en nuestra aplicación</h2>
                <p className="ns-identity-lead">
                  Contamos con una aplicación propia para que lleves tu entrenamiento, pagos y material del dojo directo desde el celular.
                </p>

                <div className="ns-pillars">
                  <div className="ns-pillar-row">
                    <div className="ns-pillar-body">
                      <strong>Avances y grados</strong>
                      <span>Cinturón actual, asistencia y progreso</span>
                    </div>
                  </div>
                  <div className="ns-pillar-row">
                    <div className="ns-pillar-body">
                      <strong>Pagos online</strong>
                      <span>Mensualidad al día e historial completo</span>
                    </div>
                  </div>
                  <div className="ns-pillar-row">
                    <div className="ns-pillar-body">
                      <strong>Videos exclusivos</strong>
                      <span>Biblioteca técnica seleccionada por el equipo</span>
                    </div>
                  </div>
                  <div className="ns-pillar-row">
                    <div className="ns-pillar-body">
                      <strong>Grupo familiar</strong>
                      <span>Administra tus clases y las de tus hijos en una cuenta</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="ns-identity-foot">
                <a href={appPath('/registro')} className="ns-action-link">
                  <span>Crear mi perfil</span>
                  <span className="ns-action-circle" aria-hidden="true">
                    <ArrowRight size={20} />
                  </span>
                </a>
                <button type="button" onClick={onLogin} className="ns-ig-subtle ns-btn-link">
                  Ya tengo cuenta · Entrar <ArrowUpRight size={13} />
                </button>
              </div>
            </div>

            <div className="ns-app-visual">
              <img
                src="/academies/northsidefightclub/media/app-northside-preview.jpg"
                alt="Aplicación oficial Northside Fight Club"
                className="ns-app-phone-img"
                onClick={onLogin}
              />
            </div>
          </div>
        </section>
        )}

        {/* SECCIÓN 6: EVENTOS Y SEMINARIOS (CONECTADO AL PANEL DE GESTIÓN) */}
        {isSectionVisible('eventos') && (
        <section id="eventos" className="ns-section">
          <div className="ns-editorial-bar">
            <span>Eventos</span>
            <span>Seminarios · Comunidad Northside</span>
          </div>

          <h2 className="ns-editorial-h2" style={{ marginBottom: '2rem' }}>Eventos del club</h2>

          <div className="ns-events-list">
            {/* Si existen eventos publicados en el Panel de Gestión, se muestran 1:1 desde la BD */}
            {cmsEvents.length > 0 ? (
              cmsEvents.map((ev) => {
                const dateLabel = [ev.date, ev.startTime].filter(Boolean).join(' · ') || 'Evento del club';
                const metaDetail = [ev.address, ev.paid && ev.price ? `$${Number(ev.price).toLocaleString('es-CL')}` : ev.paid === false ? 'Gratuito' : '']
                  .filter(Boolean)
                  .join(' · ');
                const igMatch = `${ev.title || ''} ${ev.description || ''}`.match(/@([a-zA-Z0-9._]{2,30})/);
                const guestHandle = igMatch ? igMatch[1] : '';
                return (
                  <article key={`cms-ev-${ev.id}`} className="ns-event-row">
                    <div className="ns-event-idx">
                      <span>{dateLabel}</span>
                    </div>
                    <div className="ns-event-content">
                      <h3>{ev.title}</h3>
                      {(ev.description || metaDetail) && (
                        <p>{ev.description || metaDetail}</p>
                      )}
                      {guestHandle && (
                        <a
                          href={`https://www.instagram.com/${guestHandle}/`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ns-ig-subtle"
                          style={{ marginTop: '0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                        >
                          <Instagram size={14} /> Invitado: @{guestHandle} <ArrowUpRight size={13} />
                        </a>
                      )}
                    </div>
                    <a href={appPath(`/evento/${ev.slug}`)} className="ns-action-link">
                      <span>Inscribirme</span>
                      <span className="ns-action-circle ns-action-circle-sm" aria-hidden="true">
                        <ArrowRight size={16} />
                      </span>
                    </a>
                  </article>
                );
              })
            ) : (
              EVENTS.map((ev) => (
                <article key={ev.title} className="ns-event-row">
                  <div className="ns-event-idx">
                    <span>{ev.tag}</span>
                  </div>
                  <div className="ns-event-content">
                    <h3>{ev.title}</h3>
                    <p>{ev.body}</p>
                  </div>
                  <a href={ev.reelUrl} target="_blank" rel="noopener noreferrer" className="ns-ig-subtle">
                    <Instagram size={14} /> {ev.cta} <ArrowUpRight size={13} />
                  </a>
                </article>
              ))
            )}
          </div>
        </section>
        )}

        {/* SECCIÓN 7: CARRUSEL DE PRODUCTOS / INDUMENTARIA (CONECTADO AL PANEL DE GESTIÓN) */}
        {isSectionVisible('indumentaria') && (
        <section id="indumentaria" className="ns-section" style={{ borderBottom: 0 }}>
          <div className="ns-editorial-bar">
            <span>Productos</span>
            <span>Indumentaria y Equipamiento</span>
          </div>

          <div className="ns-product-stage">
            <div className="ns-product-media">
              <AnimatePresence mode="wait">
                <motion.img
                  key={activeProduct.id}
                  src={resolveMediaUrl(activeProduct.img, apiUrl)}
                  alt={activeProduct.name}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  onClick={() =>
                    setLightbox({
                      title: activeProduct.name,
                      src: resolveMediaUrl(activeProduct.img, apiUrl),
                    })
                  }
                />
              </AnimatePresence>

              {productItems.length > 1 && (
                <div className="ns-product-nav">
                  <div className="ns-slider-arrows">
                    <button
                      type="button"
                      className="ns-arrow-btn"
                      onClick={() => setProductIdx((prev) => (prev - 1 + productItems.length) % productItems.length)}
                      aria-label="Producto anterior"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="ns-arrow-btn"
                      onClick={() => setProductIdx((prev) => (prev + 1) % productItems.length)}
                      aria-label="Producto siguiente"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="ns-product-info">
              <div>
                <h2 className="ns-editorial-h2">{activeProduct.name}</h2>
                {activeProduct.price && (
                  <div className="ns-product-price">{activeProduct.price}</div>
                )}
                {activeProduct.description && (
                  <p className="ns-identity-lead">{activeProduct.description}</p>
                )}
              </div>

              <div className="ns-identity-foot">
                <a
                  href={buildWhatsappUrl(effectiveWhatsapp, activeProduct.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ns-action-link"
                >
                  <span>{hasWhatsapp ? 'Consultar por WhatsApp' : 'Consultar por Instagram'}</span>
                  <span className="ns-action-circle" aria-hidden="true">
                    {hasWhatsapp ? <MessageCircle size={19} /> : <Instagram size={19} />}
                  </span>
                </a>
                <a
                  href="https://www.instagram.com/northside_fight_club/p/Df8MsL9lpl2/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ns-ig-subtle"
                >
                  <Instagram size={14} /> Ver en Instagram <ArrowUpRight size={13} />
                </a>
              </div>
            </div>
          </div>
        </section>
        )}
      </main>

      {/* CTA FINAL EDITORIAL */}
      <section className="ns-final-cta">
        <h2 className="ns-editorial-h2">¿Listo para entrenar en Northside?</h2>
        <p>
          Completa tu registro en 2 minutos, elige BJJ, MMA o la promoción de ambas disciplinas por {fmtFee('Ambas', 60000)}/mes y deja tu perfil de alumno listo.
        </p>
        <div className="ns-final-actions">
          <a href={appPath('/registro')} className="ns-action-link">
            <span>Ir al formulario de registro</span>
            <span className="ns-action-circle" aria-hidden="true">
              <ArrowRight size={20} />
            </span>
          </a>
          <a href={igProfile} target="_blank" rel="noopener noreferrer" className="ns-ig-subtle">
            <Instagram size={14} /> @northside_fight_club <ArrowUpRight size={13} />
          </a>
        </div>
      </section>

      <footer className="ns-foot">
        <div className="ns-foot-inner">
          <div>
            <strong>{name}</strong> · Antofagasta, Chile ·{' '}
            <a href={igProfile} target="_blank" rel="noopener noreferrer">@northside_fight_club</a>
          </div>
          <div>
            Plataforma de gestión desarrollada por{' '}
            <a href={BRAND.site} target="_blank" rel="noopener noreferrer">{BRAND.company}</a>
          </div>
        </div>
      </footer>

      {/* LIGHTBOX SOLO PARA FOTOS */}
      {lightbox && (
        <div className="ns-modal-backdrop" onClick={() => setLightbox(null)} role="dialog" aria-modal="true">
          <div className="ns-modal is-photo" onClick={(e) => e.stopPropagation()}>
            <div className="ns-modal-head">
              <strong>{lightbox.title}</strong>
              <button type="button" className="ns-modal-close" onClick={() => setLightbox(null)} aria-label="Cerrar">
                <X size={16} />
              </button>
            </div>
            <img src={lightbox.src} alt={lightbox.title} className="ns-modal-photo" />
          </div>
        </div>
      )}
    </div>
  );
}
