export type SiteSectionDef = {
  id: string;
  label: string;
  hint?: string;
};

export type SitePlanDef = {
  key: string;
  label: string;
  defaultFee: number;
  feeGroup?: 'adults' | 'kids';
  unit?: string;
  tag?: string;
};

export type SitePhotoSlotDef = {
  key: string;
  section: string;
  label: string;
  hint: string;
  defaultUrl: string;
  ratio: 'wide' | 'square' | 'portrait';
};

export type SiteTextFieldDef = {
  key: string;
  target?: 'root' | 'texts';
  group: string;
  label: string;
  defaultValue: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  fullWidth?: boolean;
};

export type AcademySiteManifest = {
  slug: string;
  title: string;
  lead: string;
  sections: SiteSectionDef[];
  plans?: SitePlanDef[];
  defaultHiddenPlans?: string[];
  photoSlots: SitePhotoSlotDef[];
  textFields: SiteTextFieldDef[];
  modules: {
    slides?: boolean;
    heroVideos?: { label: string; kind: 'reels' | 'youtube'; hint: string };
    news?: { label: string; defaultTag: string };
    gallery?: { label: string; supportsInstagram?: boolean };
    products?: { label: string; hint: string; placeholderName: string };
  };
};

export const ACADEMY_SITE_MANIFESTS: Record<string, AcademySiteManifest> = {
  kodomosensei: {
    slug: 'kodomosensei',
    title: 'Sitio Web · Kodomo Sensei',
    lead: 'Activa u oculta secciones, actualiza fotos del dojo y edita textos, horarios de verano y contacto en vivo.',
    sections: [
      { id: 'verano', label: 'Escuela de Verano (Tomé Tatami)', hint: 'Bloques Grupo A y B con cupos en vivo.' },
      { id: 'sensei', label: 'El Sensei (Miguel Espejo)', hint: 'Cita de Jigoro Kano, credenciales y collage.' },
      { id: 'galeria', label: 'Galería Mosaico Bento', hint: 'Se alimenta de Instagram o Galería manual.' },
      { id: 'dojo', label: 'Dojo Gorilla Fitness y Prensa', hint: 'Dirección, mapa y recorte de prensa.' },
      { id: 'cierre', label: 'Bloque de Cierre e Inscripción', hint: 'Llamado final antes del pie de página.' },
    ],
    photoSlots: [
      {
        key: 'hero_dojo',
        section: 'Portada 3D',
        label: 'Fondo del Dojo Japonés',
        hint: 'Imagen panorámica de fondo detrás del medallón y las puertas Shoji.',
        defaultUrl: '/academies/kodomosensei/dojo-hero.jpg',
        ratio: 'wide',
      },
      {
        key: 'logo',
        section: 'Portada 3D',
        label: 'Escudo / Medallón oficial',
        hint: 'Se muestra en el medallón central, menú y sello del Sensei.',
        defaultUrl: '/academies/kodomosensei/logo.jpg',
        ratio: 'square',
      },
      {
        key: 'group_a',
        section: 'Tomé Tatami',
        label: 'Foto Grupo A · Iniciación (5–8 años)',
        hint: 'Panel fotográfico del primer bloque de edad.',
        defaultUrl: '/academies/kodomosensei/fotos/06-semillero-seiza.jpg',
        ratio: 'wide',
      },
      {
        key: 'group_b',
        section: 'Tomé Tatami',
        label: 'Foto Grupo B · Desarrollo (9–11 años)',
        hint: 'Panel fotográfico del segundo bloque de edad.',
        defaultUrl: '/academies/kodomosensei/fotos/05-grupo-dojo.jpg',
        ratio: 'wide',
      },
      {
        key: 'sensei_main',
        section: 'El Sensei',
        label: 'Foto principal del Sensei',
        hint: 'Fotografía grande del collage en la sección Dirección Técnica.',
        defaultUrl: '/academies/kodomosensei/fotos/08-kazoku-medallistas.webp',
        ratio: 'portrait',
      },
      {
        key: 'sensei_inset',
        section: 'El Sensei',
        label: 'Foto secundaria del Sensei',
        hint: 'Recuadro superpuesto en el collage editorial.',
        defaultUrl: '/academies/kodomosensei/fotos/04-sensei-medallistas.jpg',
        ratio: 'square',
      },
      {
        key: 'press_clip',
        section: 'Dojo y Prensa',
        label: 'Recorte de prensa local',
        hint: 'Imagen de la nota destacada junto al mapa del dojo.',
        defaultUrl: '/academies/kodomosensei/fotos/13-prensa-soytome.jpg',
        ratio: 'portrait',
      },
    ],
    textFields: [
      {
        key: 'heroTagline',
        target: 'texts',
        group: 'Portada y Programa',
        label: 'Bajada bajo el título principal',
        defaultValue: 'Judo Formativo · Kazoku Ryu · Tomé',
        fullWidth: true,
      },
      {
        key: 'summerKicker',
        target: 'texts',
        group: 'Portada y Programa',
        label: 'Etiqueta superior del programa',
        defaultValue: 'Escuela de Verano',
      },
      {
        key: 'summerDays',
        target: 'texts',
        group: 'Portada y Programa',
        label: 'Días y edades (barra superior)',
        defaultValue: 'Martes y Jueves · 5 a 11 años',
      },
      {
        key: 'summerDesc',
        target: 'texts',
        group: 'Portada y Programa',
        label: 'Descripción del programa',
        defaultValue:
          'Dos bloques por edad en Dojo Gorilla Fitness Tomé. Disciplina sin golpes, caídas seguras y progresión oficial bajo reglamento FEJUCHILE.',
        multiline: true,
        rows: 3,
        fullWidth: true,
      },
      {
        key: 'founderQuote',
        target: 'root',
        group: 'El Sensei',
        label: 'Cita destacada (Jigoro Kano)',
        defaultValue: 'Lo importante no es ser mejor que otros, sino ser mejor que ayer.',
        fullWidth: true,
      },
      {
        key: 'senseiName',
        target: 'texts',
        group: 'El Sensei',
        label: 'Nombre del Sensei',
        defaultValue: 'Sensei Miguel Espejo Flores',
        fullWidth: true,
      },
      {
        key: 'founderBio1',
        target: 'root',
        group: 'El Sensei',
        label: 'Reseña del Sensei',
        defaultValue:
          'Formación internacional, experiencia pedagógica con niños y trayectoria real en selecciones competitivas. Un guía cercano dentro y fuera del tatami.',
        multiline: true,
        rows: 3,
        fullWidth: true,
      },
      {
        key: 'whatsapp',
        target: 'root',
        group: 'Contacto, Dojo y Redes',
        label: 'WhatsApp de consultas',
        defaultValue: '+56 9 3423 2823',
      },
      {
        key: 'email',
        target: 'texts',
        group: 'Contacto, Dojo y Redes',
        label: 'Correo de contacto',
        defaultValue: 'espejobiobio@gmail.com',
      },
      {
        key: 'address',
        target: 'root',
        group: 'Contacto, Dojo y Redes',
        label: 'Dirección del Dojo',
        defaultValue: 'Vicuña Mackenna #1189, Tomé',
        fullWidth: true,
      },
      {
        key: 'instagram',
        target: 'root',
        group: 'Contacto, Dojo y Redes',
        label: 'Instagram Kodomo Sensei',
        defaultValue: 'https://www.instagram.com/Kodomo__Sensei_/',
      },
      {
        key: 'igKazoku',
        target: 'texts',
        group: 'Contacto, Dojo y Redes',
        label: 'Instagram Kazoku Ryu',
        defaultValue: 'https://www.instagram.com/kazoku_ryu/',
      },
      {
        key: 'pressUrl',
        target: 'texts',
        group: 'Contacto, Dojo y Redes',
        label: 'Enlace nota de prensa',
        defaultValue: 'https://www.instagram.com/soytome/p/Dg7Z0qXEg9D/',
        fullWidth: true,
      },
      {
        key: 'ctaTitle',
        target: 'texts',
        group: 'Cierre',
        label: 'Titular de cierre',
        defaultValue: 'Asegura un lugar en el tatami este verano',
        fullWidth: true,
      },
    ],
    modules: {
      gallery: { label: 'Galería', supportsInstagram: true },
    },
  },

  boxingclubnavarrete: {
    slug: 'boxingclubnavarrete',
    title: 'Sitio Web · Boxing Club Navarrete',
    lead: 'Controla qué secciones se muestran, actualiza fotos del ring, textos, noticias/veladas y galería del club.',
    sections: [
      { id: 'horarios', label: 'Round 01 · Horarios y Mensualidad', hint: 'Lee horarios en vivo desde Horarios y tarifa desde Ajustes.' },
      { id: 'galeria', label: 'Round 02 · Galería del Club', hint: 'Conectada a Instagram o Galería manual.' },
      { id: 'novedades', label: 'Round 03 · Noticias y Veladas', hint: 'Muestra noticias publicadas y eventos abiertos.' },
      { id: 'app', label: 'Portal de Alumnos (App móvil)', hint: 'Bloque con mockup del celular.' },
      { id: 'ubicacion', label: 'Ubicación y Contacto', hint: 'Dirección en Arica, horarios y correo.' },
    ],
    plans: [
      { key: 'Ilimitado', label: 'Plan Mensual Único', defaultFee: 15000, feeGroup: 'adults', unit: '/ mes' },
    ],
    photoSlots: [
      {
        key: 'hero_ring',
        section: 'Portada 3D',
        label: 'Fondo del Ring Principal',
        hint: 'Fotografía principal detrás del escudo 3D de Boxing Club Navarrete.',
        defaultUrl: '/academies/boxingclubnavarrete/ring-hero.jpg',
        ratio: 'wide',
      },
      {
        key: 'logo_main',
        section: 'Portada 3D',
        label: 'Escudo central del club',
        hint: 'Imagen principal flotante en el centro del ring.',
        defaultUrl: '/academies/boxingclubnavarrete/Logos/Navarrete.png',
        ratio: 'square',
      },
      {
        key: 'app_mockup',
        section: 'Portal de Alumnos',
        label: 'Mockup de App móvil',
        hint: 'Captura o montaje del portal en celular.',
        defaultUrl: '/academies/boxingclubnavarrete/app-navarrete-mockup.png',
        ratio: 'portrait',
      },
    ],
    textFields: [
      {
        key: 'heroSubtitle',
        target: 'root',
        group: 'Portada y Plan',
        label: 'Frase bajo el escudo en portada',
        defaultValue: 'Creando Guerreros · Boxeo en Arica',
        fullWidth: true,
      },
      {
        key: 'planTitle',
        target: 'texts',
        group: 'Portada y Plan',
        label: 'Título de la tarjeta de mensualidad',
        defaultValue: 'Plan Mensual Único',
      },
      {
        key: 'scheduleSummary',
        target: 'texts',
        group: 'Portada y Plan',
        label: 'Resumen de horarios',
        defaultValue: 'Martes, Jueves y Sábado · 20:00 a 22:30 hrs',
      },
      {
        key: 'planLevel',
        target: 'texts',
        group: 'Portada y Plan',
        label: 'Subtítulo / niveles incluidos',
        defaultValue: 'Boxeo · Todos los niveles',
        fullWidth: true,
      },
      {
        key: 'address',
        target: 'root',
        group: 'Ubicación y Contacto',
        label: 'Dirección del club',
        defaultValue: 'Francisco Bilbao 1557, esquina Chapiquiña, Arica',
        fullWidth: true,
      },
      {
        key: 'email',
        target: 'texts',
        group: 'Ubicación y Contacto',
        label: 'Correo de contacto',
        defaultValue: 'navarreteaguileramatias@gmail.com',
      },
      {
        key: 'whatsapp',
        target: 'root',
        group: 'Ubicación y Contacto',
        label: 'WhatsApp (opcional)',
        defaultValue: '',
        placeholder: '+56 9 1234 5678',
      },
      {
        key: 'instagram',
        target: 'root',
        group: 'Ubicación y Contacto',
        label: 'Instagram oficial',
        defaultValue: 'https://www.instagram.com/team._navarrete/',
        fullWidth: true,
      },
    ],
    modules: {
      news: { label: 'Noticias', defaultTag: 'Noticias del Club' },
      gallery: { label: 'Galería', supportsInstagram: true },
    },
  },

  ranasjiujitsu: {
    slug: 'ranasjiujitsu',
    title: 'Sitio Web · Ranas Jiu-Jitsu',
    lead: 'Personaliza qué secciones se ven, textos de portada y contacto, reels del hero, Diario Deportivo y galería.',
    sections: [
      { id: 'noticias', label: 'Diario Deportivo (Noticias)', hint: 'Slider de prensa y logros del equipo.' },
      { id: 'galeria', label: 'Galería de Acción', hint: 'Conectada a Instagram o Galería manual.' },
      { id: 'contacto', label: 'App Oficial (Ranapp)', hint: 'Bloque de descarga y acceso al portal.' },
    ],
    photoSlots: [],
    textFields: [
      {
        key: 'heroLocation',
        target: 'texts',
        group: 'Portada',
        label: 'Cintillo superior de ubicación',
        defaultValue: 'Concepción • Chile • Orompello 1421',
        fullWidth: true,
      },
      {
        key: 'heroSubtitle',
        target: 'root',
        group: 'Portada',
        label: 'Descripción principal bajo el titular',
        defaultValue:
          'Domina el arte suave bajo el linaje de Manuel Plaza. Excelencia técnica y el máximo rendimiento deportivo en el corazón de Concepción.',
        multiline: true,
        rows: 3,
        fullWidth: true,
      },
      {
        key: 'appDesc',
        target: 'texts',
        group: 'Ranapp y Pie de página',
        label: 'Descripción sección Ranapp',
        defaultValue:
          'Horarios, pagos de mensualidad, grados y biblioteca privada de técnicas desde la app oficial de Ranas Jiu-Jitsu.',
        multiline: true,
        rows: 2,
        fullWidth: true,
      },
      {
        key: 'footerDesc',
        target: 'texts',
        group: 'Ranapp y Pie de página',
        label: 'Descripción pie de página',
        defaultValue:
          'El epicentro del Jiu Jitsu de alto nivel en Concepción. Orompello 1421. Maestría técnica y comunidad.',
        multiline: true,
        rows: 2,
        fullWidth: true,
      },
      {
        key: 'whatsapp',
        target: 'root',
        group: 'Contacto y Redes',
        label: 'WhatsApp oficial',
        defaultValue: '+56 9 3960 1560',
      },
      {
        key: 'email',
        target: 'texts',
        group: 'Contacto y Redes',
        label: 'Correo oficial',
        defaultValue: 'manuelplazaarenas@gmail.com',
      },
      {
        key: 'address',
        target: 'root',
        group: 'Contacto y Redes',
        label: 'Dirección del dojo',
        defaultValue: 'Orompello 1421, Concepción',
      },
      {
        key: 'instagram',
        target: 'root',
        group: 'Contacto y Redes',
        label: 'Instagram oficial',
        defaultValue: 'https://www.instagram.com/ranasjiujitsu/',
      },
    ],
    modules: {
      heroVideos: {
        label: 'Reels',
        kind: 'reels',
        hint: 'Videos verticales MP4 (Cloudflare R2 o enlace público) que giran en el slider 3D de portada.',
      },
      news: { label: 'Noticias', defaultTag: 'Prensa & Logros' },
      gallery: { label: 'Galería', supportsInstagram: true },
    },
  },

  northsidefightclub: {
    slug: 'northsidefightclub',
    title: 'Sitio Web · Northside Fight Club',
    lead: 'Controla qué secciones y tarifas se muestran, reemplaza fotos editoriales, gestiona el slider, videos, noticias, galería e indumentaria.',
    sections: [
      { id: 'identidad', label: 'Identidad del Club', hint: 'Lema, escudo y descripción de La Academia.' },
      { id: 'galeria', label: 'Galería y Combates', hint: 'Mosaico editorial, noticias y fotos del dojo.' },
      { id: 'horarios', label: 'Horarios y Mensualidades', hint: 'Pizarra semanal en vivo y tarifas.' },
      { id: 'app', label: 'App de Alumnos', hint: 'Bloque del portal y beneficios.' },
      { id: 'eventos', label: 'Eventos y Seminarios', hint: 'Eventos abiertos publicados en el panel.' },
      { id: 'indumentaria', label: 'Indumentaria / Tienda', hint: 'Carrusel de rashguards y productos.' },
    ],
    plans: [
      { key: 'BJJ', label: 'Brazilian Jiu-Jitsu', defaultFee: 40000, feeGroup: 'adults', unit: '/ mes' },
      { key: 'MMA', label: 'MMA', defaultFee: 40000, feeGroup: 'adults', unit: '/ mes' },
      { key: 'Ambas', label: 'Ambas Disciplinas (Promo)', defaultFee: 60000, feeGroup: 'adults', unit: '/ mes', tag: 'Destacado' },
      { key: 'Inscripción', label: 'Inscripción / Matrícula', defaultFee: 15000, feeGroup: 'adults', unit: 'único' },
      { key: 'Clase Libre', label: 'Clase Libre', defaultFee: 7000, feeGroup: 'adults', unit: '/ clase' },
    ],
    photoSlots: [
      {
        key: 'gal_1',
        section: 'Mosaico Editorial (Galería)',
        label: 'Foto destacada 1 · MMA Profesional',
        hint: 'Tarjeta principal ancha superior izquierda del mosaico.',
        defaultUrl: '/academies/northsidefightclub/media/ns-foto-a-2.jpg',
        ratio: 'wide',
      },
      {
        key: 'gal_2',
        section: 'Mosaico Editorial (Galería)',
        label: 'Foto destacada 2 · Jaula MMA',
        hint: 'Tarjeta superior derecha del mosaico.',
        defaultUrl: '/academies/northsidefightclub/media/ns-foto-a-1.jpg',
        ratio: 'wide',
      },
      {
        key: 'gal_3',
        section: 'Mosaico Editorial (Galería)',
        label: 'Foto destacada 3 · Equipo Northside',
        hint: 'Primera tarjeta de la fila inferior del mosaico.',
        defaultUrl: '/academies/northsidefightclub/media/ns-foto-a-4.jpg',
        ratio: 'square',
      },
      {
        key: 'gal_4',
        section: 'Mosaico Editorial (Galería)',
        label: 'Foto destacada 4 · Competencia NoGi',
        hint: 'Tarjeta central de la fila inferior del mosaico.',
        defaultUrl: '/academies/northsidefightclub/media/ns-foto-b-2.jpg',
        ratio: 'square',
      },
      {
        key: 'gal_5',
        section: 'Mosaico Editorial (Galería)',
        label: 'Foto destacada 5 · Jiu-Jitsu Fest',
        hint: 'Última tarjeta de la fila inferior del mosaico.',
        defaultUrl: '/academies/northsidefightclub/media/ns-foto-b-3.jpg',
        ratio: 'square',
      },
    ],
    textFields: [
      {
        key: 'instagram',
        target: 'root',
        group: 'Identidad y Contacto',
        label: 'Instagram oficial',
        defaultValue: 'https://www.instagram.com/northside_fight_club/',
      },
      {
        key: 'motto',
        target: 'root',
        group: 'Identidad y Contacto',
        label: 'Lema / Frase del club',
        defaultValue: '«La obsesión vence al talento»',
      },
      {
        key: 'address',
        target: 'root',
        group: 'Identidad y Contacto',
        label: 'Ubicación / Ciudad',
        defaultValue: 'Antofagasta, Chile',
      },
      {
        key: 'whatsapp',
        target: 'root',
        group: 'Identidad y Contacto',
        label: 'WhatsApp consultas',
        defaultValue: '',
        placeholder: '+56 9 1234 5678',
      },
      {
        key: 'aboutTitle',
        target: 'root',
        group: 'Sección La Academia',
        label: 'Título de sección La Academia',
        defaultValue: 'Disciplina, respeto y superación en cada round.',
        fullWidth: true,
      },
      {
        key: 'aboutBody',
        target: 'root',
        group: 'Sección La Academia',
        label: 'Descripción de la academia',
        defaultValue:
          'Entrenamiento serio de Brazilian Jiu-Jitsu y MMA en Antofagasta para quienes parten desde cero y para competidores que suben al tatami y a la jaula.',
        multiline: true,
        rows: 3,
        fullWidth: true,
      },
    ],
    modules: {
      slides: true,
      heroVideos: {
        label: 'Videos',
        kind: 'youtube',
        hint: 'Enlaces de YouTube que se muestran en la galería multimedia.',
      },
      news: { label: 'Noticias', defaultTag: 'Noticias del Dojo' },
      gallery: { label: 'Galería', supportsInstagram: false },
      products: {
        label: 'Tienda',
        hint: 'Rashguards, poleras o equipamiento oficial con consulta directa a WhatsApp.',
        placeholderName: 'Ej: Rashguard Oficial Northside',
      },
    },
  },
};

export function getAcademySiteManifest(slug?: string | null): AcademySiteManifest | null {
  if (!slug) return null;
  const key = String(slug).toLowerCase();
  if (ACADEMY_SITE_MANIFESTS[key]) return ACADEMY_SITE_MANIFESTS[key];
  if (key === 'northsidefighclub') return ACADEMY_SITE_MANIFESTS.northsidefightclub;
  if (key === 'ranas') return ACADEMY_SITE_MANIFESTS.ranasjiujitsu;
  if (key === 'navarrete') return ACADEMY_SITE_MANIFESTS.boxingclubnavarrete;
  if (key === 'kodomo') return ACADEMY_SITE_MANIFESTS.kodomosensei;
  return null;
}
