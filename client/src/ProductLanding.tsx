import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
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
] as const;

const TICKER_WORDS = [
  'Jiu-Jitsu',
  'Boxeo',
  'MMA',
  'Judo',
  'Kickboxing',
  'Pilates',
  'Yoga',
  'Danza',
  'Mercado Pago',
  'Pagos automáticos',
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

export default function ProductLanding({ onEnter, apiUrl }: Props) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewportW, setViewportW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
  const viewportRef = useRef<HTMLElement | null>(null);
  const trackX = useMotionValue(0);
  const dragStartX = useRef(0);
  const [projectName, setProjectName] = useState('');
  const [projectContact, setProjectContact] = useState('');
  const [projectType, setProjectType] = useState<'iniciando' | 'ong' | 'demo'>('iniciando');
  const [projectStory, setProjectStory] = useState('');
  const [projectSent, setProjectSent] = useState(false);

  const goTo = useCallback((nextIdx: number) => {
    setSlideIdx(((nextIdx % HERO_SLIDES.length) + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  const stepSlide = useCallback((delta: number) => {
    setSlideIdx((cur) => (cur + delta + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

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
      setViewportW(w);
    };
    syncWidth();
    const ro = new ResizeObserver(syncWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const target = -slideIdx * viewportW;
    const ctrl = animate(trackX, target, {
      type: 'spring',
      stiffness: 185,
      damping: 28,
      mass: 0.92,
    });
    return () => ctrl.stop();
  }, [slideIdx, viewportW, trackX]);

  useEffect(() => {
    if (paused) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const t = window.setInterval(() => stepSlide(1), 5400);
    return () => window.clearInterval(t);
  }, [paused, stepSlide]);

  const handlePanStart = () => {
    setPaused(true);
    dragStartX.current = trackX.get();
  };

  const handlePan = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const minX = -(HERO_SLIDES.length - 1) * viewportW;
    const raw = dragStartX.current + info.offset.x;
    // Soft rubberband resistance at very first/last edge
    const clamped =
      raw > 0 ? raw * 0.25 : raw < minX ? minX + (raw - minX) * 0.25 : raw;
    trackX.set(clamped);
  };

  const handlePanEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const threshold = Math.min(90, viewportW * 0.14);
    let next = slideIdx;
    if (info.offset.x < -threshold || info.velocity.x < -380) {
      next = Math.min(HERO_SLIDES.length - 1, slideIdx + 1);
    } else if (info.offset.x > threshold || info.velocity.x > 380) {
      next = Math.max(0, slideIdx - 1);
    }
    setSlideIdx(next);
    // Ensure spring snaps back even if slideIdx didn't change
    animate(trackX, -next * viewportW, {
      type: 'spring',
      stiffness: 210,
      damping: 29,
      mass: 0.9,
    });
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
          style={{ x: trackX, width: `${HERO_SLIDES.length * 100}%` }}
          onPanStart={handlePanStart}
          onPan={handlePan}
          onPanEnd={handlePanEnd}
        >
          <div className="dp-pano-backdrop" aria-hidden="true" />

          {/* Cinta panorámica continua cruzando los 7 tramos sin cortes */}
          <svg
            className="dp-pano-svg"
            viewBox="0 0 7000 320"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="dpPanoRibbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#008090" stopOpacity="0.88" />
                <stop offset="18%" stopColor="#26b8c4" stopOpacity="0.7" />
                <stop offset="36%" stopColor="#f5a623" stopOpacity="0.58" />
                <stop offset="54%" stopColor="#008090" stopOpacity="0.86" />
                <stop offset="72%" stopColor="#1ea896" stopOpacity="0.76" />
                <stop offset="88%" stopColor="#26b8c4" stopOpacity="0.74" />
                <stop offset="100%" stopColor="#f5a623" stopOpacity="0.62" />
              </linearGradient>
              <linearGradient id="dpPanoPulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#5ff0f8" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.85" />
              </linearGradient>
            </defs>

            <path
              d="M0,210 C320,95 680,275 1000,175 C1320,75 1680,265 2000,168 C2320,72 2680,270 3000,172 C3320,76 3680,262 4000,170 C4320,80 4680,260 5000,168 C5320,76 5680,258 6000,166 C6320,78 6680,248 7000,162"
              fill="none"
              stroke="#008090"
              strokeOpacity="0.1"
              strokeWidth="36"
              strokeLinecap="round"
            />

            <path
              d="M0,192 C320,78 680,256 1000,158 C1320,60 1680,248 2000,152 C2320,56 2680,252 3000,156 C3320,60 3680,244 4000,154 C4320,66 4680,242 5000,152 C5320,62 5680,240 6000,150 C6320,64 6680,232 7000,146"
              fill="none"
              stroke="url(#dpPanoRibbonGrad)"
              strokeWidth="11"
              strokeLinecap="round"
            />

            <path
              className="dp-pano-pulse-line"
              d="M0,192 C320,78 680,256 1000,158 C1320,60 1680,248 2000,152 C2320,56 2680,252 3000,156 C3320,60 3680,244 4000,154 C4320,66 4680,242 5000,152 C5320,62 5680,240 6000,150 C6320,64 6680,232 7000,146"
              fill="none"
              stroke="url(#dpPanoPulseGrad)"
              strokeWidth="4.2"
              strokeLinecap="round"
            />

            <line
              x1="0"
              y1="274"
              x2="7000"
              y2="274"
              stroke="#1a1c1e"
              strokeOpacity="0.08"
              strokeWidth="2"
            />
          </svg>

          {HERO_SLIDES.slice(0, -1).map((item, idx) => (
            <button
              key={`seam-${item.id}`}
              type="button"
              className="dp-pano-seam-node"
              style={{ left: `${(idx + 1) * (100 / HERO_SLIDES.length)}%` }}
              onClick={() => goTo(idx + 1)}
              aria-label={`Continuar a ${HERO_SLIDES[idx + 1].label}`}
            />
          ))}

          {HERO_SLIDES.map((item, idx) => {
            const isActive = idx === slideIdx;
            return (
              <div
                key={item.id}
                className={`dp-pano-panel is-slide-${idx + 1}${isActive ? ' is-active' : ''}`}
                style={{ width: `${100 / HERO_SLIDES.length}%` }}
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
              aria-selected={idx === slideIdx}
              aria-label={item.label}
              className={`dp-pano-dash${idx === slideIdx ? ' is-on' : ''}`}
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

      {/* SECCIÓN DE APOYO A LA COMUNIDAD + FORMULARIO DE CONTACTO — IDENTIDAD DP SISTEMAS */}
      <section className="dp-section dp-community" id="compromiso" aria-labelledby="dp-community-title">
        <div className="dp-community-split">
          <div className="dp-community-copy">
            <span className="dp-kicker">Apoyo a la comunidad</span>
            <h2 id="dp-community-title">
              También estamos <span>emprendiendo.</span>
            </h2>
            <p className="dp-community-lead">
              En DP Sistemas sabemos lo que significa empezar un proyecto, conseguir los primeros alumnos y asumir los gastos iniciales. Nosotros también estamos recorriendo ese camino.
            </p>
            <p className="dp-community-sublead">
              Si estás comenzando tu academia o formas parte de una organización sin fines de lucro, podemos darte acceso gratuito a la plataforma o evaluar juntos la mejor forma de apoyarte hasta que puedas financiarla.
            </p>
            <p className="dp-community-mail">
              También puedes escribirnos directo a <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
            </p>
          </div>

          <form className="dp-community-form" onSubmit={handleProjectSubmit}>
            <div className="dp-cf-row">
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
            </div>

            <div className="dp-cf-field">
              <span>¿En qué etapa estás?</span>
              <div className="dp-cf-types" role="radiogroup" aria-label="Tipo de proyecto">
                <button
                  type="button"
                  role="radio"
                  aria-checked={projectType === 'iniciando'}
                  className={`dp-cf-type${projectType === 'iniciando' ? ' is-on' : ''}`}
                  onClick={() => setProjectType('iniciando')}
                >
                  Estoy comenzando
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={projectType === 'ong'}
                  className={`dp-cf-type${projectType === 'ong' ? ' is-on' : ''}`}
                  onClick={() => setProjectType('ong')}
                >
                  Sin fines de lucro
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={projectType === 'demo'}
                  className={`dp-cf-type${projectType === 'demo' ? ' is-on' : ''}`}
                  onClick={() => setProjectType('demo')}
                >
                  Quiero un demo
                </button>
              </div>
            </div>

            <label className="dp-cf-field">
              <span>Cuéntanos brevemente tu historia</span>
              <textarea
                rows={3}
                value={projectStory}
                onChange={(e) => { setProjectStory(e.target.value); setProjectSent(false); }}
                placeholder="Disciplina, ciudad, cuántos alumnos tienes o cómo te podemos ayudar..."
              />
            </label>

            <div className="dp-cf-actions">
              <button type="submit" className="dp-btn dp-btn-solid dp-btn-lg">
                Cuéntanos sobre tu proyecto <ArrowRight size={17} />
              </button>
              {projectSent ? (
                <p className="dp-cf-sent">
                  Abrimos WhatsApp con tu mensaje listo para enviar.
                </p>
              ) : null}
            </div>
          </form>
        </div>
      </section>

      {apiUrl ? <OpenEventsCard apiUrl={apiUrl} variant="landing" /> : null}

      <SiteFooter />
    </div>
  );
}
