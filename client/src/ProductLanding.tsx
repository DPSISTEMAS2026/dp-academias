import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { BRAND, whatsappHref, asset, appPath } from './brand';
import { MpLogo } from './MpLogo';
import { OpenEventsCard } from './EventPublic';
import FounderPlanSection from './FounderPlanSection';
import SiteFooter from './SiteFooter';
import { companyHref } from './companySite';
import { AnimatePresence, motion } from 'framer-motion';
import './ProductLanding.css';

const SLIDES = [
  {
    image: asset('landing/01-recepcion.jpg'),
    kicker: 'Recepción',
    title: 'El control, desde el escritorio de la academia.',
    text: 'Alumnos, pagos y asistencia en el mismo lugar donde entra la clase.',
  },
  {
    image: asset('landing/02-material.jpg'),
    kicker: 'Material',
    title: 'El material de la clase, en el teléfono.',
    text: 'Publicas una vez. El alumno lo encuentra ordenado, cuando lo necesita.',
  },
  {
    image: asset('landing/03-sala.jpg'),
    kicker: 'Sala',
    title: 'La misma información, en la palma de la mano.',
    text: 'Horarios, cupos y fichas para quien da la clase y quien administra.',
  },
  {
    image: asset('landing/04-alumno.jpg'),
    kicker: 'Alumno',
    title: 'Reservar, pagar y entrar, desde el teléfono.',
    text: 'Entra a la página de la academia. Sin preguntar en recepción ni mandar el comprobante a mano.',
  },
  {
    image: asset('landing/05-acceso.jpg'),
    kicker: 'Asistencia',
    title: 'Entrada sin lista de papel.',
    text: 'El alumno escanea un QR. El sistema registra la asistencia.',
  },
];

const STORIES = [
  {
    kicker: 'Quiénes somos',
    title: 'Somos DP Sistemas.',
    text: 'Nacemos para quitar peso a lo que los grandes software no amoldan a una academia. Herramientas digitales a un precio accesible.',
    logo: true as const,
  },
  {
    kicker: 'Panel',
    title: 'El panel de administración de tu academia.',
    text: 'Alumnos, cobros y horarios en un solo lugar. Quien da la clase y quien administra ven lo mismo.',
    mockup: asset('landing/mockups/alumnos.png') + '?v=2',
  },
  {
    kicker: 'Alumno',
    title: 'El alumno entra desde el celular.',
    text: 'Reserva, paga y ve su ficha en la página de la academia. Sin preguntar en recepción.',
    mockup: asset('landing/mockups/sitio-web.png') + '?v=2',
  },
  {
    kicker: 'Página web',
    title: 'La página web de tu academia, con tu identidad.',
    text: 'Horarios, novedades y lo que necesites mostrar. Lo editas en el panel y se publica.',
    mockup: asset('landing/mockups/sitio-web.png') + '?v=2',
  },
  {
    kicker: 'Horarios',
    title: 'Cambias clases y cupos: el horario queda listo.',
    text: 'La grilla alimenta el panel, la página y una historia para Instagram.',
    mockup: asset('landing/mockups/horarios.png') + '?v=2',
  },
  {
    kicker: 'Alumnos',
    title: 'La ficha de cada persona, en un directorio.',
    text: 'Datos, pagos y apoderados. Se acaba perseguir información por WhatsApp.',
    mockup: asset('landing/mockups/alumnos.png') + '?v=2',
  },
  {
    kicker: 'Asistencia',
    title: 'Tus alumnos escanean un QR al asistir.',
    text: 'El sistema registra la asistencia. Sin lista de papel en la puerta.',
    mockup: asset('landing/mockups/alumnos.png') + '?v=2',
  },
  {
    kicker: 'Finanzas',
    title: 'El sistema detecta la transferencia.',
    text: 'Si pagan en efectivo u otra vía, lo anotas en un botón: desde el celular o cualquier lugar.',
    mp: true,
    mockup: asset('landing/mockups/pagos.png') + '?v=2',
  },
  {
    kicker: 'Biblioteca',
    title: 'El material de la clase, ordenado.',
    text: 'El profesor publica una vez. El alumno lo encuentra. No se pierde en el grupo.',
    mockup: asset('landing/mockups/sitio-web.png') + '?v=2',
  },
  {
    kicker: 'Progreso',
    title: 'El nivel de cada alumno, en su ficha.',
    text: 'Queda registrado cuándo avanzó. No vive en un cuaderno ni en la memoria de alguien.',
    mockup: asset('landing/mockups/grados.png') + '?v=2',
  },
  {
    kicker: 'Eventos',
    title: 'Inscripción a un evento, sin formulario aparte.',
    text: 'Alumnos e invitados se anotan y pagan acá. Seminario, torneo o workshop.',
    mp: true,
    mockup: asset('landing/mockups/eventos.png') + '?v=2',
  },
  {
    kicker: 'Comunicaciones',
    title: 'Un aviso a la página y al correo.',
    text: 'Escribes una vez y llega a todos. No un mensaje al grupo que no le llega a la mitad.',
    mockup: asset('landing/mockups/comunicaciones.png') + '?v=2',
  },
];

