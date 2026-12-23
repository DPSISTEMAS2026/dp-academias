import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Smartphone,
} from 'lucide-react';
import { BRAND, whatsappHref, appPath } from './brand';
import { MpLogo } from './MpLogo';
import { OpenEventsCard } from './EventPublic';
import FounderPlanSection from './FounderPlanSection';
import SiteFooter from './SiteFooter';
import { companyHref } from './companySite';
import { AnimatePresence, motion, useMotionValue, animate, type PanInfo } from 'framer-motion';
import './ProductLanding.css';

type HeroSlide = {
  id: string;
  label: string;
  line1: string;
  line2: string;
  bullets: string;
  specialCta?: {
    label: string;
    href: string;
  };
};

const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: 'regalate-tecnologia',
    label: 'Regálate tecnología',
    line1: 'REGÁLATE',
    line2: 'TECNOLOGÍA',
    bullets: 'Recupera tu tiempo. Mientras haces clases, tus alumnos se inscriben y pagan desde su celular.',
  },
  {
    id: 'arica-punta-arenas',
    label: 'De Arica a Punta Arenas',
    line1: 'DE ARICA',
    line2: 'A PUNTA ARENAS',
    bullets: 'Hemos conectado con academias de distintas disciplinas a lo largo de Chile, acompañándolas desde nuestra primera reunión.',
  },
  {
    id: 'sin-tope',
    label: '¿50 o 500 alumnos?',
    line1: '¿50 O 500',
    line2: 'ALUMNOS?',
    bullets: 'Nos alegra verte crecer. Por eso, el valor de tu plan se mantiene sin importar cuántos alumnos se sumen a tu academia.',
  },
  {
    id: 'desarrollamos-contigo',
    label: 'Desarrollamos contigo',
    line1: 'DESARROLLAMOS',
    line2: 'CONTIGO',
    bullets: 'Seguimos incorporando herramientas a partir de las conversaciones, experiencias y sugerencias de las academias que trabajan con nosotros.',
  },
  {
    id: 'tu-identidad',
    label: 'Tu academia, tu identidad',
    line1: 'TU ACADEMIA',
    line2: 'TU IDENTIDAD',
    bullets: 'Conocemos tu metodología y personalizamos tu página web, inscripciones y plataforma según las necesidades de tu disciplina.',
  },
  {
    id: 'siempre-cerca',
    label: 'Siempre cerca',
    line1: 'SIEMPRE',
    line2: 'CERCA',
    bullets: 'Desde la implementación hasta las dudas del día a día, cuentas con atención directa de quienes desarrollamos DP Academias.',
  },
  {
    id: 'tecnologia-al-alcance',
    label: 'Tecnología al alcance de todos',
    line1: 'TECNOLOGÍA',
    line2: 'AL ALCANCE DE TODOS',
    bullets: 'Planes accesibles para distintas disciplinas, página web incluida y apoyo especial para quienes están comenzando.',
    specialCta: {
      label: 'Conoce nuestro compromiso',
      href: '#compromiso',
    },
  },
];

const PULSE_ITEMS = [
  {
    id: 'alumnos',
    tab: '+800 alumnos',
    stat: '+800',
    title: 'Alumnos activos',
    line: 'Reservando clases, pagando y viendo su ficha directo desde el celular.',
  },
  {
    id: 'academias',
    tab: '10+ academias',
    stat: '10+',
    title: 'Academias y sedes en Chile',
    line: 'Cada una con su propia web, su marca y sus datos completamente aislados.',
  },
  {
    id: 'disciplinas',
    tab: 'Disciplinas',
    stat: '5+',
    title: 'Disciplinas distintas',
    line: 'Jiu-Jitsu · Boxeo · MMA · Judo · Kickboxing · adaptable a cualquier academia.',
  },
  {
    id: 'pagos',
    tab: 'Mercado Pago',
    mp: true as const,
    title: 'Cobros y pagos automáticos',
    line: 'Mercado Pago directo a tu cuenta, suscripciones, becas y control de inactivos.',
  },
  {
    id: 'app-movil',
    tab: 'App móvil',
    stat: 'APP',
    title: 'Disponible en Play Store',
    line: 'Aplicación móvil de DP Academias disponible en Google Play y próximamente en App Store.',
  },
] as const;

const TICKER_WORDS = [
  'App en Play Store',
  'Próximamente App Store',
  'Jiu-Jitsu',
  'Boxeo',
  'MMA',
  'Judo',
  'Kickboxing',
  'Pilates',
  'Yoga',
  'Danza',
  'Mercado Pago',
  'Asistencia QR',
  'Web propia',
] as const;

