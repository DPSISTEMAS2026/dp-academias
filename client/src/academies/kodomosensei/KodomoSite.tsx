import { useEffect, useState, type MouseEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Instagram,
  LogIn,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { AcademySiteProps } from '../index';
import type { ClassSlot } from '../../types';
import { appPath, BRAND } from '../../brand';
import './KodomoSite.css';

type BentoPhoto = {
  id: string;
  src: string;
  tag: string;
  title: string;
  slot: 'r1a' | 'r1b' | 'r1c' | 'r2a' | 'r2b' | 'r2c';
  pos?: string;
};

const IG_KODOMO = 'https://www.instagram.com/Kodomo__Sensei_/';
const IG_KAZOKU = 'https://www.instagram.com/kazoku_ryu/';
const PRESS_POST = 'https://www.instagram.com/soytome/p/Dg7Z0qXEg9D/';
const LOGO_URL = '/academies/kodomosensei/logo.jpg';
const DOJO_HERO_BG = '/academies/kodomosensei/dojo-hero.jpg';

const AMBIENT_PETALS = [
  { id: 'p1', left: '14%', delay: '0s', duration: '15s', size: 11 },
  { id: 'p2', left: '28%', delay: '3.4s', duration: '18s', size: 9 },
  { id: 'p3', left: '46%', delay: '1.6s', duration: '14s', size: 12 },
  { id: 'p4', left: '63%', delay: '5.2s', duration: '17s', size: 10 },
  { id: 'p5', left: '78%', delay: '2.4s', duration: '16s', size: 11 },
  { id: 'p6', left: '88%', delay: '6.8s', duration: '19s', size: 8 },
];

const DEFAULT_BENTO: BentoPhoto[] = [
  {
    id: 'b-1',
    src: '/academies/kodomosensei/fotos/07-araucania-equipo.webp',
    tag: 'Araucanía 2025',
    title: 'Equipo regional Biobío',
    slot: 'r1a',
    pos: 'center 28%',
  },
  {
    id: 'b-2',
    src: '/academies/kodomosensei/fotos/02-sensei-ippon.jpg',
    tag: 'Técnica · Ippon',
    title: 'Proyección en pleno vuelo',
    slot: 'r1b',
    pos: 'center 34%',
  },
  {
    id: 'b-3',
    src: '/academies/kodomosensei/fotos/09-delegacion-kyu.webp',
    tag: 'Grados Kyu',
    title: 'Delegación juvenil Kazoku Ryu',
    slot: 'r1c',
    pos: 'center 32%',
  },
  {
    id: 'b-4',
    src: '/academies/kodomosensei/fotos/10-podio-araucania.webp',
    tag: 'Podio #1',
    title: 'Juegos de la Araucanía',
    slot: 'r2a',
    pos: 'center 30%',
  },
  {
    id: 'b-5',
    src: '/academies/kodomosensei/fotos/12-seleccion-biobio.jpg',
    tag: 'Judo Biobío',
    title: 'Selección escolar nacional',
    slot: 'r2b',
    pos: 'center 24%',
  },
  {
    id: 'b-6',
    src: '/academies/kodomosensei/fotos/11-medalla-oro.jpg',
    tag: 'Logros',
    title: 'Orgullo en el tatami',
    slot: 'r2c',
    pos: 'center 20%',
  },
];

const CREDENTIALS = [
  {
    icon: GraduationCap,
    title: 'Entrenador Internacional',
    detail: 'Certificado por la Universidad de Leipzig (Alemania) y la Unión Europea de Judo.',
  },
  {
    icon: Award,
    title: 'Cinturón Negro 3° Dan',
    detail: 'Árbitro Zonal oficial de la Federación de Judo de Chile (FEJUCHILE).',
  },
  {
    icon: Trophy,
    title: 'Selecciones Nacionales',
    detail: 'Ex-Entrenador Juvenil y Junior en Juegos Escolares y Binacionales de la Araucanía.',
  },
  {
    icon: Sparkles,
    title: '+10 Años en Formación Infantil',
    detail: 'Profesor de Educación Física especializado en desarrollo motor y judo formativo.',
  },
];

function resolveImg(src?: string | null, apiUrl?: string) {
  if (!src) return '';
  if (/^(https?:|data:|\/academies\/)/i.test(src)) return src;
  if (src.startsWith('/') && apiUrl) return `${apiUrl}${src}`;
  return src;
}

export default function KodomoSite({ academy, apiUrl, onLogin }: AcademySiteProps) {
  const slug = academy.slug || 'kodomosensei';
  const previewParam = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('preview') || ''
    : '';
  const signupHref = previewParam
    ? appPath(`/registro?slug=${encodeURIComponent(slug)}&preview=${encodeURIComponent(previewParam)}`)
    : appPath('/registro');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [photos, setPhotos] = useState<BentoPhoto[]>(DEFAULT_BENTO);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [siteCfg, setSiteCfg] = useState<{
    instagram?: string;
    whatsapp?: string;
    address?: string;
    founderBio1?: string;
    founderQuote?: string;
    photos?: Record<string, string>;
    texts?: Record<string, string>;
    hiddenSections?: string[];
  }>({});
  const [quotas, setQuotas] = useState<{
    A?: { capacity: number; used: number; available: number; full: boolean };
    B?: { capacity: number; used: number; available: number; full: boolean };
  } | null>(null);

  useEffect(() => {
    document.title = 'Kodomo Sensei | Escuela de Judo en Tomé · Kazoku Ryu';
    // Cargar fuentes japonesas editoriales directo en <head>
    const fontHref =
      'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Shippori+Mincho:wght@400;500;600;700&family=Zen+Kaku+Gothic+New:wght@400;500;700&display=swap';
    if (!document.querySelector('link[data-kd-fonts="2"]')) {
      document.querySelectorAll('link[data-kd-fonts]').forEach((el) => el.remove());
      const fl = document.createElement('link');
      fl.rel = 'stylesheet';
      fl.href = fontHref;
      fl.setAttribute('data-kd-fonts', '2');
      document.head.appendChild(fl);
    }
    const setIcon = (rel: string) => {
      let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.type = 'image/jpeg';
      link.href = LOGO_URL;
    };
    setIcon('icon');
    setIcon('shortcut icon');
    setIcon('apple-touch-icon');

    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen && lightboxIdx === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen, lightboxIdx]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight') setLightboxIdx((i) => (i === null ? null : (i + 1) % photos.length));
      else if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i === null ? null : (i - 1 + photos.length) % photos.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, photos.length]);

  useEffect(() => {
    const t = window.setTimeout(() => setDoorsOpen(true), 140);
    return () => window.clearTimeout(t);
  }, []);

  const handleHeroMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx, y: ny });
  };

  const resetHeroTilt = () => setTilt({ x: 0, y: 0 });

  useEffect(() => {
    let active = true;
    const headers = { 'X-Academy-Slug': slug };

    Promise.all([
      fetch(`${apiUrl}/api/schedule`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/public/enrollment-info?slug=${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/instagram?limit=6`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/gallery`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${apiUrl}/api/site-config`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([schedData, enrollData, igData, galData, cfgData]) => {
      if (!active) return;
      if (cfgData && typeof cfgData === 'object') setSiteCfg(cfgData);
      if (Array.isArray(schedData) && schedData.length > 0) setSlots(schedData);
      if (enrollData?.groupQuotas) setQuotas(enrollData.groupQuotas);
      const slotsOrder: BentoPhoto['slot'][] = ['r1a', 'r1b', 'r1c', 'r2a', 'r2b', 'r2c'];
      if (igData?.connected && Array.isArray(igData.posts) && igData.posts.length > 0) {
        setPhotos(
          igData.posts.slice(0, 6).map((p: any, idx: number) => ({
            id: String(p.id || idx),
            src: p.imageUrl,
            tag: '@Kodomo__Sensei_',
            title: (p.caption || 'Judo en Tomé').split('\n')[0].slice(0, 56),
            slot: slotsOrder[idx % slotsOrder.length],
          }))
        );
      } else if (Array.isArray(galData) && galData.length > 0) {
        const mapped = galData
          .slice(0, 6)
          .map((g: any, idx: number) => ({
            id: String(g.id ?? idx),
            src: resolveImg(g.img, apiUrl),
            tag: 'Dojo · Tomé',
            title: 'Kodomo Sensei',
            slot: slotsOrder[idx % slotsOrder.length],
          }))
          .filter((g: BentoPhoto) => Boolean(g.src));
        if (mapped.length > 0) setPhotos(mapped);
      }
    });

    return () => {
      active = false;
    };
  }, [apiUrl, slug]);

  const slotA = slots.find((s) => /grupo\s*a|iniciaci/i.test(s.name));
  const slotB = slots.find((s) => /grupo\s*b|desarrollo/i.test(s.name));
  const timeA = slotA ? `${slotA.startTime} – ${slotA.endTime}` : '10:00 – 10:50';
  const timeB = slotB ? `${slotB.startTime} – ${slotB.endTime}` : '11:00 – 12:00';
  const capA = quotas?.A?.capacity || slotA?.capacity || 12;
  const capB = quotas?.B?.capacity || slotB?.capacity || 12;
  const availA = quotas?.A ? quotas.A.available : capA;
  const availB = quotas?.B ? quotas.B.available : capB;
  const fullA = Boolean(quotas?.A?.full);
  const fullB = Boolean(quotas?.B?.full);

  const cfgPhotos = siteCfg.photos || {};
  const cfgTexts = siteCfg.texts || {};
  const hiddenSections = new Set(Array.isArray(siteCfg.hiddenSections) ? siteCfg.hiddenSections : []);
  const isSectionVisible = (id: string) => !hiddenSections.has(id);
  const photo = (key: string, fallback: string) => resolveImg(cfgPhotos[key], apiUrl) || fallback;

  const activeLogo = photo('logo', LOGO_URL);
  const activeHeroBg = photo('hero_dojo', DOJO_HERO_BG);
  const activeHeroTagline = cfgTexts.heroTagline?.trim() || 'Judo Formativo · Kazoku Ryu · Tomé';
  const activeSummerKicker = cfgTexts.summerKicker?.trim() || 'Escuela de Verano';
  const activeSummerDays = cfgTexts.summerDays?.trim() || 'Martes y Jueves · 5 a 11 años';
  const activeSummerDesc =
    cfgTexts.summerDesc?.trim() ||
    'Dos bloques por edad en Dojo Gorilla Fitness Tomé. Disciplina sin golpes, caídas seguras y progresión oficial bajo reglamento FEJUCHILE.';
  const activeQuote =
    siteCfg.founderQuote?.trim() || 'Lo importante no es ser mejor que otros, sino ser mejor que ayer.';
  const activeSenseiName = cfgTexts.senseiName?.trim() || 'Sensei Miguel Espejo Flores';
  const activeSenseiBio =
    siteCfg.founderBio1?.trim() ||
    'Formación internacional, experiencia pedagógica con niños y trayectoria real en selecciones competitivas. Un guía cercano dentro y fuera del tatami.';
  const activeWaDisplay = siteCfg.whatsapp?.trim() || '+56 9 3423 2823';
  const activeWaDigits = activeWaDisplay.replace(/\D/g, '') || '56934232823';
  const activeWaUrl = `https://wa.me/${activeWaDigits}?text=${encodeURIComponent(
    'Hola Sensei Miguel, quiero consultar cupos para la Escuela de Judo Kodomo Sensei.'
  )}`;
  const activeEmail = cfgTexts.email?.trim() || 'espejobiobio@gmail.com';
  const activeAddress = siteCfg.address?.trim() || 'Vicuña Mackenna #1189, Tomé';
  const activeMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${activeAddress}, Chile`
  )}`;
  const activeMapEmbed = `https://www.google.com/maps?q=${encodeURIComponent(
    `${activeAddress}, Chile`
  )}&output=embed`;
  const activeIgKodomo = siteCfg.instagram?.trim() || IG_KODOMO;
  const activeIgKazoku = cfgTexts.igKazoku?.trim() || IG_KAZOKU;
  const activePressUrl = cfgTexts.pressUrl?.trim() || PRESS_POST;
  const activeCtaTitle = cfgTexts.ctaTitle?.trim() || 'Asegura un lugar en el tatami este verano';

  return (
    <div className="kd-page">
      {/* PILL NAVBAR FLOTANTE */}
      <div className={`kd-nav-shell${scrolled ? ' is-scrolled' : ''}`}>
        <header className="kd-pill-nav">
          <a href="#inicio" className="kd-brand">
            <img src={activeLogo} alt="Kodomo Sensei" className="kd-brand-crest" />
            <div className="kd-brand-text">
              <strong>Kodomo Sensei</strong>
              <span>Kazoku Ryu · Tomé</span>
            </div>
          </a>

          <nav className="kd-links" aria-label="Secciones">
            {isSectionVisible('verano') && <a href="#verano">Tomé Tatami</a>}
            {isSectionVisible('sensei') && <a href="#sensei">El Sensei</a>}
            {isSectionVisible('galeria') && <a href="#galeria">Galería</a>}
            {isSectionVisible('dojo') && <a href="#dojo">Dojo</a>}
          </nav>

          <div className="kd-nav-cta">
            <button type="button" onClick={onLogin} className="kd-btn-text">
              Acceso
            </button>
            <a href={signupHref} className="kd-btn-ink">
              Inscribirme <ArrowUpRight size={15} />
            </a>
            <button
              type="button"
              className="kd-burger"
              aria-label="Abrir menú"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={19} />
            </button>
          </div>
        </header>
      </div>

      {/* DRAWER MÓVIL */}
      <div
        className={`kd-drawer-bg${drawerOpen ? ' is-open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />
      <aside className={`kd-drawer${drawerOpen ? ' is-open' : ''}`} aria-hidden={!drawerOpen}>
        <div className="kd-drawer-top">
          <div className="kd-brand">
            <img src={activeLogo} alt="Kodomo Sensei" className="kd-brand-crest" />
            <div className="kd-brand-text">
              <strong>Kodomo Sensei</strong>
              <span>Judo 1882 · Tomé</span>
            </div>
          </div>
          <button
            type="button"
            className="kd-burger"
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <nav className="kd-drawer-nav">
          <a href="#inicio" onClick={() => setDrawerOpen(false)}>Inicio</a>
          {isSectionVisible('verano') && <a href="#verano" onClick={() => setDrawerOpen(false)}>Escuela de Verano</a>}
          {isSectionVisible('sensei') && <a href="#sensei" onClick={() => setDrawerOpen(false)}>{activeSenseiName}</a>}
          {isSectionVisible('galeria') && <a href="#galeria" onClick={() => setDrawerOpen(false)}>Galería</a>}
          {isSectionVisible('dojo') && <a href="#dojo" onClick={() => setDrawerOpen(false)}>Dojo Gorilla Fitness</a>}
        </nav>

        <div className="kd-drawer-foot">
          <a href={signupHref} className="kd-btn kd-btn-gold" style={{ width: '100%' }}>
            Reservar cupo <ArrowRight size={16} />
          </a>
          <button
            type="button"
            className="kd-btn kd-btn-outline-light"
            style={{ width: '100%' }}
            onClick={() => {
              setDrawerOpen(false);
              onLogin();
            }}
          >
            <LogIn size={16} /> Acceso Alumnos / Sensei
          </button>
        </div>
      </aside>

      {/* 1. ENTRADA INMERSIVA 3D — DOJO AL AMANECER + SHOJI + MEDALLÓN FLOTANTE */}
      <section
        id="inicio"
        className="kd-dojo-hero"
        onMouseMove={handleHeroMove}
        onMouseLeave={resetHeroTilt}
      >
        {/* Fondo 3D del Dojo Japonés con parallax sutil */}
        <div
          className="kd-dojo-bg-layer"
          aria-hidden="true"
          style={{
            transform: `translate3d(${(-tilt.x * 16).toFixed(1)}px, ${(-tilt.y * 10).toFixed(1)}px, 0) scale(1.05)`,
          }}
        >
          <img src={activeHeroBg} alt="" className="kd-dojo-photo" />
        </div>

        {/* Atmósfera cálida + haces de sol matutino respirando */}
        <div className="kd-dojo-vignette" aria-hidden="true" />
        <div className="kd-sunbeam kd-sunbeam-a" aria-hidden="true" />
        <div className="kd-sunbeam kd-sunbeam-b" aria-hidden="true" />

        {/* Pétalos y motas doradas sutiles flotando en la luz */}
        <div className="kd-ambient-field" aria-hidden="true">
          {AMBIENT_PETALS.map((p) => (
            <span
              key={p.id}
              className="kd-petal"
              style={{
                left: p.left,
                width: p.size,
                height: Math.round(p.size * 0.62),
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </div>

        {/* Puertas corredizas Shoji que se abren suavemente al entrar */}
        <div className={`kd-shoji-curtain${doorsOpen ? ' is-open' : ''}`} aria-hidden="true">
          <div className="kd-shoji-panel is-left" />
          <div className="kd-shoji-panel is-right" />
        </div>

        {/* Escenario central 3D: Medallón oficial flotando sobre el tatami */}
        <div
          className="kd-dojo-center"
          style={{
            transform: `translate3d(${(tilt.x * 22).toFixed(1)}px, ${(tilt.y * 14).toFixed(1)}px, 0) rotateY(${(tilt.x * 8).toFixed(2)}deg) rotateX(${(-tilt.y * 6).toFixed(2)}deg)`,
          }}
        >
          <div className="kd-medallion-stage">
            <div className="kd-kanji-aura" aria-hidden="true">柔道</div>
            <div className="kd-enso-ring" aria-hidden="true" />
            <div className="kd-enso-ring-inner" aria-hidden="true" />

            <div className="kd-medallion-float">
              <div className="kd-medallion-bezel">
                <img
                  src={activeLogo}
                  alt="Kodomo Sensei · Judo 1882"
                  className="kd-medallion-crest"
                />
                <span className="kd-medallion-sheen" aria-hidden="true" />
              </div>
            </div>

            <div className="kd-tatami-shadow" aria-hidden="true" />
          </div>

          <h1 className="kd-dojo-title">KODOMO SENSEI</h1>
          <p className="kd-dojo-tagline">{activeHeroTagline}</p>
        </div>

        {/* Indicador minimalista para descender al dojo */}
        <a href="#verano" className="kd-scroll-cue" aria-label="Explorar el dojo">
          <span>Entrar al dojo</span>
          <ChevronDown size={16} />
        </a>
      </section>

      {/* 2. SECCIÓN VERANO "TOMÉ TATAMI" — ARQUITECTURA EDITORIAL + PANELES FOTOGRÁFICOS FLUIDOS */}
      {isSectionVisible('verano') && (
      <section id="verano" className="kd-verano-section">
        <div className="kd-verano-grain" aria-hidden="true" />
        <div className="kd-verano-gridlines" aria-hidden="true" />

        <div className="kd-wrap" style={{ position: 'relative', zIndex: 2 }}>
          {/* Barra superior arquitectónica */}
          <div className="kd-arch-rail">
            <span>{activeSummerKicker}</span>
            <span>{activeSummerDays}</span>
          </div>

          {/* Cabecera editorial limpia y espaciosa */}
          <div className="kd-arch-head">
            <h2 className="kd-arch-title">
              Tomé <em>Tatami</em>
            </h2>
            <p className="kd-arch-desc">
              {activeSummerDesc}
            </p>
          </div>
        </div>

        {/* Paneles fotográficos interactivos (acordeón fluido en desktop, cinematográfico en celular) */}
        <div className="kd-wrap" style={{ position: 'relative', zIndex: 2 }}>
          <div className="kd-tatami-panels">
            {/* BLOQUE 01 */}
            <a href={signupHref} className="kd-tpanel">
              <img
                src={photo('group_a', '/academies/kodomosensei/fotos/06-semillero-seiza.jpg')}
                alt="Grupo Iniciación 5 a 8 años en tatami amarillo"
                className="kd-tpanel-img"
                style={{ objectPosition: 'center 46%' }}
              />
              <div className="kd-tpanel-shade" aria-hidden="true" />

              <div className="kd-tpanel-top">
                <span className="kd-tpanel-index">Grupo A · Iniciación</span>
                <span className="kd-tpanel-age">5 — 8 años</span>
              </div>

              <div className="kd-tpanel-bottom">
                <div className="kd-tpanel-time">{timeA}</div>
                <div className="kd-tpanel-meta">
                  <p>
                    Metodología lúdica, motricidad y Ukemi (caídas seguras) · 50 min ·{' '}
                    {fullA ? 'Cupos completos (12/12)' : `${availA} de ${capA} cupos disponibles`}
                  </p>
                  <span className="kd-tpanel-cta">
                    {fullA ? 'Lista de espera' : 'Inscribir'} <ArrowUpRight size={16} />
                  </span>
                </div>
              </div>
            </a>

            {/* Franja sutil de transición de 10 minutos (visible en móvil entre ambos bloques) */}
            <div className="kd-tpanel-gap" aria-label="10 minutos de transición entre grupos">
              <span>10 min de transición</span>
            </div>

            {/* BLOQUE 02 */}
            <a href={signupHref} className="kd-tpanel">
              <img
                src={photo('group_b', '/academies/kodomosensei/fotos/05-grupo-dojo.jpg')}
                alt="Grupo Desarrollo 9 a 11 años en el dojo Kazoku Ryu Tomé"
                className="kd-tpanel-img"
                style={{ objectPosition: 'center 20%' }}
              />
              <div className="kd-tpanel-shade" aria-hidden="true" />

              <div className="kd-tpanel-top">
                <span className="kd-tpanel-index">Grupo B · Desarrollo</span>
                <span className="kd-tpanel-age">9 — 11 años</span>
              </div>

              <div className="kd-tpanel-bottom">
                <div className="kd-tpanel-time">{timeB}</div>
                <div className="kd-tpanel-meta">
                  <p>
                    Técnica base, autocontrol y grados 6º, 5º y 4º Kyu · 60 min ·{' '}
                    {fullB ? 'Cupos completos (12/12)' : `${availB} de ${capB} cupos disponibles`}
                  </p>
                  <span className="kd-tpanel-cta">
                    {fullB ? 'Lista de espera' : 'Inscribir'} <ArrowUpRight size={16} />
                  </span>
                </div>
              </div>
            </a>
          </div>

          {/* Ficha arquitectónica inferior minimalista */}
          <div className="kd-arch-footer">
            <div className="kd-arch-cell">
              <span>Seguridad</span>
              <strong>Sin golpes · Avalado UNESCO</strong>
            </div>
            <div className="kd-arch-cell">
              <span>Estándar</span>
              <strong>FEJUCHILE 2024–2028</strong>
            </div>
            <div className="kd-arch-cell">
              <span>Transición</span>
              <strong>10 min entre bloques</strong>
            </div>
            <a
              href={activeWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="kd-arch-cell is-link"
            >
              <span>Consultas directas</span>
              <strong>WhatsApp {activeWaDisplay} <ArrowUpRight size={14} /></strong>
            </a>
          </div>
        </div>
      </section>
      )}

      {/* 3. REVISTA EDITORIAL SOBRE WASHI — SENSEI MIGUEL ESPEJO FLORES */}
      {isSectionVisible('sensei') && (
      <section id="sensei" className="kd-band-washi">
        <div className="kd-wrap">
          {/* Cita clásica de Jigoro Kano */}
          <blockquote className="kd-kano-quote">
            <span className="kd-quote-kanji" aria-hidden="true">柔道</span>
            <p>«{activeQuote}»</p>
            <cite>Jigoro Kano · Fundador del Judo (1882)</cite>
          </blockquote>

          <div className="kd-sensei-spread">
            {/* Izquierda: Bio y cuadrícula 2x2 de credenciales */}
            <div className="kd-sensei-info">
              <span className="kd-eyebrow-dark">El Experto · Dirección Técnica</span>
              <h2 className="kd-h2-dark">{activeSenseiName}</h2>
              <p className="kd-body-dark">
                {activeSenseiBio}
              </p>

              <div className="kd-cred-grid">
                {CREDENTIALS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="kd-cred-box">
                      <span className="kd-cred-icon"><Icon size={18} /></span>
                      <strong>{item.title}</strong>
                      <p>{item.detail}</p>
                    </div>
                  );
                })}
              </div>

              <div className="kd-social-row">
                <a href={activeIgKodomo} target="_blank" rel="noopener noreferrer" className="kd-social-pill">
                  <Instagram size={15} /> @Kodomo__Sensei_ <ArrowUpRight size={14} />
                </a>
                <a href={activeIgKazoku} target="_blank" rel="noopener noreferrer" className="kd-social-pill">
                  <Instagram size={15} /> @kazoku_ryu <ArrowUpRight size={14} />
                </a>
              </div>
            </div>

            {/* Derecha: Composición editorial de doble fotografía + sello redondo */}
            <div className="kd-sensei-collage">
              <div className="kd-sensei-main-frame">
                <img
                  src={photo('sensei_main', '/academies/kodomosensei/fotos/08-kazoku-medallistas.webp')}
                  alt="Sensei Miguel Espejo junto a alumnos medallistas de Kazoku Ryu"
                />
              </div>
              <div className="kd-sensei-inset">
                <img
                  src={photo('sensei_inset', '/academies/kodomosensei/fotos/04-sensei-medallistas.jpg')}
                  alt="Sensei Miguel Espejo celebrando con jóvenes judokas"
                />
              </div>
              <img src={activeLogo} alt="Escudo Kodomo Sensei" className="kd-sensei-seal" />
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 4. GALERÍA MOSAICO BENTO (NO CARRUSEL HORIZONTAL — TOTALMENTE PROPIA) */}
      {isSectionVisible('galeria') && (
      <section id="galeria" className="kd-band-ink kd-bento-band">
        <div className="kd-wrap">
          <div className="kd-band-head">
            <div>
              <span className="kd-eyebrow-gold">Comunidad Kazoku Ryu · Tomé</span>
              <h2 className="kd-h2-light">Momentos en el tatami</h2>
            </div>
            <a
              href={activeIgKazoku}
              target="_blank"
              rel="noopener noreferrer"
              className="kd-btn kd-btn-outline-light"
            >
              <Instagram size={16} /> Ver Instagram del club <ArrowUpRight size={15} />
            </a>
          </div>

          <div className="kd-bento-grid">
            {photos.map((photoItem, idx) => (
              <button
                key={photoItem.id}
                type="button"
                className={`kd-bento-tile is-${photoItem.slot}`}
                onClick={() => setLightboxIdx(idx)}
              >
                <img
                  src={photoItem.src}
                  alt={photoItem.title}
                  loading="lazy"
                  style={{ objectPosition: photoItem.pos || 'center 28%' }}
                />
                <div className="kd-bento-veil">
                  <span>{photoItem.tag}</span>
                  <strong>{photoItem.title}</strong>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* 5. DOJO GORILLA FITNESS + PRENSA SOYTOMÉ (SOBRE WASHI) */}
      {isSectionVisible('dojo') && (
      <section id="dojo" className="kd-band-washi kd-dojo-band">
        <div className="kd-wrap kd-dojo-layout">
          <div className="kd-dojo-main">
            <span className="kd-eyebrow-dark">Instalaciones y Contacto</span>
            <h2 className="kd-h2-dark">Dojo Gorilla Fitness · Tomé</h2>
            <p className="kd-body-dark">
              Ubicado en <strong>{activeAddress}</strong>. Un espacio climatizado y
              acondicionado para recibir a padres y niños en cada jornada de entrenamiento.
            </p>

            <div className="kd-contact-chips">
              <a href={activeMapsUrl} target="_blank" rel="noopener noreferrer" className="kd-chip">
                <MapPin size={16} /> {activeAddress}
              </a>
              <a href={activeWaUrl} target="_blank" rel="noopener noreferrer" className="kd-chip">
                <MessageCircle size={16} /> {activeWaDisplay}
              </a>
              <a href={`mailto:${activeEmail}`} className="kd-chip">
                <Mail size={16} /> {activeEmail}
              </a>
            </div>

            <div className="kd-map-box">
              <iframe
                title="Mapa Dojo Gorilla Fitness Tomé"
                src={activeMapEmbed}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          {/* Recorte de prensa real SoyTomé */}
          <div className="kd-press-col">
            <span className="kd-press-kicker">En los medios locales</span>
            <a
              href={activePressUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="kd-press-clipping"
            >
              <img
                src={photo('press_clip', '/academies/kodomosensei/fotos/13-prensa-soytome.jpg')}
                alt="Nota de prensa SoyTomé: Verano de Judo en Tomé"
              />
              <span className="kd-press-link">
                Abrir nota en Instagram <ArrowUpRight size={14} />
              </span>
            </a>
          </div>
        </div>
      </section>
      )}

      {/* 6. CIERRE + FOOTER */}
      {isSectionVisible('cierre') && (
      <section className="kd-cta-closing">
        <div className="kd-wrap kd-cta-box">
          <div className="kd-cta-left">
            <img src={activeLogo} alt="Kodomo Sensei" className="kd-cta-crest" />
            <div>
              <span className="kd-eyebrow-gold">Cupos limitados · 12 por grupo</span>
              <h2>{activeCtaTitle}</h2>
            </div>
          </div>
          <div className="kd-cta-right">
            <a href={signupHref} className="kd-btn kd-btn-gold">
              Inscribir alumno <ArrowRight size={17} />
            </a>
            <button type="button" onClick={onLogin} className="kd-btn kd-btn-outline-light">
              <LogIn size={16} /> Portal Alumnos
            </button>
          </div>
        </div>
      </section>
      )}

      <footer className="kd-footer">
        <div className="kd-wrap kd-footer-row">
          <span>© {new Date().getFullYear()} Kodomo Sensei · Club Deportivo Kazoku Ryu Tomé</span>
          <div className="kd-footer-right">
            <a href={activeIgKodomo} target="_blank" rel="noopener noreferrer">@Kodomo__Sensei_</a>
            <a href={activeIgKazoku} target="_blank" rel="noopener noreferrer">@kazoku_ryu</a>
            <span>
              Potenciado por{' '}
              <a href={BRAND.url} target="_blank" rel="noopener noreferrer">
                {BRAND.companyShort}
              </a>
            </span>
          </div>
        </div>
      </footer>

      {/* LIGHTBOX */}
      <AnimatePresence>
        {lightboxIdx !== null && photos[lightboxIdx] && (
          <motion.div
            className="kd-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIdx(null)}
          >
            <button
              type="button"
              className="kd-lb-close"
              aria-label="Cerrar"
              onClick={() => setLightboxIdx(null)}
            >
              <X size={22} />
            </button>
            <button
              type="button"
              className="kd-lb-nav is-prev"
              aria-label="Anterior"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((i) => (i === null ? null : (i - 1 + photos.length) % photos.length));
              }}
            >
              <ChevronLeft size={24} />
            </button>
            <div className="kd-lb-body" onClick={(e) => e.stopPropagation()}>
              <img src={photos[lightboxIdx].src} alt={photos[lightboxIdx].title} />
              <div className="kd-lb-caption">
                <span>{photos[lightboxIdx].tag}</span> · {photos[lightboxIdx].title} ({lightboxIdx + 1}/{photos.length})
              </div>
            </div>
            <button
              type="button"
              className="kd-lb-nav is-next"
              aria-label="Siguiente"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((i) => (i === null ? null : (i + 1) % photos.length));
              }}
            >
              <ChevronRight size={24} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
