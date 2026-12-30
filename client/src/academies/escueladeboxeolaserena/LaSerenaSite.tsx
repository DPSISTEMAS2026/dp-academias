import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Instagram,
  MapPin,
  MessageCircle,
  Users,
} from 'lucide-react';
import type { AcademySiteProps } from '../index';
import './LaSerenaSite.css';

const WA_NUMBER = '56996159042';
const IG_HANDLE = 'escueladeboxeo.laserena';
const IG_URL = `https://www.instagram.com/${IG_HANDLE}/`;
const ASSET = (file: string) => `/academies/escueladeboxeolaserena/${file}`;

const buildWaLink = (rawNumber: string, text: string) => {
  const digits = String(rawNumber || WA_NUMBER).replace(/\D/g, '') || WA_NUMBER;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
};

type RemoteSiteConfig = {
  instagram?: string;
  whatsapp?: string;
  address?: string;
  heroSubtitle?: string;
  founderBio1?: string;
  founderBio2?: string;
  founderQuote?: string;
  photos?: Record<string, string>;
  hiddenPlans?: string[];
  hiddenSections?: string[];
};

type RemoteGalleryItem = { img: string; size?: string };
type RemoteProducts = {
  enabled: boolean;
  whatsapp: string;
  items: Array<{ id: string; name: string; description?: string; price?: string; img: string }>;
};

type ClassKind = 'boxeo' | 'femenino' | 'cardio' | 'training' | 'combate';

type ScheduleEntry = {
  time: string;
  name: string;
  capacity: number;
  kind: ClassKind;
};