function PlatformProofSection() {
  const [active, setActive] = useState(0);
  const [dir, setDir] = useState(1);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);

  const select = useCallback((nextIdx: number) => {
    setActive((cur) => {
      setDir(nextIdx >= cur ? 1 : -1);
      return nextIdx;
    });
  }, []);

  const step = useCallback((delta: number) => {
    setDir(delta);
    setActive((cur) => (cur + delta + PULSE_ITEMS.length) % PULSE_ITEMS.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const t = window.setInterval(() => step(1), 4600);
    return () => window.clearInterval(t);
  }, [paused, step]);

  const item = PULSE_ITEMS[active];

  return (
    <div
      className="dp-pulse"
      id="somos"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        if (touchX.current !== null) {
          const delta = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(delta) > 36) step(delta < 0 ? 1 : -1);
        }
        touchX.current = null;
        setPaused(false);
      }}
    >
      <div className="dp-pulse-stage" aria-live="polite">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={item.id}
            className="dp-pulse-slide"
            custom={dir}
            initial={{ opacity: 0, y: dir * 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: dir * -14 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="dp-pulse-hero">
              {'mp' in item && item.mp ? (
                <MpLogo height={54} className="dp-pulse-mp" />
              ) : (
                <span className="dp-pulse-num">{'stat' in item ? item.stat : ''}</span>
              )}
            </div>
            <h2>{item.title}</h2>
            <p>{item.line}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="dp-pulse-bar" role="tablist" aria-label="Cifras y pagos">
        {PULSE_ITEMS.map((entry, idx) => {
          const isOn = idx === active;
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={isOn}
              className={`dp-pulse-tab${isOn ? ' is-on' : ''}`}
              onClick={() => select(idx)}
            >
              <span>{entry.tab}</span>
              <i className="dp-pulse-track">
                {isOn ? (
                  <motion.b
                    key={`${entry.id}-${paused ? 'p' : 'r'}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: paused ? 1 : 1 }}
                    transition={{ duration: paused ? 0.2 : 4.6, ease: 'linear' }}
                  />
                ) : null}
              </i>
            </button>
          );
        })}
      </div>

      <div className="dp-pulse-app-strip">
        <Smartphone size={16} />
        <span>
          <strong>App DP Academias</strong> disponible en Google Play · <em>Próximamente en App Store</em>
        </span>
      </div>

      <div className="dp-pulse-marquee" aria-hidden="true">
        <div className="dp-pulse-marquee-track">
          {[...TICKER_WORDS, ...TICKER_WORDS].map((word, idx) => (
            <span key={`${word}-${idx}`}>
              {word}
              <i>·</i>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

type Props = {
  onEnter: () => void;
  apiUrl?: string;
};

const LOOP_SLIDES: readonly HeroSlide[] = [
  HERO_SLIDES[HERO_SLIDES.length - 1],
  ...HERO_SLIDES,
  HERO_SLIDES[0],
];

const PANO_WAVE_PATH = Array.from({ length: LOOP_SLIDES.length }, (_, i) => {
  const x0 = i * 1000;
  return `${i === 0 ? 'M0,170 ' : ''}C${x0 + 333},82 ${x0 + 667},258 ${x0 + 1000},170`;
}).join(' ');

const PANO_SOFT_PATH = Array.from({ length: LOOP_SLIDES.length }, (_, i) => {
  const x0 = i * 1000;
  return `${i === 0 ? 'M0,188 ' : ''}C${x0 + 333},100 ${x0 + 667},276 ${x0 + 1000},188`;
}).join(' ');

export default function ProductLanding({ onEnter, apiUrl }: Props) {
  const slideCount = HERO_SLIDES.length;
  const [trackIdx, setTrackIdx] = useState(1);
  const [paused, setPaused] = useState(false);
  const [viewportW, setViewportW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
  const viewportRef = useRef<HTMLElement | null>(null);
  const trackX = useMotionValue(typeof window !== 'undefined' ? -window.innerWidth : -1440);
  const dragStartX = useRef(0);
  const skipNextAnimRef = useRef(true);
  const trackIdxRef = useRef(1);
  trackIdxRef.current = trackIdx;
  const realSlideIdx = ((trackIdx - 1) % slideCount + slideCount) % slideCount;
  const [projectName, setProjectName] = useState('');
  const [projectContact, setProjectContact] = useState('');
  const [projectType, setProjectType] = useState<'iniciando' | 'ong' | 'demo'>('iniciando');
  const [projectStory, setProjectStory] = useState('');
  const [projectSent, setProjectSent] = useState(false);

  const goTo = useCallback((nextRealIdx: number) => {
    const normalized = ((nextRealIdx % slideCount) + slideCount) % slideCount;
    setTrackIdx(normalized + 1);
  }, [slideCount]);

  const stepSlide = useCallback((delta: number) => {
    setTrackIdx((cur) => {
      if (delta > 0) {
        if (cur >= slideCount + 1) {
          trackX.set(-viewportW);
          return 2;
        }
        return cur + 1;
      }
      if (cur <= 0) {
        trackX.set(-slideCount * viewportW);
        return slideCount - 1;
      }
      return cur - 1;
    });
  }, [slideCount, trackX, viewportW]);

  useEffect(() => {
    document.documentElement.classList.add('dp-on-landing');
    if (!document.getElementById('dp-banner-fonts')) {
      const link = document.createElement('link');
      link.id = 'dp-banner-fonts';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=Montserrat:wght@600;700;800&display=swap';
      document.head.appendChild(link);
    }
    return () => {
      document.documentElement.classList.remove('dp-on-landing');
    };
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const syncWidth = () => {
      const w = el.clientWidth || window.innerWidth;
      skipNextAnimRef.current = true;
      setViewportW(w);
      trackX.set(-trackIdxRef.current * w);
    };
    syncWidth();
    const ro = new ResizeObserver(syncWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [trackX]);

  useEffect(() => {
    const target = -trackIdx * viewportW;
    if (skipNextAnimRef.current) {
      skipNextAnimRef.current = false;
      trackX.set(target);
      return;
    }
    const ctrl = animate(trackX, target, {
      duration: 0.62,
      ease: [0.22, 1, 0.36, 1],
      onComplete: () => {
        if (trackIdx === slideCount + 1) {
          skipNextAnimRef.current = true;
          trackX.set(-viewportW);
          setTrackIdx(1);
        } else if (trackIdx === 0) {
          skipNextAnimRef.current = true;
          trackX.set(-slideCount * viewportW);
          setTrackIdx(slideCount);
        }
      },
    });
    return () => ctrl.stop();
  }, [trackIdx, viewportW, trackX, slideCount]);

  useEffect(() => {
    if (paused) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const t = window.setInterval(() => stepSlide(1), 5400);
    return () => window.clearInterval(t);
  }, [paused, stepSlide]);

  const handlePanStart = () => {
    setPaused(true);
    let cur = trackIdxRef.current;
    if (cur === slideCount + 1) {
      skipNextAnimRef.current = true;
      cur = 1;
      trackX.set(-viewportW);
      setTrackIdx(1);
    } else if (cur === 0) {
      skipNextAnimRef.current = true;
      cur = slideCount;
      trackX.set(-slideCount * viewportW);
      setTrackIdx(slideCount);
    }
    dragStartX.current = trackX.get();
  };

  const handlePan = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const minX = -(LOOP_SLIDES.length - 1) * viewportW;
    const raw = dragStartX.current + info.offset.x;
    const clamped = Math.max(minX, Math.min(0, raw));
    trackX.set(clamped);
  };

  const handlePanEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const threshold = Math.min(90, viewportW * 0.14);
    const cur = trackIdxRef.current;
    let next = cur;
    if (info.offset.x < -threshold || info.velocity.x < -380) {
      next = Math.min(LOOP_SLIDES.length - 1, cur + 1);
    } else if (info.offset.x > threshold || info.velocity.x > 380) {
      next = Math.max(0, cur - 1);
    }
    if (next !== cur) {
      setTrackIdx(next);
    } else {
      animate(trackX, -cur * viewportW, {
        duration: 0.42,
        ease: [0.22, 1, 0.36, 1],
      });
    }
    setPaused(false);
  };

  const handleProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const typeLabel =
      projectType === 'iniciando'
        ? 'Estoy comenzando mi academia'
        : projectType === 'ong'
          ? 'Organización sin fines de lucro'
          : 'Quiero conocer la plataforma';
    const lines = [
      'Hola DP Sistemas, les escribo desde academias.dpsistemas.cl:',
      `• Motivo: ${typeLabel}`,
      projectName.trim() ? `• Nombre / Proyecto: ${projectName.trim()}` : '',
      projectContact.trim() ? `• Contacto: ${projectContact.trim()}` : '',
      projectStory.trim() ? `• Historia: ${projectStory.trim()}` : '',
    ].filter(Boolean);
    window.open(whatsappHref(lines.join('\n')), '_blank', 'noopener,noreferrer');
    setProjectSent(true);
  };

  return (
    <div className="dp-landing">
      <nav className="dp-nav dp-nav-pill">
        <a className="dp-nav-brand" href={appPath('/')}>
          <img src={BRAND.logoMark} alt="DP Sistemas y Automatizaciones" />
          <div>
            <div className="dp-brand-name">DP Sistemas</div>
            <div className="dp-brand-sub">y Automatizaciones</div>
          </div>
        </a>
        <div className="dp-nav-actions">
          <a className="dp-nav-link" href="#plataforma">Cifras</a>
          <a className="dp-nav-link" href="#planes">Planes</a>
          <a className="dp-nav-link" href="#compromiso">Compromiso</a>
          <a className="dp-nav-link" href={companyHref('/preguntas')}>Preguntas</a>
          <button className="dp-btn dp-btn-solid dp-nav-login" type="button" onClick={onEnter}>
            Ingresar
          </button>
        </div>
      </nav>

      {/* SLIDER PRINCIPAL PANORÁMICO (7 MENSAJES CENTRADOS SOBRE CINTA CONTINUA) */}
      <section
        id="inicio"
        ref={viewportRef}
        className="dp-pano-hero is-centered"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <button
          type="button"
          className="dp-mh-arrow is-prev"
          onClick={() => stepSlide(-1)}
          aria-label="Mensaje anterior"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="dp-mh-arrow is-next"
          onClick={() => stepSlide(1)}
          aria-label="Siguiente mensaje"
        >
          <ChevronRight size={20} />
        </button>

        <motion.div
          className="dp-pano-world"
          style={{ x: trackX, width: `${LOOP_SLIDES.length * 100}%` }}
          onPanStart={handlePanStart}
          onPan={handlePan}
          onPanEnd={handlePanEnd}
        >
          <div className="dp-pano-backdrop" aria-hidden="true" />

          {/* Cinta panorámica periódica sin cortes (bucle infinito real) */}
          <svg
            className="dp-pano-svg"
            viewBox={`0 0 ${LOOP_SLIDES.length * 1000} 320`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="dpPanoRibbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#008090" stopOpacity="0.86" />
                <stop offset="50%" stopColor="#1fa6b2" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#008090" stopOpacity="0.86" />
              </linearGradient>
              <linearGradient id="dpPanoPulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#5ff0f8" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.85" />
              </linearGradient>
            </defs>

            <path
              d={PANO_SOFT_PATH}
              fill="none"
              stroke="#008090"
              strokeOpacity="0.1"
              strokeWidth="36"
              strokeLinecap="round"
            />

            <path
              d={PANO_WAVE_PATH}
              fill="none"
              stroke="url(#dpPanoRibbonGrad)"
              strokeWidth="11"
              strokeLinecap="round"
            />

            <path
              className="dp-pano-pulse-line"
              d={PANO_WAVE_PATH}
              fill="none"
              stroke="url(#dpPanoPulseGrad)"
              strokeWidth="4.2"
              strokeLinecap="round"
            />

            <line
              x1="0"
              y1="274"
              x2={LOOP_SLIDES.length * 1000}
              y2="274"
              stroke="#1a1c1e"
              strokeOpacity="0.08"
              strokeWidth="2"
            />
          </svg>

          {LOOP_SLIDES.slice(0, -1).map((item, idx) => (
            <button
              key={`seam-${idx}-${item.id}`}
              type="button"
              className="dp-pano-seam-node"
              style={{ left: `${(idx + 1) * (100 / LOOP_SLIDES.length)}%` }}
              onClick={() => stepSlide(1)}
              aria-label="Siguiente mensaje"
            />
          ))}

          {LOOP_SLIDES.map((item, idx) => {
            const isActive =
              idx === trackIdx ||
              (trackIdx === slideCount + 1 && idx === 1) ||
              (trackIdx === 0 && idx === slideCount);
            return (
              <div
                key={`panel-${idx}-${item.id}`}
                className={`dp-pano-panel${isActive ? ' is-active' : ''}`}
                style={{ width: `${100 / LOOP_SLIDES.length}%` }}
              >
                <div className="dp-pano-centered">
                  <h1>
                    <span className="dp-mh-l1">{item.line1}</span>
                    <span className="dp-mh-l2">{item.line2}</span>
                  </h1>
                  <p className="dp-mh-bullets">{item.bullets}</p>
                  <div className="dp-mh-actions">
                    {item.specialCta ? (
                      <>
                        <a className="dp-btn dp-btn-solid dp-btn-lg" href={item.specialCta.href}>
                          {item.specialCta.label} <ArrowRight size={16} />
                        </a>
                        <a className="dp-btn dp-mh-btn-ghost dp-btn-lg" href="#planes">
                          Ver planes
                        </a>
                      </>
                    ) : (
                      <>
                        <a className="dp-btn dp-btn-solid dp-btn-lg" href="#planes">
                          Ver planes <ArrowRight size={16} />
                        </a>
                        <a
                          className="dp-btn dp-mh-btn-ghost dp-btn-lg"
                          href={whatsappHref()}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Solicitar demo
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </motion.div>

        <div className="dp-pano-dashes" role="tablist" aria-label="Mensajes principales">
          {HERO_SLIDES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === realSlideIdx}
              aria-label={item.label}
              className={`dp-pano-dash${idx === realSlideIdx ? ' is-on' : ''}`}
              onClick={() => goTo(idx)}
            />
          ))}
        </div>
      </section>

      <section className="dp-section dp-platform" id="plataforma">
        <div className="dp-section-wide">
          <PlatformProofSection />
        </div>
      </section>

      <FounderPlanSection onLogin={onEnter} />

      {/* SECCIÓN DE APOYO A LA COMUNIDAD + FORMULARIO COMPACTO — IDENTIDAD DP SISTEMAS */}
      <section className="dp-section dp-community" id="compromiso" aria-labelledby="dp-community-title">
        <div className="dp-community-wrap">
          <div className="dp-community-copy">
            <span className="dp-kicker">Apoyo a la comunidad</span>
            <h2 id="dp-community-title">
              Conocemos lo que es <span>emprender.</span>
            </h2>
            <p className="dp-community-lead">
              En DP Sistemas también recorrimos ese camino: sabemos lo que significa empezar un proyecto, conseguir los primeros alumnos y asumir los gastos iniciales.
            </p>
            <p className="dp-community-sublead">
              Si estás dando tus primeros pasos o formas parte de una organización sin fines de lucro, podemos darte acceso gratuito a la plataforma o evaluar juntos cómo apoyarte hasta que puedas financiarla.
            </p>
          </div>

          <form className="dp-community-form" onSubmit={handleProjectSubmit}>
            <div className="dp-cf-grid">
              <label className="dp-cf-field">
                <span>Nombre y academia u organización</span>
                <input
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => { setProjectName(e.target.value); setProjectSent(false); }}
                  placeholder="Ej. Escuela de Judo Tomé"
                />
              </label>

              <label className="dp-cf-field">
                <span>Correo o WhatsApp</span>
                <input
                  type="text"
                  required
                  value={projectContact}
                  onChange={(e) => { setProjectContact(e.target.value); setProjectSent(false); }}
                  placeholder="Ej. +56 9 1234 5678"
                />
              </label>

              <label className="dp-cf-field">
                <span>Tipo de proyecto</span>
                <select
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value as 'iniciando' | 'ong' | 'demo')}
                >
                  <option value="iniciando">Estoy comenzando mi academia</option>
                  <option value="ong">Organización sin fines de lucro</option>
                  <option value="demo">Quiero conocer el demo</option>
                </select>
              </label>
            </div>

            <label className="dp-cf-field">
              <span>Cuéntanos brevemente tu proyecto</span>
              <textarea
                rows={2}
                value={projectStory}
                onChange={(e) => { setProjectStory(e.target.value); setProjectSent(false); }}
                placeholder="Disciplina, ciudad, cuántos alumnos tienes o cómo te podemos apoyar..."
              />
            </label>

            <div className="dp-cf-footer">
              <button type="submit" className="dp-btn dp-btn-solid dp-btn-lg">
                Cuéntanos sobre tu proyecto <ArrowRight size={17} />
              </button>
              <span className="dp-cf-direct">
                o escríbenos directo a <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
              </span>
            </div>

            {projectSent ? (
              <p className="dp-cf-sent">
                Abrimos WhatsApp con tu mensaje listo para enviar.
              </p>
            ) : null}
          </form>
        </div>
      </section>

      {apiUrl ? <OpenEventsCard apiUrl={apiUrl} variant="landing" /> : null}

      <SiteFooter />
    </div>
  );
}