function StoryDeck() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const [inView, setInView] = useState(false);
  const [dir, setDir] = useState(1);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const startX = useRef<number | null>(null);
  const story = STORIES[i];
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fade = {
    duration: reduceMotion ? 0.01 : 0.42,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  const step = useCallback((nextDir: number) => {
    setDir(nextDir);
    setI((cur) => (cur + nextDir + STORIES.length) % STORIES.length);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || hold) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const timer = window.setInterval(() => step(1), 6500);
    return () => window.clearInterval(timer);
  }, [inView, hold, step]);

  const isAbout = 'logo' in story && story.logo;

  return (
    <div
      ref={rootRef}
      className={`dp-story${isAbout ? ' is-about' : ''}`}
      id="somos"
      aria-roledescription="carrusel"
      aria-label="Plataforma"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onTouchStart={(e) => { startX.current = e.touches[0].clientX; setHold(true); }}
      onTouchEnd={(e) => {
        if (startX.current !== null) {
          const delta = e.changedTouches[0].clientX - startX.current;
          if (Math.abs(delta) > 40) step(delta < 0 ? 1 : -1);
        }
        startX.current = null;
        setHold(false);
      }}
    >
      <div className="dp-story-copy">
        <article className="dp-fit-inner" aria-live="polite">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={story.kicker}
              className="dp-story-swap"
              custom={dir}
              initial={{ opacity: 0, x: dir * 22 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -18 }}
              transition={fade}
            >
              <div className="dp-story-text">
                <div className="dp-kicker">{story.kicker}</div>
                <h2>{story.title}</h2>
                <p>{story.text}</p>
              </div>
              <div className={`dp-story-mock${'logo' in story && story.logo ? ' is-logo' : ''}`} aria-hidden="true">
                <img src={'logo' in story && story.logo ? BRAND.logoLight : story.mockup} alt="" />
              </div>
              <div className="dp-story-cta">
                {'mp' in story && story.mp ? <MpLogo height={36} /> : null}
                <a
                  className="dp-btn dp-btn-solid"
                  href={whatsappHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Escríbenos <ArrowRight size={16} />
                </a>
              </div>
            </motion.div>
          </AnimatePresence>
        </article>
        <div className="dp-deck-nav">
          <button type="button" className="dp-deck-arrow" aria-label="Anterior" onClick={() => step(-1)}>
            <ChevronLeft size={18} />
          </button>
          <span className="dp-deck-name">{story.kicker}</span>
          <button type="button" className="dp-deck-arrow" aria-label="Siguiente" onClick={() => step(1)}>
            <ChevronRight size={18} />
          </button>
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
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const go = useCallback((direction: number) => {
    setIndex((current) => (current + direction + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('dp-on-landing');
    return () => document.documentElement.classList.remove('dp-on-landing');
  }, []);

  useEffect(() => {
    if (paused) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const timer = window.setInterval(() => go(1), 7000);
    return () => window.clearInterval(timer);
  }, [paused, go]);

  const onTouchStart = (event: TouchEvent) => {
    touchStartX.current = event.touches[0].clientX;
  };

  const onTouchEnd = (event: TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 48) go(delta < 0 ? 1 : -1);
    touchStartX.current = null;
  };

  const slide = SLIDES[index];

  return (
    <div className="dp-landing">
      <nav className="dp-nav">
        <a className="dp-nav-brand" href={appPath('/')}>
          <img src={BRAND.logoMark} alt="DP Sistemas y Automatizaciones" />
          <div>
            <div className="dp-brand-name">DP Sistemas</div>
            <div className="dp-brand-sub">y Automatizaciones</div>
          </div>
        </a>
        <div className="dp-nav-actions">
          <a className="dp-nav-link" href="#somos">Quiénes somos</a>
          <a className="dp-nav-link" href="#plataforma">Qué es</a>
          <a className="dp-nav-link" href="#planes">Planes</a>
          <a className="dp-nav-link" href={companyHref('/preguntas')}>Preguntas</a>
          <a className="dp-nav-link" href="#acceso">Solicitar demo</a>
          <button className="dp-btn dp-btn-solid dp-nav-login" type="button" onClick={onEnter}>
            Ingresar
          </button>
        </div>
      </nav>

      <section
        className="dp-slider"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        aria-roledescription="carrusel"
        aria-label="Módulos de la plataforma"
      >
        {SLIDES.map((item, i) => (
          <div
            key={item.image}
            className={`dp-slide${i === index ? ' is-active' : ''}`}
            style={{ backgroundImage: `url(${item.image})` }}
            aria-hidden={i !== index}
          />
        ))}
        <div className="dp-slide-shade" />
        <div className="dp-slide-copy" aria-live="polite">
          <div className="dp-kicker">{slide.kicker}</div>
          <h1>{slide.title}</h1>
          <p>{slide.text}</p>
        </div>
        <div className="dp-slider-ui">
          <div className="dp-slide-count">
            <span>{String(index + 1).padStart(2, '0')}</span>
            <i />
            <span>{String(SLIDES.length).padStart(2, '0')}</span>
          </div>
          <div className="dp-slider-controls">
            <button className="dp-slider-btn" type="button" aria-label="Situación anterior" onClick={() => go(-1)}>
              <ChevronLeft size={18} />
            </button>
            <div className="dp-dots">
              {SLIDES.map((item, i) => (
                <button
                  key={item.kicker}
                  className={`dp-dot${i === index ? ' is-active' : ''}`}
                  type="button"
                  aria-label={item.kicker}
                  aria-current={i === index}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
            <button className="dp-slider-btn" type="button" aria-label="Situación siguiente" onClick={() => go(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <section className="dp-section dp-platform" id="plataforma">
        <div className="dp-section-wide">
          <StoryDeck />
        </div>
      </section>

      <FounderPlanSection onLogin={onEnter} />

      {apiUrl ? <OpenEventsCard apiUrl={apiUrl} variant="landing" /> : null}

      <section className="dp-section dp-access-wrap" id="acceso">
        <div className="dp-access">
          <div className="dp-access-status">Sistema privado · 24 h</div>
          <h2>Hablemos de tu academia.</h2>
          <p className="dp-lead">
            Después de una reunión habilitamos el demo 24 horas a un correo. Esta demo es artes marciales; si haces pilates, yoga u otra disciplina, te ayudamos de la misma manera.
          </p>
          <div className="dp-access-actions">
            <a className="dp-btn dp-btn-solid dp-btn-lg" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
              Escribir a DP Sistemas <ArrowRight size={18} />
            </a>
            <button className="dp-btn dp-btn-line" type="button" onClick={onEnter}>
              Ingresar con mi correo
            </button>
          </div>
          <p className="dp-access-note">{BRAND.email}</p>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