const DAYS: { id: string; short: string; label: string; classes: ScheduleEntry[] }[] = [
  {
    id: 'lunes',
    short: 'LUN',
    label: 'Lunes',
    classes: [
      { time: '10:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '11:00', name: 'Training', capacity: 10, kind: 'training' },
      { time: '18:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '19:00', name: 'Training', capacity: 10, kind: 'training' },
      { time: '20:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
    ],
  },
  {
    id: 'martes',
    short: 'MAR',
    label: 'Martes',
    classes: [
      { time: '10:00', name: 'Cardio Boxing', capacity: 12, kind: 'cardio' },
      { time: '17:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '18:00', name: 'Boxeo Femenino', capacity: 16, kind: 'femenino' },
      { time: '19:00', name: 'Training', capacity: 10, kind: 'training' },
      { time: '20:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
    ],
  },
  {
    id: 'miercoles',
    short: 'MIÉ',
    label: 'Miércoles',
    classes: [
      { time: '10:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '11:00', name: 'Training', capacity: 10, kind: 'training' },
      { time: '18:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '19:00', name: 'Training', capacity: 10, kind: 'training' },
      { time: '20:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
    ],
  },
  {
    id: 'jueves',
    short: 'JUE',
    label: 'Jueves',
    classes: [
      { time: '10:00', name: 'Cardio Boxing', capacity: 12, kind: 'cardio' },
      { time: '17:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '18:00', name: 'Boxeo Femenino', capacity: 16, kind: 'femenino' },
      { time: '19:00', name: 'Training', capacity: 10, kind: 'training' },
      { time: '20:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
    ],
  },
  {
    id: 'viernes',
    short: 'VIE',
    label: 'Viernes',
    classes: [
      { time: '10:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '17:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
      { time: '18:00', name: 'Combate', capacity: 16, kind: 'combate' },
    ],
  },
  {
    id: 'sabado',
    short: 'SÁB',
    label: 'Sábado',
    classes: [
      { time: '09:00', name: 'Boxeo', capacity: 16, kind: 'boxeo' },
    ],
  },
];

const TIME_ROWS = ['09:00', '10:00', '11:00', '17:00', '18:00', '19:00', '20:00'] as const;

const DISCIPLINES: {
  id: ClassKind;
  shortLabel: string;
  title: string;
  tag: string;
  capacity: string;
  schedule: string;
  summary: string;
  image: string;
  imgPos?: string;
  planLink: string;
}[] = [
  {
    id: 'boxeo',
    shortLabel: 'Boxeo',
    title: 'Boxeo',
    tag: 'Técnica & Ring',
    capacity: '16 alumnos',
    schedule: 'Lun a Sáb · Bloques AM y PM',
    summary:
      'Fundamentos técnicos, guardia, desplazamientos, defensa, trabajo en saco y escuela de combate en ring para todos los niveles.',
    image: ASSET('tecnica-saco.jpg'),
    imgPos: 'center 28%',
    planLink: 'Plan Mensual Full',
  },
  {
    id: 'femenino',
    shortLabel: 'Femenino',
    title: 'Boxeo Femenino',
    tag: 'Exclusivo mujeres',
    capacity: '16 alumnas',
    schedule: 'Martes y Jueves · 18:00 hrs',
    summary:
      'Bloque dedicado exclusivamente a mujeres: técnica real de boxeo, fuerza, coordinación y una comunidad exigente y cercana.',
    image: ASSET('ring-espalda.jpg'),
    imgPos: 'center 32%',
    planLink: 'Boxeo Femenino',
  },
  {
    id: 'cardio',
    shortLabel: 'Cardio',
    title: 'Cardio Boxing',
    tag: 'Alta intensidad',
    capacity: '12 alumnos',
    schedule: 'Martes y Jueves · 10:00 hrs',
    summary:
      'Combinaciones continuas de boxeo y circuitos metabólicos para disparar resistencia cardiovascular, ritmo y gasto energético.',
    image: ASSET('combate-ring.jpg'),
    imgPos: 'center 22%',
    planLink: 'Plan Mensual Full',
  },
  {
    id: 'training',
    shortLabel: 'Training',
    title: 'Training',
    tag: 'Preparación física',
    capacity: '10 alumnos',
    schedule: 'Lun y Mié 11:00 · Lun a Jue 19:00',
    summary:
      'Acondicionamiento físico específico para el ring: potencia, core, explosividad y prevención de lesiones en grupo reducido.',
    image: ASSET('equipo-ring.jpg'),
    imgPos: 'center 42%',
    planLink: 'Plan Mensual Full',
  },
  {
    id: 'combate',
    shortLabel: 'Combate',
    title: 'Combate',
    tag: 'Sparring dirigido',
    capacity: '16 alumnos',
    schedule: 'Viernes · 18:00 hrs',
    summary:
      'Aplicación práctica en el ring bajo supervisión directa de Ámbar Herrera: distancia, timing, lectura y control táctico.',
    image: ASSET('ring-sparring.jpg'),
    imgPos: 'center 45%',
    planLink: 'Plan Mensual Full',
  },
];

const SCHEDULE_FILTERS: { id: 'all' | ClassKind; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'boxeo', label: 'Boxeo' },
  { id: 'femenino', label: 'Femenino' },
  { id: 'cardio', label: 'Cardio Boxing' },
  { id: 'training', label: 'Training' },
  { id: 'combate', label: 'Combate' },
];

const SPECIFIC_RATES = [
  {
    planId: 'Boxeo Femenino',
    name: 'Boxeo Femenino',
    detail: 'Exclusivo clases de Boxeo Femenino · Martes y Jueves 18:00 hrs · Aforo 16 alumnas',
    price: '$35.000',
    unit: '/ mes',
    cta: 'Consultar',
  },
  {
    planId: 'Plan Clientas Antiguas',
    name: 'Plan Clientas Antiguas',
    detail: 'Exclusivo para clases AM (09:00 a 11:00 hrs) · Duración 1 mes',
    price: '$35.000',
    unit: '/ mes',
    cta: 'Consultar',
  },
  {
    planId: 'Pase Diario',
    name: 'Pase Diario',
    detail: 'Válido por 1 clase a elección · Sin clase de prueba gratuita',
    price: '$5.000',
    unit: '/ clase',
    cta: 'Consultar',
  },
] as const;

export default function LaSerenaSite({ apiUrl, onLogin }: AcademySiteProps) {
  const [scrolled, setScrolled] = useState(false);
  const [curtainOpen, setCurtainOpen] = useState(false);
  const [activeDiscipline, setActiveDiscipline] = useState<ClassKind>('boxeo');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | ClassKind>('all');
  const [mobileDay, setMobileDay] = useState('lunes');
  const [bioExpanded, setBioExpanded] = useState(false);
  const [remoteCfg, setRemoteCfg] = useState<RemoteSiteConfig>({});
  const [remoteFees, setRemoteFees] = useState<Record<string, number>>({});
  const [remoteSchedule, setRemoteSchedule] = useState<Array<{ day: string; startTime: string; name: string; capacity?: number }>>([]);
  const [extraGallery, setExtraGallery] = useState<RemoteGalleryItem[]>([]);
  const [remoteProducts, setRemoteProducts] = useState<RemoteProducts>({ enabled: false, whatsapp: '', items: [] });

  useEffect(() => {
    if (!apiUrl) return;
    let cancelled = false;
    const headers = { 'X-Academy-Slug': 'escueladeboxeolaserena' };
    Promise.all([
      fetch(`${apiUrl}/api/site-config`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/gallery`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/products`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/public/fees`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${apiUrl}/api/schedule`, { headers }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]).then(([cfg, gal, prod, feesData, schedData]) => {
      if (cancelled) return;
      if (cfg && typeof cfg === 'object') setRemoteCfg(cfg);
      if (Array.isArray(gal)) setExtraGallery(gal.filter((g) => g && g.img));
      if (feesData?.adults && typeof feesData.adults === 'object') {
        setRemoteFees(feesData.adults);
      }
      if (Array.isArray(schedData) && schedData.length > 0) {
        setRemoteSchedule(schedData);
      }
      if (prod && typeof prod === 'object' && Array.isArray(prod.items)) {
        setRemoteProducts({
          enabled: Boolean(prod.enabled),
          whatsapp: String(prod.whatsapp || ''),
          items: prod.items,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [apiUrl]);

  const photos = remoteCfg.photos || {};
  const photo = (key: string, fallback: string) => photos[key] || fallback;
  const activeWaRaw = remoteCfg.whatsapp?.trim() || WA_NUMBER;
  const activeWaDisplay = remoteCfg.whatsapp?.trim() || '+56 9 9615 9042';
  const waLink = (text: string) => buildWaLink(activeWaRaw, text);
  const activeIgUrl = remoteCfg.instagram?.trim() || IG_URL;
  const activeIgHandle = (() => {
    const m = activeIgUrl.match(/instagram\.com\/([^/?#]+)/i);
    return m && m[1] ? m[1] : IG_HANDLE;
  })();
  const activeAddress = remoteCfg.address?.trim() || 'Espacio Eukaliptus, Sector La Florida · La Serena';
  const activeHeroSubtitle =
    remoteCfg.heroSubtitle?.trim() ||
    'Técnica, disciplina y excelencia dentro y fuera del ring. Clases con aforo controlado dirigidas por Ámbar Herrera.';
  const activeBio1 =
    remoteCfg.founderBio1?.trim() ||
    'Exseleccionada nacional y campeona nacional de boxeo en 2018. Ha dedicado su trayectoria a promover el boxeo como una herramienta de desarrollo físico, mental y personal.';
  const activeBio2 =
    remoteCfg.founderBio2?.trim() ||
    'Su metodología se basa en la técnica, la disciplina y la búsqueda constante de la excelencia, a través del esfuerzo y el compromiso de ser mejores cada día. Como entrenadora exigente, busca sacar el 100% de cada alumno, impulsándolo a superar sus propios límites y desarrollar su máximo potencial, dentro y fuera del ring.';
  const activeQuote =
    remoteCfg.founderQuote?.trim() ||
    'La excelencia no se alcanza de un día para otro; se construye con esfuerzo, disciplina y el compromiso de ser mejor cada día.';

  useEffect(() => {
    if (!document.getElementById('ebls-fonts')) {
      const link = document.createElement('link');
      link.id = 'ebls-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap';
      document.head.appendChild(link);
    }
    const openT = window.setTimeout(() => setCurtainOpen(true), 120);
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(openT);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const liveDays = (() => {
    if (remoteSchedule.length === 0) return DAYS;
    const norm = (s: string) =>
      String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const inferKind = (name: string): ClassKind => {
      const n = norm(name);
      if (n.includes('femenin') || n.includes('mujer')) return 'femenino';
      if (n.includes('cardio')) return 'cardio';
      if (n.includes('training') || n.includes('funcional') || n.includes('fisic')) return 'training';
      if (n.includes('combate') || n.includes('sparring')) return 'combate';
      return 'boxeo';
    };
    const built = DAYS.map((baseDay) => {
      const matched = remoteSchedule
        .filter((sl) => norm(sl.day) === baseDay.id)
        .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')))
        .map((sl) => ({
          time: String(sl.startTime || '').slice(0, 5),
          name: String(sl.name || 'Boxeo').trim(),
          capacity: Number(sl.capacity) > 0 ? Number(sl.capacity) : 16,
          kind: inferKind(sl.name),
        }))
        .filter((c) => Boolean(c.time));
      return { ...baseDay, classes: matched };
    });
    const hasAny = built.some((d) => d.classes.length > 0);
    return hasAny ? built : DAYS;
  })();

  const liveTimeRows = (() => {
    if (remoteSchedule.length === 0) return [...TIME_ROWS];
    const times = Array.from(
      new Set(liveDays.flatMap((d) => d.classes.map((c) => c.time)))
    ).sort();
    return times.length > 0 ? times : [...TIME_ROWS];
  })();

  const currentDiscipline =
    DISCIPLINES.find((d) => d.id === activeDiscipline) || DISCIPLINES[0];
  const activeMobileDay = liveDays.find((d) => d.id === mobileDay) || liveDays[0];

  const hiddenPlansSet = new Set(
    Array.isArray(remoteCfg.hiddenPlans) ? remoteCfg.hiddenPlans : ['Plan Clientas Antiguas']
  );
  const hiddenSectionsSet = new Set(
    Array.isArray(remoteCfg.hiddenSections) ? remoteCfg.hiddenSections : []
  );
  const isPlanVisible = (planId: string) => !hiddenPlansSet.has(planId);
  const isSectionVisible = (sectionId: string) => !hiddenSectionsSet.has(sectionId);

  return (
    <div className="ebls-site">
      {/* Navegación fija */}
      <header className={`ebls-nav${scrolled ? ' is-scrolled' : ''}`}>
        <a href="#inicio" className="ebls-brand">
          <img src={ASSET('logo.png')} alt="Escuela de Boxeo La Serena" />
          <div>
            <strong>ESCUELA DE BOXEO</strong>
            <span>LA SERENA</span>
          </div>
        </a>

        <nav className="ebls-links" aria-label="Navegación principal">
          {isSectionVisible('fundadora') && <a href="#fundadora">Entrenadora</a>}
          {isSectionVisible('clases') && <a href="#clases">Clases</a>}
          {isSectionVisible('horarios') && <a href="#horarios">Horarios</a>}
          {isSectionVisible('planes') && <a href="#planes">Tarifas</a>}
          {isSectionVisible('ubicacion') && <a href="#ubicacion">Ubicación</a>}
        </nav>

        <div className="ebls-nav-actions">
          <button type="button" className="ebls-btn-ghost" onClick={onLogin}>
            Portal
          </button>
          <a
            href={waLink('Hola Escuela de Boxeo La Serena, quiero consultar por clases y cupos disponibles.')}
            target="_blank"
            rel="noopener noreferrer"
            className="ebls-btn-red"
          >
            Consultar
          </a>
        </div>
      </header>

      {/* 1. HERO — RING REAL DE ESPACIO EUKALIPTUS CON LUCES HEXAGONALES */}
      <section id="inicio" className="ebls-hero">
        <div className="ebls-hero-bg" aria-hidden="true">
          <img src={photo('hero', ASSET('hero-ring.jpg?v=3'))} alt="" className="ebls-hero-photo" />
        </div>
        <div className="ebls-hero-vignette" aria-hidden="true" />

        <div className={`ebls-curtain${curtainOpen ? ' is-open' : ''}`} aria-hidden="true">
          <div className="ebls-door is-left" />
          <div className="ebls-door is-right" />
        </div>

        <div className="ebls-hero-center">
          <div className="ebls-crest">
            <span className="ebls-crest-ring" aria-hidden="true" />
            <img src={ASSET('logo.png')} alt="Escudo Escuela de Boxeo La Serena" />
          </div>

          <p className="ebls-hero-place">
            <MapPin size={13} /> {activeAddress.toUpperCase()}
          </p>

          <h1>
            ESCUELA DE BOXEO
            <span>LA SERENA</span>
          </h1>

          <p className="ebls-hero-sub">
            {activeHeroSubtitle}
          </p>

          <div className="ebls-hero-ctas">
            <a
              href={waLink('Hola Escuela de Boxeo La Serena, quiero consultar por clases e incorporación.')}
              target="_blank"
              rel="noopener noreferrer"
              className="ebls-btn-red ebls-btn-lg"
            >
              Consultar por clases <ArrowRight size={17} />
            </a>
            <a href="#horarios" className="ebls-btn-outline ebls-btn-lg">
              Ver horarios y aforos
            </a>
          </div>
        </div>
      </section>

      {/* 2. DIRECCIÓN TÉCNICA — POSTER EDITORIAL DE ÁMBAR HERRERA */}
      {isSectionVisible('fundadora') && (
      <section id="fundadora" className="ebls-founder">
        <div className="ebls-container">
          <div className="ebls-masthead">
            <span>DIRECCIÓN TÉCNICA · LA SERENA</span>
            <strong>CAMPEONA NACIONAL DE BOXEO · 2018</strong>
          </div>

          <div className="ebls-founder-layout">
            <div className="ebls-founder-editorial">
              <h2>
                ÁMBAR <span>HERRERA</span>
              </h2>

              <div className="ebls-creds-row">
                <div>
                  <small>TRAYECTORIA</small>
                  <strong>Exseleccionada Nacional</strong>
                </div>
                <div>
                  <small>TÍTULO</small>
                  <strong>Campeona Nacional 2018</strong>
                </div>
                <div>
                  <small>ROL</small>
                  <strong>Fundadora &amp; Entrenadora</strong>
                </div>
              </div>

              <div className={`ebls-founder-prose${bioExpanded ? ' is-expanded' : ''}`}>
                <p>{activeBio1}</p>
                <p className="ebls-founder-more-p">{activeBio2}</p>
                <button
                  type="button"
                  className="ebls-bio-toggle"
                  onClick={() => setBioExpanded((v) => !v)}
                >
                  {bioExpanded ? 'Ver menos' : 'Leer reseña completa'}
                </button>
              </div>

              <blockquote className="ebls-pullquote">
                <span className="ebls-pullquote-mark" aria-hidden="true">«</span>
                <p>{activeQuote}</p>
              </blockquote>
            </div>

            <div className="ebls-founder-frame">
              <div className="ebls-corner-tl" aria-hidden="true" />
              <div className="ebls-corner-br" aria-hidden="true" />
              <img
                src={photo('founder', ASSET('ambar-entrenando.jpg'))}
                alt="Ámbar Herrera entrenando en Escuela de Boxeo La Serena"
              />
              <div className="ebls-founder-caption">
                <span>ÁMBAR HERRERA</span>
                <em>ESPACIO EUKALIPTUS · LA FLORIDA</em>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 3. EN EL RING — SELECTOR INTERACTIVO DE MODALIDADES (SIN GRILLA GENÉRICA) */}
      {isSectionVisible('clases') && (
      <section id="clases" className="ebls-ring-sec">
        <div className="ebls-container">
          <div className="ebls-ring-head">
            <div>
              <span className="ebls-eyebrow-dark">ENTRENAMIENTO CON AFORO CONTROLADO</span>
              <h2>MODALIDADES EN EL RING</h2>
            </div>
            <p className="ebls-ring-intro">
              Cada sesión tiene tope real de cupos para corregir técnica, distancia y postura en el ring.
            </p>
          </div>

          <div className="ebls-stage-grid">
            {/* Selector táctil (lista en desktop, pills rápidas en móvil) */}
            <div className="ebls-roster" role="tablist" aria-label="Modalidades de clase">
              {DISCIPLINES.map((disc) => {
                const isSelected = disc.id === activeDiscipline;
                return (
                  <button
                    key={disc.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`ebls-roster-btn${isSelected ? ' is-active' : ''}`}
                    onClick={() => setActiveDiscipline(disc.id)}
                  >
                    <div className="ebls-roster-top">
                      <strong className="ebls-roster-full">{disc.title}</strong>
                      <strong className="ebls-roster-short">{disc.shortLabel}</strong>
                      <span>{disc.capacity}</span>
                    </div>
                    <small>{disc.schedule}</small>
                  </button>
                );
              })}
            </div>

            {/* Escenario visual interactivo cuadrado 1:1 con la lista */}
            <article className="ebls-spotlight">
              <div className="ebls-spotlight-media">
                <img
                  key={currentDiscipline.id}
                  src={photo(`mod_${currentDiscipline.id}`, currentDiscipline.image)}
                  alt={currentDiscipline.title}
                  style={currentDiscipline.imgPos ? { objectPosition: currentDiscipline.imgPos } : undefined}
                />
                <div className="ebls-spotlight-bar">
                  <span className="ebls-mono-pill">{currentDiscipline.tag}</span>
                  <span className="ebls-mono-cap">
                    <Users size={13} /> AFORO MÁX. {currentDiscipline.capacity.toUpperCase()}
                  </span>
                </div>
              </div>

              <div className="ebls-spotlight-body">
                <div className="ebls-spotlight-meta">
                  <h3>{currentDiscipline.title}</h3>
                  <span className="ebls-spotlight-time">
                    <Clock size={14} /> {currentDiscipline.schedule}
                  </span>
                </div>
                <p>{currentDiscipline.summary}</p>
                <div className="ebls-spotlight-foot">
                  <a
                    href={waLink(`Hola Escuela de Boxeo La Serena, quiero consultar cupos para ${currentDiscipline.title} (${currentDiscipline.schedule}).`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ebls-btn-red"
                  >
                    Consultar por {currentDiscipline.title} <ArrowRight size={15} />
                  </a>
                  <a
                    href="#horarios"
                    className="ebls-link-inline"
                    onClick={() => setScheduleFilter(currentDiscipline.id)}
                  >
                    Ver sus bloques en el horario <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>
      )}

      {/* 4. CARTELERA DE HORARIOS — FILTRABLE POR MODALIDAD */}
      {isSectionVisible('horarios') && (
      <section id="horarios" className="ebls-board-sec">
        <div className="ebls-container">
          <div className="ebls-board-head">
            <div>
              <span className="ebls-eyebrow-light">ESPACIO EUKALIPTUS · LUNES A SÁBADO</span>
              <h2>CARTELERA DE HORARIOS</h2>
            </div>

            <div className="ebls-filter-bar" role="group" aria-label="Filtrar horario por clase">
              {SCHEDULE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`ebls-filter-chip${scheduleFilter === f.id ? ' is-on' : ''}`}
                  onClick={() => setScheduleFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Vista Escritorio — Pizarra arquitectónica */}
          <div className="ebls-board-desktop">
            <div className="ebls-board-grid ebls-board-header">
              <div className="ebls-board-corner">HORA</div>
              {liveDays.map((day) => (
                <div key={day.id} className="ebls-board-day">
                  {day.label}
                </div>
              ))}
            </div>

            {liveTimeRows.map((time) => (
              <div key={time} className="ebls-board-grid ebls-board-row">
                <div className="ebls-board-hour">{time}</div>
                {liveDays.map((day) => {
                  const slot = day.classes.find((c) => c.time === time);
                  const dimmed =
                    Boolean(slot && scheduleFilter !== 'all' && slot.kind !== scheduleFilter);
                  return (
                    <div key={`${day.id}-${time}`} className="ebls-board-cell">
                      {slot ? (
                        <div
                          className={`ebls-slot is-${slot.kind}${dimmed ? ' is-dimmed' : ''}`}
                        >
                          <strong>{slot.name}</strong>
                          <span>AFORO {slot.capacity}</span>
                        </div>
                      ) : (
                        <span className="ebls-slot-empty">·</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Vista Móvil — Selector de día + lista limpia */}
          <div className="ebls-board-mobile">
            <div className="ebls-day-tabs" role="tablist">
              {liveDays.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  role="tab"
                  aria-selected={mobileDay === d.id}
                  className={mobileDay === d.id ? 'is-on' : ''}
                  onClick={() => setMobileDay(d.id)}
                >
                  {d.short}
                </button>
              ))}
            </div>

            <div className="ebls-day-list">
              {activeMobileDay.classes.map((slot) => (
                <div
                  key={`${activeMobileDay.id}-${slot.time}`}
                  className={`ebls-day-row is-${slot.kind}`}
                >
                  <div className="ebls-day-time">{slot.time}</div>
                  <div className="ebls-day-info">
                    <strong>{slot.name}</strong>
                    <span>Aforo máx. {slot.capacity}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 5. TARIFAS — HOJA DE PLANES DE CLUB (SIN CARDS GENÉRICAS DE SAAS) */}
      {isSectionVisible('planes') && (
      <section id="planes" className="ebls-rates-sec">
        <div className="ebls-container">
          <div className="ebls-rates-head">
            <div>
              <span className="ebls-eyebrow-light">SIN MATRÍCULA · VIGENCIA 1 MES</span>
              <h2>PLANES Y TARIFAS</h2>
            </div>
            <p>
              Vigencia de <strong>1 mes</strong> desde la fecha de contratación.
            </p>
          </div>

          {/* Dúo Principal: Mensual Full (Obsidian) + Boxeo Online Lanzamiento (Chalk) */}
          {(() => {
            const fmtPrice = (planKey: string, fallback: number) => {
              const raw = Number(remoteFees?.[planKey]);
              const val = Number.isFinite(raw) && raw > 0 ? raw : fallback;
              return `$${val.toLocaleString('es-CL')}`;
            };
            const fullPrice = fmtPrice('Plan Mensual Full', 42000);
            const onlinePrice = fmtPrice('Boxeo Online', 34990);
            const showFull = isPlanVisible('Plan Mensual Full');
            const showOnline = isPlanVisible('Boxeo Online');
            const visibleSpecificRates = SPECIFIC_RATES.filter((r) => isPlanVisible(r.planId));
            return (
              <>
          {(showFull || showOnline) && (
          <div
            className="ebls-rates-duo"
            style={showFull && showOnline ? undefined : { gridTemplateColumns: 'minmax(0, 560px)' }}
          >
            {showFull && (
            <article className="ebls-rate-hero is-obsidian">
              <div className="ebls-rate-topline">
                <span>SIN RESTRICCIONES</span>
                <em>ACCESO TOTAL PRESENCIAL</em>
              </div>
              <h3>PLAN MENSUAL FULL</h3>
              <div className="ebls-rate-price">
                <strong>{fullPrice}</strong>
                <span>/ mes</span>
              </div>
              <p>
                Entrena sin límites en todos los bloques presenciales: Boxeo, Boxeo Femenino, Cardio Boxing, Training y Combate en Espacio Eukaliptus.
              </p>
              <a
                href={waLink(`Hola Escuela de Boxeo La Serena, quiero consultar por el Plan Mensual Full (${fullPrice} / mes).`)}
                target="_blank"
                rel="noopener noreferrer"
                className="ebls-btn-red ebls-btn-lg"
              >
                Consultar Plan Full <ArrowRight size={16} />
              </a>
            </article>
            )}

            {showOnline && (
            <article className="ebls-rate-hero is-chalk">
              <div className="ebls-rate-topline">
                <span>PRECIO DE LANZAMIENTO</span>
                <em>MODALIDAD ONLINE</em>
              </div>
              <h3>BOXEO ONLINE</h3>
              <div className="ebls-rate-price">
                <strong>{onlinePrice}</strong>
                <span>/ mes</span>
              </div>
              <p>
                Entrena desde cualquier lugar con la metodología técnica y progresión guiada de Escuela de Boxeo La Serena. Vigencia 1 mes, sin matrícula.
              </p>
              <a
                href={waLink(`Hola Escuela de Boxeo La Serena, quiero consultar por el plan Boxeo Online (${onlinePrice} / mes).`)}
                target="_blank"
                rel="noopener noreferrer"
                className="ebls-btn-dark ebls-btn-lg"
              >
                Consultar Boxeo Online <ArrowRight size={16} />
              </a>
            </article>
            )}
          </div>
          )}

          {/* Tabla editorial de tarifas específicas */}
          {visibleSpecificRates.length > 0 && (
          <div className="ebls-ledger">
            {visibleSpecificRates.map((rate) => {
              const fallbackNum = Number(rate.price.replace(/[^\d]/g, '')) || 35000;
              const livePrice = fmtPrice(rate.planId, fallbackNum);
              return (
              <div key={rate.planId} className="ebls-ledger-row">
                <div className="ebls-ledger-name">
                  <h3>{rate.name}</h3>
                  <p>{rate.detail}</p>
                </div>
                <div className="ebls-ledger-right">
                  <div className="ebls-ledger-price">
                    <strong>{livePrice}</strong>
                    <span>{rate.unit}</span>
                  </div>
                  <a
                    href={waLink(`Hola Escuela de Boxeo La Serena, quiero consultar por ${rate.name} (${livePrice} ${rate.unit}).`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ebls-ledger-btn"
                  >
                    {rate.cta} <ArrowRight size={14} />
                  </a>
                </div>
              </div>
              );
            })}
          </div>
          )}
              </>
            );
          })()}

        </div>
      </section>
      )}

      {/* 6. COMUNIDAD & UBICACIÓN — ESPACIO EUKALIPTUS */}
      {isSectionVisible('ubicacion') && (
      <section id="ubicacion" className="ebls-place-sec">
        <div className="ebls-container">
          <div className="ebls-triptych">
            <figure className="ebls-trip-wide">
              <img
                src={photo('community_wide', ASSET('equipo-banner.jpg'))}
                alt="Equipo de Escuela de Boxeo La Serena"
                loading="lazy"
              />
              <figcaption>COMUNIDAD · LA SERENA</figcaption>
            </figure>
            <figure className="ebls-trip-tall">
              <img
                src={photo('community_tall', ASSET('competidores.jpg'))}
                alt="Competidores de Escuela de Boxeo La Serena"
                loading="lazy"
              />
              <figcaption>DISCIPLINA EN EL RING</figcaption>
            </figure>
          </div>

          {extraGallery.length > 0 && (
            <div className="ebls-extra-gallery">
              {extraGallery.map((g, idx) => (
                <figure key={`${g.img}-${idx}`} className="ebls-extra-shot">
                  <img src={g.img} alt={`Escuela de Boxeo La Serena ${idx + 1}`} loading="lazy" />
                </figure>
              ))}
            </div>
          )}

          {remoteProducts.enabled && remoteProducts.items.length > 0 && (
            <div className="ebls-gear-sec">
              <div className="ebls-gear-head">
                <span className="ebls-eyebrow-dark">IMPLEMENTOS DE LA ESCUELA</span>
                <h2>EQUIPAMIENTO OFICIAL</h2>
              </div>
              <div className="ebls-gear-grid">
                {remoteProducts.items.map((item) => (
                  <article key={item.id} className="ebls-gear-card">
                    <div className="ebls-gear-img">
                      <img src={item.img} alt={item.name} loading="lazy" />
                    </div>
                    <div className="ebls-gear-body">
                      <div className="ebls-gear-top">
                        <h3>{item.name}</h3>
                        {item.price && <strong>{item.price}</strong>}
                      </div>
                      {item.description && <p>{item.description}</p>}
                      <a
                        href={buildWaLink(
                          remoteProducts.whatsapp || activeWaRaw,
                          `Hola Escuela de Boxeo La Serena, quiero consultar por ${item.name}${item.price ? ` (${item.price})` : ''}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ebls-btn-red"
                      >
                        Consultar por WhatsApp <ArrowRight size={14} />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          <div className="ebls-loc-bar">
            <div className="ebls-loc-main">
              <span className="ebls-eyebrow-dark">DÓNDE ENTRENAMOS</span>
              <h2>ESPACIO EUKALIPTUS</h2>
              <p className="ebls-loc-addr">
                <MapPin size={16} /> {activeAddress}
              </p>
              <div className="ebls-loc-actions">
                <a
                  href={waLink('Hola Escuela de Boxeo La Serena, quiero consultar por clases e inscripciones.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ebls-btn-red ebls-btn-lg"
                >
                  <MessageCircle size={17} /> WhatsApp {activeWaDisplay}
                </a>
                <a
                  href={activeIgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ebls-btn-outline ebls-btn-lg"
                >
                  <Instagram size={17} /> @{activeIgHandle}
                </a>
              </div>
            </div>

            <div className="ebls-portal-box">
              <small>ALUMNOS</small>
              <strong>Portal</strong>
              <p>Horarios, reservas y mensualidad.</p>
              <button type="button" className="ebls-btn-white" onClick={onLogin}>
                <Calendar size={15} /> Ingresar
              </button>
            </div>
          </div>
        </div>
      </section>
      )}

      <footer className="ebls-footer">
        <div className="ebls-container ebls-footer-inner">
          <div className="ebls-footer-brand">
            <img src={ASSET('logo.png')} alt="Escuela de Boxeo La Serena" />
            <div>
              <strong>ESCUELA DE BOXEO LA SERENA</strong>
              <span>{activeAddress}</span>
            </div>
          </div>
          <div className="ebls-footer-links">
            <a href="#horarios">Horarios</a>
            <a href="#planes">Tarifas</a>
            <button type="button" onClick={onLogin}>Portal alumnos</button>
            <a href={activeIgUrl} target="_blank" rel="noopener noreferrer">Instagram</a>
            <a
              href={waLink('Hola, tengo una consulta sobre Escuela de Boxeo La Serena.')}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
