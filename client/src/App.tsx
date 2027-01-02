// Version: 1.0.1 - Automatic Sync Implemented
import React, { Suspense, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  CreditCard,
  TrendingUp,
  Search,
  Plus,
  Settings,
  LogOut,
  Award,
  Play,
  Info,
  X, Menu,
  Bell,
  Calendar,
  Clock,
  DollarSign,
  Mail,
  Lock,
  ChevronLeft,
  Camera,
  Monitor,
  Ticket,
  Link2,
  MessageCircle,
  Moon,
  Sun,
  ShoppingBag,
  Tag
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Browser } from '@capacitor/browser';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import InstagramGalleryCard from './components/InstagramGalleryCard';
import type {
  Belt,
  UserRole,
  ViewMode,
  Video,
  Student,
  PlanFees,
  AutomationConfig,
  ClassSlot
} from './types';
import { BRAND, avatarSrc, academyLogoSrc, appPath, studentWhatsappHref } from './brand';
import { BELT_LABELS, beltOrderForAcademy } from './data/grades';
import { getBillingStartDateIso, getStudentBillingStatus, INACTIVE_DAYS_THRESHOLD, todayChileIso } from './data/studentStatus';
import {
  evaluateBookingWindow,
  getBookingWindowRule,
  isUpcomingBooking,
  matchesClassBooking,
} from './data/bookingWindow';
import { fetchPublicAcademy, isTenantAcademy, readCachedHostAcademy, readSavedMobileAcademy, saveMobileAcademy, type PublicAcademy } from './tenant';
import AcademyLanding from './AcademyLanding';
import AcademyComingSoon from './AcademyComingSoon';
import { getCustomAcademySite } from './academies';
import { getAcademySiteManifest } from './academies/siteManifests';
import { isAllianceSlug } from './academies/allianceprovidencia/alliancePlans';

const AllianceAutoPayPanel = React.lazy(() => import('./academies/allianceprovidencia/AllianceAutoPayPanel'));
const AlliancePosPanel = React.lazy(() => import('./academies/allianceprovidencia/AlliancePosPanel'));
const AllianceStudentBillingModal = React.lazy(() => import('./academies/allianceprovidencia/AllianceStudentBillingModal'));
const LaSerenaInviteModal = React.lazy(() => import('./academies/escueladeboxeolaserena/LaSerenaInviteModal'));
const LaSerenaSiteEditor = React.lazy(() => import('./academies/escueladeboxeolaserena/LaSerenaSiteEditor'));
const AcademySiteEditor = React.lazy(() => import('./AcademySiteEditor'));
const PromotionsPanel = React.lazy(() => import('./PromotionsPanel'));
import { saveAuthToken } from './authFetch';
import { extractYouTubeId, isDirectVideoUrl } from './videoMedia';
import { PHOTO_LOCK_MESSAGE, PHOTO_UPLOADS_ALLOWED, uploadAcademyDataUrl, uploadAcademyFile } from './uploadAcademyImage';
import { studentSoftCap } from './founderPlan';
import { clearPublicCache, readPublicCache } from './publicCache';

function isInternalRoute() {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  return p === appPath('/interno');
}

function onboardingTokenFromPath() {
  if (typeof window === 'undefined') return null;
  const m = window.location.pathname.match(new RegExp(`^${appPath('/ingreso')}/([^/]+)`));
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}

function isAuthRoute() {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  return p === appPath('/acceso') || p === appPath('/login');
}

function isAppRoute() {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  return p === appPath('/app');
}

function isStudentSignupRoute() {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  return p === appPath('/registro') || p === appPath('/inscripcion');
}

function isEventRoute() {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  const prefix = appPath('/evento');
  return p === prefix || p.startsWith(`${prefix}/`);
}

function safeEventNext(raw?: string | null) {
  if (!raw) return '';
  const path = raw.split('?')[0];
  const prefix = appPath('/evento');
  if (path === prefix || path.startsWith(`${prefix}/`)) return path;
  return '';
}

function consumeEventLoginNext() {
  const q = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('next');
  const stored = typeof window === 'undefined' ? '' : sessionStorage.getItem('eventLoginNext');
  const next = safeEventNext(q) || safeEventNext(stored);
  if (next) sessionStorage.removeItem('eventLoginNext');
  return next;
}

function goAuthUrl() {
  if (isEventRoute() || isInternalRoute() || onboardingTokenFromPath() || isAppRoute() || isStudentSignupRoute()) return;
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const next = `${appPath('/acceso')}${search}`;
  if (`${window.location.pathname.replace(/\/+$/, '') || '/'}${search}` !== next) {
    window.history.pushState({}, '', next);
  }
}

function goHomeUrl() {
  if (isEventRoute() || isInternalRoute() || onboardingTokenFromPath() || isAppRoute() || isStudentSignupRoute()) return;
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const next = `${appPath('/') || '/'}${search}`;
  if (`${window.location.pathname}${search}` !== next) {
    window.history.pushState({}, '', next);
  }
}
import { MpLogo } from './MpLogo';
import ProductLanding from './ProductLanding';
import CompanyPage from './CompanyPage';
import { currentCompanyPage, isCompanyRoute } from './companySite';
import StudentFile from './StudentFile';
import SchedulePanel from './SchedulePanel';
import AttendancePanel from './AttendancePanel';
import StudentAccess from './StudentAccess';
import PaymentsPanel from './PaymentsPanel';
import GradesPanel from './GradesPanel';
import EventsPanel from './EventsPanel';
import EventPublic, { OpenEventsCard } from './EventPublic';
import InternalClicks from './InternalClicks';
import OnboardingPublic from './OnboardingPublic';
import StudentSignup from './StudentSignup';
import LibraryPanel from './LibraryPanel';
import StudentLibrary from './StudentLibrary';
import DashboardPanel from './DashboardPanel';
import PanelTabs from './PanelTabs';
import './panel-shell.css';
import { DEFAULT_SLOTS, defaultCapacity, groupByDay, isOpenMat, timesOverlap } from './data/schedule';
import { evaluateStudentBookingAccess, planLabel, planWeeklyMax } from './data/plans';
import { currentRankLabel, formatShortDate, withProgress } from './data/grades';
import { calculateIBJJFCategory } from './data/ibjjf';
import { getAcademyDiscipline } from './data/academyDiscipline';
import BeltPath from './BeltPath';
import { DEMO_LOCK, demoAlert } from './demo';
import ModuleBoundary from './ModuleBoundary';

// Este origen (localhost:5173) corrió antes la app de Ranas. Sin esto,
// localStorage restaura alumnos, fotos y sesión de esa academia.
const DP_STORAGE_VERSION = 'dp-tenant-v2';
if (typeof window !== 'undefined' && localStorage.getItem('__dp_storage_version') !== DP_STORAGE_VERSION) {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('__dp_storage_version', DP_STORAGE_VERSION);
}

// Detect environment: only native Capacitor (iOS/Android), never desktop/mobile web browsers.
const _isCapacitor = typeof window !== 'undefined' && (
  Capacitor.isNativePlatform() ||
  window.location.href.includes('capacitor://')
);
const _hostNorm = typeof window !== 'undefined' ? window.location.hostname.toLowerCase().replace(/^www\./, '') : '';
const _isHubHost = _hostNorm === 'academias.dpsistemas.cl' || _hostNorm === 'localhost' || _hostNorm === '127.0.0.1';
const _savedHubTenant = typeof window !== 'undefined' && _isHubHost ? readSavedMobileAcademy() : null;
const _hasActiveHubTenantSession = Boolean(
  typeof window !== 'undefined'
  && _isHubHost
  && (
    (_savedHubTenant && _savedHubTenant.slug && localStorage.getItem('viewMode') === 'app' && localStorage.getItem('authToken'))
    || new URLSearchParams(window.location.search).has('payment')
  )
);
const _isDpHubAuth = typeof window !== 'undefined' && _isHubHost && (isAuthRoute() || _hasActiveHubTenantSession);
// Solo el hub multi-academia (academias.dpsistemas.cl) usa descubrimiento en 2 pasos (correo -> academia -> contraseña).
// Apps nativas de dominio propio (ej: Ranapp en ranasjiujitsu.cl) entran directo al login de su academia.
const _isAppMode = (_isCapacitor && _isHubHost) || (typeof window !== 'undefined' && (
  isAppRoute() || _isDpHubAuth || (_isHubHost && new URLSearchParams(window.location.search).get('app') === '1')
));
const DEFAULT_PROD_API = 'https://dp-academias.onrender.com';
const _isLocalWebHost = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost'
  || window.location.hostname.endsWith('.localhost')
  || window.location.hostname === '127.0.0.1'
  || window.location.hostname.startsWith('192.168.')
);

function readLocalPreviewAcademy(): PublicAcademy | null {
  if (!_isLocalWebHost || typeof window === 'undefined') return null;
  const raw = (new URLSearchParams(window.location.search).get('preview') || '').trim().toLowerCase();
  if (!raw) return null;
  const slug = raw === 'northside' ? 'northsidefightclub' : (raw === 'ranas' ? 'ranasjiujitsu' : raw);
  if (slug.includes('northside')) {
    return {
      id: 3,
      slug: 'northsidefightclub',
      name: 'Northside Fight Club',
      logoUrl: '/academies/northsidefightclub/logo.png',
      color: '#B82626',
      siteMode: 'custom',
      tagline: 'Brazilian Jiu-Jitsu & MMA',
    };
  }
  if (slug.includes('ranas')) {
    return {
      id: 4,
      slug: 'ranasjiujitsu',
      name: 'Ranas Jiu-Jitsu',
      logoUrl: '/academies/ranasjiujitsu/logo.jpeg',
      color: '#05A86A',
      siteMode: 'custom',
      tagline: 'Brazilian Jiu-Jitsu en Concepción',
    };
  }
  if (slug.includes('navarrete')) {
    return {
      id: 5,
      slug: 'boxingclubnavarrete',
      name: 'Boxing Club Navarrete',
      logoUrl: '/academies/boxingclubnavarrete/Logos/Navarrete-Perfil.png',
      color: '#E11D24',
      siteMode: 'custom',
      tagline: 'Creando guerreros · Boxeo en Arica',
    };
  }
  if (slug.includes('alliance')) {
    return {
      id: 6,
      slug: 'allianceprovidencia',
      name: 'Alliance Providencia',
      logoUrl: '/academies/allianceprovidencia/logo-badge.png',
      color: '#C9A14E',
      siteMode: 'coming_soon',
      tagline: 'Academia Oficial Alliance · Providencia, Santiago',
    };
  }
  if (slug.includes('kodomo')) {
    return {
      id: 8,
      slug: 'kodomosensei',
      name: 'Kodomo Sensei',
      logoUrl: '/academies/kodomosensei/logo.jpg',
      color: '#D99B26',
      siteMode: 'custom',
      tagline: 'Club Deportivo Kazoku Ryu Tomé · Judo 1882',
    };
  }
  if (slug.includes('laserena') || slug.includes('boxeolaserena')) {
    return {
      id: 9,
      slug: 'escueladeboxeolaserena',
      name: 'Escuela de Boxeo La Serena',
      logoUrl: '/academies/escueladeboxeolaserena/logo.png',
      color: '#C81E2B',
      siteMode: 'custom',
      tagline: 'Técnica, disciplina y excelencia · Espacio Eukaliptus, La Serena',
    };
  }
  return null;
}
let API_URL: string = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL
  : ((_isCapacitor || !_isLocalWebHost) ? DEFAULT_PROD_API : 'http://localhost:3002');

const newsItems = [
  {
    title: "Torneo Interacademias: 120 cupos abiertos",
    body: "Inscribe alumnos o invita a otras academias. Categorías por edad, peso y grado, con pago de inscripción en línea.",
    img: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200",
    link: "",
    label: "Eventos",
    date: "24 Oct, 2026",
    stats: [
      { label: 'Cupos', text: '120' },
      { label: 'Inscripción', text: '$15.000' },
      { label: 'Sede', text: 'Centro' },
      { label: 'Organiza', text: 'Academia Demo' }
    ]
  },
  {
    title: "Nuevo horario de Jiu Jitsu y Kickboxing",
    body: "Cambias horarios y cupos en el panel: el horario se actualiza y queda listo para una historia de Instagram.",
    img: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1200",
    link: "",
    label: "Horarios",
    date: "18 Ago, 2026",
    stats: [
      { label: 'Sedes', text: '3' },
      { label: 'Disciplinas', text: 'BJJ · KB · MMA' },
      { label: 'App', text: 'Alumno' },
      { label: 'Redes', text: 'Instagram' }
    ]
  },
  {
    title: "Biblioteca técnica: Armbar desde guardia",
    body: "Publica videos y PDFs por cinturón. El alumno ve su progreso y el profesor hace seguimiento.",
    img: "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=1200",
    link: "",
    label: "Material",
    date: "12 Ago, 2026",
    stats: [
      { label: 'Formato', text: 'Video' },
      { label: 'Grados', text: 'Blanco y Azul' },
      { label: 'Duración', text: '06:24' },
      { label: 'Sedes', text: 'Todas' }
    ]
  }
];


const VIDEO_CATEGORIES = [
  'Técnicas',
  'Reglamento',
  'Preparación'
];

function isStoredJwtValid(token: string | null): boolean {
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(base64));
    if (typeof json?.exp === 'number' && json.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function storedJwtAcademyId(token: string | null): number | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(base64));
    const id = Number(json?.academia_id);
    return Number.isFinite(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

function compareSemver(current: string, minimum: string): number {
  const a = String(current || '0').split('.').map((n) => parseInt(n, 10) || 0);
  const b = String(minimum || '0').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const da = a[i] || 0;
    const db = b[i] || 0;
    if (da !== db) return da < db ? -1 : 1;
  }
  return 0;
}

const App: React.FC = () => {
  const [forcedUpdate, setForcedUpdate] = useState<{
    appName: string;
    currentVersion: string;
    minVersion: string;
    storeUrl: string;
  } | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const rawToken = localStorage.getItem('authToken');
    const tokenOk = isStoredJwtValid(rawToken);
    if (rawToken && !tokenOk) {
      localStorage.removeItem('authToken');
      localStorage.setItem('role', 'guest');
      localStorage.setItem('viewMode', 'auth');
    }
    const hasSession = tokenOk && localStorage.getItem('role') !== 'guest';
    const isPaymentReturn = typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('payment'));
    if (isPaymentReturn && hasSession) return 'app';
    const savedMode = localStorage.getItem('viewMode') as ViewMode;
    if (_isAppMode || _isCapacitor) return savedMode === 'app' && hasSession ? 'app' : 'auth';
    if (typeof window !== 'undefined' && isAuthRoute()) return 'auth';
    if (savedMode === 'app' && hasSession) return 'app';
    return 'landing';
  });
  const [noticeData, setNoticeData] = useState<{
    subject: string;
    message: string;
    audience?: { kind: 'all' | 'active' | 'plan' | 'promo'; value?: string };
  }>({
    subject: '',
    message: '',
    audience: { kind: 'all', value: '' },
  });
  const [academyPromotions, setAcademyPromotions] = useState<Array<{
    id: number;
    code: string;
    title: string;
    promo_type: 'multimonth' | 'discount';
    plan_name?: string | null;
    pay_months?: number | null;
    benefit_months?: number | null;
    discount_mode?: 'percent' | 'fixed' | null;
    discount_value?: number | null;
    category_label?: string | null;
    is_active: boolean;
  }>>([]);
  const [role, setRole] = useState<UserRole>(() => localStorage.getItem('role') as UserRole || 'guest');
  const [activeSedeId, setActiveSedeId] = useState<number | null>(() => {
    const s = localStorage.getItem('activeSedeId');
    return s && s !== 'null' ? Number(s) : null;
  });
  const [sedes, setSedes] = useState<any[]>([]);
  const [academyStudentCount, setAcademyStudentCount] = useState(0);
  const lastPanelAt = useRef(0);
  const lastPanelKey = useRef('');
  const PANEL_TTL_MS = 10 * 60 * 1000;
  const [classSlots, setClassSlots] = useState<ClassSlot[]>([]);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [currentUser, setCurrentUser] = useState<Student | null>(() => {
    try {
      const u = localStorage.getItem('currentUser');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  });
  const [multiStudentAuthOptions, setMultiStudentAuthOptions] = useState<(Student & { token?: string })[]>([]);
  const [multiFilialAuthOptions, setMultiFilialAuthOptions] = useState<PublicAcademy[]>([]);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [publicAcademy, setPublicAcademy] = useState<PublicAcademy | null>(() => (
    readLocalPreviewAcademy()
    || (_isAppMode ? readSavedMobileAcademy() : (readCachedHostAcademy() || readPublicCache<PublicAcademy>('academy')))
  ));
  const [appAuthStep, setAppAuthStep] = useState<'email' | 'pick' | 'password'>(() => (
    _isAppMode && !readSavedMobileAcademy() ? 'email' : 'password'
  ));
  const [discoveredAcademies, setDiscoveredAcademies] = useState<PublicAcademy[]>([]);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoverError, setDiscoverError] = useState('');
  const [morphAcademy, setMorphAcademy] = useState<PublicAcademy | null>(null);
  const [morphPhase, setMorphPhase] = useState<'idle' | 'dismantle' | 'assemble'>('idle');
  const morphTimersRef = useRef<number[]>([]);

  const clearMorphTimers = () => {
    morphTimersRef.current.forEach((id) => window.clearTimeout(id));
    morphTimersRef.current = [];
  };

  useEffect(() => () => clearMorphTimers(), []);

  useEffect(() => {
    const localPreview = readLocalPreviewAcademy();
    if (localPreview) {
      setPublicAcademy(localPreview);
      return;
    }
    if (_isAppMode && !readSavedMobileAcademy()) {
      setPublicAcademy({ marketing: true });
      return;
    }
    fetchPublicAcademy(API_URL, _isAppMode).then(setPublicAcademy).catch(() => setPublicAcademy({ marketing: true }));
  }, []);

  // Auto-repara el branding desde el JWT cuando hay sesión activa en una academia del hub o filial (ej: Ranapp -> Ranas Chiguayante)
  useEffect(() => {
    if (viewMode !== 'app') return;
    const token = localStorage.getItem('authToken');
    if (!isStoredJwtValid(token)) return;
    const jwtAcademyId = storedJwtAcademyId(token);
    if (isTenantAcademy(publicAcademy) && (!jwtAcademyId || Number(publicAcademy.id) === jwtAcademyId)) return;
    let cancelled = false;
    fetch(`${API_URL}/api/auth/academy`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.academy?.slug) return;
        const ac = data.academy as PublicAcademy;
        if (_isHubHost || _isAppMode) {
          saveMobileAcademy(ac);
          if (!isAuthRoute()) {
            window.history.replaceState({}, '', appPath('/acceso'));
          }
        }
        setPublicAcademy(ac);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [viewMode, publicAcademy?.id, publicAcademy?.slug]);

  const tenantAvatarFallback =
    isTenantAcademy(publicAcademy) && publicAcademy.slug !== 'dpdemo'
      ? (academyLogoSrc(publicAcademy, API_URL) || BRAND.logoMark)
      : BRAND.logoMark;

  const studentPhoto = (student?: { avatar?: string | null } | null) => {
    const raw = student?.avatar;
    if (!raw || raw === BRAND.mascot || raw.endsWith('mascota-dp.png')) {
      return tenantAvatarFallback;
    }
    return avatarSrc(raw, API_URL);
  };

  const avatarOnError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fb === '1') {
      img.onerror = null;
      return;
    }
    img.dataset.fb = '1';
    img.src = tenantAvatarFallback;
  };

  useEffect(() => {
    const root = document.documentElement;
    const tenant = isTenantAcademy(publicAcademy);
    const color = tenant && publicAcademy.color ? publicAcademy.color : '';
    if (tenant && publicAcademy.name) {
      document.title = publicAcademy.name;
    } else if (_isHubHost && isAuthRoute()) {
      document.title = 'Acceso | DP Academias';
    }
    const desiredIcon = tenant && publicAcademy.slug !== 'dpdemo' && publicAcademy.logoUrl
      ? academyLogoSrc(publicAcademy, API_URL)
      : '/favicon.png?v=5';
    if (typeof document !== 'undefined' && desiredIcon) {
      let iconEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!iconEl) {
        iconEl = document.createElement('link');
        iconEl.rel = 'icon';
        document.head.appendChild(iconEl);
      }
      if (iconEl.getAttribute('href') !== desiredIcon) {
        iconEl.setAttribute('href', desiredIcon);
        iconEl.removeAttribute('type');
      }
      let appleEl = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
      if (!appleEl) {
        appleEl = document.createElement('link');
        appleEl.rel = 'apple-touch-icon';
        document.head.appendChild(appleEl);
      }
      if (appleEl.getAttribute('href') !== desiredIcon) {
        appleEl.setAttribute('href', desiredIcon);
      }
    }
    if (color) {
      root.style.setProperty('--logo-green', color);
      root.style.setProperty('--brand-teal', color);
      root.style.setProperty('--logo-green-bright', `color-mix(in srgb, ${color} 78%, white)`);
      root.style.setProperty('--logo-green-soft', `color-mix(in srgb, ${color} 12%, transparent)`);
      root.style.setProperty('--panel-green-bg', `color-mix(in srgb, ${color} 8%, transparent)`);
      root.style.setProperty('--panel-green-border', `color-mix(in srgb, ${color} 28%, transparent)`);
    } else {
      root.style.removeProperty('--logo-green');
      root.style.removeProperty('--brand-teal');
      root.style.removeProperty('--logo-green-bright');
      root.style.removeProperty('--logo-green-soft');
      root.style.removeProperty('--panel-green-bg');
      root.style.removeProperty('--panel-green-border');
    }
  }, [publicAcademy]);

  // PWA States and Logic
  const [isIOSStandalone, setIsIOSStandalone] = useState<boolean>(false);

  useEffect(() => {
    // Detect if running inside old iOS standalone Home Screen bookmark
    const isStandalone = typeof window !== 'undefined' && 
      (window.navigator as any).standalone === true;
    if (isStandalone) {
      setIsIOSStandalone(true);
    }
  }, []);

  const getWeekStart = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay() || 7;
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - day + 1);
    return d.getTime();
  };


  const getYouTubeID = (url: string) => extractYouTubeId(url);

  const handleBookClass = (day: string, time: string, name: string) => {
    if (!currentUser) return;
    const now = new Date();
    const currentWeekStart = getWeekStart(now);
    const bookingRule = getBookingWindowRule(publicAcademy?.slug);
    const win = evaluateBookingWindow(day, time, bookingRule, now);
    const classDate = win?.classDate;
    const scheduled = currentUser.scheduledClasses || [];
    const slot = classSlots.find((s) => s.day === day && s.startTime === time && s.name === name);
    const openMat = isOpenMat(name);

    const isBooked = scheduled.some((c) => matchesClassBooking(c, day, time, currentWeekStart, classDate));

    let newScheduled = [];
    if (isBooked) {
      if (bookingRule.enabled && win && !win.canCancel) {
        alert(`Las reservas solo se pueden cancelar hasta ${bookingRule.closeMinutesBefore} minutos antes del inicio de la clase.`);
        return;
      }
      if (bookingRule.enabled) {
        const dateNote = win?.shortDate ? ` (${win.shortDate})` : '';
        const confirmed = window.confirm(`¿Cancelar tu reserva de ${name} · ${day} ${time}${dateNote} y liberar el cupo?`);
        if (!confirmed) return;
      }
      newScheduled = scheduled.filter((c) => !matchesClassBooking(c, day, time, currentWeekStart, classDate));
    } else {
      const bookingAccess = evaluateStudentBookingAccess(
        currentUser,
        publicAcademy?.slug,
        { name, startTime: time },
        now
      );
      if (!bookingAccess.allowed) {
        alert(bookingAccess.message || 'Tu plan actual no permite reservar esta clase.');
        return;
      }

      if (bookingRule.enabled && win) {
        if (win.state === 'too_early') {
          alert(`Las reservas abren 3 días antes de cada clase (${win.label}).`);
          return;
        }
        if (win.state === 'closed') {
          alert(`La reserva cierra ${bookingRule.closeMinutesBefore} minutos antes del inicio de la clase.`);
          return;
        }
      }

      const enrolled = students.filter((st) =>
        (st.scheduledClasses || []).some((sc) => matchesClassBooking(sc, day, time, currentWeekStart, classDate))
      ).length;
      const cap = slot?.capacity ?? null;
      if (cap && cap > 0 && enrolled >= cap) {
        alert('Esta clase está completa.');
        return;
      }

      if (slot) {
        const overlapsOwn = scheduled.some((c) => {
          const sameOccurrenceDay = classDate && c.classDate
            ? c.classDate === classDate
            : (c.timestamp >= currentWeekStart && c.day === day);
          if (!sameOccurrenceDay) return false;
          const other = classSlots.find((s) => s.day === c.day && s.startTime === c.time);
          if (!other) return c.time === time;
          return timesOverlap(slot.startTime, slot.endTime, other.startTime, other.endTime);
        });
        if (overlapsOwn) {
          alert('Ya tienes otra clase en ese horario.');
          return;
        }
      }

      let planMax = planWeeklyMax(currentUser.plan);

      const thisWeekPlan = scheduled.filter((c) => {
        if (isOpenMat(c.name)) return false;
        if (bookingRule.enabled) return isUpcomingBooking(c, currentWeekStart, now);
        return c.timestamp >= currentWeekStart;
      });

      if (!openMat && planMax < 99 && thisWeekPlan.length >= planMax) {
        const openMatHint = getAcademyDiscipline(publicAcademy?.slug).usesBelts
          ? ' El Open Mat no gasta ese cupo.'
          : '';
        alert(`Tu plan permite ${planMax} clases por semana.${openMatHint}`);
        return;
      }

      newScheduled = [
        ...scheduled,
        {
          timestamp: now.getTime(),
          day,
          time,
          name,
          ...(classDate ? { classDate } : {}),
        },
      ];
    }
    handleUpdateStudent({ ...currentUser, scheduledClasses: newScheduled as any[] });
  };

  const handleLogout = () => {
    const activeTenant = readSavedMobileAcademy() || (isTenantAcademy(publicAcademy) ? publicAcademy : null);
    const keepInHubAuth = _isAppMode || (_isHubHost && Boolean(activeTenant && activeTenant.slug !== 'dpdemo'));
    const savedMobile = keepInHubAuth ? activeTenant : null;
    localStorage.clear();
    localStorage.setItem('__dp_storage_version', DP_STORAGE_VERSION);
    clearPublicCache();
    if (keepInHubAuth) {
      if (savedMobile) {
        saveMobileAcademy(savedMobile);
        setPublicAcademy(savedMobile);
      }
      setAuthPassword('');
      setDiscoverError('');
      setViewMode('auth');
      goAuthUrl();
      setAppAuthStep(savedMobile ? 'password' : 'email');
    } else if (_isCapacitor) {
      if (activeTenant) setPublicAcademy(activeTenant);
      setAuthPassword('');
      setDiscoverError('');
      setMultiFilialAuthOptions([]);
      setViewMode('auth');
      goAuthUrl();
      fetchPublicAcademy(API_URL, false).then(setPublicAcademy).catch(() => {});
    } else {
      setMultiFilialAuthOptions([]);
      setViewMode('landing');
      goHomeUrl();
    }
    setRole('guest');
    setCurrentUser(null);
    setStudents([]);
    setSedes([]);
    setVideos([]);
    setClassSlots([]);
    setLiveNews([]);
    setLiveGallery([]);
    setSelectedStudent(null);
    setAcademyStudentCount(0);
    setActiveSedeId(null);
    lastPanelAt.current = 0;
    lastPanelKey.current = '';
    setNoticeData({ subject: '', message: '' });
    setIsNoticeDismissed(false);
  };

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 1024);
  
  useEffect(() => {
    const handleResize = () => {
      const next = window.innerWidth <= 1024;
      setIsMobile((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isEventRoute() || isInternalRoute() || isCompanyRoute() || isStudentSignupRoute() || onboardingTokenFromPath()) return;
    if (viewMode === 'auth') goAuthUrl();
    if (viewMode === 'landing') goHomeUrl();
    if (viewMode === 'app' && isAuthRoute() && !_isHubHost) goHomeUrl();
  }, [viewMode]);

  // Confirmación inmediata + restauración automática de sesión al volver desde Mercado Pago (?payment=success&payment_id=...&rt=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    if (!paymentStatus) return;
    const paymentId = params.get('payment_id') || params.get('collection_id') || '';
    const returnToken = params.get('rt') || '';
    const token = localStorage.getItem('authToken');
    // Limpiar parámetros sensibles de la URL inmediatamente (en hub mantener /acceso)
    window.history.replaceState({}, '', _isHubHost ? appPath('/acceso') : (window.location.pathname || '/'));
    if ((token && paymentId) || returnToken) {
      fetch(`${API_URL}/api/payments/confirm-return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentId,
          returnToken: returnToken || undefined,
          sedeId: currentUser?.sedeId || currentUser?.sede_id || activeSedeId || undefined,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          if (data.academy && data.academy.slug) {
            saveMobileAcademy(data.academy);
            setPublicAcademy(data.academy);
          }
          if (data.token && data.student) {
            saveAuthToken(data.token);
            setRole('student');
            setCurrentUser(data.student);
            localStorage.setItem('role', 'student');
            localStorage.setItem('currentUser', JSON.stringify(data.student));
            localStorage.setItem('viewMode', 'app');
            setViewMode('app');
            const restoredSede = data.student.sedeId || data.student.sede_id || activeSedeId || null;
            if (restoredSede) {
              setActiveSedeId(Number(restoredSede));
              localStorage.setItem('activeSedeId', String(restoredSede));
            }
            fetchDataForSede(restoredSede ? Number(restoredSede) : null, true);
          }
          if (Array.isArray(data.students) && data.students.length > 0) {
            const byId = new Map<string, Student>(data.students.map((s: Student) => [String(s.id), s]));
            setStudents((prev) => prev.map((s) => byId.get(String(s.id)) || s));
            if (currentUser && byId.has(String(currentUser.id))) {
              const updatedMe = byId.get(String(currentUser.id))!;
              setCurrentUser(updatedMe);
              localStorage.setItem('currentUser', JSON.stringify(updatedMe));
            }
          }
        })
        .catch(() => {});
    }
  }, []);

  // Retorno desde suscripción Mercado Pago (?pat=ok&preapproval_id=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('pat') !== 'ok') return;
    const preapprovalId = params.get('preapproval_id') || '';
    const token = localStorage.getItem('authToken');
    window.history.replaceState({}, '', _isHubHost ? appPath('/acceso') : (window.location.pathname || '/'));
    if (token && preapprovalId) {
      fetch(`${API_URL}/api/mp/subscriptions/${encodeURIComponent(preapprovalId)}/sync`, {
        method: 'POST',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.subscription) {
            setMyLaSerenaSub(data.subscription);
          }
          fetchDataForSede(activeSedeId ? Number(activeSedeId) : null, true);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      if (_isAppMode) {
        if (viewMode === 'auth' && appAuthStep !== 'email') {
          resetAppAcademy();
        } else if (viewMode !== 'app') {
          setViewMode('auth');
        }
        return;
      }
      if (_isCapacitor) {
        if (viewMode !== 'app') setViewMode('auth');
        return;
      }
      if (isEventRoute() || isInternalRoute()) return;
      if (isCompanyRoute()) {
        setViewMode('landing');
        return;
      }
      if (isAuthRoute()) setViewMode('auth');
      else if (viewMode !== 'app') setViewMode('landing');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [viewMode, appAuthStep]);
  const [, setActiveNews] = useState(0);
  const [playingVideo, setPlayingVideo] = useState<Video | null>(null);
  const [libraryProgressTick, setLibraryProgressTick] = useState(0);
  const [completedInModal, setCompletedInModal] = useState<Record<string, boolean>>({});
  const reportStudentVideoProgress = async (videoId: string, progress: number) => {
    if (role !== 'student' || !currentUser?.id) return;
    if (progress >= 100) {
      setCompletedInModal((prev) => ({ ...prev, [videoId]: true }));
    }
    await fetch(`${API_URL}/api/material-progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: currentUser.id, videoId, progress, views: 1, saved: false }),
    }).catch(() => {});
    setLibraryProgressTick((t) => t + 1);
  };
  const [activeTab, setActiveTab] = useState<'dashboard' | 'attendance' | 'students' | 'payments' | 'promotions' | 'pos' | 'settings' | 'videos' | 'website' | 'communications' | 'schedule' | 'grades' | 'events'>(() => localStorage.getItem('activeTab') as any || 'dashboard');

  // Aislar módulos exclusivamente para Alliance Providencia (solo gestión, finanzas, PAT y POS recepción)
  useEffect(() => {
    const isAlliance = isAllianceSlug(publicAcademy?.slug);
    if (isAlliance && ['events', 'videos', 'communications', 'website', 'promotions'].includes(activeTab)) {
      setActiveTab('dashboard');
    } else if (!isAlliance && activeTab === 'pos') {
      setActiveTab('dashboard');
    }
  }, [publicAcademy?.slug, activeTab]);

  useEffect(() => {
    localStorage.setItem('viewMode', viewMode);
    localStorage.setItem('role', role);
    localStorage.setItem('activeTab', activeTab);
    if (activeSedeId !== null) {
      localStorage.setItem('activeSedeId', activeSedeId.toString());
    } else {
      localStorage.removeItem('activeSedeId');
    }
    if (currentUser) {
      localStorage.setItem('currentUser', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('currentUser');
    }
  }, [viewMode, role, currentUser, activeTab, activeSedeId]);
  const [liveNews, setLiveNews] = useState<typeof newsItems>([]);
  const [liveHeroVideos, setLiveHeroVideos] = useState<string[]>([]);
  const [liveProducts, setLiveProducts] = useState<{
    enabled: boolean;
    whatsapp: string;
    items: Array<{ id: string; name: string; description: string; price?: string; img: string }>;
  }>({ enabled: false, whatsapp: '', items: [] });
  const [newProductDraft, setNewProductDraft] = useState({ name: '', description: '', price: '', img: '' });
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [editingNewsIdx, setEditingNewsIdx] = useState<number | null>(null);
  const [liveSiteConfig, setLiveSiteConfig] = useState<{
    instagram: string;
    motto: string;
    aboutTitle: string;
    aboutBody: string;
    whatsapp?: string;
    address?: string;
    heroSubtitle?: string;
    founderBio1?: string;
    founderBio2?: string;
    founderQuote?: string;
    photos?: Record<string, string>;
    texts?: Record<string, string>;
    hiddenPlans?: string[];
    hiddenSections?: string[];
    heroSlides: Array<{
      id: string;
      tabTitle: string;
      kicker: string;
      titleTop: string;
      titleAccent: string;
      desc: string;
      bg: string;
      igUrl: string;
      igLabel: string;
    }>;
  }>({ instagram: '', motto: '', aboutTitle: '', aboutBody: '', photos: {}, texts: {}, heroSlides: [] });
  const [newSlideDraft, setNewSlideDraft] = useState({
    tabTitle: '',
    kicker: '',
    titleTop: '',
    titleAccent: '',
    desc: '',
    bg: '',
    igUrl: '',
    igLabel: '',
  });
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [studentFilterAge, setStudentFilterAge] = useState<'ALL' | 'KIDS' | 'ADULTS'>('ALL');
  const [studentFilterPayment, setStudentFilterPayment] = useState<'ALL' | 'PAID' | 'SCHEDULED' | 'PENDING' | 'INACTIVE'>('ALL');
  const [studentFilterBelt, setStudentFilterBelt] = useState<Belt | 'ALL'>('ALL');
  const [studentFilterIBJJFCategory, setStudentFilterIBJJFCategory] = useState<string>('ALL');
  const [studentFilterDiscipline, setStudentFilterDiscipline] = useState<'ALL' | 'BJJ' | 'MMA' | 'BOTH'>('ALL');
  const matchesDisciplineFilter = (s: Student, filter: 'ALL' | 'BJJ' | 'MMA' | 'BOTH') => {
    if (filter === 'ALL') return true;
    const raw = `${s.plan || ''} ${(s as any)?.ficha?.discipline || ''}`.toLowerCase();
    const hasBjj = raw.includes('bjj') || raw.includes('jiu') || raw.includes('ambas');
    const hasMma = raw.includes('mma') || raw.includes('ambas');
    if (filter === 'BOTH') return hasBjj && hasMma;
    if (filter === 'BJJ') return hasBjj;
    if (filter === 'MMA') return hasMma;
    return true;
  };
  const [liveGallery, setLiveGallery] = useState([
    { img: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200', size: 'large' as const },
    { img: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800', size: 'small' as const },
    { img: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800', size: 'small' as const },
    { img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800', size: 'tall' as const },
    { img: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800', size: 'wide' as const },
  ]);
  const [isAddingGallery, setIsAddingGallery] = useState(false);
  const [newGalleryData, setNewGalleryData] = useState<{ img: string, size: 'small' | 'wide' | 'tall' | 'large' }>({ img: '', size: 'small' });

  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showStudentAccess, setShowStudentAccess] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [isGeneratingPayment, setIsGeneratingPayment] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentModalTarget, setPaymentModalTarget] = useState<Student | Student[] | null>(null);

  
  const paymentToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago' }).format(new Date());
  const manualEntry = (student: Student, date: string) => {
    const pendingPromo = !student.isPaid ? student.ficha?.pendingPromo : null;
    const chargeAmount = pendingPromo && Number(pendingPromo.totalCharge) > 0
      ? Number(pendingPromo.totalCharge)
      : (Number(student.monthlyFee) || 0);
    return {
      date, amount: chargeAmount, status: 'Completado' as const,
      method: 'Manual', transaction_id: 'MANUAL_' + crypto.randomUUID()
    };
  };

  const handleManualPayment = async (studentId: string, customDate?: string) => {
    try {
      const student = students.find(s => s.id === studentId);
      if (!student) return;

      const finalDate = customDate || paymentToday();
      const finalMonth = finalDate.substring(0, 7);
      
      const newHistoryEntry = manualEntry(student, finalDate);
      const updatedHistory = [...(Array.isArray(student.history) ? student.history : []), newHistoryEntry];

      const response = await fetch(`${API_URL}/api/students/${studentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          isPaid: true, 
          lastPaymentDate: finalDate, 
          lastPaymentMonth: finalMonth,
          registerManualPayment: true,
          history: updatedHistory
        })
      });

      const saved = await response.json();
      if (!response.ok) {
        alert(saved.error || 'No se pudo registrar el pago.');
        return;
      }
      const savedHistory = saved.history || updatedHistory;
      const savedMonth = saved.lastPaymentMonth || finalMonth;
      const savedFicha = saved.ficha || student.ficha;
      if (response.ok) {
        setStudents(prev => prev.map(s => s.id === studentId ? { 
          ...s, 
          isPaid: true, 
          lastPaymentDate: finalDate, 
          lastPaymentMonth: savedMonth,
          ficha: savedFicha,
          history: savedHistory
        } : s));
        
        if (selectedStudent?.id === studentId) {
          setSelectedStudent(prev => prev ? { ...prev, isPaid: true, lastPaymentDate: finalDate, lastPaymentMonth: savedMonth, ficha: savedFicha, history: savedHistory } : null);
        }
      }
    } catch (e) {
      console.error("Error updating payment:", e);
      alert('No se pudo confirmar el pago. Revisa el historial antes de repetirlo.');
    }
  };
  const [videos, setVideos] = useState<Video[]>([]);
  const [isAddingVideo, setIsAddingVideo] = useState(false);
  const [newVideoData, setNewVideoData] = useState<Omit<Video, 'id'>>({ title: '', description: '', url: '', thumbnail: '', targetAudience: 'BOTH', category: VIDEO_CATEGORIES[0] });
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [rawImageForCrop, setRawImageForCrop] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropOffset, setCropOffset] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
  const [isCroppingSave, setIsCroppingSave] = useState<boolean>(false);
  const [isDraggingCrop, setIsDraggingCrop] = useState<boolean>(false);
  const [dragStartCrop, setDragStartCrop] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
  const [cropImageObj, setCropImageObj] = useState<HTMLImageElement | null>(null);
  // Admin-specific: which student the admin is editing the avatar for
  const [adminCropTargetStudent, setAdminCropTargetStudent] = useState<Student | null>(null);
  // Lightbox: show full-size photo of a student
  const [photoLightboxStudent, setPhotoLightboxStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (!rawImageForCrop) {
      setCropImageObj(null);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
      return;
    }
    const img = new Image();
    img.src = rawImageForCrop;
    img.onload = () => {
      setCropImageObj(img);
    };
  }, [rawImageForCrop]);

  const clampOffset = (x: number, y: number, zoomVal: number) => {
    if (!cropImageObj) return { x: 0, y: 0 };
    const C = 250;
    const imgW = cropImageObj.naturalWidth || cropImageObj.width;
    const imgH = cropImageObj.naturalHeight || cropImageObj.height;
    const s0 = C / Math.min(imgW, imgH);
    const W = imgW * s0 * zoomVal;
    const H = imgH * s0 * zoomVal;
    
    const maxOffsetX = Math.max(0, (W - C) / 2);
    const maxOffsetY = Math.max(0, (H - C) / 2);
    
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, x)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, y))
    };
  };

  const handleZoomChange = (newZoom: number) => {
    setCropZoom(newZoom);
    setCropOffset(prev => clampOffset(prev.x, prev.y, newZoom));
  };

  const handleDragStart = (clientX: number, clientY: number) => {
    if (!cropImageObj) return;
    setIsDraggingCrop(true);
    setDragStartCrop({ x: clientX - cropOffset.x, y: clientY - cropOffset.y });
  };

  const handleDragMove = (clientX: number, clientY: number) => {
    if (!isDraggingCrop || !cropImageObj) return;
    const newX = clientX - dragStartCrop.x;
    const newY = clientY - dragStartCrop.y;
    setCropOffset(clampOffset(newX, newY, cropZoom));
  };

  const handleDragEnd = () => {
    setIsDraggingCrop(false);
  };
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Botón "Atrás" nativo de Android: nunca saca al usuario hacia la página web de la academia
  useEffect(() => {
    if (!_isCapacitor) return;
    let active = true;
    let handle: { remove: () => void } | null = null;
    CapApp.addListener('backButton', () => {
      if (!active) return;
      if (selectedStudent) { setSelectedStudent(null); return; }
      if (playingVideo) { setPlayingVideo(null); return; }
      if (photoLightboxStudent) { setPhotoLightboxStudent(null); return; }
      if (showPaymentModal) { setShowPaymentModal(false); return; }
      if (isMobileMenuOpen) { setIsMobileMenuOpen(false); return; }
      if (viewMode === 'app' && activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        document.getElementById('student-scroll-area')?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (_isAppMode && viewMode === 'auth' && appAuthStep !== 'email') {
        resetAppAcademy();
        return;
      }
      CapApp.minimizeApp().catch(() => {});
    }).then((h) => { handle = h; }).catch(() => {});
    return () => {
      active = false;
      handle?.remove();
    };
  }, [selectedStudent, playingVideo, photoLightboxStudent, showPaymentModal, isMobileMenuOpen, viewMode, activeTab, appAuthStep]);
  const [isSendingNotice, setIsSendingNotice] = useState(false);
  const [isAddingNews, setIsAddingNews] = useState(false);
  const [newNewsData, setNewNewsData] = useState({ 
    title: '', 
    body: '', 
    img: '', 
    link: '#', 
    label: 'Noticias del Dojo', 
    date: new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }),
    stats: [{ label: 'Evento', text: '' }]
  });
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [, setIsEditingStudent] = useState(false);
  const [studentNewPassword, setStudentNewPassword] = useState('');
  const [studentScheduleDay, setStudentScheduleDay] = useState<string>('ALL');
  const [studentDarkMode, setStudentDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dp_student_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const toggleStudentDarkMode = () => {
    setStudentDarkMode((prev) => {
      const next = !prev;
      try { localStorage.setItem('dp_student_theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
      return next;
    });
  };
  const [adminDarkMode, setAdminDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dp_admin_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const toggleAdminDarkMode = () => {
    setAdminDarkMode((prev) => {
      const next = !prev;
      try { localStorage.setItem('dp_admin_theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
      return next;
    });
  };

  // Body scroll lock effect for iOS / Web to prevent background scroll and WebKit crashes
  useEffect(() => {
    const isAnyModalOpen = !!(
      selectedStudent ||
      showPaymentModal ||
      isAddingStudent ||
      isSendingNotice ||
      photoLightboxStudent ||
      isAddingVideo ||
      isAddingNews ||
      isAddingGallery ||
      rawImageForCrop ||
      showStudentAccess
    );
    if (isAnyModalOpen) {
      document.documentElement.classList.add('modal-open');
      document.body.classList.add('modal-open');
      return () => {
        document.documentElement.classList.remove('modal-open');
        document.body.classList.remove('modal-open');
      };
    }
  }, [
    selectedStudent,
    showPaymentModal,
    isAddingStudent,
    isSendingNotice,
    photoLightboxStudent,
    isAddingVideo,
    isAddingNews,
    isAddingGallery,
    rawImageForCrop,
    showStudentAccess
  ]);

  // Password recovery state
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [showLaSerenaInviteModal, setShowLaSerenaInviteModal] = useState(false);
  const [myLaSerenaSub, setMyLaSerenaSub] = useState<{
    mp_preapproval_id: string;
    status: string;
    plan_label: string;
    charge_amount: number;
    next_payment_date?: string | null;
    init_point?: string | null;
  } | null>(null);
  const [isGeneratingSub, setIsGeneratingSub] = useState(false);
  const [isUpdatingMySub, setIsUpdatingMySub] = useState(false);
  const [paymentMonths, setPaymentMonths] = useState<1 | 2 | 3>(1);
  const [paymentModalTab, setPaymentModalTab] = useState<'single' | 'auto'>('single');

  useEffect(() => {
    if (role !== 'student' || !currentUser?.id || isAllianceSlug(publicAcademy?.slug)) {
      setMyLaSerenaSub(null);
      return;
    }
    let cancelled = false;
    fetch(`${API_URL}/api/mp/subscriptions`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.subscriptions)) return;
        const mine = data.subscriptions.filter((s: any) => String(s.student_id) === String(currentUser.id));
        const best = mine.find((s: any) => s.status === 'authorized')
          || mine.find((s: any) => s.status === 'pending')
          || mine.find((s: any) => s.status === 'paused')
          || mine[0]
          || null;
        setMyLaSerenaSub(best);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [role, currentUser?.id, publicAcademy?.slug]);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryStatus, setRecoveryStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [recoveryMessage, setRecoveryMessage] = useState('');

  const [isNoticeDismissed, setIsNoticeDismissed] = useState(false);
  const [isSendingBirthdays, setIsSendingBirthdays] = useState(false);
  const [categorySavedSuccess, setCategorySavedSuccess] = useState(false);
  const [commTab, setCommTab] = useState<'aviso' | 'cumple' | 'preview'>('aviso');
  const [webTab, setWebTab] = useState<'hero' | 'news' | 'gallery' | 'products'>('hero');
  const [settingsTab, setSettingsTab] = useState<'ninos' | 'adultos' | 'claves'>('claves');

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveNews(prev => (prev + 1) % liveNews.length);
    }, 15000);
    return () => clearInterval(timer);
  }, [liveNews.length]);

  // API Data Loading (Scoped by Sede)
  const fetchDataForSede = async (sedeId: number | null, force = false) => {
    const key = String(sedeId ?? 'all');
    const age = Date.now() - lastPanelAt.current;
    const skip = !force && lastPanelKey.current === key && age < PANEL_TTL_MS;
    if (skip) return;
    lastPanelKey.current = key;
    lastPanelAt.current = Date.now();
    const queryParams = sedeId ? `?sedeId=${sedeId}` : '';

    // Carga ultrarrápida e independiente de videos (< 1 seg)
    fetch(`${API_URL}/api/videos${queryParams}`)
      .then(res => res.json())
      .then(videosData => {
        if (Array.isArray(videosData)) setVideos(videosData);
      })
      .catch(e => console.error("Error cargando videos:", e));

    fetch(`${API_URL}/api/schedule${queryParams}`)
      .then(res => res.json())
      .then(scheduleData => {
        if (Array.isArray(scheduleData) && scheduleData.length) {
          setClassSlots(scheduleData.map((s: ClassSlot) => ({
            ...s,
            capacity: s.capacity === undefined ? defaultCapacity(s.name) : s.capacity,
          })));
        }
      })
      .catch(() => {
        if (publicAcademy?.slug === 'dpdemo') setClassSlots(DEFAULT_SLOTS);
      });

    // Carga independiente de notificaciones
    fetch(`${API_URL}/api/global-notice${queryParams}`)
      .then(res => res.json())
      .then(noticeDataResult => {
        if (noticeDataResult && noticeDataResult.subject) {
          setNoticeData(noticeDataResult);
          setIsNoticeDismissed(false);
        } else {
          setNoticeData({ subject: '', message: '' });
        }
      })
      .catch(() => setNoticeData({ subject: '', message: '' }));

    // Carga paralela de resto de datos del sistema
    try {
      const [studentsRes, newsRes, galleryRes, heroVideosRes, productsRes, siteConfigRes, feesRes, automationRes, discountCatRes, sedesRes] = await Promise.all([
        fetch(`${API_URL}/api/students${queryParams}`),
        fetch(`${API_URL}/api/news${queryParams}`),
        fetch(`${API_URL}/api/gallery${queryParams}`),
        fetch(`${API_URL}/api/hero-videos`),
        fetch(`${API_URL}/api/products`),
        fetch(`${API_URL}/api/site-config`),
        fetch(`${API_URL}/api/fees${queryParams}`),
        fetch(`${API_URL}/api/automation${queryParams}`),
        fetch(`${API_URL}/api/discount-categories${queryParams}`),
        fetch(`${API_URL}/api/sedes`)
      ]);

      // Si el token venció (401), limpiar sesión expirada y llevar al login sin crashear el render
      if (studentsRes.status === 401 || sedesRes.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('role');
        localStorage.removeItem('currentUser');
        localStorage.removeItem('viewMode');
        localStorage.removeItem('activeSedeId');
        setRole('guest');
        setCurrentUser(null);
        setStudents([]);
        setSedes([]);
        setViewMode('auth');
        goAuthUrl();
        return;
      }

      const studentsData = await studentsRes.json().catch(() => []);
      const newsData = await newsRes.json().catch(() => null);
      const galleryData = await galleryRes.json().catch(() => null);
      const heroVideosData = await heroVideosRes.json().catch(() => null);
      const productsData = await productsRes.json().catch(() => null);
      const siteConfigData = await siteConfigRes.json().catch(() => null);
      const feesData = await feesRes.json().catch(() => null);
      const automationData = await automationRes.json().catch(() => null);
      const discountCatData = await discountCatRes.json().catch(() => null);
      const sedesData = await sedesRes.json().catch(() => []);

      const safeStudents: Student[] = studentsRes.ok && Array.isArray(studentsData) ? studentsData : [];
      const safeSedes = sedesRes.ok && Array.isArray(sedesData) ? sedesData : [];

      if (studentsRes.ok && Array.isArray(studentsData)) {
        setStudents(safeStudents);
        const academyCount = Number(studentsRes.headers.get('X-Academy-Student-Count') || safeStudents.length);
        setAcademyStudentCount(academyCount);
      }
      if (sedesRes.ok && Array.isArray(sedesData)) {
        setSedes(safeSedes);
      }
      if (newsRes.ok && Array.isArray(newsData)) setLiveNews(newsData);
      if (galleryRes.ok && Array.isArray(galleryData)) setLiveGallery(galleryData);
      if (heroVideosRes.ok && Array.isArray(heroVideosData)) setLiveHeroVideos(heroVideosData);
      if (productsRes.ok && productsData && typeof productsData === 'object' && !productsData.error) {
        setLiveProducts({ enabled: Boolean(productsData.enabled), whatsapp: productsData.whatsapp || '', items: Array.isArray(productsData.items) ? productsData.items : [] });
      }
      if (siteConfigRes.ok && siteConfigData && typeof siteConfigData === 'object' && !siteConfigData.error) {
        setLiveSiteConfig({
          instagram: siteConfigData.instagram || '',
          motto: siteConfigData.motto || '',
          aboutTitle: siteConfigData.aboutTitle || '',
          aboutBody: siteConfigData.aboutBody || '',
          whatsapp: siteConfigData.whatsapp || '',
          address: siteConfigData.address || '',
          heroSubtitle: siteConfigData.heroSubtitle || '',
          founderBio1: siteConfigData.founderBio1 || '',
          founderBio2: siteConfigData.founderBio2 || '',
          founderQuote: siteConfigData.founderQuote || '',
          photos: (siteConfigData.photos && typeof siteConfigData.photos === 'object') ? siteConfigData.photos : {},
          texts: (siteConfigData.texts && typeof siteConfigData.texts === 'object') ? siteConfigData.texts : {},
          hiddenPlans: Array.isArray(siteConfigData.hiddenPlans) ? siteConfigData.hiddenPlans : undefined,
          hiddenSections: Array.isArray(siteConfigData.hiddenSections) ? siteConfigData.hiddenSections : undefined,
          heroSlides: Array.isArray(siteConfigData.heroSlides) ? siteConfigData.heroSlides : [],
        });
      }
      if (feesRes.ok && feesData && typeof feesData === 'object' && feesData.adults) setFees(feesData);
      if (automationRes.ok && automationData && typeof automationData === 'object' && !automationData.error) setAutomation(automationData);
      if (discountCatRes.ok && Array.isArray(discountCatData)) setDiscountCategories(discountCatData);

      // Cargar promociones activas para Biblioteca, Comunicaciones y Nuevo Alumno
      if (role === 'admin' || role === 'superadmin') {
        fetch(`${API_URL}/api/admin/promotions`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d && Array.isArray(d.promotions)) setAcademyPromotions(d.promotions);
          })
          .catch(() => {});
      }

      // Sync currentUser with fresh data from server (e.g. admin changed payment status)
      const cachedUser = localStorage.getItem('currentUser');
      if (cachedUser && safeStudents.length > 0) {
        const cached = JSON.parse(cachedUser);
        const fresh = safeStudents.find((s: Student) => String(s.id) === String(cached.id));
        if (fresh) {
          setCurrentUser(fresh);
          localStorage.setItem('currentUser', JSON.stringify(fresh));
        }
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };

  useEffect(() => {
    if (viewMode !== 'app') return;
    fetchDataForSede(activeSedeId);
  }, [activeSedeId, viewMode]);

  // Fix 2: Detectar retorno desde Mercado Pago y refrescar datos
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    if (paymentStatus === 'success') {
      window.history.replaceState({}, '', window.location.pathname);
      if (viewMode === 'app') fetchDataForSede(activeSedeId, true);
      alert('✅ ¡Pago realizado con éxito! Tu estado ha sido actualizado.');
    } else if (paymentStatus === 'failure') {
      window.history.replaceState({}, '', window.location.pathname);
      alert('❌ El pago no se pudo completar. Por favor intenta nuevamente.');
    } else if (paymentStatus === 'pending') {
      window.history.replaceState({}, '', window.location.pathname);
      alert('⏳ Tu pago está pendiente de confirmación. Te notificaremos cuando se acredite.');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar datos de la sede activa en localStorage para su uso en la carga (Splash Screen)
  useEffect(() => {
    if (sedes.length > 0) {
      const targetId = role === 'student' ? (currentUser?.sedeId || currentUser?.sede_id || 1) : (activeSedeId || 1);
      const activeSede = sedes.find(s => s.id === Number(targetId));
      if (activeSede) {
        localStorage.setItem('activeSedeName', activeSede.name);
        localStorage.setItem('activeSedeAddress', activeSede.address || '');
      }
    }
  }, [sedes, activeSedeId, role, currentUser]);

  // Si es una sede secundaria (solo cuando la academia tiene más de 1 sede), no permitir Biblioteca ni Sitio Web
  useEffect(() => {
    const isSecondarySede = role === 'admin' && sedes.length > 1 && Number(activeSedeId) !== Number(sedes[0]?.id);
    if (isSecondarySede && ['videos', 'website'].includes(activeTab)) {
      setActiveTab('dashboard');
    }
  }, [activeSedeId, role, activeTab, sedes]);

  // Detectar cuando el usuario vuelve a la app desde Mercado Pago (Capacitor in-app browser)
  // Cierra el browser y refresca los datos automáticamente
  useEffect(() => {
    if (!_isCapacitor) return;
    let listener: any;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive && viewMode === 'app') {
        Browser.close().catch(() => {});
        fetchDataForSede(activeSedeId);
      }
    }).then(l => { listener = l; });
    return () => {
      if (listener) listener.remove();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSedeId, viewMode]);



  const handleSaveSchedule = async (slots: ClassSlot[]) => {
    setSavingSchedule(true);
    try {
      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      const response = await fetch(`${API_URL}/api/schedule${queryParams}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slots })
      });
      if (response.ok) {
        const saved = await response.json().catch(() => slots);
        setClassSlots(Array.isArray(saved) && saved.length ? saved : slots);
        clearPublicCache();
      } else {
        alert('No se pudo guardar el horario.');
      }
    } catch (e) {
      console.error(e);
      alert('Error de conexión al guardar el horario.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const syncWebsite = async (type: 'news' | 'gallery' | 'hero-videos' | 'products' | 'site-config', data: any) => {
    try {
      const endpoint = type === 'hero-videos' ? 'hero-videos' : type;
      const queryParams = (type !== 'hero-videos' && type !== 'products' && type !== 'site-config' && activeSedeId) ? `?sedeId=${activeSedeId}` : '';
      const response = await fetch(`${API_URL}/api/${endpoint}${queryParams}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        alert(err.error || 'No se pudo guardar el cambio en el sitio.');
        return false;
      }
      clearPublicCache();
      return true;
    } catch (e) {
      console.error(`Error syncing ${type}:`, e);
      alert('Error de conexión al guardar el sitio.');
      return false;
    }
  };

  const handleUpdateStudent = async (updatedStudent: Student, registerManualPayment = false) => {
    try {
      // Only send fields that exist in the Supabase table
      const payload: any = { id: updatedStudent.id };
      if (registerManualPayment === true) payload.registerManualPayment = true;
      if (updatedStudent.name !== undefined) payload.name = updatedStudent.name;
      if (updatedStudent.email !== undefined) payload.email = updatedStudent.email;
      if (updatedStudent.phone !== undefined) payload.phone = updatedStudent.phone;
      if (updatedStudent.password !== undefined) payload.password = updatedStudent.password;
      if (updatedStudent.belt !== undefined) payload.belt = updatedStudent.belt;
      if (updatedStudent.classesAttended !== undefined) payload.classesAttended = updatedStudent.classesAttended;
      if (updatedStudent.classesToNextBelt !== undefined) payload.classesToNextBelt = updatedStudent.classesToNextBelt;
      if (updatedStudent.isPaid !== undefined) payload.isPaid = updatedStudent.isPaid;
      if (updatedStudent.plan !== undefined) payload.plan = updatedStudent.plan;
      if (updatedStudent.monthlyFee !== undefined) payload.monthlyFee = updatedStudent.monthlyFee;
      if (updatedStudent.birthDate !== undefined) payload.birthDate = updatedStudent.birthDate;
      if (updatedStudent.avatar !== undefined) payload.avatar = updatedStudent.avatar;
      if (updatedStudent.history !== undefined) payload.history = updatedStudent.history;
      if (updatedStudent.lastPaymentDate !== undefined) payload.lastPaymentDate = updatedStudent.lastPaymentDate;
      if (updatedStudent.lastPaymentMonth !== undefined) payload.lastPaymentMonth = updatedStudent.lastPaymentMonth;
      if (updatedStudent.scheduledClasses !== undefined) payload.scheduledClasses = updatedStudent.scheduledClasses;
      if (updatedStudent.joinDate !== undefined) payload.joinDate = updatedStudent.joinDate;
      if (updatedStudent.lastGrade !== undefined) payload.lastGrade = updatedStudent.lastGrade;
      if (updatedStudent.graduationDate !== undefined) payload.graduationDate = updatedStudent.graduationDate;
      if (updatedStudent.weight !== undefined) payload.weight = updatedStudent.weight;
      if (updatedStudent.gender !== undefined) payload.gender = updatedStudent.gender;
      if (updatedStudent.sedeId !== undefined) payload.sedeId = updatedStudent.sedeId;
      if (updatedStudent.sede_id !== undefined) payload.sedeId = updatedStudent.sede_id;
      if (updatedStudent.progress !== undefined) payload.progress = updatedStudent.progress;
      const prevStudent = students.find((s) => String(s.id) === String(updatedStudent.id));
      const hasExplicitBillingStart = Boolean(updatedStudent.ficha && Object.prototype.hasOwnProperty.call(updatedStudent.ficha, 'billingStartDate'))
        || Object.prototype.hasOwnProperty.call(updatedStudent, 'billingStartDate');
      const nextBillingStart = hasExplicitBillingStart
        ? String(updatedStudent.ficha?.billingStartDate ?? updatedStudent.billingStartDate ?? '').trim()
        : undefined;
      payload.ficha = {
        tutorName: updatedStudent.tutorName ?? prevStudent?.tutorName ?? '',
        tutorEmail: updatedStudent.tutorEmail ?? prevStudent?.tutorEmail ?? '',
        tutorPhone: updatedStudent.tutorPhone ?? prevStudent?.tutorPhone ?? '',
        tutorRelation: updatedStudent.tutorRelation ?? prevStudent?.tutorRelation ?? '',
        emergencyName: updatedStudent.emergencyName ?? prevStudent?.emergencyName ?? '',
        emergencyPhone: updatedStudent.emergencyPhone ?? prevStudent?.emergencyPhone ?? '',
        emergencyRelation: updatedStudent.emergencyRelation ?? prevStudent?.emergencyRelation ?? '',
        allergies: updatedStudent.allergies ?? prevStudent?.allergies ?? '',
        discipline: updatedStudent.discipline ?? prevStudent?.discipline ?? '',
        ...(nextBillingStart !== undefined ? { billingStartDate: nextBillingStart } : {}),
      };

      const response = await fetch(`${API_URL}/api/students/${updatedStudent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        const resData = await response.json().catch(() => ({}));
        const mergedStudent = { 
          ...students.find(s => String(s.id) === String(updatedStudent.id)), 
          ...updatedStudent,
          ...resData 
        };
        setStudents(prev => prev.map(s => String(s.id) === String(updatedStudent.id) ? mergedStudent : s));
        if (selectedStudent && String(selectedStudent.id) === String(updatedStudent.id)) {
          setSelectedStudent(mergedStudent);
        }
        setIsEditingStudent(false);
        if (currentUser && String(currentUser.id) === String(updatedStudent.id)) {
          setCurrentUser(mergedStudent);
          localStorage.setItem('currentUser', JSON.stringify(mergedStudent));
        }
        return true;
      } else {
        const errData = await response.json().catch(() => ({}));
        console.error('Server error:', errData);
        alert(errData.error || '❌ Error al guardar los cambios. Revisa la consola.');
        return false;
      }
    } catch (error) {
      console.error("Error updating student:", error);
      alert('❌ Error de conexión al guardar.');
      return false;
    }
  };



  const handleDeleteStudent = async (studentId: string) => {
    if (DEMO_LOCK) {
      demoAlert('students');
      return;
    }
    const student = students.find((s) => String(s.id) === String(studentId));
    const name = student?.name || 'este alumno';
    if (!window.confirm(`¿Eliminar a ${name}? Esta acción no se puede deshacer.`)) return;
    try {
      const response = await fetch(`${API_URL}/api/students/${encodeURIComponent(studentId)}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        alert(err.error || 'No se pudo eliminar el alumno.');
        return;
      }
      setStudents((prev) => prev.filter((s) => String(s.id) !== String(studentId)));
      setSelectedStudent(null);
      setIsEditingStudent(false);
    } catch (error) {
      console.error('Error deleting student:', error);
      alert('Error de conexión al eliminar.');
    }
  };


  const handleGenericImageUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (url: string) => void) => {
    if (!PHOTO_UPLOADS_ALLOWED) {
      alert(PHOTO_LOCK_MESSAGE);
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    uploadAcademyFile(API_URL, file)
      .then(callback)
      .catch((err) => alert(err?.message || 'No se pudo subir la imagen.'));
  };

  // Helper: saber si un alumno ya pagó en el mes actual
  const hasAlreadyPaidThisMonth = (student: Student): boolean => {
    const currentMonth = new Date().toISOString().substring(0, 7); // "2026-07"
    // Bloquear si pagó este mes O si tiene pagos adelantados a meses futuros
    return !!(student.isPaid && student.lastPaymentMonth &&
      student.lastPaymentMonth.substring(0, 7) >= currentMonth);
  };


  const handleCreatePaymentLink = async (studentsOrStudent: Student | Student[], months: 1 | 2 | 3 = 1) => {
    const isGroup = Array.isArray(studentsOrStudent);
    const studentsToPay = isGroup ? studentsOrStudent : [studentsOrStudent];
    const cleanMonths = isGroup ? 1 : months;
    const isAdvance = !isGroup && (cleanMonths > 1 || Boolean((studentsOrStudent as Student).isPaid));

    // Guard solo para pagos grupales o normales no adelantados
    if (!isAdvance) {
      const alreadyPaid = studentsToPay.filter(s => hasAlreadyPaidThisMonth(s));
      if (alreadyPaid.length > 0) {
        const s = alreadyPaid[0];
        alert(`✅ ${s.name} ya tiene sus pagos al día hasta ${s.lastPaymentMonth}.`);
        return;
      }
    }

    setIsGeneratingPayment(true);
    try {
      const amount = studentsToPay.reduce((acc: number, s: Student) => {
        const pp = !s.isPaid ? s.ficha?.pendingPromo : null;
        const unit = pp && Number(pp.totalCharge) > 0 ? Number(pp.totalCharge) : Number(s.monthlyFee || 0);
        return acc + (pp ? unit : unit * cleanMonths);
      }, 0);
      if (amount <= 0) {
        alert("⚠️ No hay mensualidades asignadas o el monto es cero.");
        return;
      }

      const response = await fetch(`${API_URL}/api/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student: !isGroup ? {
            id: (studentsOrStudent as Student).id,
            name: (studentsOrStudent as Student).name,
            email: (studentsOrStudent as Student).email || "test_user_123@testuser.com",
            sedeId: (studentsOrStudent as Student).sedeId || (studentsOrStudent as Student).sede_id
          } : undefined,
          students: isGroup ? studentsToPay.map(s => ({
            id: s.id,
            name: s.name,
            email: s.email || "test_user_123@testuser.com",
            monthlyFee: Number(s.monthlyFee || 0),
            sedeId: s.sedeId || s.sede_id
          })) : undefined,
          amount,
          months: cleanMonths,
          isAdvance,
          withSurcharge: passFeeToStudent
        })
      });

      const data = await response.json();

      if (data.init_point) {
        // Redirigir de inmediato
        if (_isCapacitor) {
          await Browser.open({ url: data.init_point, presentationStyle: 'popover' });
        } else {
          if (isIOSStandalone) {
            alert("💡 Estás ingresando desde un marcador de inicio de iPhone. Serás redirigido a Safari para procesar tu pago de forma segura.");
          }
          // En Web y PWA, usar window.location.href directamente para evitar que Android/iOS abra múltiples apps
          window.location.href = data.init_point;
        }
        setShowPaymentModal(false);
      } else if (response.status === 400 && data.error) {
        alert(`⚠️ ${data.error}`);
      } else {
        alert("❌ Error: No se pudo generar el link de pago. Verifica tu conexión.");
      }
    } catch (error) {
      alert("❌ Error de red: No se pudo contactar al servidor de pagos.");
    } finally {
      setIsGeneratingPayment(false);
    }
  };

  const handleCreateStudentSubscription = async (student: Student) => {
    if (!student || isGeneratingSub) return;
    const baseFee = Number(student.monthlyFee || 0);
    if (baseFee < 1000) {
      alert("⚠️ Tu plan actual no tiene un monto mensual válido para suscripción.");
      return;
    }
    setIsGeneratingSub(true);
    try {
      const response = await fetch(`${API_URL}/api/mp/create-subscription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.id,
          planLabel: student.plan || 'Plan Mensual Full',
          amount: baseFee,
          payerEmail: student.email || undefined,
          sedeId: student.sedeId || student.sede_id || activeSedeId || undefined,
          withSurcharge: passFeeToStudent,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.init_point) {
        if (_isCapacitor) {
          await Browser.open({ url: data.init_point, presentationStyle: 'popover' });
        } else {
          window.location.href = data.init_point;
        }
        setShowPaymentModal(false);
      } else {
        alert(`⚠️ ${data.error || 'No se pudo generar la suscripción mensual en Mercado Pago.'}`);
      }
    } catch {
      alert("❌ Error de red: No se pudo contactar al servidor de suscripciones.");
    } finally {
      setIsGeneratingSub(false);
    }
  };

  const handleUpdateMySubscription = async (action: 'pause' | 'resume' | 'cancel') => {
    if (!myLaSerenaSub?.mp_preapproval_id || isUpdatingMySub) return;
    const msg = action === 'cancel'
      ? '¿Cancelar tu pago automático mensual?'
      : action === 'pause'
        ? '¿Pausar tu pago automático mensual?'
        : '¿Reactivar tu pago automático mensual?';
    if (!window.confirm(msg)) return;
    setIsUpdatingMySub(true);
    try {
      const res = await fetch(`${API_URL}/api/mp/subscriptions/${encodeURIComponent(myLaSerenaSub.mp_preapproval_id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.subscription) {
        setMyLaSerenaSub(data.subscription);
      } else {
        alert(data.error || 'No se pudo actualizar la suscripción.');
      }
    } catch {
      alert('Error de red al actualizar la suscripción.');
    } finally {
      setIsUpdatingMySub(false);
    }
  };

  const openPaymentModal = (target: Student | Student[], initialTab: 'single' | 'auto' = 'single') => {
    const arr = Array.isArray(target) ? target : [target];
    const hasCharge = arr.some((s) => {
      const pp = !s.isPaid ? s.ficha?.pendingPromo : null;
      return (pp && Number(pp.totalCharge) > 0) || Number(s.monthlyFee || 0) > 0;
    });
    if (!hasCharge) return;
    setPaymentMonths(1);
    setPaymentModalTab(initialTab);
    setPaymentModalTarget(target);
    setShowPaymentModal(true);
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setIsGeneratingPayment(false);
  };

  const passFeeToStudent = publicAcademy?.mpPassFee !== false;
  const MP_COMMISSION_RATE = 0.03212;
  const MP_IVA = 0.19;
  const getEffectiveRate = () => MP_COMMISSION_RATE * (1 + MP_IVA);
  const getSurcharge = (baseAmount: number) => {
    if (!passFeeToStudent) {
      return { charged: baseAmount, surcharge: 0, rate: 0 };
    }
    const rate = getEffectiveRate();
    const charged = Math.ceil(baseAmount / (1 - rate));
    return { charged, surcharge: charged - baseAmount, rate };
  };
  const refreshPromotionsAndCategories = async () => {
    try {
      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      const [pRes, cRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/promotions`).catch(() => null),
        fetch(`${API_URL}/api/discount-categories${queryParams}`).catch(() => null),
      ]);
      if (pRes?.ok) {
        const pd = await pRes.json().catch(() => null);
        if (pd && Array.isArray(pd.promotions)) setAcademyPromotions(pd.promotions);
      }
      if (cRes?.ok) {
        const cd = await cRes.json().catch(() => null);
        if (Array.isArray(cd)) setDiscountCategories(cd);
      }
    } catch { /* noop */ }
  };

  const [newStudentData, setNewStudentData] = useState({ name: '', email: '', phone: '', birthDate: '', documentId: '', belt: 'WHITE' as Belt, plan: '3', monthlyFee: 40000, discountCategory: '', discountPercentage: 0, promoId: '', sedeId: '', chargeEnrollment: false, billingStartDate: '' });
  const [showNewStudentExtras, setShowNewStudentExtras] = useState(false);
  const [discountCategories, setDiscountCategories] = useState<string[]>(['Convenio Bomberos', 'Profesor', 'Becados']);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [fees, setFees] = useState<PlanFees>({
    adults: { '1': 20000, '1x': 20000, '2': 25000, '3': 35000, '4': 40000, 'Ilimitado': 45000 },
    kids: { '1': 18000, '1x': 18000, '2': 25000, '3': 35000, '4': 40000, 'Ilimitado': 45000 }
  });

  const handleSaveFees = async (updatedFees: PlanFees) => {
    try {
      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      await fetch(`${API_URL}/api/fees${queryParams}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedFees)
      });
    } catch (e) {
      console.error("Error saving fees:", e);
    }
  };

  const handleSyncAllianceBilling = async (
    studentId: string,
    patch: {
      plan?: string;
      monthlyFee?: number;
      isPaid?: boolean;
      lastPaymentDate?: string;
      lastPaymentMonth?: string;
      paymentMethod?: string;
    }
  ) => {
    const existing = students.find((s) => s.id === studentId) || (currentUser?.id === studentId ? currentUser : null);
    const nextHistory = Array.isArray(existing?.history) ? [...existing.history] : [];
    if (patch.isPaid && patch.paymentMethod && patch.lastPaymentDate) {
      nextHistory.push({
        date: patch.lastPaymentDate,
        status: 'Completado',
        amount: patch.monthlyFee ?? existing?.monthlyFee ?? 70000,
        method: patch.paymentMethod,
        transaction_id: `KLAP-SIM-${Date.now().toString().slice(-6)}`,
      } as any);
    }
    const applyPatch = (s: Student): Student => ({
      ...s,
      ...(patch.plan !== undefined ? { plan: patch.plan } : {}),
      ...(patch.monthlyFee !== undefined ? { monthlyFee: patch.monthlyFee } : {}),
      ...(patch.isPaid !== undefined ? { isPaid: patch.isPaid } : {}),
      ...(patch.lastPaymentDate !== undefined ? { lastPaymentDate: patch.lastPaymentDate } : {}),
      ...(patch.lastPaymentMonth !== undefined ? { lastPaymentMonth: patch.lastPaymentMonth } : {}),
      history: nextHistory,
    });
    setStudents((prev) => prev.map((s) => (s.id === studentId ? applyPatch(s) : s)));
    if (currentUser && currentUser.id === studentId) {
      const updated = applyPatch(currentUser);
      setCurrentUser(updated);
      localStorage.setItem('currentUser', JSON.stringify(updated));
    }
    try {
      await fetch(`${API_URL}/api/students/${studentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(patch.plan !== undefined ? { plan: patch.plan } : {}),
          ...(patch.monthlyFee !== undefined ? { monthlyFee: patch.monthlyFee } : {}),
          ...(patch.isPaid !== undefined ? { isPaid: patch.isPaid } : {}),
          ...(patch.lastPaymentDate !== undefined ? { lastPaymentDate: patch.lastPaymentDate } : {}),
          ...(patch.lastPaymentMonth !== undefined ? { lastPaymentMonth: patch.lastPaymentMonth } : {}),
          history: nextHistory,
        }),
      });
    } catch (e) {
      console.error('Error syncing Alliance billing:', e);
    }
  };

  const handleOpenAddStudent = () => {
    const isNs = publicAcademy?.slug === 'northsidefightclub';
    const isRanas = publicAcademy?.slug === 'ranasjiujitsu';
    const isLaSerena = publicAcademy?.slug === 'escueladeboxeolaserena';
    const isNavarrete = publicAcademy?.slug === 'boxingclubnavarrete';
    const isKodomo = String(publicAcademy?.slug || '').toLowerCase().includes('kodomo');
    const isAlliance = isAllianceSlug(publicAcademy?.slug);
    setNewStudentData({
      name: '',
      email: '',
      phone: '',
      birthDate: '',
      documentId: '',
      belt: 'WHITE' as Belt,
      plan: isAlliance
        ? 'alliance_adult_auto_annual'
        : isNs
          ? 'BJJ'
          : isLaSerena
            ? 'Plan Mensual Full'
            : isNavarrete
              ? 'Boxeo'
              : (isRanas || isKodomo)
                ? '2'
                : '3',
      monthlyFee: isAlliance
        ? 70000
        : isNs
          ? 40000
          : isLaSerena
            ? (fees.adults['Plan Mensual Full'] || 42000)
            : isNavarrete
              ? (fees.adults['Boxeo'] || 15000)
              : (isRanas || isKodomo)
                ? (fees.adults['2'] || 35000)
                : (fees.adults['3'] || 40000),
      discountCategory: '',
      discountPercentage: 0,
      promoId: '',
      sedeId: activeSedeId ? activeSedeId.toString() : (sedes[0]?.id ? sedes[0].id.toString() : ''),
      chargeEnrollment: false,
      billingStartDate: '',
    });
    setShowNewStudentExtras(false);
    setIsAddingStudent(true);
  };



  const handleUploadAvatar = () => {
    if (!PHOTO_UPLOADS_ALLOWED) {
      alert(PHOTO_LOCK_MESSAGE);
      return;
    }
    if (!currentUser) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        setAdminCropTargetStudent(null); // ensure we're editing currentUser
        setRawImageForCrop(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  // Admin function: upload avatar for any specific student
  const handleAdminUploadAvatar = (student: Student) => {
    if (!PHOTO_UPLOADS_ALLOWED) {
      alert(PHOTO_LOCK_MESSAGE);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        setAdminCropTargetStudent(student);
        setRawImageForCrop(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleSaveCrop = async () => {
    // Determine who we're saving for: admin editing a student, or currentUser editing themselves
    const targetStudent = adminCropTargetStudent || currentUser;
    if (!cropImageObj || !targetStudent) return;
    setIsCroppingSave(true);
    try {
      const imgW = cropImageObj.naturalWidth || cropImageObj.width;
      const imgH = cropImageObj.naturalHeight || cropImageObj.height;
      if (!imgW || !imgH) throw new Error('Invalid image dimensions');

      const C = 250; // UI Cropper viewport size
      const s0 = C / Math.min(imgW, imgH);
      const scale = s0 * cropZoom;
      
      const W = imgW * scale;
      const H = imgH * scale;
      
      const left = (C - W) / 2 + cropOffset.x;
      const top = (C - H) / 2 + cropOffset.y;

      // Source rectangle in original image coordinates
      const sx = -left / scale;
      const sy = -top / scale;
      const sWidth = C / scale;
      const sHeight = C / scale;

      const TARGET_SIZE = 512;
      const canvas = document.createElement('canvas');
      canvas.width = TARGET_SIZE;
      canvas.height = TARGET_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context error');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.drawImage(cropImageObj, sx, sy, sWidth, sHeight, 0, 0, TARGET_SIZE, TARGET_SIZE);

      const webpUrl = canvas.toDataURL('image/webp', 0.85);
      const dataUrl = webpUrl.startsWith('data:image/webp') ? webpUrl : canvas.toDataURL('image/jpeg', 0.85);
      const avatarUrl = await uploadAcademyDataUrl(API_URL, dataUrl);

      const updatedStudent = { ...targetStudent, avatar: avatarUrl } as Student;
      
      const saveResponse = await fetch(`${API_URL}/api/students/${targetStudent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: avatarUrl })
      });

      if (saveResponse.ok) {
        // Update students list
        setStudents(prev => prev.map(s => s.id === targetStudent.id ? updatedStudent : s));
        // If we edited the currently logged-in student, update currentUser too
        if (currentUser?.id === targetStudent.id) {
          setCurrentUser(updatedStudent);
        }
        // If admin was editing a selected student, update selectedStudent view
        if (adminCropTargetStudent && selectedStudent?.id === targetStudent.id) {
          setSelectedStudent(updatedStudent);
        }
        setRawImageForCrop(null);
        setAdminCropTargetStudent(null);
        alert('✅ Foto de perfil actualizada con éxito.');
      } else {
        alert('❌ Error al guardar la foto de perfil en el servidor.');
      }
    } catch (error) {
      console.error('Error saving cropped avatar:', error);
      alert(error instanceof Error ? error.message : 'Error al procesar la imagen.');
    } finally {
      setIsCroppingSave(false);
    }
  };

  const [automation, setAutomation] = useState<AutomationConfig>({ reminderDay: 5, reminderEnabled: true, mercadoPago: true, transfer: true, patEnabled: true, patCycleMode: '30_days_from_first_payment', whatsappTemplate: "Hola {nombre}...", emailTemplate: "Hola {nombre}..." });
  const isPatAllowedForAcademy = !isAllianceSlug(publicAcademy?.slug)
    && (automation?.patEnabled !== false || publicAcademy?.slug === 'escueladeboxeolaserena');

  const handleSaveAutomation = async (updatedAutomation: AutomationConfig) => {
    try {
      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      await fetch(`${API_URL}/api/automation${queryParams}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedAutomation)
      });
    } catch (e) {
      console.error("Error saving automation:", e);
    }
  };
  const calculateAge = (birthDateStr: string | null) => {
    if (!birthDateStr) return 0;
    const parts = birthDateStr.split('-');
    if (parts.length < 3) return 0;
    const birthDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const beltLabels: Record<Belt, string> = BELT_LABELS;
  const planLabels: Record<string, string> = {
    '1': 'Clase Individual',
    '1x': '1x Semana',
    '2': '2x Semana',
    '3': '3x Semana',
    '4': '4x Semana',
    'Ilimitado': publicAcademy?.slug === 'ranasjiujitsu' ? 'Full Rana' : 'Plan Libre',
  };
  const formatCLP = (amount: number) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);

  // Formatea una fecha YYYY-MM-DD → DD/MM/YYYY (o texto corto de mes si se pide)
  const formatDate = (dateStr: string | null | undefined, style: 'numeric' | 'long' | 'short' = 'numeric'): string => {
    if (!dateStr) return 'N/A';
    try {
      // Parsear asegurando hora fija para evitar desfase de zona horaria
      const [y, m, d] = dateStr.split('-').map(Number);
      if (!y || !m || !d) return dateStr;
      const date = new Date(y, m - 1, d);
      if (style === 'numeric') return `${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${y}`;
      if (style === 'short') return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });
      return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch { return dateStr; }
  };


  const handleLogin = async (studentToLogin?: Student & { token?: string }, chosenSlug?: string) => {
    const finishStudent = (loggedStudent: Student & { token?: string }) => {
      if (loggedStudent.token) {
        saveAuthToken(loggedStudent.token);
      }
      setRole('student');
      localStorage.setItem('role', 'student');
      setCurrentUser(loggedStudent);
      localStorage.setItem('currentUser', JSON.stringify(loggedStudent));
      const sId = loggedStudent.sedeId || loggedStudent.sede_id || 1;
      setActiveSedeId(sId);
      localStorage.setItem('activeSedeId', sId.toString());
      setMultiStudentAuthOptions([]);
      setMultiFilialAuthOptions([]);
      const eventNext = consumeEventLoginNext();
      if (eventNext) {
        window.location.assign(eventNext);
        return;
      }
      setViewMode('app');
      fetchDataForSede(sId, true);
    };

    if (studentToLogin) {
      finishStudent(studentToLogin);
      return;
    }

    try {
      setIsLoggingIn(true);
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: authEmail,
          password: authPassword,
          slug: chosenSlug || publicAcademy?.slug || undefined,
          exactSlug: (chosenSlug || _isAppMode) ? true : undefined,
        })
      });
      const data = await response.json();

      if (response.ok && data.success) {
        if (data.selectAcademy && Array.isArray(data.academies) && data.academies.length > 1) {
          setMultiFilialAuthOptions(data.academies);
          return;
        }
        setMultiFilialAuthOptions([]);
        clearPublicCache();
        saveAuthToken(data.token);
        if (data.academy && data.academy.slug) {
          if (_isHubHost || _isAppMode) {
            saveMobileAcademy(data.academy);
          }
          setPublicAcademy(data.academy);
        }
        if (data.role === 'dp_staff') {
          window.location.assign(appPath('/interno'));
          return;
        }
        if (data.role === 'superadmin') {
          setRole('superadmin');
          localStorage.setItem('role', 'superadmin');
          setActiveSedeId(null);
          localStorage.removeItem('activeSedeId');
          setViewMode('app');
          fetchDataForSede(null, true);
        } else if (data.role === 'admin_sede' || data.role === 'admin') {
          setRole('admin');
          localStorage.setItem('role', 'admin');
          const sId = data.sedeId || 1;
          setActiveSedeId(sId);
          localStorage.setItem('activeSedeId', sId.toString());
          setViewMode('app');
          fetchDataForSede(sId, true);
        } else if (data.role === 'student') {
          const serverOptions: (Student & { token?: string })[] = Array.isArray(data.students) ? data.students : [];
          if (serverOptions.length > 1) {
            setMultiStudentAuthOptions(serverOptions);
          } else {
            finishStudent(serverOptions[0] || data.student);
          }
        }
      } else {
        alert(data.error || 'Correo o contraseña incorrecta');
      }
    } catch (e) {
      console.error('Error logging in:', e);
      alert('Error de conexión al iniciar sesión');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const selectAppAcademy = (academy: PublicAcademy) => {
    clearMorphTimers();
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    saveMobileAcademy(academy);
    clearPublicCache();
    setDiscoverError('');
    setMorphAcademy(academy);
    setMorphPhase('dismantle');
    const t1 = window.setTimeout(() => {
      setPublicAcademy(academy);
      setAppAuthStep('password');
      setMorphPhase('assemble');
    }, 430);
    const t2 = window.setTimeout(() => {
      setMorphPhase('idle');
      setMorphAcademy(null);
    }, 920);
    morphTimersRef.current = [t1, t2];
  };

  const resetAppAcademy = () => {
    clearMorphTimers();
    setMorphPhase('idle');
    setMorphAcademy(null);
    saveMobileAcademy(null);
    clearPublicCache();
    setPublicAcademy({ marketing: true });
    setStudents([]);
    setSedes([]);
    setVideos([]);
    setClassSlots([]);
    setLiveNews([]);
    setLiveGallery([]);
    setSelectedStudent(null);
    setAcademyStudentCount(0);
    lastPanelAt.current = 0;
    lastPanelKey.current = '';
    setDiscoveredAcademies([]);
    setAuthPassword('');
    setDiscoverError('');
    setAppAuthStep('email');
  };

  const handleDiscoverAcademy = async () => {
    if (isDiscovering) return;
    const cleanEmail = authEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setDiscoverError('Ingresa un correo electrónico válido.');
      return;
    }
    setIsDiscovering(true);
    setDiscoverError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo consultar tu academia.');
      const list = Array.isArray(data.academies) ? (data.academies as PublicAcademy[]) : [];
      if (list.length === 1) {
        selectAppAcademy(list[0]);
      } else if (list.length > 1) {
        setDiscoveredAcademies(list);
        setAppAuthStep('pick');
      } else {
        setDiscoverError(data.message || 'No encontramos una academia activa asociada a ese correo. Verifica con tu academia o solicita acceso a la demo.');
      }
    } catch (e: any) {
      setDiscoverError(e?.message || 'Error de conexión al buscar tu academia.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleRecoverPassword = async () => {
    if (!recoveryEmail.trim()) return;
    setRecoveryStatus('loading');
    setRecoveryMessage('');
    try {
      const res = await fetch(`${API_URL}/api/recover-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recoveryEmail.trim(),
          slug: publicAcademy?.slug || undefined,
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setRecoveryStatus('success');
        setRecoveryMessage(data.message || 'Si el correo está registrado, recibirás un email con tus datos de acceso.');
      } else {
        setRecoveryStatus('error');
        setRecoveryMessage(data.error || 'Error al procesar la solicitud.');
      }
    } catch (e) {
      setRecoveryStatus('error');
      setRecoveryMessage('Error de conexión. Verifica tu internet e intenta nuevamente.');
    }
  };

  const handleUpdateStudentPassword = async () => {
    if (!studentNewPassword || !currentUser) return;
    const updated = { ...currentUser, password: studentNewPassword };
    try {
      await fetch(`${API_URL}/api/students/${currentUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: studentNewPassword })
      });
      setCurrentUser(updated);
      setStudents(prev => prev.map(s => s.id === updated.id ? updated : s));
      setStudentNewPassword('');
      alert('✅ Contraseña actualizada exitosamente.');
    } catch (e) {
      console.error('Error updating password:', e);
      alert('❌ Error al actualizar la contraseña.');
    }
  };

  const handleAddStudent = async () => {
    if (!newStudentData.name || !newStudentData.email || !newStudentData.phone) {
      alert("Por favor completa los campos principales (Nombre, Correo, Teléfono).");
      return;
    }

    const finalSedeId = role === 'superadmin'
      ? (newStudentData.sedeId ? Number(newStudentData.sedeId) : (activeSedeId || sedes[0]?.id || null))
      : (activeSedeId || sedes[0]?.id || 1);

    if (!finalSedeId) {
      alert("Por favor selecciona una Sede para el nuevo alumno.");
      return;
    }

    const existingStudentSameEmail = students.find(s => s.email && s.email.trim().toLowerCase() === newStudentData.email.trim().toLowerCase());
    const generatedPassword = existingStudentSameEmail?.password || Math.random().toString(36).slice(-6).toUpperCase();
    
    let finalPlan = newStudentData.plan;
    let finalFee = newStudentData.monthlyFee;

    if (newStudentData.discountPercentage > 0 && newStudentData.discountCategory) {
        finalPlan = `${finalPlan} (Desc. ${newStudentData.discountPercentage}% - ${newStudentData.discountCategory})`;
        finalFee = Math.round(newStudentData.monthlyFee * (1 - newStudentData.discountPercentage / 100));
    }

    const isNsAdd = publicAcademy?.slug === 'northsidefightclub';
    const cleanBillingStart = newStudentData.billingStartDate ? newStudentData.billingStartDate.trim().slice(0, 10) : '';
    const newStudent = { 
      name: newStudentData.name, 
      email: newStudentData.email, 
      phone: newStudentData.phone, 
      birthDate: newStudentData.birthDate, 
      documentId: newStudentData.documentId, 
      belt: newStudentData.belt, 
      plan: finalPlan, 
      monthlyFee: finalFee, 
      classesAttended: 0, 
      classesToNextBelt: 40, 
      isPaid: false, 
      history: [], 
      lastPaymentMonth: '', 
      password: generatedPassword,
      sedeId: finalSedeId,
      ...(isNsAdd || cleanBillingStart ? {
        ficha: {
          ...(isNsAdd ? {
            discipline: newStudentData.plan,
            enrollmentPaid: !newStudentData.chargeEnrollment,
          } : {}),
          ...(cleanBillingStart ? { billingStartDate: cleanBillingStart } : {}),
        }
      } : {}),
    };

    try {
      const response = await fetch(`${API_URL}/api/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStudent)
      });
      if (response.ok) {
        let savedStudent = await response.json();
        const capWarning = savedStudent.capWarning;
        delete savedStudent.capWarning;
        if (newStudentData.promoId) {
          try {
            const pRes = await fetch(`${API_URL}/api/admin/promotions/${newStudentData.promoId}/assign-student`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ studentId: savedStudent.id, markPaidNow: false }),
            });
            if (pRes.ok) {
              const pd = await pRes.json().catch(() => null);
              if (pd?.student) savedStudent = pd.student;
              refreshPromotionsAndCategories();
            }
          } catch { /* noop */ }
        }
        setStudents([...students, savedStudent]);
        if (typeof capWarning?.count === 'number') setAcademyStudentCount(capWarning.count);
        const defaultAfterPlan = publicAcademy?.slug === 'escueladeboxeolaserena'
          ? 'Plan Mensual Full'
          : publicAcademy?.slug === 'boxingclubnavarrete'
            ? 'Boxeo'
            : publicAcademy?.slug === 'kodomosensei'
              ? '2'
              : isNsAdd
                ? 'BJJ'
                : '3';
        const defaultAfterFee = publicAcademy?.slug === 'escueladeboxeolaserena'
          ? (fees.adults['Plan Mensual Full'] || 42000)
          : publicAcademy?.slug === 'boxingclubnavarrete'
            ? (fees.adults['Boxeo'] || 15000)
            : publicAcademy?.slug === 'kodomosensei'
              ? (fees.adults['2'] || 35000)
              : isNsAdd
                ? (fees.adults['BJJ'] || 40000)
                : (fees.adults['3'] || 40000);
        setNewStudentData({ name: '', email: '', phone: '', birthDate: '', documentId: '', belt: 'WHITE' as Belt, plan: defaultAfterPlan, monthlyFee: defaultAfterFee, discountCategory: '', discountPercentage: 0, promoId: '', sedeId: '', chargeEnrollment: false, billingStartDate: '' });
        setShowNewStudentExtras(false);
        setIsAddingStudent(false);
        if (existingStudentSameEmail) {
          alert(`Alumno familiar registrado. Se asignó la misma clave de acceso para vincular las cuentas.${capWarning ? `\n\nAviso: la academia tiene ${capWarning.count} alumnos (referencia ${capWarning.softCap}). El alta no se corta.` : ''}`);
        } else {
          alert(`Alumno registrado.\n\nClave provisional: ${generatedPassword}${capWarning ? `\n\nAviso: la academia tiene ${capWarning.count} alumnos (referencia ${capWarning.softCap}). El alta no se corta.` : ''}`);
        }
      } else {
        const errData = await response.json().catch(() => ({}));
        alert(`❌ Error al registrar alumno: ${errData.error || 'Error desconocido'}`);
      }
    } catch (error) {
      console.error("Error adding student:", error);
      alert("❌ Error de conexión al registrar alumno.");
    }
  };

  const handleSendMassNotice = async () => {
    try {
      const response = await fetch(`${API_URL}/api/admin/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(noticeData)
      });
      if (response.ok) {
        alert('✅ Mensaje enviado exitosamente. Los alumnos lo verán al entrar al portal.');
        setIsSendingNotice(false);
      } else {
        alert('❌ Error al enviar el mensaje.');
      }
    } catch (e) {
      console.error("Error broadcast:", e);
      alert('❌ Error de conexión.');
    }
  };

  const handleSendPaymentReminder = async (student: Student) => {
    try {
      const response = await fetch(`${API_URL}/api/students/${student.id}/send-payment-reminder`, {
        method: 'POST',
      });
      if (response.ok) {
        alert(`✅ Recordatorio de cobra enviado a ${student.name}`);
      } else {
        alert('❌ Error al enviar el recordatorio');
      }
    } catch (error) {
      console.error("Error sending payment reminder:", error);
      alert('❌ Error de red al intentar enviar');
    }
  };

  const handleSendBirthdayGreetings = async () => {
    try {
      setIsSendingBirthdays(true);
      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      const res = await fetch(`${API_URL}/api/admin/check-birthdays${queryParams}`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        alert(`🎂 ¡Operación exitosa!\n\n${data.message}`);
      } else {
        alert('❌ Hubo un problema al procesar los saludos.');
      }
    } catch (e) {
      console.error("Error sending birthdays:", e);
      alert('❌ Error de conexión con el servidor.');
    } finally {
      setIsSendingBirthdays(false);
    }
  };

  const handleGeneratePasswordsForAll = async () => {
    if (!confirm("¿Deseas generar contraseñas automáticas para TODOS los alumnos que aún no tienen una clave?")) return;
    try {
      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      const response = await fetch(`${API_URL}/api/admin/generate-passwords${queryParams}`, { method: 'POST' });
      const result = await response.json();
      if (result.success) {
        alert(`✅ Se generaron claves para ${result.count} alumnos correctamente en el servidor.`);
        // Recargar datos para ver las claves reflejadas
        window.location.reload(); 
      }
    } catch (e) {
      alert("Error al generar las claves.");
    }
  };

  const handleSendCredentialsByEmail = async (group: 'ALL' | 'KIDS' | 'ADULTS') => {
    if (!confirm(`¿Deseas enviar un correo de bienvenida y credenciales a todo el grupo ${group === 'ALL' ? 'TODOS' : group}?`)) return;
    try {
      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      const response = await fetch(`${API_URL}/api/admin/send-credentials${queryParams}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ageGroup: group })
      });
      const result = await response.json();
      if (result.success) {
        alert(`✅ Emails enviados: ${result.message}`);
      } else {
        alert("Error: " + result.error);
      }
    } catch (e) {
      alert("Error al enviar correos.");
    }
  };


  const handleAddVideo = async () => {
    try {
      let videoThumbnail = 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800'; 
      
      const videoId = getYouTubeID(newVideoData.url);
      if (videoId) {
           videoThumbnail = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
      }

      const payload = { ...newVideoData, thumbnail: videoThumbnail };

      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
      const response = await fetch(`${API_URL}/api/videos${queryParams}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        const savedVideo = await response.json();
        setVideos([...videos, savedVideo]);
        setIsAddingVideo(false);
        setNewVideoData({ title: '', description: '', url: '', thumbnail: '', targetAudience: 'BOTH', category: VIDEO_CATEGORIES[0] });
      }
    } catch (error) {
      console.error("Error adding video:", error);
    }
  };

  // Actualización forzada nativa (Google Play) + recarga automática ante nuevos deploys web
  useEffect(() => {
    let cancelled = false;

    const checkNativeUpdate = async () => {
      if (!_isCapacitor) return;
      try {
        const info = await CapApp.getInfo();
        const appId = String(info?.id || '').trim();
        if (!appId) return;
        const res = await fetch(`${API_URL}/api/app-version?appId=${encodeURIComponent(appId)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const versionTooOld = data?.minVersion && compareSemver(info.version || '0.0.0', data.minVersion) < 0;
        const buildTooOld = Number(data?.minBuild) > 0 && (parseInt(String(info.build || '0'), 10) || 0) < Number(data.minBuild);
        if (versionTooOld || buildTooOld) {
          setForcedUpdate({
            appName: data.appName || info.name || 'DP Academias',
            currentVersion: info.version || '',
            minVersion: data.minVersion || '',
            storeUrl: data.storeUrl || 'https://play.google.com/store/apps/details?id=cl.dpsistemas.academias&hl=es_419',
          });
        }
      } catch { /* ignore */ }
    };

    const checkWebFreshness = async () => {
      if (_isLocalWebHost || typeof window === 'undefined') return;
      try {
        const currentScript = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]');
        const currentMatch = currentScript?.getAttribute('src')?.match(/index-[A-Za-z0-9_-]+\.js/);
        if (!currentMatch) return;
        const res = await fetch(`/index.html?vcheck=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const html = await res.text();
        const remoteMatch = html.match(/index-[A-Za-z0-9_-]+\.js/);
        if (remoteMatch && remoteMatch[0] !== currentMatch[0]) {
          const guardKey = `dp_reloaded_${remoteMatch[0]}`;
          if (sessionStorage.getItem(guardKey)) return;
          sessionStorage.setItem(guardKey, '1');
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          // En Android WebView (Ranapp), window.location.reload() puede re-leer /acceso desde caché de disco;
          // cambiar la query garantiza una petición fresca al HTML nuevo.
          const nextUrl = new URL(window.location.href);
          nextUrl.searchParams.set('_v', remoteMatch[0]);
          window.location.replace(nextUrl.toString());
        } else if (window.location.search.includes('_v=')) {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('_v');
          window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
        }
      } catch { /* ignore */ }
    };

    checkNativeUpdate();
    checkWebFreshness();

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkNativeUpdate();
        checkWebFreshness();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    let capHandle: { remove: () => void } | null = null;
    if (_isCapacitor) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          checkNativeUpdate();
          checkWebFreshness();
        }
      }).then((h) => { capHandle = h; }).catch(() => {});
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      capHandle?.remove();
    };
  }, []);

  // ── Splash Screen gate ──────────────────────────────────────────────────────
  if (forcedUpdate) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          background: '#080b10',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          fontFamily: 'Outfit, system-ui, sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '380px',
            background: '#10141e',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '24px',
            padding: '2rem 1.6rem',
            textAlign: 'center',
            boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
          }}
        >
          <img
            src={forcedUpdate.appName === 'Ranapp' ? '/academies/ranasjiujitsu/logo.png' : BRAND.logoMark}
            alt={forcedUpdate.appName}
            style={{ width: '76px', height: '76px', objectFit: 'contain', margin: '0 auto 1.1rem', display: 'block', borderRadius: '18px' }}
          />
          <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--logo-green, #006970)', marginBottom: '0.45rem' }}>
            Actualización requerida
          </div>
          <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.45rem', fontWeight: 900, color: '#ffffff' }}>
            Nueva versión de {forcedUpdate.appName}
          </h2>
          <p style={{ margin: '0 0 1.4rem', fontSize: '0.9rem', lineHeight: 1.5, color: '#cbd5e1' }}>
            Para continuar usando la aplicación con todas las mejoras y correcciones, actualiza a la versión{' '}
            <strong style={{ color: '#ffffff' }}>{forcedUpdate.minVersion}</strong> en Google Play.
          </p>
          <button
            type="button"
            onClick={() => {
              if (_isCapacitor) {
                Browser.open({ url: forcedUpdate.storeUrl }).catch(() => window.open(forcedUpdate.storeUrl, '_blank'));
              } else {
                window.open(forcedUpdate.storeUrl, '_blank');
              }
            }}
            style={{
              width: '100%',
              padding: '0.95rem 1.2rem',
              borderRadius: '14px',
              border: 'none',
              background: 'var(--logo-green, #006970)',
              color: '#ffffff',
              fontSize: '0.92rem',
              fontWeight: 900,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            Actualizar en Google Play
          </button>
          {forcedUpdate.currentVersion && (
            <div style={{ marginTop: '0.9rem', fontSize: '0.74rem', color: '#94a3b8' }}>
              Versión instalada: v{forcedUpdate.currentVersion}
            </div>
          )}
        </div>
      </div>
    );
  }
  const eventSlug = typeof window !== 'undefined'
    ? window.location.pathname.match(new RegExp(`^${appPath('/evento')}/([^/]+)`))?.[1]
    : null;
  if (eventSlug) {
    return <EventPublic slug={decodeURIComponent(eventSlug)} apiUrl={API_URL} />;
  }
  const onboardingToken = onboardingTokenFromPath();
  if (onboardingToken) {
    return <OnboardingPublic token={onboardingToken} apiUrl={API_URL} />;
  }
  if (isInternalRoute()) {
    return <InternalClicks apiUrl={API_URL} />;
  }
  if (isStudentSignupRoute()) {
    return (
      <StudentSignup
        apiUrl={API_URL}
        onGoLogin={() => {
          const prev = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('preview') : null;
          if (_isHubHost && !_isAppMode && !prev) {
            window.location.assign(appPath('/acceso'));
            return;
          }
          const qs = prev ? `?preview=${encodeURIComponent(prev)}` : '';
          window.history.pushState({}, '', `${appPath('/acceso')}${qs}`);
          setViewMode('auth');
        }}
        onSuccessLogin={({ token, student, academy }) => {
          saveAuthToken(token);
          if (_isHubHost && academy?.slug) saveMobileAcademy(academy);
          setPublicAcademy(academy);
          setRole('student');
          localStorage.setItem('role', 'student');
          setCurrentUser(student);
          localStorage.setItem('currentUser', JSON.stringify(student));
          const sId = student.sedeId || student.sede_id || 1;
          setActiveSedeId(sId);
          localStorage.setItem('activeSedeId', sId.toString());
          localStorage.setItem('viewMode', 'app');
          window.history.pushState({}, '', _isHubHost ? appPath('/acceso') : (appPath('/') || '/'));
          setViewMode('app');
          fetchDataForSede(sId, true);
        }}
      />
    );
  }

  const companyPage = typeof window !== 'undefined' ? currentCompanyPage() : null;
  const tenantPreviewHost = typeof window !== 'undefined'
    && window.location.hostname.endsWith('.localhost')
    && window.location.hostname !== 'localhost';
  if (companyPage && !tenantPreviewHost) {
    return (
      <CompanyPage
        page={companyPage}
        onLogin={() => {
          if (_isHubHost && !_isAppMode) {
            window.location.assign(appPath('/acceso'));
            return;
          }
          window.history.pushState({}, '', appPath('/acceso'));
          setViewMode('auth');
        }}
      />
    );
  }

  if (viewMode === 'landing') {
    const currentHost = typeof window !== 'undefined'
      ? window.location.hostname.toLowerCase().replace(/^www\./, '')
      : '';
    const isDpMarketing = currentHost === 'academias.dpsistemas.cl' || currentHost === 'localhost' || currentHost === '127.0.0.1';
    const previewSlug = typeof window !== 'undefined' && (currentHost === 'localhost' || currentHost === '127.0.0.1')
      ? (new URLSearchParams(window.location.search).get('preview') || '').trim().toLowerCase()
      : '';
    if (previewSlug) {
      const normalizedPreview = previewSlug === 'northside'
        ? 'northsidefightclub'
        : (previewSlug === 'ranas'
            ? 'ranasjiujitsu'
            : (previewSlug === 'navarrete'
                ? 'boxingclubnavarrete'
                : (previewSlug === 'laserena' || previewSlug === 'boxeolaserena'
                    ? 'escueladeboxeolaserena'
                    : previewSlug)));
      const PreviewSite = getCustomAcademySite(normalizedPreview);
      if (PreviewSite) {
        const previewAcademy: PublicAcademy = readLocalPreviewAcademy() || {
          id: 1,
          slug: normalizedPreview,
          name: previewSlug,
          logoUrl: '',
          color: '#006970',
          siteMode: 'custom',
          tagline: '',
        };
        return (
          <Suspense fallback={<div style={{ minHeight: '100vh', background: '#050507', color: '#fff', padding: '2rem', fontFamily: 'Outfit, system-ui' }}>Cargando vista previa…</div>}>
            <PreviewSite
              academy={previewAcademy}
              apiUrl={API_URL}
              onLogin={() => {
                saveMobileAcademy(previewAcademy);
                setPublicAcademy(previewAcademy);
                setAppAuthStep('password');
                goAuthUrl();
                setViewMode('auth');
              }}
            />
          </Suspense>
        );
      }
    }
    const waitingTenant = !isDpMarketing && publicAcademy === null;
    if (waitingTenant) {
      return (
        <div style={{ minHeight: '100vh', background: '#040406', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit, system-ui' }}>
          <span className="premium-spinner" style={{ width: '28px', height: '28px', borderTopColor: '#B82626', borderRightColor: 'rgba(255,255,255,0.16)' }} />
        </div>
      );
    }
    if (isTenantAcademy(publicAcademy)) {
      const enterLogin = () => {
        goAuthUrl();
        setViewMode('auth');
      };
      const siteMode = publicAcademy.siteMode || 'landing';
      if (siteMode === 'coming_soon') {
        return <AcademyComingSoon academy={publicAcademy} apiUrl={API_URL} onLogin={enterLogin} />;
      }
      const CustomSite = getCustomAcademySite(publicAcademy.slug);
      if (CustomSite && siteMode !== 'landing') {
        return (
          <Suspense fallback={<div style={{ padding: '2rem', fontFamily: 'Outfit, system-ui' }}>Cargando sitio…</div>}>
            <CustomSite academy={publicAcademy} apiUrl={API_URL} onLogin={enterLogin} />
          </Suspense>
        );
      }
      return <AcademyLanding academy={publicAcademy} apiUrl={API_URL} onLogin={enterLogin} />;
    }
    return <ProductLanding onEnter={() => {
      if (_isHubHost && !_isAppMode) {
        window.location.assign(appPath('/acceso'));
        return;
      }
      goAuthUrl();
      setViewMode('auth');
    }} apiUrl={API_URL} />;
  }

  // --- RENDERING AUTH PAGE ---
  if (viewMode === 'auth') {
    const isHubTenantAuth = _isAppMode || (_isHubHost && (isAuthRoute() || (isTenantAcademy(publicAcademy) && publicAcademy.slug !== 'dpdemo')));
    const isAppDiscover = isHubTenantAuth && appAuthStep !== 'password';
    const isRanasHost = _hostNorm.includes('ranasjiujitsu');
    const appBrandLogo = isAppDiscover
      ? BRAND.logoMark
      : (isTenantAcademy(publicAcademy)
        ? academyLogoSrc(publicAcademy, API_URL)
        : (isRanasHost ? '/academies/ranasjiujitsu/logo.jpeg' : BRAND.logoMark));
    const appBrandName = isAppDiscover
      ? 'DP Academias'
      : (isTenantAcademy(publicAcademy)
        ? publicAcademy.name
        : (isRanasHost ? 'Ranas Jiu-Jitsu' : 'DP Sistemas y Automatizaciones'));
    const rawTenantColor = (isTenantAcademy(publicAcademy) ? publicAcademy.color : '') || '';
    const isRanasAuth = !isAppDiscover && ((isTenantAcademy(publicAcademy) && publicAcademy.slug.toLowerCase().includes('ranas')) || (!publicAcademy && isRanasHost));
    const isNavarreteAuth = !isAppDiscover && isTenantAcademy(publicAcademy) && publicAcademy.slug.toLowerCase().includes('navarrete');
    const isLaSerenaAuth = !isAppDiscover && isTenantAcademy(publicAcademy) && publicAcademy.slug.toLowerCase().includes('laserena');
    const isAllianceAuth = !isAppDiscover && isTenantAcademy(publicAcademy) && publicAcademy.slug.toLowerCase().includes('alliance');
    const isKodomoAuth = !isAppDiscover && isTenantAcademy(publicAcademy) && publicAcademy.slug.toLowerCase().includes('kodomo');
    const isDarkAuth = !isAppDiscover && (isRanasAuth || (isTenantAcademy(publicAcademy) && (
      ['#b82626', '#dc2626', '#b91c1c', '#991b1b', '#d91e18', '#e11d24', '#c81e2b', '#09090b', '#000000', '#111111'].includes(rawTenantColor.toLowerCase())
      || publicAcademy.slug.toLowerCase().includes('northside')
      || isNavarreteAuth
      || isLaSerenaAuth
      || isAllianceAuth
      || isKodomoAuth
    )));
    const authAccent = isRanasAuth
      ? '#34b886'
      : isNavarreteAuth
        ? '#b83c3f'
        : isLaSerenaAuth
          ? '#b83c3f'
          : isAllianceAuth
            ? '#c9a45c'
            : isKodomoAuth
              ? '#d4a348'
              : isDarkAuth
                ? (['#b82626', '#dc2626', '#b91c1c', '#d91e18'].includes(rawTenantColor.toLowerCase()) || publicAcademy?.slug?.toLowerCase().includes('northside')
                    ? '#b83c3f'
                    : (rawTenantColor || '#b83c3f'))
                : 'var(--logo-green)';
    const authTransition = 'background 0.65s cubic-bezier(0.22, 1, 0.36, 1), color 0.5s ease, border-color 0.5s ease, box-shadow 0.5s ease';
    const authPageBg = isDarkAuth ? '#101011' : '#ffffff';
    const authLeftBg = isDarkAuth ? 'linear-gradient(160deg, #19191a 0%, #121213 55%, #0e0e0f 100%)' : '#ffffff';
    const authCardBg = isDarkAuth ? 'linear-gradient(155deg, #212123 0%, #171718 52%, #131314 100%)' : '#ffffff';
    const authCardBorder = (isAllianceAuth || isKodomoAuth) ? '1px solid rgba(212, 163, 72, 0.24)' : (isDarkAuth ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(17,17,17,0.08)');
    const authCardShadow = isDarkAuth ? 'inset 0 1px 0 rgba(255, 255, 255, 0.065), 0 24px 60px rgba(0, 0, 0, 0.55)' : '0 24px 60px rgba(17,17,17,0.08)';
    const authInputBg = isDarkAuth ? '#131314' : '#f8fafc';
    const authInputBorder = isDarkAuth ? 'rgba(255, 255, 255, 0.1)' : '#e2e8f0';
    const authText = isDarkAuth ? '#f0efe9' : '#111111';
    const authMuted = isDarkAuth ? '#9c9b97' : 'rgba(17,17,17,0.55)';
    const authSubtle = isDarkAuth ? '#6f6e6a' : 'rgba(17,17,17,0.48)';

    return (
      <motion.div
        key="auth"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        style={{
          width: '100%',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: window.innerWidth < 1024 ? 'column' : 'row',
          position: 'relative',
          overflowX: 'hidden',
          background: authPageBg,
          transition: authTransition,
        }}>
        {/* Decorative Ambient Glow (radial-gradient puro, cero filter:blur para no saturar GPU móvil) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            background: (isRanasAuth || isNavarreteAuth)
              ? 'none'
              : (isAllianceAuth || isKodomoAuth)
                ? 'radial-gradient(circle at 18% 22%, rgba(217, 155, 38, 0.14) 0%, transparent 45%), radial-gradient(circle at 82% 82%, rgba(217, 155, 38, 0.10) 0%, transparent 48%)'
                : isDarkAuth
                  ? 'radial-gradient(ellipse 75% 42% at 50% -8%, rgba(255, 255, 255, 0.045) 0%, transparent 62%)'
                  : 'radial-gradient(circle at 15% 22%, rgba(0, 105, 112, 0.10) 0%, transparent 45%), radial-gradient(circle at 85% 82%, rgba(0, 105, 112, 0.08) 0%, transparent 48%)',
          }}
        />

        {/* Cortina cinemática de transición DP → Academia (Portal + CSS @keyframes 100% GPU, imposible de trabar en móvil) */}
        {morphAcademy && typeof document !== 'undefined' && createPortal(
          (() => {
            const morphSlug = String(morphAcademy.slug || '').toLowerCase();
            const isMorphRanas = morphSlug.includes('ranas');
            const isMorphAlliance = morphSlug.includes('alliance');
            const isMorphKodomo = morphSlug.includes('kodomo');
            return (
              <div
                key={`curtain-${morphAcademy.slug}`}
                className="dp-morph-curtain"
                style={{
                  background: isMorphRanas
                    ? '#000000'
                    : (isMorphAlliance || isMorphKodomo)
                      ? '#0b0b0b'
                      : morphSlug === 'northsidefightclub'
                        ? 'linear-gradient(135deg, #050507 0%, #17090b 65%, #B82626 100%)'
                        : `linear-gradient(135deg, #050811 0%, ${morphAcademy.color || '#006970'} 100%)`,
                }}
              >
                <img
                  src={academyLogoSrc(morphAcademy, API_URL)}
                  alt={morphAcademy.name || ''}
                  className="dp-morph-curtain-logo"
                  style={isMorphRanas
                    ? {
                        width: '132px',
                        height: '132px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '3px solid #05A86A',
                        boxShadow: '0 18px 50px rgba(0, 0, 0, 0.85)',
                      }
                    : isMorphKodomo
                      ? {
                          width: '132px',
                          height: '132px',
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: '3px solid #D99B26',
                          boxShadow: '0 18px 50px rgba(0, 0, 0, 0.85)',
                        }
                      : isMorphAlliance
                        ? {
                            width: '132px',
                            height: '132px',
                            borderRadius: '50%',
                            objectFit: 'cover',
                          }
                        : undefined}
                />
                <span className="dp-morph-curtain-name">
                  {morphAcademy.name}
                </span>
              </div>
            );
          })(),
          document.body
        )}

        {/* Left Side: Branding (desarme y armado pieza por pieza) */}
        <motion.div
          key={isAppDiscover ? 'brand-dp' : `brand-${publicAcademy?.slug || 'demo'}`}
          style={{ 
            width: window.innerWidth < 1024 ? '100%' : '45%', 
            padding: window.innerWidth < 1024 ? '3rem 2rem 1rem' : '6rem 8rem', 
            display: 'flex', 
            flexDirection: 'column', 
            justifyContent: 'center',
            alignItems: window.innerWidth < 1024 ? 'center' : 'flex-start',
            position: 'relative',
            zIndex: 1,
            color: authText,
            background: authLeftBg,
            borderRight: window.innerWidth >= 1024 && isDarkAuth ? '1px solid rgba(255,255,255,0.06)' : 'none',
            transition: authTransition,
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: -36, scale: 0.78, rotate: -6 }}
            animate={
              morphPhase === 'dismantle'
                ? { opacity: 0, y: -48, x: -24, scale: 0.72, rotate: -10 }
                : { opacity: 1, y: 0, x: 0, scale: 1, rotate: 0 }
            }
            transition={{ type: 'spring', stiffness: 200, damping: 21, delay: morphPhase === 'assemble' ? 0.06 : 0 }}
            style={{ position: 'relative', display: 'inline-flex', marginBottom: window.innerWidth < 1024 ? '0.6rem' : '2.2rem' }}
          >
            <img
              src={isNavarreteAuth ? '/academies/boxingclubnavarrete/Logos/Navarrete.png' : appBrandLogo}
              alt={appBrandName}
              style={isLaSerenaAuth
                ? {
                    width: window.innerWidth < 1024 ? '168px' : '196px',
                    height: window.innerWidth < 1024 ? '168px' : '196px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2.5px solid rgba(199, 70, 70, 0.72)',
                    background: '#f0efe9',
                    boxShadow: '0 18px 44px rgba(0, 0, 0, 0.55)',
                    display: 'block',
                  }
                : (isRanasAuth || isKodomoAuth)
                  ? {
                      width: window.innerWidth < 1024 ? '116px' : '118px',
                      height: window.innerWidth < 1024 ? '116px' : '118px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: `3px solid ${isKodomoAuth ? '#D99B26' : '#05A86A'}`,
                      background: '#000000',
                      display: 'block',
                    }
                : isNavarreteAuth
                  ? {
                      width: window.innerWidth < 1024 ? '210px' : '230px',
                      height: 'auto',
                      objectFit: 'contain',
                      display: 'block',
                    }
                  : {
                      width: window.innerWidth < 1024 ? '128px' : '124px',
                      height: window.innerWidth < 1024 ? '120px' : '116px',
                      objectFit: 'contain',
                      display: 'block',
                    }}
            />
          </motion.div>
          {window.innerWidth < 1024 && (_isAppMode || _isCapacitor) && (
            <motion.span
              initial={{ opacity: 0, y: 14 }}
              animate={morphPhase === 'dismantle' ? { opacity: 0, x: -36 } : { opacity: 1, y: 0, x: 0 }}
              transition={{ duration: 0.32, delay: morphPhase === 'assemble' ? 0.12 : 0 }}
              style={{ color: authAccent, fontWeight: 900, letterSpacing: '0.18em', fontSize: '0.74rem', textTransform: 'uppercase', marginBottom: '0.25rem', textAlign: 'center' }}
            >
              {appBrandName}
            </motion.span>
          )}
          <div className="desktop-only" style={{ width: '100%', textAlign: 'inherit', display: 'flex', flexDirection: 'column' }}>
            <motion.span
              initial={{ opacity: 0, x: -42 }}
              animate={morphPhase === 'dismantle' ? { opacity: 0, x: -72 } : { opacity: 1, x: 0 }}
              transition={{ duration: 0.34, delay: morphPhase === 'dismantle' ? 0.04 : 0.12, ease: [0.22, 1, 0.36, 1] }}
              style={{ color: authAccent, fontWeight: 900, letterSpacing: '0.4em', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '1.5rem', display: 'block', marginTop: '2rem', transition: 'color 0.5s ease' }}
            >
              {appBrandName}
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, x: -64, skewX: 5 }}
              animate={morphPhase === 'dismantle' ? { opacity: 0, x: -95, skewX: -6 } : { opacity: 1, x: 0, skewX: 0 }}
              transition={{ duration: 0.38, delay: morphPhase === 'dismantle' ? 0.08 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              style={{ fontSize: 'clamp(2.5rem, 5vw, 4.5rem)', color: authText, marginBottom: '2rem', lineHeight: 1, letterSpacing: '-2px', transition: 'color 0.5s ease' }}
            >
              {isAppDiscover
                ? <>Tu academia,<br /><span style={{ color: authAccent }}>en un toque.</span></>
                : (isTenantAcademy(publicAcademy) ? <>Entra a tu<br /><span style={{ color: authAccent }}>academia.</span></> : <>Entra a la<br /><span style={{ color: authAccent }}>demo.</span></>)}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 28 }}
              animate={morphPhase === 'dismantle' ? { opacity: 0, y: 38 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: morphPhase === 'dismantle' ? 0.12 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ fontSize: '1.1rem', color: authMuted, maxWidth: '400px', lineHeight: 1.6, fontWeight: 500, transition: 'color 0.5s ease' }}
            >
              {isAppDiscover
                ? 'Ingresa tu correo para conectar automáticamente con el portal de tu academia.'
                : (isTenantAcademy(publicAcademy) ? 'Admin y alumnos de esta academia. Todo tu portal en un mismo lugar.' : 'Acceso habilitado por 24 horas a un correo específico, después de la reunión.')}
            </motion.p>
          </div>
        </motion.div>

        {/* Right Side: Login Form / App Discovery */}
        <motion.div
          animate={
            morphPhase === 'dismantle'
              ? { opacity: 0, x: 72, scale: 0.92, rotate: 2 }
              : { opacity: 1, x: 0, scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          style={{ width: window.innerWidth < 1024 ? '100%' : '55%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: window.innerWidth < 1024 ? '1rem 1rem 2rem' : '2rem', position: 'relative', zIndex: 1 }}
        >
          {isHubTenantAuth && appAuthStep === 'email' && (
            <motion.div
              key="app-step-email"
              initial={{ opacity: 0, x: 32, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  width: '100%',
                  maxWidth: '450px',
                  padding: window.innerWidth < 768 ? '2.2rem' : '3.6rem',
                  borderRadius: '3rem',
                  background: '#fff',
                  border: '1px solid rgba(17,17,17,0.08)',
                  boxShadow: '0 24px 60px rgba(17,17,17,0.08)'
                }}
              >
                <div style={{ marginBottom: '2rem' }}>
                  <h2 style={{ fontSize: window.innerWidth < 1024 ? '1.7rem' : '2.2rem', color: '#111', letterSpacing: '-1px', marginBottom: '0.35rem' }}>DP Academias</h2>
                  <p style={{ color: 'rgba(17,17,17,0.55)', fontSize: '0.92rem', fontWeight: 500, margin: 0 }}>
                    Ingresa tu correo y te llevaremos al acceso de tu academia.
                  </p>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); handleDiscoverAcademy(); }} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <label style={{ color: 'var(--logo-green)', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Correo Electrónico</label>
                    <div style={{ position: 'relative' }}>
                      <Mail size={18} style={{ position: 'absolute', left: '1.2rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--logo-green)' }} />
                      <input
                        type="email"
                        placeholder="nombre@ejemplo.com"
                        value={authEmail}
                        onChange={(e) => { setAuthEmail(e.target.value); setDiscoverError(''); }}
                        required
                        style={{
                          width: '100%',
                          padding: '1.2rem 1.2rem 1.2rem 3.5rem',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '1.2rem',
                          color: '#111',
                          fontSize: '1rem',
                          outline: 'none'
                        }}
                      />
                    </div>
                  </div>
                  {discoverError && (
                    <div style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.9rem', padding: '0.75rem 1rem', fontSize: '0.85rem', fontWeight: 600 }}>
                      {discoverError}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={isDiscovering}
                    style={{
                      padding: '1.35rem',
                      justifyContent: 'center',
                      background: 'var(--logo-green)',
                      width: '100%',
                      fontSize: '1rem',
                      borderRadius: '1.4rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.8rem',
                      cursor: isDiscovering ? 'wait' : 'pointer'
                    }}
                  >
                    {isDiscovering ? 'Buscando academia…' : 'Continuar'}
                  </button>
                </form>
              </motion.div>
            )}

            {isHubTenantAuth && appAuthStep === 'pick' && (
              <motion.div
                key="app-step-pick"
                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.98 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  width: '100%',
                  maxWidth: '450px',
                  padding: window.innerWidth < 768 ? '2.2rem' : '3.4rem',
                  borderRadius: '3rem',
                  background: '#fff',
                  border: '1px solid rgba(17,17,17,0.08)',
                  boxShadow: '0 24px 60px rgba(17,17,17,0.08)'
                }}
              >
                <button
                  type="button"
                  onClick={resetAppAcademy}
                  style={{ background: 'none', border: 'none', color: 'var(--logo-green)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, fontSize: '0.85rem', marginBottom: '1.2rem', padding: 0 }}
                >
                  <ChevronLeft size={16} /> Cambiar correo
                </button>
                <h2 style={{ fontSize: '1.65rem', color: '#111', letterSpacing: '-0.5px', marginBottom: '0.4rem' }}>Elige tu academia</h2>
                <p style={{ color: 'rgba(17,17,17,0.55)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                  Tu correo ({authEmail}) está registrado en más de una academia:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {discoveredAcademies.map((ac) => (
                    <button
                      key={ac.slug}
                      type="button"
                      onClick={() => selectAppAcademy(ac)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.9rem',
                        padding: '1rem 1.15rem',
                        borderRadius: '1.2rem',
                        border: `1.5px solid ${ac.color || '#006970'}`,
                        background: '#f8fafc',
                        cursor: 'pointer',
                        textAlign: 'left',
                        width: '100%',
                        color: '#111'
                      }}
                    >
                      <img
                        src={academyLogoSrc(ac, API_URL)}
                        alt=""
                        style={(ac.slug?.toLowerCase().includes('ranas') || ac.slug?.toLowerCase().includes('kodomo'))
                          ? { width: 42, height: 42, objectFit: 'cover', borderRadius: '50%', border: `1.5px solid ${ac.slug?.toLowerCase().includes('kodomo') ? '#D99B26' : '#05A86A'}`, background: '#000' }
                          : { width: 40, height: 40, objectFit: 'contain', borderRadius: 10 }}
                      />
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '1rem' }}>{ac.name}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {ac.slug === 'dpdemo' ? 'Demo interactiva · 24 h' : (ac.customDomain || ac.tagline || ac.slug)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {(!isHubTenantAuth || appAuthStep === 'password') && (
              <motion.div
                key={`login-${publicAcademy?.slug || 'default'}`}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -12 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                style={{ 
                  width: '100%', 
                  maxWidth: '450px', 
                  padding: window.innerWidth < 768 ? '2.5rem' : '4rem', 
                  borderRadius: '3rem', 
                  background: authCardBg, 
                  border: authCardBorder,
                  boxShadow: authCardShadow,
                  transition: authTransition,
                }}
              >
                <div style={{ marginBottom: window.innerWidth < 1024 ? '1.5rem' : '3rem' }}>
                  {isHubTenantAuth ? (
                    <button
                      type="button"
                      onClick={resetAppAcademy}
                      style={{ background: 'none', border: 'none', color: authAccent, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, fontSize: '0.85rem', marginBottom: '1.2rem', padding: 0 }}
                    >
                      <ChevronLeft size={16} /> Cambiar correo / academia
                    </button>
                  ) : !_isCapacitor ? (
                    <button 
                      onClick={() => { goHomeUrl(); setViewMode('landing'); }}
                      style={{ background: 'none', border: 'none', color: authAccent, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, fontSize: '0.85rem', marginBottom: '1.5rem', padding: 0 }}
                    >
                      <ChevronLeft size={16} /> Volver al inicio
                    </button>
                  ) : null}
                  <h2 style={{ fontSize: window.innerWidth < 1024 ? '1.8rem' : '2.5rem', color: authText, letterSpacing: '-1px', marginBottom: '0.2rem' }}>Acceso</h2>
                  <p className="desktop-only" style={{ color: authMuted, fontSize: '0.95rem', fontWeight: 500 }}>
                    {isTenantAcademy(publicAcademy) ? `Portal de ${publicAcademy.name}` : (isRanasHost ? 'Portal de Ranas Jiu-Jitsu' : 'Ingresa tus credenciales para continuar')}
                  </p>
                </div>

                <form onSubmit={(e) => { e.preventDefault(); handleLogin(); }} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <label style={{ color: isDarkAuth ? 'rgba(255,255,255,0.72)' : authAccent, fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Correo Electrónico</label>
                    <div style={{ position: 'relative' }}>
                      <Mail size={18} style={{ position: 'absolute', left: '1.2rem', top: '50%', transform: 'translateY(-50%)', color: authAccent }} />
                      <input 
                        type="email" 
                        placeholder="nombre@ejemplo.com" 
                        value={authEmail}
                        onChange={e => setAuthEmail(e.target.value)}
                        required
                        style={{ 
                          width: '100%', 
                          padding: '1.2rem 1.2rem 1.2rem 3.5rem', 
                          background: authInputBg, 
                          border: `1px solid ${authInputBorder}`, 
                          borderRadius: '1.2rem', 
                          color: authText, 
                          fontSize: '1rem', 
                          outline: 'none',
                          transition: 'border-color 0.3s, background 0.3s'
                        }} 
                        onFocus={(e) => e.target.style.borderColor = authAccent}
                        onBlur={(e) => e.target.style.borderColor = authInputBorder}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ color: isDarkAuth ? 'rgba(255,255,255,0.72)' : authAccent, fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Contraseña</label>
                      <button type="button" onClick={() => { setRecoveryEmail(authEmail); setRecoveryStatus('idle'); setRecoveryMessage(''); setShowRecoveryModal(true); }} style={{ background: 'none', border: 'none', color: authAccent, fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', padding: 0 }}>¿Olvidaste tu contraseña?</button>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <Lock size={18} style={{ position: 'absolute', left: '1.2rem', top: '50%', transform: 'translateY(-50%)', color: authAccent }} />
                      <input 
                        type="password" 
                        placeholder="••••••••" 
                        value={authPassword}
                        onChange={e => setAuthPassword(e.target.value)}
                        required
                        style={{ 
                          width: '100%', 
                          padding: '1.2rem 1.2rem 1.2rem 3.5rem', 
                          background: authInputBg, 
                          border: `1px solid ${authInputBorder}`, 
                          borderRadius: '1.2rem', 
                          color: authText, 
                          fontSize: '1rem', 
                          outline: 'none',
                          letterSpacing: '0.1em',
                          transition: 'border-color 0.3s, background 0.3s'
                        }} 
                        onFocus={(e) => e.target.style.borderColor = authAccent}
                        onBlur={(e) => e.target.style.borderColor = authInputBorder}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginTop: '0.5rem' }}>
                    <input type="checkbox" id="remember" style={{ accentColor: authAccent }} />
                    <label htmlFor="remember" style={{ color: authMuted, fontSize: '0.85rem', fontWeight: 500, cursor: 'pointer' }}>Recordarme en este equipo</label>
                  </div>

                  <button 
                    type="submit"
                    className="btn-primary"
                    disabled={isLoggingIn}
                    style={{ 
                      marginTop: '1.5rem', 
                      padding: '1.5rem', 
                      justifyContent: 'center', 
                      background: authAccent, 
                      color: '#fff',
                      width: '100%', 
                      fontSize: '1rem',
                      borderRadius: '1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.8rem',
                      cursor: isLoggingIn ? 'wait' : 'pointer',
                      boxShadow: (isRanasAuth || isNavarreteAuth)
                        ? 'none'
                        : (isAllianceAuth || isKodomoAuth)
                          ? '0 14px 36px -10px rgba(217, 155, 38, 0.45)'
                          : (isDarkAuth ? '0 14px 36px -10px rgba(184, 38, 38, 0.55)' : undefined)
                    }}
                  >
                    {isLoggingIn ? (
                      <><span className="premium-spinner" style={{ width: '18px', height: '18px', borderTopColor: '#fff', borderRightColor: 'rgba(255,255,255,0.6)' }} /> Iniciando...</>
                    ) : (
                      'Iniciar Sesión'
                    )}
                  </button>
                </form>

                {!isHubTenantAuth && (
                  <div style={{ marginTop: '2.5rem', textAlign: 'center', borderTop: isDarkAuth ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(17,17,17,0.08)', paddingTop: '2rem' }}>
                    {isTenantAcademy(publicAcademy) ? (
                      <p style={{ color: authMuted, fontSize: '0.85rem', margin: 0 }}>
                        {!isRanasAuth && !isLaSerenaAuth && (
                          <>
                            ¿Eres alumno nuevo?{' '}
                            <a
                              href={`${appPath('/registro')}${_isLocalWebHost && publicAcademy.slug ? `?slug=${encodeURIComponent(publicAcademy.slug)}` : ''}`}
                              style={{ color: authAccent, fontWeight: 800, textDecoration: 'none' }}
                            >
                              Crea tu perfil aquí
                            </a>
                            <br />
                          </>
                        )}
                        {isRanasAuth && (
                          <>
                            ¿Aún no tienes cuenta? Solicita tu acceso directo en el dojo.
                            <br />
                          </>
                        )}
                        {isLaSerenaAuth && (
                          <>
                            ¿Aún no tienes cuenta? Solicita tu invitación de registro directamente con la academia.
                            <br />
                          </>
                        )}
                        {!_isCapacitor && (
                          <a href="#inicio" onClick={(e) => { e.preventDefault(); goHomeUrl(); setViewMode('landing'); }} style={{ color: authSubtle, fontWeight: 700, textDecoration: 'none', display: 'inline-block', marginTop: '0.5rem' }}>Volver al sitio</a>
                        )}
                      </p>
                    ) : (
                      <p style={{ color: authSubtle, fontSize: '0.85rem', margin: 0 }}>
                        ¿Quieres conocer la plataforma? <br />
                        <a href="#inicio" onClick={(e) => { e.preventDefault(); goHomeUrl(); setViewMode('landing'); }} style={{ color: authAccent, fontWeight: 800, textDecoration: 'none' }}>Volver al sitio</a>
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            )}

          <p style={{ marginTop: '1.5rem', fontSize: '0.78rem', color: authSubtle, textAlign: 'center', lineHeight: 1.5 }}>
            Plataforma de gestión desarrollada por{' '}
            <a href={BRAND.site} target="_blank" rel="noopener noreferrer" style={{ color: authMuted, fontWeight: 700, textDecoration: 'none' }}>
              {BRAND.company}
            </a>
          </p>
            
            {/* Multi-Filial Selection Modal (ej: Ranapp cuando un usuario pertenece a más de una filial Ranas) */}
            <AnimatePresence>
              {multiFilialAuthOptions.length > 0 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
                >
                  <motion.div initial={{ scale: 0.9, y: 40 }} animate={{ scale: 1, y: 0 }}
                    style={{
                      background: isDarkAuth ? '#101216' : '#fff',
                      border: isDarkAuth ? '1px solid rgba(5,168,106,0.28)' : '1px solid rgba(17,17,17,0.08)',
                      borderRadius: '2.2rem',
                      padding: '2.5rem 2rem',
                      width: '100%',
                      maxWidth: '420px',
                      color: isDarkAuth ? '#fff' : '#111',
                      boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)'
                    }}
                  >
                    <h3 style={{ fontSize: '1.65rem', fontWeight: 900, marginBottom: '0.5rem', textAlign: 'center', color: isDarkAuth ? '#fff' : '#111' }}>Elige tu filial</h3>
                    <p style={{ color: isDarkAuth ? 'rgba(255,255,255,0.6)' : 'rgba(17,17,17,0.55)', textAlign: 'center', fontSize: '0.88rem', marginBottom: '2rem' }}>
                      Tu cuenta está activa en más de una filial de Ranas Jiu-Jitsu.
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                      {multiFilialAuthOptions.map((ac) => (
                        <button
                          key={ac.slug}
                          type="button"
                          disabled={isLoggingIn}
                          onClick={() => handleLogin(undefined, ac.slug)}
                          style={{
                            background: isDarkAuth ? 'rgba(255,255,255,0.05)' : '#f8fafc',
                            border: `1.5px solid ${ac.color || '#05A86A'}`,
                            borderRadius: '1.2rem',
                            padding: '1rem 1.2rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '1rem',
                            cursor: isLoggingIn ? 'wait' : 'pointer',
                            textAlign: 'left',
                            color: isDarkAuth ? '#fff' : '#111',
                            width: '100%',
                          }}
                        >
                          <img
                            src={academyLogoSrc(ac, API_URL)}
                            alt=""
                            style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: '50%', border: '1.5px solid #05A86A', flexShrink: 0 }}
                          />
                          <div>
                            <div style={{ fontWeight: 900, fontSize: '1rem' }}>{ac.name}</div>
                            <div style={{ fontSize: '0.78rem', color: isDarkAuth ? 'rgba(255,255,255,0.55)' : '#64748b' }}>
                              {ac.tagline || ac.customDomain || ac.slug}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setMultiFilialAuthOptions([])}
                      style={{ width: '100%', padding: '0.9rem', background: 'transparent', border: 'none', color: '#ef4444', fontWeight: 800, marginTop: '1.25rem', cursor: 'pointer' }}
                    >
                      Cancelar
                    </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Multi-Student Selection Modal */}
            <AnimatePresence>
              {multiStudentAuthOptions.length > 0 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
                >
                  <motion.div initial={{ scale: 0.9, y: 50 }} animate={{ scale: 1, y: 0 }}
                    style={{ background: '#fff', border: '1px solid rgba(17,17,17,0.08)', borderRadius: '2.5rem', padding: '3rem 2.5rem', width: '100%', maxWidth: '420px', color: '#111', boxShadow: '0 25px 50px -12px rgba(17,17,17,0.18)' }}
                  >
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 900, marginBottom: '0.8rem', textAlign: 'center', color: '#111' }}>¿Quién va a entrenar?</h3>
                    <p style={{ color: 'rgba(17,17,17,0.5)', textAlign: 'center', fontSize: '0.9rem', marginBottom: '2.5rem' }}>Hemos detectado varias cuentas con este correo.</p>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                      {multiStudentAuthOptions.map(opt => (
                        <button key={opt.id} onClick={() => handleLogin(opt)}
                          style={{ background: '#f8fafc', border: '1px solid var(--logo-green)', borderRadius: '1.2rem', padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.2rem', cursor: 'pointer', textAlign: 'left', color: '#111', transition: 'all 0.3s' }}
                          onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 105, 112, 0.08)'}
                          onMouseLeave={(e) => e.currentTarget.style.background = '#f8fafc'}
                        >
                          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--logo-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.2rem', border: '2px solid #fff', boxShadow: '0 0 20px rgba(22,196,122,0.3)', color: '#fff' }}>
                            {opt.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 900, fontSize: '1.1rem', color: '#111', marginBottom: '2px' }}>{opt.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'rgba(17,17,17,0.5)', fontWeight: 600 }}>{beltLabels[opt.belt || 'WHITE']} · {opt.plan?.toString().includes('ilimi') ? 'Plan Ilimitado' : `${opt.plan?.[0] || 2} Clases`}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                    
                    <button onClick={() => setMultiStudentAuthOptions([])} style={{ width: '100%', padding: '1rem', background: 'transparent', border: 'none', color: '#ef4444', fontWeight: 800, marginTop: '1.5rem', cursor: 'pointer' }}>
                      Cancelar
                    </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Password Recovery Modal */}
            <AnimatePresence>
              {showRecoveryModal && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
                  onClick={(e) => e.target === e.currentTarget && setShowRecoveryModal(false)}
                >
                  <motion.div initial={{ scale: 0.9, y: 50 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 50 }}
                    style={{ background: '#fff', border: '1px solid rgba(17,17,17,0.08)', borderRadius: '2.5rem', padding: '3rem 2.5rem', width: '100%', maxWidth: '420px', color: '#111', boxShadow: '0 25px 50px -12px rgba(17,17,17,0.18)' }}
                  >
                    {recoveryStatus === 'success' ? (
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ width: '70px', height: '70px', background: 'rgba(5,168,106,0.15)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', border: '2px solid var(--logo-green)' }}>
                          <Mail size={30} style={{ color: 'var(--logo-green)' }} />
                        </div>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: 900, marginBottom: '1rem', color: '#111' }}>¡Correo enviado!</h3>
                        <p style={{ color: 'rgba(17,17,17,0.6)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '2rem' }}>{recoveryMessage}</p>
                        <p style={{ color: 'rgba(17,17,17,0.4)', fontSize: '0.75rem', marginBottom: '2rem' }}>Revisa tu bandeja de entrada y también la carpeta de spam.</p>
                        <button onClick={() => setShowRecoveryModal(false)}
                          style={{ width: '100%', padding: '1.2rem', background: 'var(--logo-green)', border: 'none', borderRadius: '1.2rem', color: '#fff', fontWeight: 900, fontSize: '1rem', cursor: 'pointer' }}
                        >Volver al Login</button>
                      </div>
                    ) : (
                      <>
                        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                          <div style={{ width: '60px', height: '60px', background: 'rgba(5,168,106,0.15)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                            <Lock size={24} style={{ color: 'var(--logo-green)' }} />
                          </div>
                          <h3 style={{ fontSize: '1.6rem', fontWeight: 900, marginBottom: '0.5rem', color: '#111' }}>Recuperar Contraseña</h3>
                          <p style={{ color: 'rgba(17,17,17,0.5)', fontSize: '0.85rem', lineHeight: 1.5 }}>Ingresa tu correo electrónico y te enviaremos tus datos de acceso.</p>
                        </div>

                        {recoveryStatus === 'error' && (
                          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', padding: '1rem', borderRadius: '1rem', marginBottom: '1.5rem' }}>
                            <p style={{ margin: 0, fontSize: '0.85rem', color: '#ef4444', fontWeight: 600 }}>❌ {recoveryMessage}</p>
                          </div>
                        )}

                        <div style={{ marginBottom: '1.5rem' }}>
                          <label style={{ color: 'var(--logo-green)', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: '0.6rem' }}>Correo Electrónico</label>
                          <div style={{ position: 'relative' }}>
                            <Mail size={18} style={{ position: 'absolute', left: '1.2rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--logo-green)' }} />
                            <input
                              type="email"
                              placeholder="nombre@ejemplo.com"
                              value={recoveryEmail}
                              onChange={e => setRecoveryEmail(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && handleRecoverPassword()}
                              autoFocus
                              style={{ width: '100%', padding: '1.2rem 1.2rem 1.2rem 3.5rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '1.2rem', color: '#111', fontSize: '1rem', outline: 'none' }}
                              onFocus={(e) => e.target.style.borderColor = 'var(--logo-green)'}
                              onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                            />
                          </div>
                        </div>

                        <button
                          onClick={handleRecoverPassword}
                          disabled={recoveryStatus === 'loading' || !recoveryEmail.trim()}
                          style={{ width: '100%', padding: '1.3rem', background: recoveryStatus === 'loading' ? 'rgba(5,168,106,0.5)' : 'var(--logo-green)', border: 'none', borderRadius: '1.2rem', color: '#fff', fontWeight: 900, fontSize: '1rem', cursor: recoveryStatus === 'loading' ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', transition: 'all 0.3s' }}
                        >
                          {recoveryStatus === 'loading' ? (
                            <><span className="premium-spinner" style={{ width: '16px', height: '16px', borderTopColor: '#fff', borderRightColor: 'rgba(255,255,255,0.6)' }} /> Enviando...</>
                          ) : (
                            <><Mail size={18} /> Enviar Credenciales</>
                          )}
                        </button>

                        <button onClick={() => setShowRecoveryModal(false)}
                          style={{ width: '100%', padding: '1rem', background: 'transparent', border: 'none', color: 'rgba(17,17,17,0.5)', fontWeight: 800, marginTop: '1rem', cursor: 'pointer', fontSize: '0.9rem' }}
                        >Cancelar</button>
                      </>
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
        </motion.div>
      </motion.div>
    );
  }




  if (viewMode === 'app' && role === 'student' && currentUser) {
    return (
      <motion.div
        key="app-student"
        className={`${studentDarkMode ? 'dp-student-dark' : ''}${(['escueladeboxeolaserena', 'boxingclubnavarrete', 'northsidefightclub'].includes(String(publicAcademy?.slug || '').toLowerCase()) || ['#c81e2b', '#dc1e26', '#b82626', '#dc2626', '#b91c1c', '#e11d24'].includes(String(publicAcademy?.color || '').toLowerCase())) ? ' dp-red-accent' : ''}`.trim()}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        style={{ background: 'var(--panel-bg)', height: '100dvh', display: 'flex', flexDirection: 'column', color: 'var(--panel-text)', overflow: 'hidden', position: 'relative', transition: 'background 0.25s ease, color 0.25s ease' }}>
        {/* Waiver / Terms Modal Check */}
        {currentUser && !currentUser.terms_accepted && (
          <AcceptTermsModal
            student={currentUser}
            academyName={isTenantAcademy(publicAcademy) ? publicAcademy.name : BRAND.academy}
            onAccept={async () => {
             const updated = { ...currentUser, terms_accepted: true };
             setCurrentUser(updated);
             localStorage.setItem('currentUser', JSON.stringify(updated));
             setStudents(prev => prev.map(s => String(s.id) === String(updated.id) ? updated : s));
             try {
               await fetch(`${API_URL}/api/students/${currentUser.id}/accept-terms`, { method: 'POST' });
             } catch(e) { console.error("Sync error:", e); }
          }} />
        )}

        {/* BG Orbs */}
        <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', top: '-12%', left: '50%', transform: 'translateX(-50%)', width: '560px', height: '420px', borderRadius: '50%', background: 'radial-gradient(circle, color-mix(in srgb, var(--logo-green) 16%, transparent) 0%, transparent 70%)', opacity: 'var(--panel-orb-opacity)' }} />
          <div style={{ position: 'absolute', bottom: '8%', left: '-8%', width: '360px', height: '360px', borderRadius: '50%', background: 'radial-gradient(circle, color-mix(in srgb, var(--logo-green) 10%, transparent) 0%, transparent 70%)', opacity: 'var(--panel-orb-opacity)' }} />
        </div>
        <div id="student-scroll-area" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', position: 'relative', zIndex: 1 }}>
          <div style={{ maxWidth: '520px', margin: '0 auto', padding: '1.25rem 1rem 2rem' }}>

          {/* Header centrado mobile-first */}
          <motion.header
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              padding: '0.35rem 0 1.4rem',
              marginBottom: '0.35rem',
            }}
          >
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={toggleStudentDarkMode}
              aria-label={studentDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={studentDarkMode ? 'Modo claro' : 'Modo oscuro'}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: 'var(--panel-card)',
                border: '1px solid var(--panel-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: studentDarkMode ? '#fbbf24' : 'var(--panel-text)',
              }}
            >
              {studentDarkMode ? <Sun size={16} /> : <Moon size={16} />}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleLogout}
              aria-label="Cerrar sesión"
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: 'var(--panel-card)',
                border: '1px solid var(--panel-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: studentDarkMode ? '#ffffff' : 'var(--panel-muted)',
              }}
            >
              <LogOut size={16} />
            </motion.button>

            <button
              type="button"
              className="dp-avatar-btn"
              style={{
                width: '84px',
                height: '84px',
                border: '3px solid var(--logo-green)',
                boxShadow: '0 8px 22px rgba(0,0,0,0.12)',
                marginBottom: '0.7rem',
              }}
              onClick={() => setPhotoLightboxStudent(currentUser)}
              aria-label="Ver foto de perfil"
            >
              <img src={studentPhoto(currentUser)} alt="" onError={avatarOnError} />
            </button>

            <div style={{ fontSize: '0.66rem', fontWeight: 900, color: 'var(--logo-green)', letterSpacing: '0.24em', textTransform: 'uppercase' }}>
              Bienvenido
            </div>
            <div style={{ fontSize: '1.55rem', fontWeight: 900, letterSpacing: '-0.02em', lineHeight: 1.15, marginTop: '0.15rem' }}>
              {currentUser?.name?.split(' ')[0]}
            </div>
            {getAcademyDiscipline(publicAcademy?.slug).usesBelts && (
              <div
                className={`belt-badge belt-${currentUser?.belt || 'WHITE'}`}
                style={{ fontSize: '0.62rem', padding: '0.24rem 0.65rem', marginTop: '0.45rem', display: 'inline-block' }}
              >
                {beltLabels[currentUser?.belt || 'WHITE']}
              </div>
            )}
          </motion.header>

          {/* Main Views */}
          <AnimatePresence>
            {activeTab === 'dashboard' && (
              <motion.div key="dashboard" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}>
                {(() => {
                  if (!noticeData.subject || isNoticeDismissed) return false;
                  const aud = noticeData.audience;
                  if (!aud || aud.kind === 'all') return true;
                  if (aud.kind === 'active') return Boolean(currentUser?.isPaid);
                  if (aud.kind === 'plan') {
                    const target = String(aud.value || '').trim().toLowerCase();
                    return !target || String(currentUser?.plan || '').trim().toLowerCase().includes(target);
                  }
                  if (aud.kind === 'promo') {
                    const target = String(aud.value || '').trim().toUpperCase();
                    if (!target) return true;
                    const f = currentUser?.ficha || {};
                    return [f.activePromo?.code, f.appliedPromo?.code, f.pendingPromo?.code]
                      .some((c) => String(c || '').toUpperCase() === target)
                      || (target.includes('3X2') && String(f.crossheroPlan || '').toLowerCase().includes('3x2'));
                  }
                  return true;
                })() && (
                  <motion.div 
                    initial={{ opacity: 0, y: -15, scale: 0.98 }} 
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    style={{ 
                      background: 'var(--logo-green-soft, rgba(0,105,112,0.1))', 
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)',
                      border: '1.5px solid var(--panel-green-border, rgba(0,105,112,0.28))', 
                      padding: '1.1rem 1.4rem', 
                      borderRadius: '1.4rem', 
                      marginBottom: '1.8rem', 
                      position: 'relative', 
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem'
                    }}
                  >
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flex: 1, minWidth: 0, position: 'relative', zIndex: 1 }}>
                      <div style={{ 
                        background: 'var(--logo-green, #006970)', 
                        padding: '0.7rem', 
                        borderRadius: '14px', 
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Bell size={20} fill="#fff" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.15rem' }}>
                          <span style={{ fontSize: '0.65rem', fontWeight: 900, color: 'var(--logo-green, #006970)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                            Aviso de la academia
                          </span>
                        </div>
                        <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 900, color: 'var(--panel-text, var(--text-main))', lineHeight: 1.3 }}>
                          {noticeData.subject}
                        </h4>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--panel-muted, var(--text-muted))', lineHeight: 1.45, wordBreak: 'break-word' }}>
                          {(noticeData.message ?? '').split(/(\*\*.*?\*\*)/g).map((part: string, index: number) => 
                            part.startsWith('**') && part.endsWith('**') ? 
                              <strong key={index} style={{ color: 'var(--logo-green, #006970)', fontWeight: 800 }}>{part.slice(2, -2)}</strong> : 
                              part
                          )}
                        </p>
                      </div>
                    </div>

                    <button 
                      onClick={() => setIsNoticeDismissed(true)}
                      title="Cerrar aviso"
                      style={{ 
                        background: 'rgba(255,255,255,0.08)', 
                        border: '1px solid rgba(255,255,255,0.15)', 
                        color: 'var(--text-main)', 
                        padding: '7px', 
                        borderRadius: '50%', 
                        cursor: 'pointer', 
                        zIndex: 10, 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <X size={16} />
                    </button>
                  </motion.div>
                )}
                {(() => {
                  const rawAge = calculateAge(currentUser?.birthDate || null);
                  const isAdult = typeof rawAge === 'number' ? (rawAge === 0 ? true : rawAge >= 18) : true;
                  const familyMembers = students.filter(s => s.email && currentUser?.email && s.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase());
                  const familyUnpaid = familyMembers.filter(s => !s.isPaid);
                  const shouldShowIndividualPayment = isAdult || familyMembers.length <= 1;

                  return (
                    <>
                      {isAdult && familyUnpaid.length > 1 && (
                        <motion.div 
                          whileTap={{ scale: 0.98 }}
                          onClick={() => openPaymentModal(familyUnpaid)}
                          style={{ background: 'var(--panel-card)', border: '2px solid var(--logo-green)', borderRadius: '1.2rem', padding: '1.5rem', marginBottom: '1.2rem', textAlign: 'center', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0.5rem', boxShadow: '0 10px 30px rgba(5,168,106,0.15)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', color: 'var(--logo-green)', fontWeight: 900, fontSize: '1.1rem' }}>
                            <Users size={24} /> PAGO FAMILIAR PENDIENTE
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--panel-muted)' }}>
                            Tienes {familyUnpaid.length} mensualidades pendientes en tu grupo familiar.
                          </div>
                          <div style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--panel-text)' }}>
                            Total: {formatCLP(familyUnpaid.reduce((acc, s) => acc + Number(s.monthlyFee || 0), 0))}
                          </div>
                          <div style={{ fontSize: '0.65rem', color: 'var(--logo-green)', fontWeight: 800, textTransform: 'uppercase', marginTop: '0.5rem', letterSpacing: '0.1em' }}>Toca aquí para pagar todo junto</div>
                        </motion.div>
                      )}
                      
                      {isAdult && familyMembers.length > 1 && (
                        <motion.section initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.05 }}
                          style={{ marginBottom: '1.2rem', padding: '1.2rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', borderRadius: '1.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1rem', paddingBottom: '0.8rem', borderBottom: '1px solid var(--panel-border-light)' }}>
                            <div style={{ width: '40px', height: '40px', background: 'var(--panel-green-bg)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--logo-green)' }}>
                              <Users size={20} />
                            </div>
                            <div>
                              <h4 style={{ fontSize: '0.9rem', fontWeight: 900, color: 'var(--panel-text)' }}>Gestión Familiar</h4>
                              <p style={{ fontSize: '0.7rem', color: 'var(--panel-muted)' }}>Tienes {familyMembers.length} alumnos bajo tu cargo.</p>
                            </div>
                          </div>
                          
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                            {familyMembers.map(member => (
                              <div key={member.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.8rem 1rem', background: member.isPaid ? 'var(--panel-surface)' : 'var(--panel-red-bg)', borderRadius: '1rem', border: `1px solid ${member.isPaid ? 'var(--panel-border-light)' : 'var(--panel-red-border)'}` }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: member.isPaid ? 'var(--panel-ok-text, var(--logo-green))' : 'var(--panel-red-text, #ef4444)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f3f1ec', fontSize: '0.75rem', fontWeight: 900 }}>
                                    {member.name.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <div style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--panel-text)' }}>{member.name}</div>
                                    <div style={{ fontSize: '0.65rem', color: 'var(--panel-muted)' }}>{formatCLP(Number(member.monthlyFee || 0))} / mes</div>
                                  </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontSize: '0.65rem', fontWeight: 900, color: member.isPaid ? 'var(--panel-ok-text, var(--logo-green))' : 'var(--panel-red-text, #ef4444)' }}>
                                    {member.isPaid ? 'PAGADO' : 'PENDIENTE'}
                                  </div>
                                  <div style={{ fontSize: '0.55rem', color: 'var(--panel-muted)', fontWeight: 600 }}>{new Date().toLocaleDateString('es-CL', { month: 'long', year: 'numeric', timeZone: 'America/Santiago' }).replace(/^./, c => c.toUpperCase())}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.section>
                      )}

                      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                        style={{ display: 'grid', gridTemplateColumns: shouldShowIndividualPayment ? '1fr 1fr' : '1fr', gap: '0.9rem', marginBottom: '1.2rem' }}>
                        
                        {shouldShowIndividualPayment && (() => {
                          const myBillingStart = getBillingStartDateIso(currentUser);
                          const isScheduledFuture = Boolean(!currentUser?.isPaid && myBillingStart && todayChileIso() < myBillingStart);
                          const pp = !currentUser?.isPaid ? currentUser?.ficha?.pendingPromo : null;
                          const ap = currentUser?.ficha?.activePromo || (String(currentUser?.ficha?.crossheroPlan || '').toLowerCase().includes('promo') ? { title: currentUser?.ficha?.crossheroPlan } : null);
                          const vu = currentUser?.ficha?.validUntil ? String(currentUser.ficha.validUntil).slice(0, 10) : null;
                          const fmtShort = (iso: string) => {
                            const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                            const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(iso);
                            return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
                          };
                          const hasBillableFee = Boolean((pp && Number(pp.totalCharge) > 0) || Number(currentUser?.monthlyFee || 0) > 0);
                          return (
                            <motion.div 
                              whileTap={hasBillableFee ? { scale: 0.96 } : undefined}
                              onClick={() => {
                                if (!hasBillableFee) return;
                                openPaymentModal(currentUser!);
                              }}
                              style={{ 
                                background: currentUser?.isPaid || isScheduledFuture ? 'var(--panel-green-bg)' : 'var(--panel-red-bg)', 
                                border: `1px solid ${currentUser?.isPaid || isScheduledFuture ? 'var(--panel-green-border)' : 'var(--panel-red-border)'}`, 
                                borderRadius: '1.1rem', 
                                padding: '1.3rem', 
                                textAlign: 'center',
                                cursor: hasBillableFee ? 'pointer' : 'default',
                                position: 'relative'
                              }}>
                              <CreditCard size={22} style={{ color: currentUser?.isPaid || isScheduledFuture ? 'var(--panel-ok-text, var(--logo-green))' : 'var(--panel-red-text, #ef4444)', marginBottom: '0.6rem' }} />
                              <div style={{ fontSize: '0.6rem', color: 'var(--panel-muted)', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '0.2rem' }}>MENSUALIDAD {new Date().toLocaleDateString('es-CL', { month: 'long' }).toUpperCase()}</div>
                              <div style={{ fontWeight: 900, color: currentUser?.isPaid || isScheduledFuture ? 'var(--panel-ok-text, var(--logo-green))' : 'var(--panel-red-text, #ef4444)', fontSize: '0.85rem' }}>
                                {currentUser?.isPaid
                                  ? 'Al día'
                                  : isScheduledFuture && myBillingStart
                                    ? `Cobro desde ${fmtShort(myBillingStart)}`
                                    : 'Pendiente'}
                              </div>
                              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-text)', marginTop: '4px' }}>
                                {formatCLP(pp && Number(pp.totalCharge) > 0 ? Number(pp.totalCharge) : (currentUser?.monthlyFee || 0))}
                              </div>
                              <div style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--panel-muted)', marginTop: '4px' }}>
                                {publicAcademy?.slug === 'northsidefightclub'
                                  ? planLabel(currentUser?.plan)
                                  : `${planLabel(currentUser?.plan)}${planWeeklyMax(currentUser?.plan) < 99 ? ` · ${planWeeklyMax(currentUser?.plan)} por semana` : ''}`}
                              </div>
                              {(ap || pp || (currentUser?.isPaid && vu)) && (
                                <div style={{ fontSize: '0.58rem', fontWeight: 800, color: 'var(--logo-green)', marginTop: '5px', background: 'var(--logo-green-soft, rgba(0,105,112,0.12))', borderRadius: '999px', padding: '2px 8px', display: 'inline-block' }}>
                                  {pp
                                    ? `${pp.title || 'Promo'} · ${pp.benefitMonths} meses`
                                    : ap
                                      ? `${ap.title || 'Promo'}${vu ? ` · Hasta ${fmtShort(vu)}` : ''}`
                                      : `Vigente hasta ${fmtShort(vu!)}`}
                                </div>
                              )}
                              {!hasBillableFee ? null : !currentUser?.isPaid ? (
                                <div style={{ fontSize: '0.55rem', color: isScheduledFuture ? 'var(--panel-ok-text, var(--logo-green))' : 'var(--panel-red-text, #ef4444)', fontWeight: 800, marginTop: '4px' }}>
                                  {pp ? 'PAGAR PROMOCIÓN' : isScheduledFuture ? 'ADELANTAR PAGO' : 'PAGAR MENSUALIDAD'}
                                </div>
                              ) : myLaSerenaSub?.status === 'authorized' ? (
                                <div style={{ fontSize: '0.56rem', color: 'var(--panel-ok-text, #047857)', fontWeight: 800, marginTop: '5px', background: 'var(--panel-green-bg, rgba(16,185,129,0.14))', borderRadius: '999px', padding: '2px 8px', display: 'inline-block' }}>
                                  Auto-pago activo
                                </div>
                              ) : (
                                <div style={{ fontSize: '0.55rem', color: 'var(--panel-ok-text, var(--logo-green))', fontWeight: 800, marginTop: '5px', letterSpacing: '0.04em' }}>
                                  ADELANTAR / AUTO-PAGO
                                </div>
                              )}
                            </motion.div>
                          );
                        })()}
                  <div style={{ background: 'var(--panel-purple-bg)', border: '1px solid var(--panel-purple-border)', borderRadius: '1.1rem', padding: '1.3rem', textAlign: 'center' }}>
                    <Calendar size={22} style={{ color: '#a78bfa', marginBottom: '0.6rem' }} />
                    {publicAcademy?.slug === 'northsidefightclub' ? (
                      <>
                        <div style={{ fontSize: '0.6rem', color: 'var(--panel-muted)', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '0.4rem' }}>TU DISCIPLINA</div>
                        <div style={{ fontWeight: 900, fontSize: '0.9rem' }}>{currentUser?.plan || 'BJJ / MMA'}</div>
                        <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--panel-muted)', marginTop: '4px' }}>Horario definido según tu plan</div>
                      </>
                    ) : (
                      <>
                        <div style={{ fontSize: '0.6rem', color: 'var(--panel-muted)', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '0.4rem' }}>CLASES RESERVADAS</div>
                        {(() => {
                          const now = new Date();
                          const cWeekStart = getWeekStart(now);
                          const bookingRule = getBookingWindowRule(publicAcademy?.slug);
                          const booked = (currentUser?.scheduledClasses || []).filter((c) =>
                            bookingRule.enabled ? isUpcomingBooking(c, cWeekStart, now) : c.timestamp >= cWeekStart
                          );
                          const planBooked = booked.filter(c => !isOpenMat(c.name));
                          const planMax = planWeeklyMax(currentUser?.plan);

                          if (planBooked.length >= planMax && planMax < 99) {
                            const hasOpenMat = getAcademyDiscipline(publicAcademy?.slug).usesBelts;
                            return <div style={{ fontWeight: 900, fontSize: '0.8rem', color: 'var(--panel-red-text, #b91c1c)' }}>Límite semanal alcanzado<br /><span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--panel-muted)' }}>{planBooked.length} de {planMax}{hasOpenMat ? ' · Open Mat sigue libre' : ' esta semana'}</span></div>;
                          }
                          if (booked.length > 0) {
                            if (planMax >= 99) {
                              return <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>{booked.length} {booked.length === 1 ? 'clase' : 'clases'} <span style={{ fontSize: '0.7rem', color: 'var(--panel-muted)' }}>próximas</span></div>;
                            }
                            return <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>{planBooked.length} de {planMax} <span style={{ fontSize: '0.7rem', color: 'var(--panel-muted)' }}>esta semana</span></div>;
                          } else {
                            return <div style={{ fontWeight: 800, fontSize: '0.65rem', color: 'var(--panel-muted)', lineHeight: 1.4 }}>Selecciona en tu horario<br /><span style={{ color: 'var(--logo-green)' }}>un día esta semana 👇</span></div>;
                          }
                        })()}
                      </>
                    )}
                  </div>
                </motion.div>
                    </>
                  );
                })()}

                  {/* Graduaciones (oculto en academias de boxeo que no usan cinturones) */}
                  {publicAcademy?.slug !== 'boxingclubnavarrete' && publicAcademy?.slug !== 'escueladeboxeolaserena' && (() => {
                    const me = withProgress(currentUser);
                    const hist = me.progress?.history || [];
                    return (
                    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
                      style={{ marginBottom: '1.5rem' }}>
                      <div style={{ padding: '1.5rem', background: 'var(--panel-card)', borderRadius: '1.2rem', border: '1px solid var(--panel-border)' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--logo-green)', letterSpacing: '0.1em', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Tu grado</div>
                        <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--panel-text)', marginBottom: '0.25rem' }}>{currentRankLabel(me.belt, me.progress?.stripes || 0)}</div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--panel-muted)', marginBottom: '1.1rem' }}>
                          {me.joinDate ? `Ingreso ${formatDate(me.joinDate, 'short')}` : 'Sin fecha de ingreso'}
                          {me.progress?.evaluationDate ? ` · Evaluación ${formatShortDate(me.progress.evaluationDate)}` : ''}
                        </div>
                        <BeltPath student={me} academySlug={publicAcademy?.slug} />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginTop: '1.15rem' }}>
                          {hist.map((ev, i) => (
                            <div key={ev.id || i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.7rem 0.9rem', background: 'var(--panel-surface)', borderRadius: '0.8rem', border: '1px solid var(--panel-border)' }}>
                              <div>
                                <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>{ev.label}</div>
                                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--panel-muted)' }}>{formatDate(ev.date, 'short')}</div>
                              </div>
                              <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--logo-green)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: '0.7rem', fontWeight: 900 }}>✓</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.section>
                    );
                  })()}

                  {/* Tarjeta de Entrenamiento / Próximas Clases para academias sin cinturones (Boxeo) */}
                  {(publicAcademy?.slug === 'boxingclubnavarrete' || publicAcademy?.slug === 'escueladeboxeolaserena') && (() => {
                    const now = new Date();
                    const bookingRule = getBookingWindowRule(publicAcademy?.slug);
                    const sede = Number(currentUser?.sedeId || currentUser?.sede_id);
                    const mySlots = classSlots.filter((s) => !(sede && Number(s.sedeId) && Number(s.sedeId) !== sede));
                    const groupedBox = groupByDay(mySlots, calculateAge(currentUser?.birthDate || null) < 18 ? 'KIDS' : 'ADULTS');
                    const cWeekStart = getWeekStart(now);
                    const flatClasses = groupedBox
                      .flatMap((g: any) =>
                        (g.classes || []).map((c: any) => ({
                          day: g.day,
                          ...c,
                          win: evaluateBookingWindow(g.day, c.time, bookingRule, now),
                        }))
                      )
                      .sort((a: any, b: any) => {
                        const ta = a.win?.occurrence?.getTime() ?? Number.MAX_SAFE_INTEGER;
                        const tb = b.win?.occurrence?.getTime() ?? Number.MAX_SAFE_INTEGER;
                        return ta - tb;
                      })
                      .slice(0, 4);

                    return (
                      <motion.section
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22 }}
                        style={{ marginBottom: '1.5rem' }}
                      >
                        <div style={{ padding: '1.35rem', background: 'var(--panel-card)', borderRadius: '1.2rem', border: '1px solid var(--panel-border)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                            <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--logo-green)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                              Tu Entrenamiento
                            </span>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--panel-muted)' }}>
                              {planLabel(currentUser?.plan)}
                            </span>
                          </div>
                          <div style={{ fontWeight: 900, fontSize: '1.05rem', color: 'var(--panel-text)', marginBottom: '0.2rem' }}>
                            Próximas clases de Boxeo
                          </div>
                          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--panel-muted)', marginBottom: '1rem' }}>
                            {bookingRule.enabled
                              ? 'Reserva desde 3 días antes y hasta 30 min antes · Cancela para liberar tu cupo'
                              : `${currentUser?.joinDate ? `Socio desde ${formatDate(currentUser.joinDate, 'short')} · ` : ''}Reserva tu cupo en 1 toque`}
                          </div>

                          {flatClasses.length === 0 ? (
                            <div style={{ padding: '0.9rem', background: 'var(--panel-surface)', borderRadius: '0.85rem', border: '1px solid var(--panel-border)', fontSize: '0.8rem', color: 'var(--panel-muted)', textAlign: 'center' }}>
                              Revisa los horarios disponibles en la pestaña Horarios.
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                              {flatClasses.map((cls: any, i: number) => {
                                const win = cls.win;
                                const isBooked = (currentUser?.scheduledClasses || []).some((sc: any) =>
                                  matchesClassBooking(sc, cls.day, cls.time, cWeekStart, win?.classDate)
                                );
                                const enrolled = students.filter((st) =>
                                  (st.scheduledClasses || []).some((sc) =>
                                    matchesClassBooking(sc, cls.day, cls.time, cWeekStart, win?.classDate)
                                  )
                                ).length;
                                const cap = cls.capacity as number | null;
                                const isFull = !!(cap && cap > 0 && enrolled >= cap);
                                const remaining = cap && cap > 0 ? Math.max(0, cap - enrolled) : null;
                                const slotAccess = evaluateStudentBookingAccess(
                                  currentUser,
                                  publicAcademy?.slug,
                                  { name: cls.name, startTime: cls.time },
                                  now
                                );
                                const accessBlocked = !isBooked && !slotAccess.allowed;
                                const tooEarly = Boolean(bookingRule.enabled && !isBooked && win?.state === 'too_early');
                                const closedWindow = Boolean(bookingRule.enabled && win?.state === 'closed');
                                const blocked = (!isBooked && (accessBlocked || isFull || tooEarly || closedWindow)) || (isBooked && closedWindow);
                                const pillLabel = isBooked
                                  ? (closedWindow ? '✓ Reservada' : (bookingRule.enabled ? 'Cancelar reserva' : '✓ Reservada'))
                                  : accessBlocked
                                    ? (slotAccess.shortLabel || 'No disponible')
                                    : isFull
                                      ? 'Llena'
                                      : closedWindow
                                        ? 'Cerrada'
                                        : tooEarly
                                          ? 'Abre 3d antes'
                                          : 'Reservar';
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() => handleBookClass(cls.day, cls.time, cls.name)}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '0.75rem',
                                      width: '100%',
                                      textAlign: 'left',
                                      padding: '0.75rem 0.9rem',
                                      background: isBooked ? 'var(--logo-green)' : 'var(--panel-surface)',
                                      borderRadius: '0.85rem',
                                      border: isBooked ? '1px solid var(--logo-green)' : '1px solid var(--panel-border)',
                                      cursor: blocked ? 'not-allowed' : 'pointer',
                                      opacity: !isBooked && (tooEarly || closedWindow) ? 0.72 : 1,
                                      fontFamily: 'inherit',
                                    }}
                                  >
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontSize: '0.65rem', fontWeight: 800, color: isBooked ? 'rgba(255,255,255,0.88)' : 'var(--logo-green)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                        {win?.shortDate ? `${win.shortDate} · ` : `${cls.day} · `}{cls.time}{cls.endTime ? ` - ${cls.endTime}` : ''}
                                      </div>
                                      <div style={{ fontWeight: 800, fontSize: '0.86rem', color: isBooked ? '#ffffff' : 'var(--panel-text)', marginTop: '2px' }}>
                                        {cls.name}
                                      </div>
                                      <div style={{ fontSize: '0.64rem', fontWeight: 700, marginTop: '2px', color: isBooked ? 'rgba(255,255,255,0.82)' : 'var(--panel-muted)' }}>
                                        {isBooked
                                          ? (closedWindow ? 'Cupo confirmado · Cierre 30 min antes' : '✓ Cupo reservado · Toca para liberar cupo')
                                          : accessBlocked
                                            ? (slotAccess.message || 'No disponible para tu plan')
                                            : tooEarly && win
                                              ? win.label
                                              : closedWindow
                                                ? 'Cierra 30 min antes de iniciar'
                                                : isFull
                                                  ? `Completa · ${enrolled}/${cap}`
                                                  : remaining != null
                                                    ? `${remaining} cupos disponibles`
                                                    : 'Cupos abiertos'}
                                      </div>
                                    </div>
                                    <span style={{
                                      flexShrink: 0,
                                      padding: '0.32rem 0.65rem',
                                      borderRadius: '999px',
                                      fontSize: '0.67rem',
                                      fontWeight: 800,
                                      background: isBooked ? 'rgba(255,255,255,0.2)' : (tooEarly || closedWindow) ? 'var(--panel-card)' : 'color-mix(in srgb, var(--logo-green) 14%, transparent)',
                                      color: isBooked ? '#ffffff' : (isFull || closedWindow) ? 'var(--panel-red-text, #b91c1c)' : tooEarly ? 'var(--panel-muted)' : 'var(--logo-green)',
                                    }}>
                                      {pillLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('schedule');
                              document.getElementById('student-scroll-area')?.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            style={{
                              width: '100%',
                              marginTop: '0.85rem',
                              padding: '0.68rem',
                              borderRadius: '0.8rem',
                              background: 'transparent',
                              border: '1px solid var(--panel-border)',
                              color: 'var(--panel-text)',
                              fontSize: '0.76rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                            }}
                          >
                            Ver horario completo →
                          </button>
                        </div>
                      </motion.section>
                    );
                  })()}

                <OpenEventsCard apiUrl={API_URL} />
              </motion.div>
            )}

            {activeTab === 'schedule' && (
              <motion.div
                key="student-schedule-tab"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                {(() => {
                  const isNorthsideFixed = publicAcademy?.slug === 'northsidefightclub';
                  const rawPlan = String(currentUser?.plan || '').toLowerCase();
                  const isBjjOnly = isNorthsideFixed && rawPlan.includes('bjj') && !rawPlan.includes('mma') && !rawPlan.includes('ambas');
                  const isMmaOnly = isNorthsideFixed && rawPlan.includes('mma') && !rawPlan.includes('bjj') && !rawPlan.includes('ambas');
                  const filteredSlots = classSlots.filter((s) => {
                    const sede = Number(currentUser?.sedeId || currentUser?.sede_id);
                    if (sede && Number(s.sedeId) && Number(s.sedeId) !== sede) return false;
                    const cname = String(s.name || '').toLowerCase();
                    if (isBjjOnly) return cname.includes('bjj') || cname.includes('sparring') || cname.includes('luchas');
                    if (isMmaOnly) return cname.includes('mma') || (cname.includes('sparring') && !cname.includes('solo bjj'));
                    return true;
                  });
                  const grouped = groupByDay(
                    filteredSlots,
                    calculateAge(currentUser?.birthDate || null) < 18 ? 'KIDS' : 'ADULTS'
                  );

                  const activeDay = studentScheduleDay === 'ALL' || grouped.some((g: any) => g.day === studentScheduleDay)
                    ? studentScheduleDay
                    : 'ALL';

                  const visibleDays = activeDay === 'ALL'
                    ? grouped
                    : grouped.filter((g: any) => g.day === activeDay);

                  const now = new Date();
                  const bookingRule = getBookingWindowRule(publicAcademy?.slug);
                  return (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: bookingRule.enabled ? '0.65rem' : '1rem' }}>
                        <h3 style={{ margin: 0, fontWeight: 900, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <Calendar size={18} style={{ color: 'var(--logo-green)' }} /> Horario de Clases
                        </h3>
                        {grouped.length > 1 && (
                          <select
                            aria-label="Filtrar por día"
                            value={activeDay}
                            onChange={(e) => setStudentScheduleDay(e.target.value)}
                            style={{
                              padding: '0.45rem 0.75rem',
                              borderRadius: '0.75rem',
                              border: '1px solid var(--panel-border)',
                              background: 'var(--panel-card)',
                              color: 'var(--panel-text)',
                              fontFamily: 'inherit',
                              fontSize: '0.78rem',
                              fontWeight: 800,
                              outline: 'none',
                              cursor: 'pointer',
                            }}
                          >
                            <option value="ALL">Todos los días</option>
                            {grouped.map((g: any) => (
                              <option key={g.day} value={g.day}>{g.day}</option>
                            ))}
                          </select>
                        )}
                      </div>

                      {bookingRule.enabled && (
                        <div style={{
                          marginBottom: '1rem',
                          padding: '0.68rem 0.9rem',
                          borderRadius: '0.85rem',
                          background: 'var(--panel-surface)',
                          border: '1px solid var(--panel-border)',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          color: 'var(--panel-muted)',
                          lineHeight: 1.45,
                        }}>
                          <strong style={{ color: 'var(--panel-text)' }}>Regla de reservas:</strong> puedes reservar desde <strong style={{ color: 'var(--panel-text)' }}>3 días antes</strong> y hasta <strong style={{ color: 'var(--panel-text)' }}>30 min antes</strong> del inicio. Si no puedes asistir, toca tu clase reservada para cancelar y liberar tu cupo.
                        </div>
                      )}

                      {(() => {
                        const globalAccess = evaluateStudentBookingAccess(currentUser, publicAcademy?.slug, null, now);
                        if (globalAccess.allowed) return null;
                        return (
                          <div style={{
                            marginBottom: '0.9rem',
                            padding: '0.8rem 0.95rem',
                            borderRadius: '0.9rem',
                            background: globalAccess.reason === 'payment_overdue' ? 'var(--panel-red-bg, rgba(220,38,38,0.1))' : 'var(--panel-surface)',
                            border: `1px solid ${globalAccess.reason === 'payment_overdue' ? 'var(--panel-red-border, rgba(220,38,38,0.3))' : 'var(--panel-border)'}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem',
                            flexWrap: 'wrap',
                          }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: globalAccess.reason === 'payment_overdue' ? 'var(--panel-red-text, #ef4444)' : 'var(--panel-text)' }}>
                              {globalAccess.message}
                            </span>
                            {globalAccess.reason === 'payment_overdue' && currentUser && (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(currentUser)}
                                style={{ padding: '0.45rem 0.85rem', borderRadius: '0.65rem', border: 'none', background: 'var(--logo-green)', color: '#fff', fontWeight: 800, fontSize: '0.74rem', cursor: 'pointer', fontFamily: 'inherit' }}
                              >
                                Pagar ahora
                              </button>
                            )}
                            {globalAccess.reason === 'online_only' && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('videos')}
                                style={{ padding: '0.45rem 0.85rem', borderRadius: '0.65rem', border: 'none', background: 'var(--logo-green)', color: '#fff', fontWeight: 800, fontSize: '0.74rem', cursor: 'pointer', fontFamily: 'inherit' }}
                              >
                                Ir a Biblioteca
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {visibleDays.length === 0 ? (
                        <div style={{ padding: '1.5rem', background: 'var(--panel-card)', borderRadius: '1.2rem', border: '1px solid var(--panel-border)', color: 'var(--panel-muted)', fontSize: '0.88rem', fontWeight: 600, textAlign: 'center' }}>
                          No hay clases programadas para este día.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                          {visibleDays.map((dayItem: any, idx: number) => (
                            <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                              {activeDay === 'ALL' && (
                                <div style={{ fontSize: '0.7rem', fontWeight: 900, color: 'var(--logo-green)', letterSpacing: '0.1em', textTransform: 'uppercase', paddingLeft: '0.2rem' }}>
                                  {dayItem.day}
                                </div>
                              )}
                              {dayItem.classes.map((cls: any, cIdx: number) => {
                                if (isNorthsideFixed) {
                                  return (
                                    <div key={cIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', borderRadius: '1rem', padding: '0.85rem 1rem' }}>
                                      <div style={{ minWidth: '64px', borderLeft: '3px solid var(--logo-green)', paddingLeft: '0.65rem' }}>
                                        <div style={{ fontSize: '0.95rem', fontWeight: 900, color: 'var(--panel-text)', lineHeight: 1.1 }}>{cls.time}</div>
                                        {cls.endTime && <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--panel-muted)' }}>{cls.endTime}</div>}
                                      </div>
                                      <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--panel-text)', textTransform: 'uppercase' }}>{cls.name}</div>
                                        <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--logo-green)', marginTop: '2px' }}>Incluida en tu plan</div>
                                      </div>
                                    </div>
                                  );
                                }

                                const cWeekStart = getWeekStart(now);
                                const win = evaluateBookingWindow(dayItem.day, cls.time, bookingRule, now);
                                const isBooked = (currentUser?.scheduledClasses || []).some((sc: any) =>
                                  matchesClassBooking(sc, dayItem.day, cls.time, cWeekStart, win?.classDate)
                                );
                                const enrolled = students.filter((st) =>
                                  (st.scheduledClasses || []).some((sc) =>
                                    matchesClassBooking(sc, dayItem.day, cls.time, cWeekStart, win?.classDate)
                                  )
                                ).length;
                                const cap = cls.capacity as number | null;
                                const isFull = !!(cap && cap > 0 && enrolled >= cap);
                                const openMat = isOpenMat(cls.name);
                                const planMax = planWeeklyMax(currentUser?.plan);
                                const planUsed = (currentUser?.scheduledClasses || []).filter((sc) => {
                                  if (isOpenMat(sc.name)) return false;
                                  return bookingRule.enabled ? isUpcomingBooking(sc, cWeekStart, now) : sc.timestamp >= cWeekStart;
                                }).length;
                                const planLocked = !isBooked && !openMat && planUsed >= planMax && planMax < 99;
                                const slotAccess = evaluateStudentBookingAccess(
                                  currentUser,
                                  publicAcademy?.slug,
                                  { name: cls.name, startTime: cls.time },
                                  now
                                );
                                const accessBlocked = !isBooked && !slotAccess.allowed;
                                const remaining = cap && cap > 0 ? Math.max(0, cap - enrolled) : null;
                                const tooEarly = Boolean(bookingRule.enabled && !isBooked && win?.state === 'too_early');
                                const closedWindow = Boolean(bookingRule.enabled && win?.state === 'closed');
                                const blocked = (!isBooked && (accessBlocked || isFull || planLocked || tooEarly || closedWindow)) || (isBooked && closedWindow);
                                const subtitle = isBooked
                                  ? (closedWindow ? '✓ Reservada · Cierre 30 min antes' : (bookingRule.enabled ? `✓ Cupo reservado${win?.shortDate ? ` (${win.shortDate})` : ''} · Toca para cancelar y liberar cupo` : '✓ Cupo reservado'))
                                  : accessBlocked
                                    ? (slotAccess.message || 'No disponible para tu plan')
                                    : isFull
                                      ? `Completa · ${enrolled}/${cap}`
                                      : planLocked
                                        ? 'Límite semanal'
                                        : closedWindow
                                          ? 'Cierra 30 min antes de iniciar'
                                          : tooEarly && win
                                            ? `${win.shortDate} · ${win.label}`
                                            : openMat || remaining == null
                                              ? `${bookingRule.enabled && win?.shortDate ? `${win.shortDate} · ` : ''}Sin límite de cupos`
                                              : `${bookingRule.enabled && win?.shortDate ? `${win.shortDate} · ` : ''}${remaining} cupos disponibles`;
                                const actionLabel = isBooked
                                  ? (closedWindow ? '✓ Reservada' : (bookingRule.enabled ? 'Cancelar' : '✓ Reservada'))
                                  : accessBlocked
                                    ? (slotAccess.shortLabel || 'Bloqueada')
                                    : isFull
                                      ? 'Llena'
                                      : planLocked
                                        ? 'Límite'
                                        : closedWindow
                                          ? 'Cerrada'
                                          : tooEarly
                                            ? 'Abre 3d antes'
                                            : 'Reservar';

                                return (
                                  <motion.button
                                    key={cIdx}
                                    type="button"
                                    whileTap={{ scale: blocked ? 1 : 0.98 }}
                                    onClick={() => handleBookClass(dayItem.day, cls.time, cls.name)}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.85rem',
                                      width: '100%',
                                      textAlign: 'left',
                                      background: isBooked ? 'var(--logo-green)' : 'var(--panel-card)',
                                      border: isBooked ? '1.5px solid var(--logo-green)' : isFull ? '1px solid var(--panel-red-border, rgba(239,68,68,0.3))' : '1px solid var(--panel-border)',
                                      borderRadius: '1rem',
                                      padding: '0.85rem 1rem',
                                      cursor: blocked ? 'not-allowed' : 'pointer',
                                      opacity: !isBooked && (planLocked || tooEarly || closedWindow) ? 0.68 : 1,
                                      fontFamily: 'inherit',
                                    }}
                                  >
                                    <div style={{ minWidth: '64px', borderLeft: `3px solid ${isBooked ? '#ffffff' : 'var(--logo-green)'}`, paddingLeft: '0.65rem' }}>
                                      <div style={{ fontSize: '0.95rem', fontWeight: 900, color: isBooked ? '#ffffff' : 'var(--panel-text)', lineHeight: 1.1 }}>{cls.time}</div>
                                      {cls.endTime && <div style={{ fontSize: '0.7rem', fontWeight: 700, color: isBooked ? 'rgba(255,255,255,0.82)' : 'var(--panel-muted)' }}>{cls.endTime}</div>}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: isBooked ? '#ffffff' : 'var(--panel-text)', textTransform: 'uppercase' }}>{cls.name}</div>
                                      <div style={{ fontSize: '0.68rem', fontWeight: 700, marginTop: '2px', color: isBooked ? 'rgba(255,255,255,0.9)' : (isFull || planLocked || closedWindow) ? 'var(--panel-red-text, #b91c1c)' : 'var(--panel-muted)' }}>
                                        {subtitle}
                                      </div>
                                    </div>
                                    <div
                                      style={{
                                        flexShrink: 0,
                                        padding: '0.35rem 0.65rem',
                                        borderRadius: '999px',
                                        fontSize: '0.68rem',
                                        fontWeight: 800,
                                        background: isBooked ? 'rgba(255,255,255,0.2)' : (tooEarly || closedWindow) ? 'var(--panel-surface)' : 'var(--logo-green-soft)',
                                        color: isBooked ? '#ffffff' : (isFull || planLocked || closedWindow) ? 'var(--panel-red-text, #b91c1c)' : tooEarly ? 'var(--panel-muted)' : 'var(--logo-green)',
                                      }}
                                    >
                                      {actionLabel}
                                    </div>
                                  </motion.button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </motion.div>
            )}

            {activeTab === 'videos' && (
              <motion.div
                key="student-videos-tab"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                <StudentLibrary
                  apiUrl={API_URL}
                  student={currentUser}
                  videos={videos}
                  academySlug={publicAcademy?.slug}
                  refreshTick={libraryProgressTick}
                  onOpen={(video) => {
                    if ((video.format || 'video') === 'document') {
                      const href = video.url.startsWith('http') ? video.url : `${API_URL}${video.url}`;
                      window.open(href, '_blank');
                      return;
                    }
                    setPlayingVideo(video);
                  }}
                />
              </motion.div>
            )}



            {
              activeTab === 'settings' && (
                <motion.div
                  key="settings"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
                >
                  {/* Tarjeta 1: Datos de cuenta + cambio de foto */}
                  <div style={{ padding: '1.15rem', background: 'var(--panel-card)', borderRadius: '1.25rem', border: '1px solid var(--panel-border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 900, color: 'var(--logo-green)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                        Mi Perfil
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={handleUploadAvatar}
                        style={{
                          background: 'var(--logo-green)',
                          border: 'none',
                          borderRadius: '0.65rem',
                          padding: '0.42rem 0.85rem',
                          color: '#fff',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <Camera size={14} /> Cambiar foto
                      </motion.button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      <div style={{ padding: '0.8rem 0.95rem', background: 'var(--panel-surface)', borderRadius: '0.9rem', border: '1px solid var(--panel-border)' }}>
                        <div style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Nombre completo</div>
                        <div style={{ fontWeight: 800, fontSize: '0.98rem', marginTop: '0.15rem' }}>{currentUser.name}</div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                        <div style={{ padding: '0.8rem 0.9rem', background: 'var(--panel-surface)', borderRadius: '0.9rem', border: '1px solid var(--panel-border)', minWidth: 0 }}>
                          <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Plan</div>
                          <div style={{ fontWeight: 800, fontSize: '0.9rem', marginTop: '0.15rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {currentUser.plan && planLabels[currentUser.plan.toString()] ? planLabels[currentUser.plan.toString()] : (currentUser.plan || 'Plan Normal')}
                          </div>
                        </div>
                        <div style={{ padding: '0.8rem 0.9rem', background: 'var(--panel-surface)', borderRadius: '0.9rem', border: '1px solid var(--panel-border)', minWidth: 0 }}>
                          <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Mensualidad</div>
                          <div style={{ fontWeight: 900, fontSize: '0.95rem', marginTop: '0.15rem', color: 'var(--logo-green)' }}>
                            {formatCLP(currentUser.monthlyFee || 0)}
                          </div>
                        </div>
                      </div>

                      {currentUser.joinDate && (
                        <div style={{ padding: '0.75rem 0.95rem', background: 'var(--panel-surface)', borderRadius: '0.9rem', border: '1px solid var(--panel-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Ingreso</span>
                          <span style={{ fontWeight: 800, fontSize: '0.86rem', color: 'var(--panel-text)' }}>{formatDate(currentUser.joinDate, 'long')}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tarjeta 1.5: Pagos y Suscripción (vigencia, adelanto, auto-pago e historial) */}
                  {!isAllianceSlug(publicAcademy?.slug) && Number(currentUser.monthlyFee || 0) > 0 && (() => {
                    const fmtShortIso = (iso: string) => {
                      const m = String(iso || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
                      if (!m) return iso;
                      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
                      return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
                    };
                    const rawValid = currentUser.ficha?.validUntil ? String(currentUser.ficha.validUntil).slice(0, 10) : null;
                    const fallbackValid = !rawValid && currentUser.isPaid && currentUser.lastPaymentDate && /^\d{4}-\d{2}-\d{2}/.test(currentUser.lastPaymentDate)
                      ? (() => {
                          const [y, mo, da] = currentUser.lastPaymentDate.slice(0, 10).split('-').map(Number);
                          const dt = new Date(y, mo - 1 + 1, da);
                          return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                        })()
                      : null;
                    const activeValidIso = rawValid || fallbackValid;
                    const daysLeft = activeValidIso
                      ? Math.round((new Date(`${activeValidIso}T00:00:00`).getTime() - new Date(`${todayChileIso()}T00:00:00`).getTime()) / 86400000)
                      : 0;
                    const coveredMonthsCount = daysLeft > 35 ? Math.max(2, Math.round(daysLeft / 30)) : 0;
                    const realPayments = (Array.isArray(currentUser.history) ? currentUser.history : [])
                      .filter((h: any) => h && !h._ficha && !h._progress && !h._competition_info && Number(h.amount) > 0)
                      .slice()
                      .sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')));
                    const isSubAuthorized = myLaSerenaSub?.status === 'authorized';
                    const isSubPaused = myLaSerenaSub?.status === 'paused';
                    const canOfferPat = isPatAllowedForAcademy && !String(currentUser.plan || '').toLowerCase().includes('diario');

                    return (
                      <div style={{ padding: '1.15rem', background: 'var(--panel-card)', borderRadius: '1.25rem', border: '1px solid var(--panel-border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.9rem' }}>
                          <div style={{ fontSize: '0.72rem', fontWeight: 900, color: 'var(--logo-green)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                            Pagos y Suscripción
                          </div>
                          <span style={{
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            padding: '0.2rem 0.6rem',
                            borderRadius: '999px',
                            background: currentUser.isPaid ? 'var(--panel-green-bg)' : 'var(--panel-red-bg)',
                            color: currentUser.isPaid ? 'var(--panel-ok-text, var(--logo-green))' : 'var(--panel-red-text, #ef4444)',
                            border: `1px solid ${currentUser.isPaid ? 'var(--panel-green-border)' : 'var(--panel-red-border)'}`,
                          }}>
                            {currentUser.isPaid ? 'Al día' : 'Pendiente'}
                          </span>
                        </div>

                        <div style={{ padding: '0.85rem 0.95rem', background: 'var(--panel-surface)', borderRadius: '0.9rem', border: '1px solid var(--panel-border)', marginBottom: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                          <div>
                            <div style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                              Vigencia
                            </div>
                            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--panel-text)', marginTop: '0.12rem' }}>
                              {activeValidIso && currentUser.isPaid
                                ? `Hasta ${fmtShortIso(activeValidIso)}`
                                : currentUser.isPaid
                                  ? 'Mes en curso'
                                  : 'Sin pago vigente'}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {coveredMonthsCount >= 2 && (
                              <span style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--logo-green)', background: 'var(--logo-green-soft, rgba(0,105,112,0.12))', padding: '0.22rem 0.6rem', borderRadius: '999px' }}>
                                {coveredMonthsCount} meses cubiertos
                              </span>
                            )}
                            {isSubAuthorized && (
                              <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#047857', background: 'rgba(16,185,129,0.14)', padding: '0.22rem 0.6rem', borderRadius: '999px' }}>
                                Auto-pago activo
                              </span>
                            )}
                            {isSubPaused && (
                              <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#b45309', background: 'rgba(245,158,11,0.15)', padding: '0.22rem 0.6rem', borderRadius: '999px' }}>
                                Auto-pago pausado
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: canOfferPat && !isSubAuthorized && !isSubPaused ? '1fr 1fr' : '1fr', gap: '0.55rem', marginBottom: isSubAuthorized || isSubPaused || realPayments.length > 0 ? '0.9rem' : 0 }}>
                          <motion.button
                            whileTap={{ scale: 0.97 }}
                            type="button"
                            onClick={() => openPaymentModal(currentUser, 'single')}
                            style={{
                              padding: '0.75rem 0.85rem',
                              borderRadius: '0.8rem',
                              border: 'none',
                              background: 'var(--logo-green)',
                              color: '#fff',
                              fontWeight: 800,
                              fontSize: '0.78rem',
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                            }}
                          >
                            {currentUser.isPaid ? 'Adelantar meses' : 'Pagar mensualidad'}
                          </motion.button>
                          {canOfferPat && !isSubAuthorized && !isSubPaused && (
                            <motion.button
                              whileTap={{ scale: 0.97 }}
                              type="button"
                              onClick={() => openPaymentModal(currentUser, 'auto')}
                              style={{
                                padding: '0.75rem 0.85rem',
                                borderRadius: '0.8rem',
                                border: '1px solid var(--panel-border)',
                                background: 'var(--panel-surface)',
                                color: 'var(--panel-text)',
                                fontWeight: 800,
                                fontSize: '0.78rem',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                              }}
                            >
                              Pago automático
                            </motion.button>
                          )}
                        </div>

                        {(isSubAuthorized || isSubPaused) && myLaSerenaSub && (
                          <div style={{ padding: '0.8rem 0.95rem', background: 'var(--panel-surface)', borderRadius: '0.9rem', border: '1px solid var(--panel-border)', marginBottom: realPayments.length > 0 ? '0.9rem' : 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.55rem' }}>
                              <div>
                                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-text)' }}>
                                  Suscripción mensual · {formatCLP(myLaSerenaSub.charge_amount)}
                                </div>
                                {myLaSerenaSub.next_payment_date && (
                                  <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--panel-muted)', marginTop: '2px' }}>
                                    Próximo cobro: {fmtShortIso(myLaSerenaSub.next_payment_date)}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <button
                                type="button"
                                disabled={isUpdatingMySub}
                                onClick={() => handleUpdateMySubscription(isSubPaused ? 'resume' : 'pause')}
                                style={{ flex: 1, padding: '0.5rem 0.7rem', borderRadius: '0.65rem', border: '1px solid var(--panel-border)', background: 'var(--panel-card)', color: 'var(--panel-text)', fontWeight: 700, fontSize: '0.72rem', cursor: 'pointer', fontFamily: 'inherit' }}
                              >
                                {isSubPaused ? 'Reactivar' : 'Pausar'}
                              </button>
                              <button
                                type="button"
                                disabled={isUpdatingMySub}
                                onClick={() => handleUpdateMySubscription('cancel')}
                                style={{ flex: 1, padding: '0.5rem 0.7rem', borderRadius: '0.65rem', border: '1px solid var(--panel-red-border)', background: 'transparent', color: 'var(--panel-red-text, #ef4444)', fontWeight: 700, fontSize: '0.72rem', cursor: 'pointer', fontFamily: 'inherit' }}
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}

                        {realPayments.length > 0 && (
                          <div>
                            <div style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                              Historial ({realPayments.length})
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                              {realPayments.slice(0, 12).map((p: any, idx: number) => {
                                const mCount = Number(p.months) || 1;
                                const methodTxt = String(p.method || 'Pago').replace(/^Mercado Pago \(Suscripción\)$/i, 'Auto-pago');
                                return (
                                  <div
                                    key={p.transaction_id || `${p.date}-${idx}`}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      gap: '0.6rem',
                                      padding: '0.65rem 0.85rem',
                                      background: 'var(--panel-surface)',
                                      borderRadius: '0.75rem',
                                      border: '1px solid var(--panel-border)',
                                    }}
                                  >
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--panel-text)' }}>
                                          {fmtShortIso(p.date)}
                                        </span>
                                        {mCount > 1 && (
                                          <span style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--logo-green)', background: 'var(--logo-green-soft, rgba(0,105,112,0.12))', padding: '1px 6px', borderRadius: '999px' }}>
                                            {mCount} meses
                                          </span>
                                        )}
                                      </div>
                                      <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--panel-muted)', marginTop: '1px' }}>
                                        {methodTxt}{p.coveredUntil ? ` · Hasta ${fmtShortIso(p.coveredUntil)}` : ''}
                                      </div>
                                    </div>
                                    <span style={{ fontSize: '0.84rem', fontWeight: 900, color: 'var(--panel-text)', whiteSpace: 'nowrap' }}>
                                      {formatCLP(Number(p.amount) || 0)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Tarjeta 2: Categoría de Competición IBJJF (solo disciplinas BJJ/MMA; oculto en Boxeo y Karate) */}
                  {currentUser && getAcademyDiscipline(publicAcademy?.slug).usesIBJJF && (
                    <div style={{ padding: '1.15rem', background: 'var(--panel-card)', borderRadius: '1.25rem', border: '1px solid var(--panel-border)' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 900, color: 'var(--logo-green)', letterSpacing: '0.12em', marginBottom: '0.95rem', textTransform: 'uppercase' }}>
                        Categoría de Competición IBJJF
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', marginBottom: '0.95rem' }}>
                        <div style={{ gridColumn: '1 / -1', minWidth: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.64rem', fontWeight: 800, color: 'var(--panel-muted)', marginBottom: '0.28rem', letterSpacing: '0.05em' }}>FECHA NACIMIENTO</label>
                          <input type="date"
                            style={{ width: '100%', boxSizing: 'border-box', padding: '0.68rem 0.75rem', background: 'var(--panel-input-bg)', border: '1px solid var(--panel-input-border)', borderRadius: '0.8rem', color: 'var(--panel-text)', fontSize: '0.88rem', fontWeight: 700, outline: 'none' }}
                            value={currentUser.birthDate || ''}
                            onChange={e => {
                              const updated = { ...currentUser, birthDate: e.target.value };
                              setCurrentUser(updated);
                            }} />
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.64rem', fontWeight: 800, color: 'var(--panel-muted)', marginBottom: '0.28rem', letterSpacing: '0.05em' }}>PESO KIMONO (KG)</label>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <input type="number" step="0.1" min="20" max="200" placeholder="Ej: 75.5"
                              style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', padding: '0.68rem 0.7rem', background: 'var(--panel-input-bg)', border: '1px solid var(--panel-input-border)', borderRadius: '0.8rem', color: 'var(--panel-text)', fontSize: '0.88rem', fontWeight: 700, outline: 'none' }}
                              value={currentUser.weight || ''}
                              onChange={e => {
                                const val = parseFloat(e.target.value) || 0;
                                const updated = { ...currentUser, weight: val };
                                setCurrentUser(updated);
                              }} />
                            <span style={{ fontWeight: 800, fontSize: '0.78rem', color: 'var(--panel-muted)' }}>kg</span>
                          </div>
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.64rem', fontWeight: 800, color: 'var(--panel-muted)', marginBottom: '0.28rem', letterSpacing: '0.05em' }}>GÉNERO</label>
                          <select
                            style={{ width: '100%', boxSizing: 'border-box', padding: '0.68rem 0.6rem', background: 'var(--panel-input-bg)', border: '1px solid var(--panel-input-border)', borderRadius: '0.8rem', color: 'var(--panel-text)', fontSize: '0.88rem', fontWeight: 700, outline: 'none', cursor: 'pointer' }}
                            value={currentUser.gender || ''}
                            onChange={e => {
                              const val = e.target.value as 'MALE' | 'FEMALE';
                              const updated = { ...currentUser, gender: val };
                              setCurrentUser(updated);
                            }}>
                            <option value="">Seleccionar…</option>
                            <option value="MALE">Masculino</option>
                            <option value="FEMALE">Femenino</option>
                          </select>
                        </div>
                      </div>

                        {/* Tarjeta de visualización minimalista */}
                        {(() => {
                          const cat = calculateIBJJFCategory(currentUser.birthDate, currentUser.weight, currentUser.gender || null, currentUser.belt || 'WHITE');
                          return (
                            <div style={{ 
                              background: 'linear-gradient(135deg, rgba(5,168,106,0.08), rgba(5,168,106,0.02))', 
                              border: '1px solid rgba(5,168,106,0.2)', 
                              borderRadius: '1rem', 
                              padding: '1.2rem' 
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.65rem', fontWeight: 900, color: 'var(--logo-green)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                                  CATEGORÍA OFICIAL IBJJF
                                </span>
                                <span style={{ fontSize: '0.6rem', fontWeight: 800, background: 'rgba(5,168,106,0.12)', color: 'var(--logo-green)', padding: '0.2rem 0.6rem', borderRadius: '100px', border: '1px solid rgba(5,168,106,0.25)' }}>
                                  Reglamento Gi
                                </span>
                              </div>

                              {cat.ready ? (
                                <div>
                                  <div style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--panel-text)', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    <span>{cat.divisionName}</span>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--logo-green)', background: 'rgba(5,168,106,0.12)', padding: '0.15rem 0.55rem', borderRadius: '0.5rem' }}>
                                      {cat.weightLimitText}
                                    </span>
                                  </div>

                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                                    <span style={{ background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', padding: '0.3rem 0.6rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-text)' }}>
                                      {cat.ageCategory}
                                    </span>
                                    <span style={{ background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', padding: '0.3rem 0.6rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-text)' }}>
                                      {cat.genderText}
                                    </span>

                                  </div>
                                </div>
                              ) : (
                                <div style={{ padding: '0.8rem 1rem', background: 'var(--panel-surface)', borderRadius: '0.8rem', border: '1px dashed var(--panel-border)', textAlign: 'center' }}>
                                  <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 800, color: 'var(--panel-text)', marginBottom: '0.2rem' }}>
                                    {!cat.hasGender ? 'Selecciona tu género en los campos superiores' : 'Ingresa tu peso en kg para calcular la división'}
                                  </p>
                                  <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--panel-muted)', fontWeight: 600 }}>
                                    Determina tu categoría oficial para torneos (Galo, Pluma, Pena, Leve, Medio, etc.)
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Botón explícito sin alertas bloqueantes */}
                        <motion.button
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={async () => {
                            await handleUpdateStudent(currentUser);
                            setCategorySavedSuccess(true);
                            setTimeout(() => setCategorySavedSuccess(false), 3000);
                          }}
                          style={{
                            width: '100%',
                            marginTop: '1rem',
                            padding: '0.85rem',
                            borderRadius: '0.8rem',
                            background: categorySavedSuccess ? '#10b981' : 'var(--logo-green)',
                            color: '#fff',
                            border: 'none',
                            fontWeight: 900,
                            fontSize: '0.8rem',
                            letterSpacing: '0.05em',
                            textTransform: 'uppercase',
                            cursor: 'pointer',
                            transition: 'background 0.3s'
                          }}>
                          {categorySavedSuccess ? 'DATOS GUARDADOS CORRECTAMENTE' : 'GUARDAR DATOS DE COMPETICIÓN'}
                        </motion.button>
                      </div>
                    )}

                    {/* Tarjeta 3: Seguridad */}
                    <div style={{ padding: '1.15rem', background: 'var(--panel-card)', borderRadius: '1.25rem', border: '1px solid var(--panel-border)' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 900, color: 'var(--panel-muted)', letterSpacing: '0.12em', marginBottom: '0.85rem', textTransform: 'uppercase' }}>Seguridad</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                        <input type="password" placeholder="Nueva contraseña"
                          style={{ width: '100%', boxSizing: 'border-box', padding: '0.8rem 0.95rem', background: 'var(--panel-input-bg)', border: '1px solid var(--panel-input-border)', borderRadius: '0.8rem', color: 'var(--panel-text)', fontSize: '0.9rem', fontWeight: 600, outline: 'none' }}
                          value={studentNewPassword} onChange={e => setStudentNewPassword(e.target.value)} />
                        <motion.button whileTap={{ scale: 0.97 }}
                          style={{ width: '100%', padding: '0.82rem', background: 'var(--logo-green)', border: 'none', borderRadius: '0.8rem', color: '#fff', fontWeight: 900, cursor: 'pointer', fontSize: '0.8rem', letterSpacing: '0.05em', textTransform: 'uppercase' }}
                          onClick={handleUpdateStudentPassword}>Actualizar Contraseña</motion.button>
                      </div>
                    </div>

                    <motion.button whileTap={{ scale: 0.97 }} onClick={handleLogout}
                      style={{ width: '100%', padding: '1rem', borderRadius: '1rem', background: 'var(--panel-red-bg)', color: '#ef4444', border: '1px solid var(--panel-red-border)', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <LogOut size={17} /> Cerrar Sesión
                    </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom Navigation Bar en flujo flex (sin position:fixed — imposible que el contenido pase por debajo en iOS Safari) */}
        {(() => {
          const goStudentTab = (tab: 'dashboard' | 'schedule' | 'videos' | 'settings') => {
            setActiveTab(tab);
            document.getElementById('student-scroll-area')?.scrollTo({ top: 0, behavior: 'smooth' });
          };
          const navItems: { id: 'dashboard' | 'schedule' | 'videos' | 'settings'; label: string; icon: (active: boolean) => React.ReactNode }[] = [
            { id: 'dashboard', label: 'Inicio', icon: (a) => <Users size={20} strokeWidth={a ? 2.3 : 1.9} /> },
            { id: 'schedule', label: 'Horarios', icon: (a) => <Calendar size={20} strokeWidth={a ? 2.3 : 1.9} /> },
            ...(videos.length > 0 ? [{ id: 'videos' as const, label: 'Videos', icon: (a: boolean) => <Play size={20} strokeWidth={a ? 2.3 : 1.9} /> }] : []),
            { id: 'settings', label: 'Perfil', icon: (a) => <Settings size={20} strokeWidth={a ? 2.3 : 1.9} /> },
          ];
          return (
            <nav
              aria-label="Navegación del alumno"
              style={{
                flexShrink: 0,
                position: 'relative',
                zIndex: 20,
                background: studentDarkMode ? '#0a0e16' : 'var(--panel-card, #ffffff)',
                borderTop: '1px solid var(--panel-border, #e2e8f0)',
                boxShadow: studentDarkMode ? '0 -4px 20px rgba(0, 0, 0, 0.45)' : '0 -4px 18px rgba(15, 23, 42, 0.06)',
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              }}
            >
              <div
                style={{
                  maxWidth: '640px',
                  margin: '0 auto',
                  height: '62px',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
                  alignItems: 'stretch',
                }}
              >
                {navItems.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goStudentTab(item.id)}
                      style={{
                        position: 'relative',
                        background: 'transparent',
                        border: 'none',
                        color: active ? 'var(--logo-green)' : (studentDarkMode ? '#ffffff' : '#0f172a'),
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '3px',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: '0.68rem',
                        fontWeight: active ? 800 : 600,
                        letterSpacing: '0.01em',
                        padding: '0.35rem 0.25rem',
                        transition: 'color 0.18s ease',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="student-tab-indicator"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: '22%',
                            right: '22%',
                            height: '3px',
                            borderRadius: '0 0 4px 4px',
                            background: 'var(--logo-green)',
                          }}
                        />
                      )}
                      {item.icon(active)}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          );
        })()}

        {/* Video Player Modal (Protected) */}
        <AnimatePresence>
          {playingVideo && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
              onClick={() => setPlayingVideo(null)}>
              
              <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                style={{ width: '100%', maxWidth: '800px', background: '#111', borderRadius: '2.5rem', overflow: 'hidden', boxShadow: '0 50px 100px rgba(0,0,0,0.5)', position: 'relative' }}
                onClick={e => e.stopPropagation()}>
                
                {/* Header with Title and Close */}
                <div style={{ padding: '1.8rem 2rem', background: '#181818', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(5,168,106,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--logo-green)' }}>
                      <Play size={18} fill="var(--logo-green)" />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: '#fff' }}>{playingVideo.title}</h3>
                      <p style={{ margin: 0, fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', fontWeight: 700 }}>{playingVideo.category || 'Biblioteca Técnica'}</p>
                    </div>
                  </div>
                  <button onClick={() => setPlayingVideo(null)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#fff', width: '40px', height: '40px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <X size={20} />
                  </button>
                </div>

                {/* Secure Player Container */}
                <div style={{ position: 'relative', width: '100%', paddingBottom: '56.25%', background: '#000', WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}>
                  {(() => {
                    const cleanUrl = playingVideo.url.trim();
                    const id = getYouTubeID(cleanUrl);
                    if (id) {
                      return (
                        <>
                          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '75px', zIndex: 10, background: 'transparent' }} />
                          <iframe 
                            width="100%" 
                            height="100%" 
                            src={`https://www.youtube-nocookie.com/embed/${id}?modestbranding=1&rel=0&iv_load_policy=3&playsinline=1&controls=1&autoplay=0`}
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
                            title={playingVideo.title || 'Reproductor seguro'}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" 
                            sandbox="allow-scripts allow-same-origin allow-presentation"
                            allowFullScreen
                          ></iframe>
                        </>
                      );
                    }
                    if (isDirectVideoUrl(cleanUrl)) {
                      const src = cleanUrl.startsWith('http') ? cleanUrl : `${API_URL}${cleanUrl}`;
                      return (
                        <video
                          src={src}
                          poster={playingVideo.thumbnail || undefined}
                          controls
                          playsInline
                          preload="metadata"
                          controlsList="nodownload"
                          onTimeUpdate={(e) => {
                            const el = e.currentTarget;
                            if (!el.duration || !Number.isFinite(el.duration)) return;
                            const ratio = el.currentTime / el.duration;
                            if (ratio >= 0.9 && !completedInModal[playingVideo.id]) {
                              void reportStudentVideoProgress(playingVideo.id, 100);
                            }
                          }}
                          onEnded={() => {
                            void reportStudentVideoProgress(playingVideo.id, 100);
                          }}
                          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: '#000', objectFit: 'contain' }}
                        />
                      );
                    }
                    return <div style={{ color: '#fff', position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem', fontWeight: 700 }}>Enlace de video no válido</div>;
                  })()}
                </div>

                <div style={{ padding: '1.2rem 1.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: '#111', flexWrap: 'wrap' }}>
                  <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.8rem', fontWeight: 700 }}>
                    {playingVideo.discipline || ''} {playingVideo.duration ? `· ${playingVideo.duration}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => void reportStudentVideoProgress(playingVideo.id, 100)}
                    style={{
                      border: 'none',
                      borderRadius: '10px',
                      padding: '0.65rem 1.1rem',
                      background: completedInModal[playingVideo.id] ? '#15803d' : 'var(--logo-green, #006970)',
                      color: '#fff',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    {completedInModal[playingVideo.id] ? 'Completado ✓' : 'Marcar completado'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {showStudentAccess && (
          <StudentAccess
            student={currentUser}
            slots={classSlots}
            apiUrl={API_URL}
            onClose={() => setShowStudentAccess(false)}
          />
        )}

        {/* ====== DUAL PAYMENT MODAL (Student View) ====== */}
        <AnimatePresence>
        {showPaymentModal && paymentModalTarget && (() => {
          const studentsArr = Array.isArray(paymentModalTarget) ? paymentModalTarget : [paymentModalTarget];
          if (isAllianceSlug(publicAcademy?.slug) && studentsArr[0]) {
            return (
              <Suspense fallback={null}>
                <AllianceStudentBillingModal
                  student={studentsArr[0]}
                  fees={fees}
                  formatCLP={formatCLP}
                  onClose={closePaymentModal}
                  onSyncStudentBilling={handleSyncAllianceBilling}
                />
              </Suspense>
            );
          }
          const isNorthsidePay = publicAcademy?.slug === 'northsidefightclub';
          const enrollmentCount = isNorthsidePay
            ? studentsArr.filter((s: any) => {
                const hasRealPayment = Array.isArray(s?.history)
                  && s.history.some((h: any) => h && !h._ficha && !h._progress && !h._competition_info && Number(h.amount) > 0);
                return s?.ficha?.enrollmentPaid === false && !hasRealPayment;
              }).length
            : 0;
          const enrollmentExtra = enrollmentCount * 15000;
          const getUnitCharge = (s: Student) => {
            const pp = !s.isPaid ? s.ficha?.pendingPromo : null;
            return pp && Number(pp.totalCharge) > 0 ? Number(pp.totalCharge) : Number(s.monthlyFee || 0);
          };
          const isGroup = studentsArr.length > 1;
          const singleStudent = !isGroup ? studentsArr[0] : null;
          const singlePendingPromo = singleStudent && !singleStudent.isPaid ? singleStudent.ficha?.pendingPromo : null;
          const isDailyPlan = Boolean(singleStudent && String(singleStudent.plan || '').toLowerCase().includes('diario'));
          const canChooseMonths = Boolean(singleStudent && !singlePendingPromo && !isDailyPlan);
          const effectiveMonths: 1 | 2 | 3 = canChooseMonths ? paymentMonths : 1;
          const canShowPatTab = Boolean(
            singleStudent
            && !singlePendingPromo
            && !isDailyPlan
            && isPatAllowedForAcademy
            && myLaSerenaSub?.status !== 'authorized'
          );
          const activePayTab: 'single' | 'auto' = canShowPatTab ? paymentModalTab : 'single';

          const singleMonthlyBase = singleStudent ? getUnitCharge(singleStudent) : 0;
          const baseAmount = isGroup
            ? (studentsArr.reduce((acc, s) => acc + getUnitCharge(s), 0) + enrollmentExtra)
            : ((singlePendingPromo ? singleMonthlyBase : singleMonthlyBase * effectiveMonths) + enrollmentExtra);
          const { charged, surcharge } = getSurcharge(baseAmount);
          const patPricing = getSurcharge(singleMonthlyBase);

          const fmtShortPayIso = (iso: string) => {
            const m = String(iso || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!m) return iso;
            const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
            return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
          };
          const addCalendarMonthsIso = (iso: string, addM: number) => {
            const m = String(iso || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!m) return iso;
            const d = new Date(Number(m[1]), Number(m[2]) - 1 + addM, Number(m[3]));
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          };
          const todayIsoNow = todayChileIso();
          const coverageStartIso = (() => {
            if (!singleStudent) return todayIsoNow;
            const existingValid = singleStudent.ficha?.validUntil ? String(singleStudent.ficha.validUntil).slice(0, 10) : '';
            if (existingValid && existingValid > todayIsoNow) return existingValid;
            if (singleStudent.isPaid && singleStudent.lastPaymentDate && /^\d{4}-\d{2}-\d{2}/.test(singleStudent.lastPaymentDate)) {
              const cycleEnd = addCalendarMonthsIso(singleStudent.lastPaymentDate.slice(0, 10), 1);
              if (cycleEnd > todayIsoNow) return cycleEnd;
            }
            return todayIsoNow;
          })();
          const projectedUntilIso = addCalendarMonthsIso(coverageStartIso, effectiveMonths);
          const patStartIso = singleStudent?.isPaid && coverageStartIso > todayIsoNow ? coverageStartIso : todayIsoNow;

          return (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
              onClick={closePaymentModal}>
              <motion.div initial={{ y: 40, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', damping: 25 }}
                onClick={(e: React.MouseEvent) => e.stopPropagation()}
                style={{ width: '100%', maxWidth: '460px', background: '#fff', borderRadius: '2rem', overflow: 'hidden', boxShadow: '0 40px 100px rgba(0,0,0,0.35)', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}>
                
                {/* Header */}
                <div style={{ padding: '1.35rem 1.4rem 0', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                    <div style={{ width: 34 }} />
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 900, color: '#111', letterSpacing: '-0.3px', margin: 0 }}>
                      {singleStudent?.isPaid ? 'Adelantar o Suscribir' : 'Pagar Mensualidad'}
                    </h2>
                    <button onClick={closePaymentModal} style={{ width: 34, height: 34, borderRadius: '50%', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}><X size={16} /></button>
                  </div>

                  {canShowPatTab && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem', padding: '0.28rem', background: '#f1f5f9', borderRadius: '0.9rem', marginBottom: '0.9rem' }}>
                      <button
                        type="button"
                        onClick={() => setPaymentModalTab('single')}
                        style={{
                          padding: '0.58rem 0.6rem',
                          borderRadius: '0.68rem',
                          border: 'none',
                          background: activePayTab === 'single' ? '#fff' : 'transparent',
                          color: activePayTab === 'single' ? '#0f172a' : '#64748b',
                          fontWeight: 800,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          boxShadow: activePayTab === 'single' ? '0 1px 4px rgba(15,23,42,0.08)' : 'none',
                          fontFamily: 'inherit',
                        }}
                      >
                        {singleStudent?.isPaid ? 'Adelantar' : 'Pagar mes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentModalTab('auto')}
                        style={{
                          padding: '0.58rem 0.6rem',
                          borderRadius: '0.68rem',
                          border: 'none',
                          background: activePayTab === 'auto' ? '#fff' : 'transparent',
                          color: activePayTab === 'auto' ? '#0f172a' : '#64748b',
                          fontWeight: 800,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          boxShadow: activePayTab === 'auto' ? '0 1px 4px rgba(15,23,42,0.08)' : 'none',
                          fontFamily: 'inherit',
                        }}
                      >
                        Pago automático
                      </button>
                    </div>
                  )}

                  {isGroup && (
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '1rem', padding: '0.75rem 0.95rem', marginBottom: '0.9rem' }}>
                      {studentsArr.map(s => (
                        <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.25rem 0', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#166534' }}>{s.name}</span>
                          <span style={{ fontSize: '0.8rem', fontWeight: 900, color: '#166534', whiteSpace: 'nowrap' }}>{formatCLP(getUnitCharge(s))}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '0 1.4rem 1.4rem' }}>
                  {activePayTab === 'single' ? (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                      {canChooseMonths && (
                        <div>
                          <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.45rem' }}>
                            Cantidad de meses
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                            {([1, 2, 3] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPaymentMonths(m)}
                                style={{
                                  padding: '0.62rem 0.4rem',
                                  borderRadius: '0.8rem',
                                  border: effectiveMonths === m ? '1.5px solid #0f172a' : '1px solid #e2e8f0',
                                  background: effectiveMonths === m ? '#0f172a' : '#f8fafc',
                                  color: effectiveMonths === m ? '#fff' : '#334155',
                                  fontWeight: 800,
                                  fontSize: '0.8rem',
                                  cursor: 'pointer',
                                  fontFamily: 'inherit',
                                }}
                              >
                                {m === 1 ? '1 mes' : `${m} meses`}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div style={{ background: '#f8fafc', borderRadius: '1rem', padding: '1rem 1.1rem', border: '1px solid #e2e8f0' }}>
                        {singleStudent && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #f1f5f9' }}>
                            <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Cobertura</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#047857' }}>
                              {singlePendingPromo
                                ? `${singlePendingPromo.benefitMonths} meses`
                                : `Hasta ${fmtShortPayIso(projectedUntilIso)}`}
                            </span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #f1f5f9' }}>
                          <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>
                            {effectiveMonths > 1 ? `${effectiveMonths} meses × ${formatCLP(singleMonthlyBase)}` : 'Mensualidad'}
                          </span>
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>{formatCLP(baseAmount - enrollmentExtra)}</span>
                        </div>
                        {enrollmentExtra > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #f1f5f9' }}>
                            <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Inscripción única</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>{formatCLP(enrollmentExtra)}</span>
                          </div>
                        )}
                        {surcharge > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #f1f5f9' }}>
                            <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Cargo Mercado Pago</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ef4444' }}>+ {formatCLP(surcharge)}</span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.7rem 0 0.1rem' }}>
                          <span style={{ fontSize: '0.96rem', fontWeight: 900, color: '#0f172a' }}>Total</span>
                          <span style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0a0080' }}>{formatCLP(charged)}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleCreatePaymentLink(paymentModalTarget!, effectiveMonths)}
                        disabled={isGeneratingPayment || isGeneratingSub}
                        style={{ width: '100%', padding: '1rem', borderRadius: '0.95rem', border: 'none', background: isGeneratingPayment ? '#3d2bb3' : '#0a0080', color: '#fff', fontWeight: 900, fontSize: '0.95rem', cursor: isGeneratingPayment ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', boxShadow: '0 8px 22px rgba(10,0,128,0.22)' }}
                      >
                        {isGeneratingPayment ? (
                          <><span className="premium-spinner" style={{ width: '16px', height: '16px', borderTopColor: '#fff', borderRightColor: 'rgba(255,255,255,0.6)' }} /> Abriendo Mercado Pago...</>
                        ) : (
                          <MpLogo variant="white" height={32} />
                        )}
                      </button>
                    </motion.div>
                  ) : singleStudent ? (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      <div style={{ background: '#f8fafc', borderRadius: '1rem', padding: '1rem 1.1rem', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #f1f5f9' }}>
                          <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Plan</span>
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>{planLabel(singleStudent.plan)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #f1f5f9' }}>
                          <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Primer cobro</span>
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#047857' }}>
                            {patStartIso > todayIsoNow ? fmtShortPayIso(patStartIso) : 'Hoy'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.65rem 0 0.1rem' }}>
                          <span style={{ fontSize: '0.94rem', fontWeight: 900, color: '#0f172a' }}>Cobro mensual</span>
                          <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0a0080' }}>{formatCLP(patPricing.charged)}/mes</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCreateStudentSubscription(singleStudent)}
                        disabled={isGeneratingPayment || isGeneratingSub}
                        style={{ width: '100%', padding: '1rem', borderRadius: '0.95rem', border: 'none', background: '#0f172a', color: '#fff', fontWeight: 800, fontSize: '0.9rem', cursor: isGeneratingSub ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontFamily: 'inherit' }}
                      >
                        {isGeneratingSub ? 'Preparando suscripción...' : 'Activar pago automático'}
                      </button>
                    </motion.div>
                  ) : null}
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
        </AnimatePresence>

        {/* Interactive Avatar Cropper Modal */}
        {rawImageForCrop && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 99999, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
            <div className="glass" style={{ background: '#ffffff', color: '#1e293b', padding: '2rem', borderRadius: '2rem', width: '100%', maxWidth: '380px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid rgba(0,0,0,0.08)' }}>
              
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ fontSize: '1.5rem', fontWeight: 900, margin: 0, color: 'var(--tatami-black)' }}>Ajustar Foto</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--panel-muted)', marginTop: '0.4rem' }}>Arrastra para encuadrar y usa el zoom</p>
              </div>

              {/* Circular Cropping Frame */}
              <div 
                onMouseDown={(e) => handleDragStart(e.clientX, e.clientY)}
                onMouseMove={(e) => handleDragMove(e.clientX, e.clientY)}
                onMouseUp={handleDragEnd}
                onMouseLeave={handleDragEnd}
                onTouchStart={(e) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchMove={(e) => handleDragMove(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchEnd={handleDragEnd}
                style={{ 
                  width: '250px', 
                  height: '250px', 
                  borderRadius: '50%', 
                  overflow: 'hidden', 
                  position: 'relative', 
                  background: '#f1f5f9', 
                  border: '3px solid var(--logo-green)',
                  boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.15), 0 10px 25px rgba(0,0,0,0.1)',
                  cursor: 'move',
                  touchAction: 'none'
                }}
              >
                {cropImageObj && (() => {
                  const C = 250;
                  const imgW = cropImageObj.naturalWidth || cropImageObj.width;
                  const imgH = cropImageObj.naturalHeight || cropImageObj.height;
                  const s0 = C / Math.min(imgW, imgH);
                  const W = imgW * s0 * cropZoom;
                  const H = imgH * s0 * cropZoom;
                  const left = (C - W) / 2 + cropOffset.x;
                  const top = (C - H) / 2 + cropOffset.y;

                  return (
                    <img 
                      src={rawImageForCrop} 
                      style={{ 
                        position: 'absolute',
                        width: `${W}px`,
                        height: `${H}px`,
                        left: `${left}px`,
                        top: `${top}px`,
                        maxWidth: 'none',
                        maxHeight: 'none',
                        userSelect: 'none',
                        pointerEvents: 'none'
                      }} 
                    />
                  );
                })()}
                
                {/* Outer shadow overlay to emphasize the circle crop */}
                <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: 'inset 0 0 15px rgba(0,0,0,0.2)', pointerEvents: 'none' }} />
              </div>

              {/* Slider zoom */}
              <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '0 0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--panel-muted)' }}>A-</span>
                <input 
                  type="range" 
                  min="1" 
                  max="3" 
                  step="0.01" 
                  value={cropZoom} 
                  onChange={(e) => handleZoomChange(parseFloat(e.target.value))} 
                  style={{ flex: 1, accentColor: 'var(--logo-green)', cursor: 'pointer', height: '6px', borderRadius: '3px', background: '#e2e8f0' }} 
                />
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--panel-muted)' }}>A+</span>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '1rem', width: '100%' }}>
                <button 
                  onClick={() => setRawImageForCrop(null)} 
                  disabled={isCroppingSave}
                  style={{ flex: 1, background: '#f1f5f9', border: 'none', borderRadius: '1rem', padding: '0.8rem', color: '#64748b', fontSize: '0.85rem', fontWeight: 800, cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSaveCrop} 
                  disabled={isCroppingSave}
                  style={{ flex: 1, background: 'var(--logo-green)', border: 'none', borderRadius: '1rem', padding: '0.8rem', color: '#fff', fontSize: '0.85rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', boxShadow: '0 10px 20px rgba(5,168,106,0.2)' }}
                >
                  {isCroppingSave ? 'Guardando...' : 'Guardar'}
                </button>
              </div>

            </div>
          </div>
        )}

        {photoLightboxStudent && (
          <div
            onClick={() => setPhotoLightboxStudent(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 99998, background: 'rgba(0,0,0,0.88)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', padding: '1.5rem' }}
          >
            <img
              src={studentPhoto(photoLightboxStudent)}
              alt={photoLightboxStudent.name}
              onClick={(e) => e.stopPropagation()}
              style={{ width: 'min(280px, 80vw)', height: 'min(280px, 80vw)', objectFit: 'contain', background: '#fff', borderRadius: '24px', border: '3px solid var(--logo-green, #006970)' }}
            />
            <div style={{ color: '#fff', fontWeight: 800 }}>{photoLightboxStudent.name}</div>
          </div>
        )}
      </motion.div>
    );
  }

  // --- RENDERING ADMIN PANEL ---
  const tabLabels: Record<string, string> = { dashboard: 'Resumen', pos: 'Caja / POS', schedule: 'Horarios', students: 'Alumnos', videos: 'Biblioteca', attendance: 'Asistencia', payments: isAllianceSlug(publicAcademy?.slug) ? 'Finanzas y PAT' : 'Finanzas', promotions: 'Promociones', grades: 'Grados', events: 'Eventos', settings: 'Ajustes', website: 'Sitio Web', communications: 'Comunicaciones' };
  const isRedAccentPanel =
    ['escueladeboxeolaserena', 'boxingclubnavarrete', 'northsidefightclub'].includes(String(publicAcademy?.slug || '').toLowerCase())
    || ['#c81e2b', '#dc1e26', '#b82626', '#dc2626', '#b91c1c', '#e11d24'].includes(String(publicAcademy?.color || '').toLowerCase());
  return (
    <motion.div
      key="app-admin"
      className={`${adminDarkMode ? 'dp-admin-dark' : ''}${isRedAccentPanel ? ' dp-red-accent' : ''}`.trim()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      style={{ background: 'var(--panel-bg)', height: '100dvh', minHeight: 0, display: 'flex', color: 'var(--panel-text)', overflow: 'hidden', transition: 'background 0.25s ease, color 0.25s ease' }}>


      {/* BG */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', top: 0, right: '20%', width: '600px', height: '600px', borderRadius: '50%', background: isRedAccentPanel ? 'radial-gradient(circle, rgba(212,106,114,0.06) 0%, transparent 70%)' : 'radial-gradient(circle, rgba(5,168,106,0.07) 0%, transparent 70%)', opacity: 'var(--panel-orb-opacity)' }} />
        <div style={{ position: 'absolute', bottom: 0, left: '20%', width: '400px', height: '400px', borderRadius: '50%', background: isRedAccentPanel ? 'radial-gradient(circle, rgba(212,106,114,0.04) 0%, transparent 70%)' : 'radial-gradient(circle, rgba(5,168,106,0.05) 0%, transparent 70%)', opacity: 'var(--panel-orb-opacity)' }} />
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at 1px 1px, var(--panel-grid-dot) 1px, transparent 0)', backgroundSize: '32px 32px' }} />
      </div>

      {/* Sidebar */}
      {(() => {
        const isRanasSidebar = Boolean(publicAcademy?.slug?.toLowerCase().includes('ranas'));
        const isAllianceSidebar = publicAcademy?.slug === 'allianceprovidencia';
        const isKodomoSidebar = Boolean(publicAcademy?.slug?.toLowerCase().includes('kodomo'));
        const isLaSerenaSidebar = Boolean(publicAcademy?.slug?.toLowerCase().includes('laserena'));
        const isDarkSidebar = adminDarkMode || publicAcademy?.slug === 'northsidefightclub' || publicAcademy?.slug === 'boxingclubnavarrete' || isRanasSidebar || isAllianceSidebar || isKodomoSidebar || isLaSerenaSidebar;
        const sbAccent = isRedAccentPanel
          ? '#c74646'
          : isRanasSidebar
            ? '#34b886'
            : isKodomoSidebar
              ? '#d9a441'
              : isAllianceSidebar
                ? '#c9a45c'
                : isDarkSidebar
                  ? (publicAcademy?.color || 'var(--logo-green, #006970)')
                  : 'var(--logo-green, #006970)';
        const sbActiveBg = isRedAccentPanel
          ? 'rgba(199, 70, 70, 0.14)'
          : isRanasSidebar
            ? 'rgba(52, 184, 134, 0.16)'
            : isKodomoSidebar
              ? 'rgba(217, 164, 65, 0.16)'
              : isAllianceSidebar
                ? 'rgba(201, 164, 92, 0.16)'
                : isDarkSidebar
                  ? 'var(--logo-green-soft, rgba(0,105,112,0.16))'
                  : 'var(--logo-green-soft, rgba(0,105,112,0.1))';
        return (
      <motion.nav
        initial={{ x: -350, opacity: 0 }}
        animate={{ x: isMobile ? (isMobileMenuOpen ? 0 : '-110%') : 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={`sidebar${isDarkSidebar ? ' sidebar-dark' : ''} ${isMobileMenuOpen ? 'sidebar-open' : ''}`}
        style={{
          position: 'fixed', left: 0, top: 0, bottom: 0,
          display: 'flex', flexDirection: 'column',
          zIndex: 9999,
          background: isDarkSidebar ? 'linear-gradient(175deg, #1b1b1c 0%, #141415 55%, #101011 100%)' : '#fff',
          borderRight: isDarkSidebar ? '1px solid rgba(255, 255, 255, 0.075)' : '1px solid rgba(22, 22, 22, 0.08)',
          boxShadow: isDarkSidebar ? 'inset -1px 0 0 rgba(255, 255, 255, 0.025), 8px 0 28px rgba(0, 0, 0, 0.32)' : 'none',
          overflow: 'hidden',
          padding: 0,
          pointerEvents: isMobile && !isMobileMenuOpen ? 'none' : 'auto',
        }}
      >
        {/* ── ZONA 1: Header fijo (nunca scrollea) ── */}
        <div style={{ flexShrink: 0, padding: '1.35rem 1.2rem 0.7rem', position: 'relative' }}>
          {isMobile && (
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              style={{ position: 'absolute', top: '1rem', right: '1rem', background: isDarkSidebar ? '#202022' : '#f8fafc', border: isDarkSidebar ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(22,22,22,0.08)', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isDarkSidebar ? '#f0efe9' : '#161616', cursor: 'pointer', zIndex: 10 }}
            >
              <X size={18} />
            </button>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: isMobile ? '0.4rem 2.6rem 0.15rem' : '0.35rem 0 0.1rem' }}>
            <img
              src={academyLogoSrc(publicAcademy, API_URL)}
              alt={publicAcademy?.name || 'Academia'}
              style={(isRanasSidebar || isKodomoSidebar || isLaSerenaSidebar)
                ? {
                    width: isMobile ? '106px' : '120px',
                    height: isMobile ? '106px' : '120px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: `2.5px solid ${isKodomoSidebar ? '#d9a441' : (isLaSerenaSidebar ? 'rgba(199, 70, 70, 0.72)' : '#34b886')}`,
                    background: isLaSerenaSidebar ? '#f0efe9' : 'transparent',
                    display: 'block',
                  }
                : { width: isMobile ? '120px' : '148px', height: isMobile ? '114px' : '140px', objectFit: 'contain', display: 'block' }}
            />
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: isDarkSidebar ? '#d6d5cf' : '#64748b', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '0.55rem' }}>
              {isTenantAcademy(publicAcademy) ? publicAcademy.name : 'Panel administración'}
            </div>
          </div>

          {role === 'superadmin' && sedes.length > 0 && (
            <div style={{ marginTop: '0.95rem', padding: '0.55rem 0.7rem', background: isDarkSidebar ? '#1c1c1e' : '#f8fafc', border: isDarkSidebar ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(22,22,22,0.08)', borderRadius: '0.75rem' }}>
              <span style={{ fontSize: '0.58rem', fontWeight: 800, color: sbAccent, letterSpacing: '0.08em', textTransform: 'uppercase', display: 'block', marginBottom: '0.3rem' }}>SEDE ACTIVA</span>
              <select
                value={activeSedeId || ''}
                onChange={e => {
                  const val = e.target.value;
                  setActiveSedeId(val ? Number(val) : null);
                }}
                style={{ width: '100%', padding: '0.4rem 0.5rem', borderRadius: '0.45rem', border: isDarkSidebar ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(22,22,22,0.12)', background: isDarkSidebar ? '#121213' : '#fff', color: isDarkSidebar ? '#f0efe9' : '#161616', fontSize: '0.78rem', outline: 'none', fontWeight: 600, cursor: 'pointer' }}
              >
                <option value="">Todas las Sedes</option>
                {sedes.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}

          <div style={{ height: '1px', background: isDarkSidebar ? 'rgba(255,255,255,0.07)' : 'rgba(22,22,22,0.08)', marginTop: '0.95rem' }} />
        </div>

        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '0.5rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.15rem', minHeight: 0 }}>
          {(isAllianceSidebar
            ? [
                { id: 'dashboard', label: 'Resumen', icon: <TrendingUp size={17} /> },
                { id: 'pos', label: 'Caja / POS', icon: <ShoppingBag size={17} /> },
                { id: 'payments', label: 'Finanzas y PAT', icon: <CreditCard size={17} /> },
                { id: 'students', label: 'Alumnos', icon: <Users size={17} /> },
                { id: 'schedule', label: 'Horarios', icon: <Clock size={17} /> },
                { id: 'grades', label: 'Grados', icon: <Award size={17} /> },
                { id: 'settings', label: 'Ajustes', icon: <Settings size={17} /> },
              ]
            : [
                { id: 'dashboard', label: 'Resumen', icon: <TrendingUp size={17} /> },
                { id: 'schedule', label: 'Horarios', icon: <Clock size={17} /> },
                { id: 'students', label: 'Alumnos', icon: <Users size={17} /> },
                { id: 'grades', label: 'Grados', icon: <Award size={17} /> },
                { id: 'events', label: 'Eventos', icon: <Ticket size={17} /> },
                { id: 'payments', label: 'Finanzas', icon: <CreditCard size={17} /> },
                { id: 'promotions', label: 'Promociones', icon: <Tag size={17} /> },
                { id: 'videos', label: 'Biblioteca', icon: <Play size={17} /> },
                { id: 'communications', label: 'Comunicaciones', icon: <Mail size={17} /> },
                { id: 'website', label: 'Sitio Web', icon: <Monitor size={17} /> },
                { id: 'settings', label: 'Ajustes', icon: <Settings size={17} /> },
              ]
          ).filter(item => {
            const isSecondarySede = role === 'admin' && sedes.length > 1 && Number(activeSedeId) !== Number(sedes[0]?.id);
            if (isSecondarySede && ['videos', 'website'].includes(item.id)) return false;
            if (item.id === 'grades' && !getAcademyDiscipline(publicAcademy?.slug).usesBelts) return false;
            return true;
          }).map(item => (
            <motion.button
              key={item.id}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => { setActiveTab(item.id as any); setIsMobileMenuOpen(false); }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.68rem 0.8rem', borderRadius: '0.7rem', border: 'none', background: activeTab === item.id ? sbActiveBg : 'transparent', color: activeTab === item.id ? (isDarkSidebar ? '#f0efe9' : sbAccent) : (isDarkSidebar ? '#bab9b3' : '#334155'), fontWeight: activeTab === item.id ? 800 : 600, fontSize: '0.84rem', cursor: 'pointer', textAlign: 'left', position: 'relative', overflow: 'hidden', width: '100%', flexShrink: 0, fontFamily: 'inherit' }}
            >
              {activeTab === item.id && (
                <motion.div
                  layoutId="sidebar-active"
                  style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: '3px', borderRadius: '2px', background: sbAccent }}
                />
              )}
              <span style={{ color: activeTab === item.id ? sbAccent : (isDarkSidebar ? '#8e8d88' : '#64748b'), flexShrink: 0 }}>{item.icon}</span>
              {item.label}
            </motion.button>
          ))}
        </div>

        <div style={{ flexShrink: 0, padding: '0.75rem 0.85rem 1.1rem', borderTop: isDarkSidebar ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(22,22,22,0.08)' }}>
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleLogout}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', padding: '0.7rem 1rem', borderRadius: '0.7rem', border: isDarkSidebar ? '1px solid rgba(199,70,70,0.28)' : '1px solid rgba(185,28,28,0.18)', background: isDarkSidebar ? '#1b1b1d' : '#fff', color: isDarkSidebar ? '#d45a5a' : '#b91c1c', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', width: '100%', fontFamily: 'inherit', boxShadow: isDarkSidebar ? 'inset 0 1px 0 rgba(255,255,255,0.04)' : 'none' }}
          >
            <LogOut size={15} /> Cerrar sesión
          </motion.button>
        </div>
      </motion.nav>
        );
      })()}

      {/* Main content */}
      <main className="main-content" style={{ flex: 1, minHeight: 0, padding: isMobile ? '1.5rem 1rem' : '2.5rem 3rem', position: 'relative', zIndex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
        {/* Header */}
        <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {isMobile && (
              <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
                style={{ background: 'var(--panel-card)', border: '1px solid var(--panel-border)', borderRadius: '12px', width: '45px', height: '45px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--logo-green)', cursor: 'pointer', boxShadow: '0 4px 10px rgba(0,0,0,0.05)' }}>
                {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            )}
            <div>
              {(() => {
                const sedeName = sedes.find((s) => Number(s.id) === Number(activeSedeId))?.name
                  || (isTenantAcademy(publicAcademy) ? publicAcademy.name : '')
                  || '';
                return sedeName ? (
                  <div style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--logo-green)', letterSpacing: '0.3em', textTransform: 'uppercase', marginBottom: '0.3rem' }}>
                    {sedeName}
                  </div>
                ) : null;
              })()}
              <h1 style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-1px', color: 'var(--logo-green)' }}>{tabLabels[activeTab]}</h1>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }} className="mobile-hide">
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={toggleAdminDarkMode}
              aria-label={adminDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={adminDarkMode ? 'Modo claro' : 'Modo oscuro'}
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'var(--panel-card)',
                border: '1px solid var(--panel-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: adminDarkMode ? '#fbbf24' : 'var(--panel-text)',
                flexShrink: 0,
              }}
            >
              {adminDarkMode ? <Sun size={17} /> : <Moon size={17} />}
            </motion.button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '0.6rem 1.4rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', borderRadius: '100px' }}>
              <Search size={15} style={{ color: 'var(--logo-green)', opacity: 0.7 }} />
              <input type="text" placeholder="Buscar..."
                style={{ background: 'none', border: 'none', outline: 'none', color: 'var(--panel-text)', fontSize: '0.85rem', width: '180px' }}
                value={studentSearchTerm} onChange={e => setStudentSearchTerm(e.target.value)} />
            </div>
            {activeTab === 'students' && (
              publicAcademy?.slug === 'escueladeboxeolaserena' ? (
                <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  onClick={() => setShowLaSerenaInviteModal(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.7rem 1.15rem', background: 'var(--logo-green-soft)', border: '1px solid var(--panel-green-border)', borderRadius: '100px', color: 'var(--logo-green)', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}>
                  <Link2 size={15} /> Invitar alumno
                </motion.button>
              ) : (
                <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  onClick={async () => {
                    const base = `${window.location.origin}${appPath('/registro')}`;
                    const url = isTenantAcademy(publicAcademy) && !publicAcademy.customDomain
                      ? `${base}?slug=${encodeURIComponent(publicAcademy.slug)}`
                      : base;
                    await navigator.clipboard?.writeText(url);
                    alert(`Enlace de inscripción para alumnos copiado:\n${url}`);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.7rem 1.15rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', borderRadius: '100px', color: 'var(--panel-text)', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}>
                  <Link2 size={15} /> Link inscripción
                </motion.button>
              )
            )}
            <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
              onClick={() => handleOpenAddStudent()}
              style={{ display: (activeTab === 'schedule' || activeTab === 'attendance' || activeTab === 'payments' || activeTab === 'promotions' || activeTab === 'grades' || activeTab === 'events' || activeTab === 'videos') ? 'none' : 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.7rem 1.4rem', background: 'var(--logo-green)', border: 'none', borderRadius: '100px', color: '#fff', fontWeight: 900, fontSize: '0.8rem', cursor: 'pointer', letterSpacing: '0.03em' }}>
              <Plus size={16} /> Nuevo Alumno
            </motion.button>
          </div>
          {isMobile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={toggleAdminDarkMode}
                aria-label={adminDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                title={adminDarkMode ? 'Modo claro' : 'Modo oscuro'}
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  background: 'var(--panel-card)',
                  border: '1px solid var(--panel-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: adminDarkMode ? '#fbbf24' : 'var(--panel-text)',
                  flexShrink: 0,
                }}
              >
                {adminDarkMode ? <Sun size={18} /> : <Moon size={18} />}
              </motion.button>
              {['students'].includes(activeTab) && publicAcademy?.slug === 'escueladeboxeolaserena' && (
                <motion.button whileTap={{ scale: 0.95 }}
                  onClick={() => setShowLaSerenaInviteModal(true)}
                  aria-label="Invitar alumno"
                  title="Invitar alumno"
                  style={{ background: 'var(--logo-green-soft)', border: '1px solid var(--panel-green-border)', borderRadius: '12px', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--logo-green)', cursor: 'pointer', flexShrink: 0 }}>
                  <Link2 size={18} />
                </motion.button>
              )}
              {['students'].includes(activeTab) && (
                <motion.button whileTap={{ scale: 0.95 }}
                  onClick={() => handleOpenAddStudent()}
                  style={{ background: 'var(--logo-green)', border: 'none', borderRadius: '12px', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', boxShadow: '0 4px 10px rgba(22,196,122,0.3)', flexShrink: 0 }}>
                  <Plus size={20} />
                </motion.button>
              )}
            </div>
          )}
        </motion.header>

        <ModuleBoundary name={activeTab}>
        <AnimatePresence>
          {activeTab === 'dashboard' && (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <DashboardPanel
                students={students}
                slots={classSlots}
                activeSedeId={activeSedeId}
                academySlug={publicAcademy?.slug}
                academyStudentCount={academyStudentCount}
                studentSoftCap={studentSoftCap}
                onOpenStudent={setSelectedStudent}
                onGo={(tab, paymentFilter = 'ALL') => {
                  if (tab === 'students') setStudentFilterPayment(paymentFilter);
                  setActiveTab(tab);
                }}
              />
            </motion.div>
          )}



          {activeTab === 'students' && (
            <div key="students" style={{ paddingBottom: isMobile ? '7rem' : 0, touchAction: 'pan-y' }}>
              <section className="dp-card" style={{ marginBottom: '1rem' }}>
                <div className="dp-head">
                  <div>
                    <div className="dp-kicker">Alumnos</div>
                    <h2>Fichas</h2>
                  </div>
                </div>
                {(() => {
                  const scheduledCount = students.filter(s => getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === 'SCHEDULED').length;
                  return (
                    <PanelTabs
                      name="alumnos"
                      value={studentFilterPayment}
                      onChange={(id) => setStudentFilterPayment(id as typeof studentFilterPayment)}
                      items={[
                        { id: 'ALL', label: `Todos (${students.length})` },
                        { id: 'PAID', label: `Al día (${students.filter(s => getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === 'PAID').length})` },
                        ...(scheduledCount > 0 ? [{ id: 'SCHEDULED', label: `Programados (${scheduledCount})` }] : []),
                        { id: 'PENDING', label: `Pendientes (${students.filter(s => getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === 'PENDING').length})` },
                        { id: 'INACTIVE', label: `Inactivos (${students.filter(s => getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === 'INACTIVE').length})` },
                      ]}
                    />
                  );
                })()}
              <div className="dp-body">
              {/* Filters + Search for Mobile */}
              <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {isMobile && (
                  <div style={{ width: '100%', position: 'relative', marginBottom: '0.3rem' }}>
                    <Search size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--logo-green)', opacity: 0.7 }} />
                    <input type="text" placeholder="Buscar alumno..."
                      style={{ width: '100%', padding: '0.8rem 1rem 0.8rem 2.8rem', borderRadius: '1rem', background: 'var(--panel-surface)', color: 'var(--panel-text)', border: '1px solid var(--panel-border)', outline: 'none', fontWeight: 700, fontSize: '0.85rem', boxSizing: 'border-box' }}
                      value={studentSearchTerm} onChange={e => setStudentSearchTerm(e.target.value)} />
                  </div>
                )}
                {publicAcademy?.slug === 'northsidefightclub' && (
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    {([
                      { id: 'ALL', label: 'Todas las disciplinas' },
                      { id: 'BJJ', label: 'BJJ' },
                      { id: 'MMA', label: 'MMA' },
                      { id: 'BOTH', label: 'Ambas' },
                    ] as const).map((opt) => {
                      const active = studentFilterDiscipline === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStudentFilterDiscipline(opt.id)}
                          style={{
                            padding: isMobile ? '0.55rem 0.85rem' : '0.65rem 1rem',
                            borderRadius: '100px',
                            border: active ? '1px solid var(--logo-green)' : '1px solid var(--panel-border)',
                            background: active ? 'var(--logo-green)' : 'var(--panel-surface)',
                            color: active ? '#fff' : 'var(--panel-text)',
                            fontWeight: 800,
                            fontSize: isMobile ? '0.75rem' : '0.82rem',
                            cursor: 'pointer',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {getAcademyDiscipline(publicAcademy?.slug).usesBelts && (
                  <select className="glass" style={{ padding: '0.7rem 1rem', borderRadius: '1rem', background: 'var(--panel-input-bg)', color: 'var(--panel-text)', border: '1px solid var(--panel-input-border)', outline: 'none', fontWeight: 700, fontSize: isMobile ? '0.75rem' : '0.85rem', flex: isMobile ? '1 1 45%' : 'none', minWidth: 0 }}
                    value={studentFilterBelt} onChange={e => setStudentFilterBelt(e.target.value as any)}>
                    <option value="ALL">Todos los cinturones</option>
                    {beltOrderForAcademy(publicAcademy?.slug).map(b => (
                      <option key={b} value={b}>{beltLabels[b]}</option>
                    ))}
                  </select>
                )}

                {getAcademyDiscipline(publicAcademy?.slug).usesIBJJF && (
                  <select className="glass" style={{ padding: '0.7rem 1rem', borderRadius: '1rem', background: 'var(--panel-input-bg)', color: 'var(--panel-text)', border: '1px solid var(--panel-input-border)', outline: 'none', fontWeight: 700, fontSize: isMobile ? '0.75rem' : '0.85rem', flex: isMobile ? '1 1 100%' : 'none', minWidth: 0 }}
                    value={studentFilterIBJJFCategory} onChange={e => setStudentFilterIBJJFCategory(e.target.value)}>
                    <option value="ALL">Todas las categorías</option>
                    <option value="GALO">Galo</option>
                    <option value="PLUMA">Pluma</option>
                    <option value="PENA">Pena</option>
                    <option value="LEVE">Leve</option>
                    <option value="MEDIO">Medio</option>
                    <option value="MEIO_PESADO">Medio pesado</option>
                    <option value="PESADO">Pesado</option>
                    <option value="SUPER_PESADO">Super pesado</option>
                    <option value="PESADISSIMO">Pesadísimo</option>
                  </select>
                )}

                {!isMobile && (
                  <select className="glass" style={{ padding: '0.75rem 1.1rem', borderRadius: '0.9rem', background: 'var(--panel-input-bg)', color: 'var(--panel-text)', border: '1px solid var(--panel-input-border)', outline: 'none', fontWeight: 700 }}
                    value={studentFilterAge} onChange={e => setStudentFilterAge(e.target.value as any)}>
                    <option value="ALL">Todas las edades</option>
                    <option value="KIDS">Niños (Menores de 18)</option>
                    <option value="ADULTS">Adultos (18+)</option>
                  </select>
                )}

                {isMobile && (
                  <motion.button whileTap={{ scale: 0.95 }} onClick={() => handleOpenAddStudent()}
                    style={{ background: 'var(--logo-green)', border: 'none', borderRadius: '1rem', padding: '0.75rem 1.2rem', color: '#fff', fontWeight: 900, fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', width: '100%', marginTop: '0.2rem' }}>
                    <Plus size={15} /> Nuevo Alumno
                  </motion.button>
                )}
              </div>

              {/* MOBILE: Compact student cards */}
              {isMobile ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {students
                    .filter(s => (s.name || '').toLowerCase().includes(studentSearchTerm.toLowerCase()))
                    .filter(s => studentFilterBelt === 'ALL' || s.belt === studentFilterBelt)
                    .filter(s => matchesDisciplineFilter(s, studentFilterDiscipline))
                    .filter(s => {
                      if (studentFilterPayment === 'ALL') return true;
                      return getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === studentFilterPayment;
                    })
                        .filter(s => {
                          if (studentFilterIBJJFCategory === 'ALL') return true;
                          const cat = calculateIBJJFCategory(s.birthDate, s.weight, s.gender, s.belt);
                          const div = (cat.divisionName || '').toLowerCase();
                          if (studentFilterIBJJFCategory === 'GALO') return div.includes('galo');
                          if (studentFilterIBJJFCategory === 'PLUMA') return div.includes('pluma');
                          if (studentFilterIBJJFCategory === 'PENA') return div === 'pena' || div.startsWith('pena ');
                          if (studentFilterIBJJFCategory === 'LEVE') return div.includes('leve');
                          if (studentFilterIBJJFCategory === 'MEDIO') return div === 'medio' || (div.includes('medio') && !div.includes('pesado'));
                          if (studentFilterIBJJFCategory === 'MEIO_PESADO') return div.includes('medio pesado');
                          if (studentFilterIBJJFCategory === 'PESADO') return div === 'pesado';
                          if (studentFilterIBJJFCategory === 'SUPER_PESADO') return div.includes('super pesado');
                          if (studentFilterIBJJFCategory === 'PESADISSIMO') return div.includes('pesadísimo') || div.includes('pesadisimo');
                          return true;
                        })
                    .map((student) => {
                      const bs = getStudentBillingStatus(student, INACTIVE_DAYS_THRESHOLD);
                      const bsStartShort = bs.billingStartDate ? (() => {
                        const m = bs.billingStartDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('es-CL', { day: '2-digit', month: 'short' }) : bs.billingStartDate;
                      })() : '';
                      const statusColor = bs.state === 'PAID'
                        ? 'var(--panel-ok-text, var(--logo-green))'
                        : bs.state === 'SCHEDULED'
                          ? '#0369a1'
                          : bs.state === 'INACTIVE'
                            ? 'var(--panel-muted, #64748b)'
                            : 'var(--panel-red-text, #ef4444)';
                      const statusBg = bs.state === 'PAID'
                        ? 'var(--panel-green-bg, rgba(22,163,74,0.12))'
                        : bs.state === 'SCHEDULED'
                          ? 'rgba(14,165,233,0.12)'
                          : bs.state === 'INACTIVE'
                            ? 'var(--panel-card, rgba(148,163,184,0.14))'
                            : 'var(--panel-red-bg, rgba(220,38,38,0.12))';
                      const statusLabel = bs.state === 'PAID'
                        ? 'Al día'
                        : bs.state === 'SCHEDULED'
                          ? `Cobro ${bsStartShort}`
                          : bs.state === 'INACTIVE'
                            ? `Inactivo${bs.daysWithoutPayment ? ` · ${bs.daysWithoutPayment}d` : ''}`
                            : 'Pendiente';
                      const waUrl = studentWhatsappHref(student);
                      const disc = getAcademyDiscipline(publicAcademy?.slug);
                      const promoLabel = student.ficha?.activePromo?.title
                        || student.ficha?.pendingPromo?.title
                        || student.ficha?.appliedPromo?.categoryLabel
                        || (String(student.ficha?.crossheroPlan || '').toLowerCase().includes('promo') ? student.ficha?.crossheroPlan : '');
                      const vuRaw = student.ficha?.validUntil ? String(student.ficha.validUntil).slice(0, 10) : '';
                      const vuShort = vuRaw ? (() => {
                        const m = vuRaw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('es-CL', { day: '2-digit', month: 'short' }) : vuRaw;
                      })() : '';
                      return (
                      <div key={student.id}
                        style={{
                          background: 'var(--panel-surface)',
                          border: '1px solid var(--panel-border)',
                          borderRadius: '1rem',
                          padding: '0.8rem 0.85rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.62rem',
                          minWidth: 0,
                          maxWidth: '100%',
                          boxSizing: 'border-box',
                          overflow: 'hidden',
                        }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', flex: 1, minWidth: 0 }}>
                            <button
                              type="button"
                              className="dp-avatar-btn"
                              style={{ width: '38px', height: '38px', flexShrink: 0 }}
                              onClick={() => {
                                setPhotoLightboxStudent(student);
                              }}
                              aria-label={`Ver foto de ${student.name}`}
                            >
                              <img
                                src={studentPhoto(student)}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                onError={avatarOnError}
                              />
                            </button>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--panel-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{student.name}</div>
                              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '3px' }}>
                                {disc.usesIBJJF ? (() => {
                                  const cat = calculateIBJJFCategory(student.birthDate, student.weight, student.gender, student.belt);
                                  if (!cat.ready) return null;
                                  return (
                                    <span style={{ fontSize: '0.64rem', fontWeight: 800, background: 'rgba(5,168,106,0.12)', color: 'var(--logo-green)', padding: '0.1rem 0.42rem', borderRadius: '6px' }}>
                                      {(cat.divisionName || '').split('/')[0].trim()}
                                    </span>
                                  );
                                })() : student.plan ? (
                                  <span style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--panel-muted)' }}>
                                    {planLabels[student.plan] || student.plan}
                                    {vuShort && !promoLabel ? ` · Hasta ${vuShort}` : ''}
                                  </span>
                                ) : null}
                                {promoLabel && (
                                  <span style={{ fontSize: '0.64rem', fontWeight: 800, background: 'var(--logo-green-soft, rgba(0,105,112,0.14))', color: 'var(--logo-green)', padding: '0.12rem 0.45rem', borderRadius: '999px', whiteSpace: 'nowrap' }}>
                                    {promoLabel}{vuShort ? ` · Hasta ${vuShort}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span style={{
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            color: statusColor,
                            background: statusBg,
                            border: '1px solid var(--panel-border)',
                            padding: '0.22rem 0.55rem',
                            borderRadius: '999px',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}>
                            {statusLabel}
                          </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.4rem', paddingTop: '0.52rem', borderTop: '1px solid var(--panel-border-light, rgba(148,163,184,0.14))' }}>
                          <button
                            type="button"
                            onClick={() => {
                              const todayStr = paymentToday();
                              const alreadyPaidToday = (student.history || []).some((h: any) => h.date === todayStr);
                              if (alreadyPaidToday) {
                                alert(`⚠️ Ya se registró un pago para ${student.name} el día de hoy.`);
                                return;
                              }
                              if (window.confirm(`¿Registrar pago manual de ${student.name} por ${formatCLP(student.monthlyFee || 0)}?`)) {
                                handleUpdateStudent({ ...student, isPaid: true, lastPaymentDate: todayStr, lastPaymentMonth: todayStr.substring(0, 7), history: [...(student.history || []), manualEntry(student, todayStr)] }, true);
                              }
                            }}
                            style={{ background: 'var(--logo-green-soft, rgba(5,168,106,0.1))', border: 'none', minHeight: '36px', borderRadius: '9px', color: 'var(--logo-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', cursor: 'pointer', fontSize: '0.73rem', fontWeight: 800, fontFamily: 'inherit', minWidth: 0 }}
                            title="Registrar pago manual">
                            <DollarSign size={14} /> Pago
                          </button>
                          <button
                            type="button"
                            disabled={!waUrl}
                            onClick={() => waUrl && window.open(waUrl, '_blank', 'noopener,noreferrer')}
                            style={{
                              background: waUrl ? 'rgba(37,211,102,0.14)' : 'rgba(148,163,184,0.12)',
                              border: waUrl ? '1px solid rgba(37,211,102,0.32)' : '1px solid transparent',
                              minHeight: '36px',
                              borderRadius: '9px',
                              color: waUrl ? '#25D366' : '#94a3b8',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.3rem',
                              cursor: waUrl ? 'pointer' : 'not-allowed',
                              opacity: waUrl ? 1 : 0.55,
                              fontSize: '0.73rem',
                              fontWeight: 800,
                              fontFamily: 'inherit',
                              minWidth: 0,
                            }}
                            title={waUrl ? `Contactar por WhatsApp a ${student.name}` : 'Sin teléfono registrado'}>
                            <MessageCircle size={14} /> WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(student)}
                            style={{ background: 'var(--panel-card)', border: '1px solid var(--panel-border)', minHeight: '36px', borderRadius: '9px', color: 'var(--panel-text)', fontSize: '0.73rem', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit', minWidth: 0 }}>
                            Detalle
                          </button>
                        </div>
                      </div>
                      );
                    })}
                </div>
              ) : (
                /* DESKTOP: Full table */
                <div style={{ borderRadius: '1.25rem', overflow: 'hidden', border: '1px solid var(--panel-border)', background: 'var(--panel-card)' }}>
                  <div style={{ width: "100%", overflowX: "auto", overflowY: "hidden", WebkitOverflowScrolling: "touch" }}><table style={{ width: '100%', minWidth: '1040px', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left' }}>
                    {(() => {
                      const disc = getAcademyDiscipline(publicAcademy?.slug);
                      if (!disc.usesBelts) {
                        return (
                          <colgroup>
                            <col style={{ width: '25%' }} />
                            <col style={{ width: '18%' }} />
                            <col style={{ width: '15%' }} />
                            <col style={{ width: '92px' }} />
                            <col style={{ width: '138px' }} />
                            <col style={{ width: '268px' }} />
                          </colgroup>
                        );
                      }
                      if (disc.usesIBJJF) {
                        return (
                          <colgroup>
                            <col style={{ width: '24%' }} />
                            <col style={{ width: '115px' }} />
                            <col style={{ width: '16%' }} />
                            <col style={{ width: '92px' }} />
                            <col style={{ width: '138px' }} />
                            <col style={{ width: '268px' }} />
                          </colgroup>
                        );
                      }
                      return (
                        <colgroup>
                          <col style={{ width: '30%' }} />
                          <col style={{ width: '125px' }} />
                          <col style={{ width: '100px' }} />
                          <col style={{ width: '142px' }} />
                          <col style={{ width: '268px' }} />
                        </colgroup>
                      );
                    })()}
                    <thead>
                      <tr style={{ background: 'var(--panel-surface)', borderBottom: '1px solid var(--panel-border)' }}>
                        <th style={{ padding: '1.15rem 1.25rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em' }}>ALUMNO</th>
                        {getAcademyDiscipline(publicAcademy?.slug).usesBelts ? (
                          <th style={{ padding: '1.15rem 1rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em' }}>CINTURÓN</th>
                        ) : (
                          <th style={{ padding: '1.15rem 1rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em' }}>PLAN</th>
                        )}
                        {getAcademyDiscipline(publicAcademy?.slug).usesIBJJF ? (
                          <th style={{ padding: '1.15rem 1rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em' }}>CATEGORÍA IBJJF</th>
                        ) : !getAcademyDiscipline(publicAcademy?.slug).usesBelts ? (
                          <th style={{ padding: '1.15rem 1rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em' }}>VIGENCIA / TELÉFONO</th>
                        ) : null}
                        <th style={{ padding: '1.15rem 1rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em' }}>ASISTENCIAS</th>
                        <th style={{ padding: '1.15rem 1rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em' }}>ESTADO</th>
                        <th style={{ padding: '1.15rem 1.25rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)', letterSpacing: '0.1em', textAlign: 'right' }}>ACCIONES</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students
                        .filter(s => (s.name || '').toLowerCase().includes(studentSearchTerm.toLowerCase()))
                        .filter(s => studentFilterBelt === 'ALL' || s.belt === studentFilterBelt)
                        .filter(s => matchesDisciplineFilter(s, studentFilterDiscipline))
                        .filter(s => {
                          if (studentFilterPayment === 'ALL') return true;
                          return getStudentBillingStatus(s, INACTIVE_DAYS_THRESHOLD).state === studentFilterPayment;
                        })
                        .filter(s => {
                          if (studentFilterAge === 'ALL') return true;
                            const age = calculateAge(s.birthDate || null);
                            if (age === 0 && studentFilterAge === 'KIDS') return false; 
                            if (studentFilterAge === 'KIDS') return age < 18;
                            if (studentFilterAge === 'ADULTS') return age >= 18;
                            return true;
                        })
                        .filter(s => {
                          if (studentFilterIBJJFCategory === 'ALL') return true;
                          const cat = calculateIBJJFCategory(s.birthDate, s.weight, s.gender, s.belt);
                          const div = (cat.divisionName || '').toLowerCase();
                          if (studentFilterIBJJFCategory === 'GALO') return div.includes('galo');
                          if (studentFilterIBJJFCategory === 'PLUMA') return div.includes('pluma');
                          if (studentFilterIBJJFCategory === 'PENA') return div === 'pena' || div.startsWith('pena ');
                          if (studentFilterIBJJFCategory === 'LEVE') return div.includes('leve');
                          if (studentFilterIBJJFCategory === 'MEDIO') return div === 'medio' || (div.includes('medio') && !div.includes('pesado'));
                          if (studentFilterIBJJFCategory === 'MEIO_PESADO') return div.includes('medio pesado');
                          if (studentFilterIBJJFCategory === 'PESADO') return div === 'pesado';
                          if (studentFilterIBJJFCategory === 'SUPER_PESADO') return div.includes('super pesado');
                          if (studentFilterIBJJFCategory === 'PESADISSIMO') return div.includes('pesadísimo') || div.includes('pesadisimo');
                          return true;
                        })
                        .map((student) => (
                          <tr key={student.id} style={{ borderBottom: '1px solid var(--panel-border)', transition: 'background 0.2s' }} className="hover-light">
                            <td style={{ padding: '1.15rem 1.25rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0 }}>
                                <button
                                  type="button"
                                  className="dp-avatar-btn"
                                  style={{ width: '44px', height: '44px', flexShrink: 0 }}
                                  onClick={() => {
                                    setPhotoLightboxStudent(student);
                                  }}
                                  aria-label={`Ver foto de ${student.name}`}
                                >
                                  <img
                                    src={studentPhoto(student)}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    onError={avatarOnError}
                                  />
                                </button>
                                <div style={{ minWidth: 0 }}>
                                  <p style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-main)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{student.name}</p>
                                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{student.email}</p>
                                </div>
                              </div>
                            </td>
                            {getAcademyDiscipline(publicAcademy?.slug).usesBelts ? (
                              <td style={{ padding: '1.15rem 1rem' }}>
                                <div className={`belt-badge belt-${student.belt}`} style={{ display: 'inline-block', padding: '0.5rem 1rem', fontSize: '0.65rem' }}>{beltLabels[student.belt]}</div>
                              </td>
                            ) : (
                              <td style={{ padding: '1.15rem 1rem' }}>
                                {(() => {
                                  const promoLabel = student.ficha?.activePromo?.title
                                    || student.ficha?.pendingPromo?.title
                                    || student.ficha?.appliedPromo?.categoryLabel
                                    || (String(student.ficha?.crossheroPlan || '').toLowerCase().includes('promo') ? student.ficha?.crossheroPlan : '');
                                  return (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', minWidth: 0 }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                        <span style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--panel-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                          {planLabels[student.plan || ''] || student.plan || 'Sin plan'}
                                        </span>
                                        {promoLabel && (
                                          <span style={{ fontSize: '0.64rem', fontWeight: 800, padding: '0.12rem 0.45rem', borderRadius: '999px', background: 'var(--logo-green-soft, rgba(0,105,112,0.14))', color: 'var(--logo-green)', whiteSpace: 'nowrap' }}>
                                            {promoLabel}
                                          </span>
                                        )}
                                      </div>
                                      <span style={{ fontSize: '0.74rem', color: 'var(--panel-muted)', fontWeight: 700 }}>{formatCLP(student.monthlyFee || 0)}</span>
                                    </div>
                                  );
                                })()}
                              </td>
                            )}
                            {getAcademyDiscipline(publicAcademy?.slug).usesIBJJF ? (
                              <td style={{ padding: '1.15rem 1rem' }}>
                                {(() => {
                                  const cat = calculateIBJJFCategory(student.birthDate, student.weight, student.gender, student.belt);
                                  if (!cat.ready) {
                                    return <span style={{ fontSize: '0.7rem', color: 'var(--panel-muted)', fontWeight: 600 }}>Sin registrar</span>;
                                  }
                                  return (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                      <span style={{ fontWeight: 800, fontSize: '0.8rem', color: 'var(--panel-text)' }}>{cat.divisionName}</span>
                                      <span style={{ fontSize: '0.65rem', color: 'var(--logo-green)', fontWeight: 700 }}>{cat.ageCategory} • {student.weight} kg</span>
                                    </div>
                                  );
                                })()}
                              </td>
                            ) : !getAcademyDiscipline(publicAcademy?.slug).usesBelts ? (
                              <td style={{ padding: '1.15rem 1rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', minWidth: 0 }}>
                                  <span style={{ fontWeight: 800, fontSize: '0.8rem', color: 'var(--panel-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {(() => {
                                      const fmtIso = (iso: string) => {
                                        const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                                        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : iso;
                                      };
                                      const bStart = getBillingStartDateIso(student);
                                      if (student.ficha?.validUntil) {
                                        return `Hasta ${fmtIso(String(student.ficha.validUntil).slice(0, 10))}`;
                                      }
                                      if (bStart && !student.isPaid) {
                                        return `Cobro desde ${fmtIso(bStart)}`;
                                      }
                                      if (student.lastPaymentDate) {
                                        return `Pago ${String(student.lastPaymentDate).slice(0, 10)}`;
                                      }
                                      if (bStart) {
                                        return `Cobro desde ${fmtIso(bStart)}`;
                                      }
                                      return 'Sin pagos';
                                    })()}
                                  </span>
                                  <span style={{ fontSize: '0.74rem', color: 'var(--panel-muted)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{student.phone || 'Sin teléfono'}</span>
                                </div>
                              </td>
                            ) : null}
                            <td style={{ padding: '1.15rem 1rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <div style={{ flex: 1, height: '5px', background: 'var(--panel-border)', borderRadius: '10px', maxWidth: '64px', overflow: 'hidden' }}>
                                  <div style={{ width: `${Math.min(100, (student.classesAttended / (student.classesToNextBelt || 1)) * 100)}%`, height: '100%', background: 'var(--logo-green)' }}></div>
                                </div>
                                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)' }}>{student.classesAttended}</span>
                              </div>
                            </td>
                            <td style={{ padding: '1rem 0.8rem', whiteSpace: 'nowrap' }}>
                              {(() => {
                                const bs = getStudentBillingStatus(student, INACTIVE_DAYS_THRESHOLD);
                                if (bs.state === 'PAID') {
                                  return <span style={{ color: 'var(--panel-ok-text, var(--logo-green))', fontWeight: 900, fontSize: '0.74rem', whiteSpace: 'nowrap' }}>AL DÍA</span>;
                                }
                                if (bs.state === 'SCHEDULED' && bs.billingStartDate) {
                                  const m = bs.billingStartDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                                  const lbl = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('es-CL', { day: '2-digit', month: 'short' }) : bs.billingStartDate;
                                  return (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', color: '#0369a1', background: 'rgba(14,165,233,0.12)', border: '1px solid rgba(14,165,233,0.28)', padding: '0.24rem 0.6rem', borderRadius: '999px', fontWeight: 800, fontSize: '0.67rem' }}>
                                      COBRO {lbl.toUpperCase()}
                                    </span>
                                  );
                                }
                                if (bs.state === 'INACTIVE') {
                                  return (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', color: 'var(--panel-text)', opacity: 0.85, background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', padding: '0.24rem 0.6rem', borderRadius: '999px', fontWeight: 800, fontSize: '0.67rem' }}>
                                      INACTIVO{bs.daysWithoutPayment ? ` · ${bs.daysWithoutPayment}d` : ''}
                                    </span>
                                  );
                                }
                                return <span style={{ color: 'var(--panel-red-text, #ef4444)', fontWeight: 900, fontSize: '0.74rem', whiteSpace: 'nowrap' }}>PENDIENTE</span>;
                              })()}
                            </td>
                            <td style={{ padding: '1rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'flex', gap: '0.45rem', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'nowrap' }}>
                                <button onClick={() => {
                                  const todayStr = paymentToday();
                                  const alreadyPaidToday = (student.history || []).some((h: any) => h.date === todayStr);
                                  if (alreadyPaidToday) {
                                    alert(`⚠️ Ya se registró un pago para ${student.name} el día de hoy.`);
                                    return;
                                  }
                                  if (window.confirm(`¿Registrar pago manual de ${student.name} por ${formatCLP(student.monthlyFee || 0)}?`)) {
                                    handleUpdateStudent({ ...student, isPaid: true, lastPaymentDate: todayStr, lastPaymentMonth: todayStr.substring(0, 7), history: [...(student.history || []), manualEntry(student, todayStr)] }, true);
                                  }
                                }} style={{ background: 'var(--logo-green-soft, rgba(5,168,106,0.1))', border: 'none', padding: '0.63rem', borderRadius: '0.8rem', color: 'var(--logo-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} title="Registrar Pago Manual">
                                  <DollarSign size={15} />
                                </button>
                                {(() => {
                                  const waUrl = studentWhatsappHref(student);
                                  return (
                                    <button
                                      type="button"
                                      disabled={!waUrl}
                                      onClick={() => waUrl && window.open(waUrl, '_blank', 'noopener,noreferrer')}
                                      style={{
                                        background: waUrl ? 'rgba(37,211,102,0.14)' : 'rgba(148,163,184,0.12)',
                                        border: waUrl ? '1px solid rgba(37,211,102,0.32)' : '1px solid transparent',
                                        padding: '0.58rem 0.82rem',
                                        borderRadius: '0.8rem',
                                        color: waUrl ? '#25D366' : '#94a3b8',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.38rem',
                                        fontSize: '0.72rem',
                                        fontWeight: 800,
                                        cursor: waUrl ? 'pointer' : 'not-allowed',
                                        opacity: waUrl ? 1 : 0.55,
                                        whiteSpace: 'nowrap',
                                      }}
                                      title={waUrl ? `Contactar por WhatsApp a ${student.name}` : 'Sin teléfono registrado'}>
                                      <MessageCircle size={15} /> WhatsApp
                                    </button>
                                  );
                                })()}
                                <button onClick={() => setSelectedStudent(student)} style={{ background: 'none', border: '1px solid var(--glass-border)', padding: '0.6rem 1.2rem', borderRadius: '0.8rem', color: 'var(--text-main)', fontSize: '0.7rem', fontWeight: 800, cursor: 'pointer' }}>DETALLES</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table></div>
                </div>
              )}
              </div>
              </section>
            </div>
          )}

          {activeTab === 'videos' && (
            <motion.div key="videos" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <LibraryPanel
                apiUrl={API_URL}
                videos={videos}
                students={students}
                academySlug={publicAcademy?.slug}
                promotions={academyPromotions}
                onVideosChange={setVideos}
                onPlayVideo={setPlayingVideo}
              />
            </motion.div>
          )}

          {/* Admin Video Player Modal */}
          <AnimatePresence>
            {playingVideo && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
                onClick={() => setPlayingVideo(null)}>
                
                <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                  style={{ width: '100%', maxWidth: '800px', background: '#111', borderRadius: '2.5rem', overflow: 'hidden', boxShadow: '0 50px 100px rgba(0,0,0,0.5)', position: 'relative' }}
                  onClick={e => e.stopPropagation()}>
                  
                  {/* Header */}
                  <div style={{ padding: '1.8rem 2rem', background: '#181818', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(5,168,106,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--logo-green)' }}>
                        <Play size={18} fill="var(--logo-green)" />
                      </div>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: '#fff' }}>{playingVideo.title}</h3>
                        <p style={{ margin: 0, fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', fontWeight: 700 }}>{playingVideo.category || 'Biblioteca Técnica'}</p>
                      </div>
                    </div>
                    <button onClick={() => setPlayingVideo(null)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#fff', width: '40px', height: '40px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <X size={20} />
                    </button>
                  </div>

                  {/* Player Container */}
                  <div style={{ position: 'relative', width: '100%', paddingBottom: '56.25%', background: '#000', WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}>
                    {(() => {
                      const cleanUrl = playingVideo.url.trim();
                      const id = getYouTubeID(cleanUrl);
                      if (id) {
                        return (
                          <>
                            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '75px', zIndex: 10, background: 'transparent' }} />
                            <iframe 
                              width="100%" 
                              height="100%" 
                              src={`https://www.youtube-nocookie.com/embed/${id}?modestbranding=1&rel=0&iv_load_policy=3&playsinline=1&controls=1&autoplay=0`}
                              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
                              title={playingVideo.title || 'Reproductor seguro'}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" 
                              sandbox="allow-scripts allow-same-origin allow-presentation"
                              allowFullScreen
                            ></iframe>
                          </>
                        );
                      }
                      if (isDirectVideoUrl(cleanUrl)) {
                        const src = cleanUrl.startsWith('http') ? cleanUrl : `${API_URL}${cleanUrl}`;
                        return (
                          <video
                            src={src}
                            poster={playingVideo.thumbnail || undefined}
                            controls
                            playsInline
                            preload="metadata"
                            controlsList="nodownload"
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: '#000', objectFit: 'contain' }}
                          />
                        );
                      }
                      return <div style={{ color: '#fff', position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem', fontWeight: 700 }}>Enlace de video no válido</div>;
                    })()}
                  </div>

                  <div style={{ padding: '2rem', display: 'flex', gap: '1.2rem', alignItems: 'start', background: '#111' }}>
                    <div style={{ background: 'rgba(5,168,106,0.1)', padding: '0.8rem', borderRadius: '15px', color: 'var(--logo-green)' }}>
                      <Info size={20} />
                    </div>
                    <div>
                      <h5 style={{ margin: 0, color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', fontWeight: 800, marginBottom: '0.5rem' }}>Sobre este contenido</h5>
                      <p style={{ margin: 0, color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', lineHeight: 1.5 }}>
                        Este video es parte del material exclusivo de {isTenantAcademy(publicAcademy) ? publicAcademy.name : BRAND.academy}. <br />
                        Está prohibida su reproducción parcial o total fuera de este portal oficial.
                      </p>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {activeTab === 'communications' && (
            <motion.div key="communications" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
              <section className="dp-card">
                <div className="dp-head">
                  <div>
                    <div className="dp-kicker">Comunicaciones</div>
                    <h2>{commTab === 'aviso' ? 'Aviso a alumnos' : commTab === 'cumple' ? 'Cumpleaños' : 'Vista previa'}</h2>
                  </div>
                </div>
                <PanelTabs
                  name="comunicaciones"
                  value={commTab}
                  onChange={(id) => setCommTab(id as typeof commTab)}
                  items={[
                    { id: 'aviso', label: 'Aviso' },
                    { id: 'cumple', label: 'Cumpleaños' },
                    { id: 'preview', label: 'Vista previa' },
                  ]}
                />
                <div className="dp-body">
              {commTab === 'aviso' && (
              <div className="glass" style={{ padding: isMobile ? '1.2rem' : '1.8rem', borderRadius: '1.4rem', border: '1px solid var(--panel-border)', background: 'var(--panel-card)', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'var(--logo-green-soft, rgba(0,105,112,0.12))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--logo-green)' }}>
                    <Bell size={20} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--panel-text)', margin: 0 }}>Aviso en el portal</h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--panel-muted)', margin: '2px 0 0' }}>Se muestra destacado al entrar al portal de alumnos.</p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)' }}>DIRIGIDO A</label>
                    <select
                      value={noticeData.audience?.kind || 'all'}
                      onChange={(e) => setNoticeData({ ...noticeData, audience: { kind: e.target.value as any, value: '' } })}
                      style={{ padding: '0.8rem 0.9rem', background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', borderRadius: '0.85rem', color: 'var(--panel-text)', outline: 'none', fontWeight: 700, fontSize: '0.88rem' }}
                    >
                      <option value="all">Todos los alumnos</option>
                      <option value="active">Solo alumnos al día</option>
                      <option value="plan">Un plan específico</option>
                      {academyPromotions.length > 0 && <option value="promo">Una promoción / convenio</option>}
                    </select>
                  </div>

                  {noticeData.audience?.kind === 'plan' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)' }}>PLAN</label>
                      <select
                        value={noticeData.audience?.value || ''}
                        onChange={(e) => setNoticeData({ ...noticeData, audience: { kind: 'plan', value: e.target.value } })}
                        style={{ padding: '0.8rem 0.9rem', background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', borderRadius: '0.85rem', color: 'var(--panel-text)', outline: 'none', fontWeight: 700, fontSize: '0.88rem' }}
                      >
                        <option value="">Selecciona un plan…</option>
                        {(publicAcademy?.slug === 'escueladeboxeolaserena'
                          ? ['Plan Mensual Full', 'Boxeo Online', 'Boxeo Femenino', 'Plan Clientas Antiguas', 'Pase Diario']
                          : Array.from(new Set(students.map((s) => String(s.plan || '').trim()).filter(Boolean)))
                        ).map((pl) => (
                          <option key={pl} value={pl}>{pl}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {noticeData.audience?.kind === 'promo' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)' }}>PROMOCIÓN</label>
                      <select
                        value={noticeData.audience?.value || ''}
                        onChange={(e) => setNoticeData({ ...noticeData, audience: { kind: 'promo', value: e.target.value } })}
                        style={{ padding: '0.8rem 0.9rem', background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', borderRadius: '0.85rem', color: 'var(--panel-text)', outline: 'none', fontWeight: 700, fontSize: '0.88rem' }}
                      >
                        <option value="">Selecciona una promoción…</option>
                        {academyPromotions.map((pr) => (
                          <option key={pr.id} value={pr.code}>{pr.title} ({pr.code})</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                  <label style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)' }}>ASUNTO DEL AVISO</label>
                  <input type="text" value={noticeData.subject} onChange={e => setNoticeData({ ...noticeData, subject: e.target.value })}
                    placeholder="Ej: Cambio de horario este viernes"
                    style={{ padding: '0.9rem 1rem', background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', borderRadius: '0.9rem', color: 'var(--panel-text)', outline: 'none', fontWeight: 700 }} />
                  
                  <label style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--panel-muted)' }}>MENSAJE</label>
                  <textarea rows={5} value={noticeData.message} onChange={e => setNoticeData({ ...noticeData, message: e.target.value })}
                    placeholder="Escribe el aviso para tus alumnos..."
                    style={{ padding: '0.9rem 1rem', background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', borderRadius: '0.9rem', color: 'var(--panel-text)', outline: 'none', resize: 'none', fontSize: '0.9rem' }} />
                </div>

                <button onClick={async () => {
                  if(!noticeData.subject || !noticeData.message) return alert('Escribe un asunto y un mensaje.');
                  if((noticeData.audience?.kind === 'plan' || noticeData.audience?.kind === 'promo') && !noticeData.audience?.value) {
                    return alert('Selecciona el plan o promoción destino.');
                  }
                  if(confirm('¿Publicar este aviso en el portal?')) {
                    try {
                      setIsSendingNotice(true);
                      const queryParams = activeSedeId ? `?sedeId=${activeSedeId}` : '';
                      const res = await fetch(`${API_URL}/api/admin/broadcast${queryParams}`, { 
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ subject: noticeData.subject, message: noticeData.message, audience: noticeData.audience })
                      });
                      const data = await res.json();
                      alert(data.message || 'Aviso publicado');
                    } catch(e) { alert('Error al publicar el aviso'); }
                    finally { setIsSendingNotice(false); }
                  }
                }} disabled={isSendingNotice} className="btn-primary" 
                  style={{ padding: '1rem', borderRadius: '0.95rem', fontWeight: 800, justifyContent: 'center', background: 'var(--logo-green)' }}>
                  {isSendingNotice ? 'Publicando...' : 'Publicar aviso'}
                </button>
              </div>
              )}

              {commTab === 'cumple' && (
              <div className="glass" style={{ padding: '1rem 0 0', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'var(--logo-green-soft, rgba(0,105,112,0.12))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--logo-green)' }}>
                    <Calendar size={20} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--panel-text)', margin: 0 }}>Saludos de cumpleaños</h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--panel-muted)', margin: '2px 0 0' }}>Envía felicitaciones por correo a quienes cumplen hoy ({new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}).</p>
                  </div>
                </div>

                <button 
                  onClick={handleSendBirthdayGreetings} 
                  disabled={isSendingBirthdays}
                  className="btn-primary" 
                  style={{ padding: '1rem', borderRadius: '0.95rem', fontWeight: 800, justifyContent: 'center', background: 'var(--logo-green)' }}
                >
                  <motion.div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    {isSendingBirthdays ? 'Procesando...' : 'Enviar saludos de hoy'}
                  </motion.div>
                </button>
              </div>
              )}

              {commTab === 'preview' && (
              <div className="glass" style={{ padding: '2.5rem', borderRadius: '2rem', border: '1px solid var(--glass-border)', background: 'var(--panel-card)', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: '45px', height: '45px', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                    <Monitor size={22} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>Vista previa en el portal</h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Así lo ven los alumnos en su app.</p>
                  </div>
                </div>

                <div style={{ padding: '2rem', background: 'var(--panel-bg)', borderRadius: '2rem', border: '1px solid var(--panel-border)', minHeight: '300px', display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative' }}>
                   {/* Mockup Header */}
                   <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: 0.3 }}>
                      <div style={{ width: '40px', height: '40px', background: '#334155', borderRadius: '50%' }} />
                      <div style={{ width: '80px', height: '12px', background: '#334155', borderRadius: '6px' }} />
                   </div>

                   {/* Global Broadcast Notice */}
                   {noticeData.subject && !isNoticeDismissed && (
                     <section style={{ margin: '0 1.5rem 2rem', padding: '1.5rem', background: 'linear-gradient(135deg, #063a3e, #006970)', borderRadius: '1.5rem', border: '1px solid rgba(255,255,255,0.1)', position: 'relative', overflow: 'hidden' }}>
                       <button 
                         onClick={() => setIsNoticeDismissed(true)}
                         style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', padding: '5px', borderRadius: '50%', cursor: 'pointer', zIndex: 10 }}
                       >
                         <X size={16} />
                       </button>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '0.8rem', color: '#7ee0e6' }}>
                         <Bell size={18} fill="#7ee0e6" />
                         <span style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Aviso de la academia</span>
                       </div>
                       <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff', marginBottom: '0.6rem', lineHeight: 1.3 }}>{noticeData.subject}</h4>
                       <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.8)', lineHeight: 1.5 }} dangerouslySetInnerHTML={{ __html: (noticeData.message || '').replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong style="color:#7ee0e6; font-weight:800;">$1</strong>') }} />
                     </section>
                   )}
                   {/* The Banner Preview */}
                   <motion.div style={{ padding: '1.2rem', borderRadius: '1.2rem', background: '#e8f4f4', border: '1px solid #006970', display: 'flex', flexDirection: 'column', gap: '0.4rem', boxShadow: '0 10px 30px rgba(0,105,112,0.12)', position: 'relative', overflow: 'hidden' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#006970', marginBottom: '0.2rem' }}>
                        <Bell size={14} fill="#006970" />
                        <span style={{ fontSize: '0.6rem', fontWeight: 800, letterSpacing: '0.15em', textTransform: 'uppercase' }}>Aviso</span>
                      </div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#134e4a', lineHeight: 1.2 }}>{noticeData.subject || 'Título de ejemplo'}</div>
                      <div style={{ fontSize: '0.8rem', color: '#0f766e', lineHeight: 1.4, margin: 0 }} dangerouslySetInnerHTML={{ __html: noticeData.message ? noticeData.message.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong style="color:#006970; font-weight:800;">$1</strong>') : 'Aquí se muestra el cuerpo del aviso…' }} />
                    </motion.div>

                    {/* Mockup rest of portal */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', opacity: 0.2 }}>
                      <div style={{ height: '80px', background: '#334155', borderRadius: '1rem' }} />
                      <div style={{ height: '80px', background: '#334155', borderRadius: '1rem' }} />
                    </div>
                </div>
              </div>
              )}
                </div>
              </section>
            </motion.div>
          )}

          {activeTab === 'schedule' && (
            <motion.div key="schedule" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
              <SchedulePanel
                slots={classSlots}
                sedes={sedes}
                activeSedeId={activeSedeId}
                saving={savingSchedule}
                academyName={isTenantAcademy(publicAcademy) ? publicAcademy.name : BRAND.academy}
                academyLogo={academyLogoSrc(publicAcademy, API_URL)}
                academySlug={publicAcademy?.slug}
                students={students}
                onOpenStudent={setSelectedStudent}
                onSave={handleSaveSchedule}
              />
            </motion.div>
          )}

          {activeTab === 'attendance' && (
            <motion.div key="attendance" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
              <AttendancePanel
                slots={classSlots}
                students={students}
                sedes={sedes}
                activeSedeId={activeSedeId}
                apiUrl={API_URL}
                weekStart={getWeekStart(new Date())}
              />
            </motion.div>
          )}

          {activeTab === 'grades' && (
            <motion.div key="grades" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
              <GradesPanel students={students} academySlug={publicAcademy?.slug} onSave={handleUpdateStudent} />
            </motion.div>
          )}

          {activeTab === 'events' && (
            <motion.div key="events" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
              <EventsPanel apiUrl={API_URL} academySlug={publicAcademy?.slug} />
            </motion.div>
          )}

          {activeTab === 'pos' && isAllianceSlug(publicAcademy?.slug) && (
            <motion.div key="pos" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
              <Suspense fallback={<div style={{ padding: '2rem', color: '#888', fontWeight: 600 }}>Cargando Caja / POS…</div>}>
                <AlliancePosPanel
                  students={students}
                  fees={fees}
                  formatCLP={formatCLP}
                  apiUrl={API_URL}
                  sedeId={activeSedeId}
                  onSyncStudentBilling={handleSyncAllianceBilling}
                />
              </Suspense>
            </motion.div>
          )}

          {activeTab === 'payments' && (
            <motion.div key="payments" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
              {isAllianceSlug(publicAcademy?.slug) ? (
                <Suspense fallback={<div style={{ padding: '2rem', color: '#888', fontWeight: 600 }}>Cargando Finanzas y PAT…</div>}>
                  <AllianceAutoPayPanel
                    students={students}
                    fees={fees}
                    automation={automation}
                    formatCLP={formatCLP}
                    apiUrl={API_URL}
                    sedeId={activeSedeId}
                    onSaveFees={(next) => { setFees(next); handleSaveFees(next); }}
                    onSaveAutomation={(next) => { setAutomation(next); handleSaveAutomation(next); }}
                    onRegisterPayment={(id, date) => handleManualPayment(id, date)}
                    onSyncStudentBilling={handleSyncAllianceBilling}
                  />
                </Suspense>
              ) : (
                <PaymentsPanel
                  students={students}
                  fees={fees}
                  automation={automation}
                  formatCLP={formatCLP}
                  academySlug={publicAcademy?.slug}
                  apiUrl={API_URL}
                  sedeId={activeSedeId}
                  mpPassFee={passFeeToStudent}
                  onRefreshStudents={() => fetchDataForSede(activeSedeId, true)}
                  onSaveFees={(next) => { setFees(next); handleSaveFees(next); }}
                  onSaveAutomation={(next) => { setAutomation(next); handleSaveAutomation(next); }}
                  onRegisterPayment={(id, date) => handleManualPayment(id, date)}
                />
              )}
            </motion.div>
          )}

          {activeTab === 'promotions' && !isAllianceSlug(publicAcademy?.slug) && (
            <motion.div key="promotions" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
              <Suspense fallback={<div style={{ padding: '2rem', color: 'var(--panel-muted)' }}>Cargando Promociones…</div>}>
                <PromotionsPanel
                  apiUrl={API_URL}
                  academySlug={publicAcademy?.slug || ''}
                  academyName={publicAcademy?.name || BRAND.academy}
                  customDomain={publicAcademy?.customDomain}
                  sedeId={activeSedeId}
                  fees={fees}
                  students={students}
                  formatCLP={formatCLP}
                  onRefreshStudents={() => fetchDataForSede(activeSedeId, true)}
                  onPromotionsChanged={refreshPromotionsAndCategories}
                />
              </Suspense>
            </motion.div>
          )}

          {activeTab === 'website' && (() => {
            const siteManifest = getAcademySiteManifest(publicAcademy?.slug);
            if (publicAcademy?.slug === 'escueladeboxeolaserena') {
              return (
              <motion.div key="website-laserena" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <Suspense fallback={<div style={{ padding: '2rem', color: 'var(--panel-muted)' }}>Cargando editor del sitio…</div>}>
                  <LaSerenaSiteEditor
                    apiUrl={API_URL}
                    siteUrl={publicAcademy.customDomain ? `https://${publicAcademy.customDomain}` : `${window.location.origin}/?preview=laserena`}
                    siteConfig={liveSiteConfig}
                    fees={fees}
                    gallery={liveGallery}
                    products={liveProducts}
                    onSaveSiteConfig={async (next) => {
                      const ok = await syncWebsite('site-config', next);
                      if (ok) setLiveSiteConfig(next);
                      return ok;
                    }}
                    onSaveGallery={async (next) => {
                      const ok = await syncWebsite('gallery', next);
                      if (ok) setLiveGallery(next);
                      return ok;
                    }}
                    onSaveProducts={async (next) => {
                      const ok = await syncWebsite('products', next);
                      if (ok) setLiveProducts(next);
                      return ok;
                    }}
                  />
                </Suspense>
              </motion.div>
              );
            }
            if (siteManifest) {
              return (
              <motion.div key={`website-${siteManifest.slug}`} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <Suspense fallback={<div style={{ padding: '2rem', color: 'var(--panel-muted)' }}>Cargando editor del sitio…</div>}>
                  <AcademySiteEditor
                    manifest={siteManifest}
                    apiUrl={API_URL}
                    siteUrl={publicAcademy?.customDomain ? `https://${publicAcademy.customDomain}` : `${window.location.origin}/?preview=${siteManifest.slug}`}
                    siteConfig={liveSiteConfig}
                    fees={fees}
                    news={liveNews}
                    heroVideos={liveHeroVideos}
                    gallery={liveGallery}
                    products={liveProducts}
                    authToken={localStorage.getItem('authToken') || localStorage.getItem('dp_token') || sessionStorage.getItem('dp_token')}
                    demoLocked={DEMO_LOCK}
                    onDemoBlocked={() => demoAlert('website')}
                    onSaveSiteConfig={async (next) => {
                      const ok = await syncWebsite('site-config', next);
                      if (ok) setLiveSiteConfig(next);
                      return ok;
                    }}
                    onSaveNews={async (next) => {
                      const ok = await syncWebsite('news', next);
                      if (ok) setLiveNews(next);
                      return ok;
                    }}
                    onSaveHeroVideos={async (next) => {
                      const ok = await syncWebsite('hero-videos', next);
                      if (ok) setLiveHeroVideos(next);
                      return ok;
                    }}
                    onSaveGallery={async (next) => {
                      const ok = await syncWebsite('gallery', next);
                      if (ok) setLiveGallery(next);
                      return ok;
                    }}
                    onSaveProducts={async (next) => {
                      const ok = await syncWebsite('products', next);
                      if (ok) setLiveProducts(next);
                      return ok;
                    }}
                  />
                </Suspense>
              </motion.div>
              );
            }
            return (
            <motion.div key="website" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
              <section className="dp-card">
                <div className="dp-head">
                  <div>
                    <div className="dp-kicker">Sitio web</div>
                    <h2>{webTab === 'hero' ? 'Portada' : webTab === 'news' ? 'Noticias' : webTab === 'gallery' ? 'Galería' : 'Productos'}</h2>
                    <p className="dp-lead">Diseñado a medida de tu academia. Mostramos todo lo que necesites, manteniendo tu identidad.</p>
                  </div>
                </div>
                <PanelTabs
                  name="sitio"
                  value={webTab}
                  onChange={(id) => setWebTab(id as typeof webTab)}
                  items={[
                    { id: 'hero', label: 'Portada' },
                    { id: 'news', label: 'Noticias' },
                    { id: 'gallery', label: 'Galería' },
                    ...(publicAcademy?.slug === 'ranasjiujitsu' ? [] : [{ id: 'products', label: 'Productos' }]),
                  ]}
                />
                <div className="dp-body">
              {webTab === 'hero' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.8rem' }}>
                {publicAcademy?.slug !== 'ranasjiujitsu' && (
                <>
                <div className="glass" style={{ padding: '1.8rem', borderRadius: '1.6rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 900, margin: 0 }}>Identidad y Redes del Sitio</h3>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--panel-muted)' }}>
                      Personaliza el lema, la presentación de tu academia y el enlace de Instagram oficial.
                    </p>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>Instagram oficial</label>
                    <input
                      placeholder="https://www.instagram.com/tu_academia/"
                      value={liveSiteConfig.instagram}
                      onChange={(e) => setLiveSiteConfig({ ...liveSiteConfig, instagram: e.target.value })}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 600 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>Lema / Frase del club</label>
                    <input
                      placeholder="Ej: Disciplina, técnica y comunidad"
                      value={liveSiteConfig.motto}
                      onChange={(e) => setLiveSiteConfig({ ...liveSiteConfig, motto: e.target.value })}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 600 }}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>Título de sección La Academia</label>
                    <input
                      placeholder="Ej: Disciplina, respeto y superación en cada round."
                      value={liveSiteConfig.aboutTitle}
                      onChange={(e) => setLiveSiteConfig({ ...liveSiteConfig, aboutTitle: e.target.value })}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 600 }}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>Descripción de la academia</label>
                    <textarea
                      rows={3}
                      placeholder="Cuenta brevemente sobre las disciplinas, ambiente y profesores de tu academia..."
                      value={liveSiteConfig.aboutBody}
                      onChange={(e) => setLiveSiteConfig({ ...liveSiteConfig, aboutBody: e.target.value })}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 500, resize: 'vertical' }}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '0.75rem 1.4rem', fontSize: '0.8rem', background: 'var(--logo-green)' }}
                      onClick={async () => {
                        if (await syncWebsite('site-config', liveSiteConfig)) {
                          alert('Identidad y portada guardadas correctamente.');
                        }
                      }}
                    >
                      Guardar identidad del sitio
                    </button>
                  </div>
                </div>

                <div className="glass" style={{ padding: '1.8rem', borderRadius: '1.6rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 900, margin: 0 }}>Slider Principal (Fotos y Titulares)</h3>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--panel-muted)' }}>
                      Agrega fotos panorámicas con titular y enlace opcional (Instagram/video) para la portada principal.
                    </p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
                    <input
                      placeholder="Titular línea 1 (ej: NOMBRE DE TU ACADEMIA)"
                      value={newSlideDraft.titleTop}
                      onChange={(e) => setNewSlideDraft({ ...newSlideDraft, titleTop: e.target.value })}
                      style={{ padding: '0.7rem 0.9rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 700 }}
                    />
                    <input
                      placeholder="Titular línea 2 (ej: CLUB DEPORTIVO)"
                      value={newSlideDraft.titleAccent}
                      onChange={(e) => setNewSlideDraft({ ...newSlideDraft, titleAccent: e.target.value })}
                      style={{ padding: '0.7rem 0.9rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 700 }}
                    />
                    <input
                      placeholder="Pestaña (ej: El Dojo)"
                      value={newSlideDraft.tabTitle}
                      onChange={(e) => setNewSlideDraft({ ...newSlideDraft, tabTitle: e.target.value })}
                      style={{ padding: '0.7rem 0.9rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)' }}
                    />
                    <input
                      placeholder="Link Instagram / Video (opcional)"
                      value={newSlideDraft.igUrl}
                      onChange={(e) => setNewSlideDraft({ ...newSlideDraft, igUrl: e.target.value })}
                      style={{ padding: '0.7rem 0.9rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)' }}
                    />
                    <input
                      placeholder="Descripción corta del slide"
                      value={newSlideDraft.desc}
                      onChange={(e) => setNewSlideDraft({ ...newSlideDraft, desc: e.target.value })}
                      style={{ gridColumn: '1 / -1', padding: '0.7rem 0.9rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)' }}
                    />
                    <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        placeholder="URL de foto o sube una imagen panorámica..."
                        value={newSlideDraft.bg}
                        onChange={(e) => setNewSlideDraft({ ...newSlideDraft, bg: e.target.value })}
                        style={{ flex: 1, minWidth: '200px', padding: '0.7rem 0.9rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)' }}
                      />
                      <label className="btn-primary" style={{ padding: '0.7rem 1.1rem', cursor: 'pointer', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Camera size={16} /> Subir foto
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => handleGenericImageUpload(e, (b64) => setNewSlideDraft((prev) => ({ ...prev, bg: b64 })))}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ padding: '0.7rem 1.2rem', fontSize: '0.78rem', background: 'var(--logo-green)' }}
                        onClick={async () => {
                          if (!newSlideDraft.bg.trim() || !newSlideDraft.titleTop.trim()) {
                            alert('Sube una foto y escribe al menos el titular línea 1.');
                            return;
                          }
                          const slide = {
                            id: editingSlideId || `slide-${Date.now()}`,
                            tabTitle: newSlideDraft.tabTitle.trim() || newSlideDraft.titleTop.trim(),
                            kicker: newSlideDraft.kicker.trim(),
                            titleTop: newSlideDraft.titleTop.trim(),
                            titleAccent: newSlideDraft.titleAccent.trim(),
                            desc: newSlideDraft.desc.trim(),
                            bg: newSlideDraft.bg.trim(),
                            igUrl: newSlideDraft.igUrl.trim(),
                            igLabel: newSlideDraft.igLabel.trim() || 'Ver publicación en Instagram',
                          };
                          const updatedSlides = editingSlideId
                            ? liveSiteConfig.heroSlides.map((x) => (x.id === editingSlideId ? slide : x))
                            : [...liveSiteConfig.heroSlides, slide];
                          const next = { ...liveSiteConfig, heroSlides: updatedSlides };
                          if (await syncWebsite('site-config', next)) {
                            setLiveSiteConfig(next);
                            setEditingSlideId(null);
                            setNewSlideDraft({ tabTitle: '', kicker: '', titleTop: '', titleAccent: '', desc: '', bg: '', igUrl: '', igLabel: '' });
                          }
                        }}
                      >
                        <Plus size={15} /> {editingSlideId ? 'Guardar cambios' : 'Agregar slide'}
                      </button>
                      {editingSlideId && (
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: '0.7rem 1rem', fontSize: '0.78rem', background: '#475569' }}
                          onClick={() => {
                            setEditingSlideId(null);
                            setNewSlideDraft({ tabTitle: '', kicker: '', titleTop: '', titleAccent: '', desc: '', bg: '', igUrl: '', igLabel: '' });
                          }}
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>

                  {liveSiteConfig.heroSlides.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: '1rem' }}>
                      {liveSiteConfig.heroSlides.map((s) => (
                        <div
                          key={s.id}
                          onClick={() => {
                            setEditingSlideId(s.id);
                            setNewSlideDraft({
                              tabTitle: s.tabTitle || '',
                              kicker: s.kicker || '',
                              titleTop: s.titleTop || '',
                              titleAccent: s.titleAccent || '',
                              desc: s.desc || '',
                              bg: s.bg || '',
                              igUrl: s.igUrl || '',
                              igLabel: s.igLabel || '',
                            });
                          }}
                          style={{
                            position: 'relative',
                            borderRadius: '1rem',
                            overflow: 'hidden',
                            border: editingSlideId === s.id ? '2px solid var(--logo-green)' : '1px solid var(--panel-border)',
                            background: '#0b0c10',
                            cursor: 'pointer',
                          }}
                        >
                          <img src={s.bg} alt={s.titleTop} style={{ width: '100%', height: '140px', objectFit: 'cover', display: 'block' }} />
                          <div style={{ padding: '0.85rem' }}>
                            <strong style={{ display: 'block', fontSize: '0.88rem', color: '#ffffff' }}>{s.titleTop} {s.titleAccent}</strong>
                            <span style={{ display: 'block', fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)', marginTop: '0.25rem', lineHeight: 1.4 }}>{s.desc}</span>
                            <span style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.68rem', fontWeight: 800, color: '#fca5a5', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                              {editingSlideId === s.id ? 'Editando arriba...' : 'Clic para editar'}
                            </span>
                          </div>
                          <button
                            type="button"
                            style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'rgba(0,0,0,0.75)', border: 'none', color: '#fff', borderRadius: '0.45rem', padding: '0.35rem', cursor: 'pointer', display: 'flex' }}
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (!window.confirm(`¿Eliminar el slide «${s.titleTop}»?`)) return;
                              const next = { ...liveSiteConfig, heroSlides: liveSiteConfig.heroSlides.filter((x) => x.id !== s.id) };
                              if (await syncWebsite('site-config', next)) {
                                setLiveSiteConfig(next);
                                if (editingSlideId === s.id) {
                                  setEditingSlideId(null);
                                  setNewSlideDraft({ tabTitle: '', kicker: '', titleTop: '', titleAccent: '', desc: '', bg: '', igUrl: '', igLabel: '' });
                                }
                              }
                            }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </>
                )}

                <div className="glass" style={{ padding: '1.8rem', borderRadius: '1.6rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.4rem' }}>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 900, margin: 0 }}>
                      {publicAcademy?.slug === 'ranasjiujitsu' ? 'Reels de Portada (Slider Principal)' : 'Videos de YouTube'}
                    </h3>
                    <button className="btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.7rem' }} onClick={() => {
                      const isRanas = publicAcademy?.slug === 'ranasjiujitsu';
                      const url = window.prompt(isRanas ? 'Pega la URL del video MP4 (Cloudflare R2) o enlace público.' : 'Pega el enlace de YouTube. No subas el archivo al servidor.');
                      if (!url) return;
                      if (!isRanas && !/youtu\.?be/i.test(url)) {
                        alert('Usa un enlace de YouTube. Los videos no se alojan en el servidor.');
                        return;
                      }
                      if (isRanas && !/^https?:\/\//i.test(url.trim())) {
                        alert('Ingresa una URL válida que empiece con https://');
                        return;
                      }
                      const updated = [...liveHeroVideos, url.trim()];
                      setLiveHeroVideos(updated);
                      syncWebsite('hero-videos', updated);
                    }}><Plus size={14}/> Añadir video</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                    {liveHeroVideos.map((url, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'rgba(255,255,255,0.03)', padding: '0.85rem 1rem', borderRadius: '1rem', border: '1px solid var(--panel-border)' }}>
                        <div style={{ width: '52px', height: '36px', background: '#000', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Play size={14} /></div>
                        <div style={{ flex: 1, fontSize: '0.78rem', color: 'var(--panel-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url}</div>
                        <button style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.4rem' }} onClick={async () => {
                          if (DEMO_LOCK) { demoAlert('website'); return; }
                          if (!window.confirm('¿Quitar este video?')) return;
                          const updated = liveHeroVideos.filter((_, idx) => idx !== i);
                          if (await syncWebsite('hero-videos', updated)) setLiveHeroVideos(updated);
                        }}><X size={16} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              )}

              {webTab === 'news' && (
              <div className="glass" style={{ padding: '2.5rem', borderRadius: '2.5rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 900 }}>Noticias <br/><span style={{ fontSize: '0.7rem', opacity: 0.5 }}>(Slider Diario)</span></h3>
                  <button className="btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.7rem' }} onClick={() => {
                    setEditingNewsIdx(null);
                    setNewNewsData({
                      title: '', 
                      body: '', 
                      img: '', 
                      link: '#', 
                      label: getAcademyDiscipline(publicAcademy?.slug).kind === 'boxing' ? 'Noticias del Club' : 'Noticias del Dojo', 
                      date: new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }),
                      stats: [{ label: 'Evento', text: '' }]
                    });
                    setIsAddingNews(true);
                  }}><Plus size={14}/> Nueva Noticia</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: '1.5rem' }}>
                  {liveNews.map((news, i) => (
                    <div
                      key={i}
                      onClick={() => {
                        setEditingNewsIdx(i);
                        setNewNewsData({ ...news });
                        setIsAddingNews(true);
                      }}
                      style={{ display: 'flex', gap: '1.2rem', background: 'rgba(255,255,255,0.03)', padding: '1.2rem', borderRadius: '1.5rem', border: '1px solid var(--panel-border)', position: 'relative', cursor: 'pointer' }}
                    >
                      <img src={news.img} style={{ width: '80px', height: '60px', objectFit: 'cover', borderRadius: '0.8rem' }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginBottom: '0.3rem' }}>{news.title}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--panel-muted)' }}>{news.date}</div>
                        <div style={{ fontSize: '0.65rem', color: 'var(--logo-green)', fontWeight: 900, marginTop: '0.4rem' }}>{news.label} · Clic para editar</div>
                      </div>
                      <button style={{ position: 'absolute', top: '0.8rem', right: '0.8rem', background: 'rgba(148,163,184,0.15)', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.4rem', borderRadius: '0.5rem' }} onClick={async (e) => {
                        e.stopPropagation();
                        if (DEMO_LOCK) { demoAlert('website'); return; }
                        if (!window.confirm(`¿Eliminar la noticia «${news.title || 'sin título'}»?`)) return;
                        const updated = liveNews.filter((_, idx) => idx !== i);
                        if (await syncWebsite('news', updated)) setLiveNews(updated);
                      }}><X size={14} /></button>
                    </div>
                  ))}
                </div>
              </div>
              )}

              {webTab === 'gallery' && (
              <div>
                <InstagramGalleryCard
                  apiUrl={API_URL}
                  authToken={localStorage.getItem('authToken') || localStorage.getItem('dp_token') || sessionStorage.getItem('dp_token')}
                  demoLocked={DEMO_LOCK}
                  onDemoBlocked={() => demoAlert('website')}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', gap: '0.8rem', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 900 }}>Galería Manual (Respaldo) <br/><span style={{ fontSize: '0.7rem', opacity: 0.5 }}>(Solo se usa si Instagram no está conectado)</span></h3>
                  <button className="btn-primary" style={{ padding: '0.5rem 1.2rem', fontSize: '0.7rem', background: 'var(--logo-green)' }} onClick={() => {
                    setNewGalleryData({ img: '', size: 'small' });
                    setIsAddingGallery(true);
                  }}><Plus size={14}/> Nueva Foto</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 160px), 1fr))', gap: '1.5rem' }}>
                  {liveGallery.map((photo, i) => (
                    <div key={i} style={{ position: 'relative', borderRadius: '1.5rem', overflow: 'hidden', border: '1px solid var(--panel-border)', height: '180px' }}>
                      <img src={photo.img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', display: 'flex', gap: '0.4rem' }}>
                        <div style={{ background: 'rgba(0,0,0,0.6)', color: '#fff', padding: '0.3rem 0.6rem', borderRadius: '0.6rem', fontSize: '0.6rem', fontWeight: 900, textTransform: 'uppercase' }}>{photo.size}</div>
                        <button style={{ background: '#e2e8f0', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.4rem', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={async () => {
                          if (DEMO_LOCK) { demoAlert('website'); return; }
                          if (!window.confirm('¿Quitar esta foto de la galería?')) return;
                          const updated = liveGallery.filter((_, idx) => idx !== i);
                          if (await syncWebsite('gallery', updated)) setLiveGallery(updated);
                        }}><X size={14} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              )}

              {webTab === 'products' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.8rem' }}>
                <div className="glass" style={{ padding: '1.8rem', borderRadius: '1.6rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <div>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: 900, margin: 0 }}>¿Vendes productos en tu academia?</h3>
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--panel-muted)' }}>
                        Sube fotos de {getAcademyDiscipline(publicAcademy?.slug).productHint} para mostrarlos en un carrusel con consulta directa por WhatsApp.
                      </p>
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 800, fontSize: '0.85rem' }}>
                      <input
                        type="checkbox"
                        checked={liveProducts.enabled}
                        onChange={async (e) => {
                          const next = { ...liveProducts, enabled: e.target.checked };
                          setLiveProducts(next);
                          await syncWebsite('products', next);
                        }}
                      />
                      {liveProducts.enabled ? 'Visible en el sitio' : 'Oculto'}
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div style={{ flex: 1, minWidth: '220px' }}>
                      <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>
                        WhatsApp para consultas de productos
                      </label>
                      <input
                        type="tel"
                        placeholder="+56 9 1234 5678"
                        value={liveProducts.whatsapp}
                        onChange={(e) => setLiveProducts({ ...liveProducts, whatsapp: e.target.value })}
                        style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 700 }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '0.75rem 1.2rem', fontSize: '0.78rem' }}
                      onClick={async () => {
                        if (await syncWebsite('products', liveProducts)) {
                          alert('Configuración de WhatsApp guardada.');
                        }
                      }}
                    >
                      Guardar WhatsApp
                    </button>
                  </div>
                </div>

                <div className="glass" style={{ padding: '1.8rem', borderRadius: '1.6rem', background: 'var(--panel-card)', border: '1px solid var(--panel-border)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'end' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>Nombre del producto</label>
                    <input
                      placeholder={getAcademyDiscipline(publicAcademy?.slug).kind === 'boxing' ? 'Ej: Guantes 12 oz o Vendas' : 'Ej: Polera o Rashguard Oficial'}
                      value={newProductDraft.name}
                      onChange={(e) => setNewProductDraft({ ...newProductDraft, name: e.target.value })}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 700 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>Precio (opcional)</label>
                    <input
                      placeholder="Ej: $28.000 o Por encargo"
                      value={newProductDraft.price}
                      onChange={(e) => setNewProductDraft({ ...newProductDraft, price: e.target.value })}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 700 }}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.72rem', fontWeight: 800, color: 'var(--panel-muted)', textTransform: 'uppercase' }}>Descripción</label>
                    <input
                      placeholder="Tallas disponibles, tela, stock o encargos..."
                      value={newProductDraft.description}
                      onChange={(e) => setNewProductDraft({ ...newProductDraft, description: e.target.value })}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 600 }}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.8rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      placeholder="URL de foto o sube una imagen..."
                      value={newProductDraft.img}
                      onChange={(e) => setNewProductDraft({ ...newProductDraft, img: e.target.value })}
                      style={{ flex: 1, minWidth: '200px', padding: '0.75rem 1rem', borderRadius: '0.8rem', border: '1px solid var(--panel-border)', background: 'var(--panel-surface)', color: 'var(--text-main)', fontWeight: 600 }}
                    />
                    <label className="btn-primary" style={{ padding: '0.75rem 1.1rem', cursor: 'pointer', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Camera size={16} /> Subir foto
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => handleGenericImageUpload(e, (b64) => setNewProductDraft((prev) => ({ ...prev, img: b64 })))}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '0.75rem 1.3rem', fontSize: '0.78rem', background: 'var(--logo-green)' }}
                      onClick={async () => {
                        if (!newProductDraft.name.trim() || !newProductDraft.img.trim()) {
                          alert('Agrega al menos el nombre y una foto del producto.');
                          return;
                        }
                        const item = {
                          id: editingProductId || `prod-${Date.now()}`,
                          name: newProductDraft.name.trim(),
                          description: newProductDraft.description.trim(),
                          price: newProductDraft.price.trim(),
                          img: newProductDraft.img.trim(),
                        };
                        const updatedItems = editingProductId
                          ? liveProducts.items.map((p) => (p.id === editingProductId ? item : p))
                          : [item, ...liveProducts.items];
                        const next = { ...liveProducts, enabled: true, items: updatedItems };
                        if (await syncWebsite('products', next)) {
                          setLiveProducts(next);
                          setEditingProductId(null);
                          setNewProductDraft({ name: '', description: '', price: '', img: '' });
                        }
                      }}
                    >
                      <Plus size={15} /> {editingProductId ? 'Guardar producto' : 'Agregar producto'}
                    </button>
                    {editingProductId && (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ padding: '0.75rem 1rem', fontSize: '0.78rem', background: '#475569' }}
                        onClick={() => {
                          setEditingProductId(null);
                          setNewProductDraft({ name: '', description: '', price: '', img: '' });
                        }}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: '1.2rem' }}>
                  {liveProducts.items.map((prod) => (
                    <div
                      key={prod.id}
                      onClick={() => {
                        setEditingProductId(prod.id);
                        setNewProductDraft({
                          name: prod.name || '',
                          description: prod.description || '',
                          price: prod.price || '',
                          img: prod.img || '',
                        });
                      }}
                      style={{ position: 'relative', borderRadius: '1.3rem', overflow: 'hidden', border: editingProductId === prod.id ? '2px solid var(--logo-green)' : '1px solid var(--panel-border)', background: 'var(--panel-card)', display: 'flex', flexDirection: 'column', cursor: 'pointer' }}
                    >
                      <img src={prod.img} alt={prod.name} style={{ width: '100%', height: '190px', objectFit: 'cover', background: '#050507' }} />
                      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <strong style={{ fontSize: '0.95rem' }}>{prod.name}</strong>
                        {prod.price && <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--logo-green)' }}>{prod.price}</span>}
                        {prod.description && <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--panel-muted)', lineHeight: 1.45 }}>{prod.description}</p>}
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--logo-green)', textTransform: 'uppercase', marginTop: '0.25rem' }}>
                          {editingProductId === prod.id ? 'Editando arriba...' : 'Clic para editar'}
                        </span>
                      </div>
                      <button
                        type="button"
                        style={{ position: 'absolute', top: '0.6rem', right: '0.6rem', background: 'rgba(0,0,0,0.65)', border: 'none', color: '#fff', cursor: 'pointer', padding: '0.4rem', borderRadius: '0.5rem', display: 'flex' }}
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (DEMO_LOCK) { demoAlert('website'); return; }
                          if (!window.confirm(`¿Eliminar el producto «${prod.name}»?`)) return;
                          const next = { ...liveProducts, items: liveProducts.items.filter((p) => p.id !== prod.id) };
                          if (await syncWebsite('products', next)) {
                            setLiveProducts(next);
                            if (editingProductId === prod.id) {
                              setEditingProductId(null);
                              setNewProductDraft({ name: '', description: '', price: '', img: '' });
                            }
                          }
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  {liveProducts.items.length === 0 && (
                    <p style={{ gridColumn: '1 / -1', margin: 0, fontSize: '0.85rem', color: 'var(--panel-muted)' }}>
                      Todavía no has cargado productos. Agrega el primero arriba para activar el carrusel en tu sitio web.
                    </p>
                  )}
                </div>
              </div>
              )}
                </div>
              </section>
            </motion.div>
            );
          })()}

          {activeTab === 'settings' && (() => {
            const isLaSerenaSettings = publicAcademy?.slug === 'escueladeboxeolaserena';
            const laSerenaPlanOrder = ['Plan Mensual Full', 'Boxeo Online', 'Boxeo Femenino', 'Plan Clientas Antiguas', 'Pase Diario'];
            const effectiveSettingsTab = isLaSerenaSettings && settingsTab === 'ninos' ? 'adultos' : settingsTab;
            return (
            <motion.div key="settings" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }}>
              <section className="dp-card">
                <div className="dp-head">
                  <div>
                    <div className="dp-kicker">Ajustes</div>
                    <h2>{effectiveSettingsTab === 'ninos' ? 'Planes kids' : effectiveSettingsTab === 'adultos' ? (isLaSerenaSettings ? 'Planes y tarifas' : 'Planes adultos') : 'Claves y avisos'}</h2>
                  </div>
                </div>
                <PanelTabs
                  name="ajustes"
                  value={effectiveSettingsTab}
                  onChange={(id) => setSettingsTab(id as typeof settingsTab)}
                  items={isLaSerenaSettings
                    ? [
                        { id: 'adultos', label: 'Planes' },
                        { id: 'claves', label: 'Claves y avisos' },
                      ]
                    : [
                        { id: 'ninos', label: 'Kids' },
                        { id: 'adultos', label: 'Adultos' },
                        { id: 'claves', label: 'Claves' },
                      ]}
                />
                <div className="dp-body">
              {!isLaSerenaSettings && effectiveSettingsTab === 'ninos' && (
                <div>
                    <h4 style={{ fontWeight: 900, marginBottom: '1.5rem', color: 'var(--logo-green)', letterSpacing: '0.1em', fontSize: '0.85rem' }}>NIÑOS (Sub 18)</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {Object.keys(fees.kids).map(planKey => (
                        <div key={`kids-${planKey}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>{planLabels[planKey] || planKey}</div>
                          <div className="glass" style={{ padding: '0.5rem 1rem', borderRadius: '1rem', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center' }}>
                            <span style={{ fontWeight: 900, marginRight: '0.5rem', color: 'var(--logo-green)' }}>$</span>
                            <input
                              type="number" step="1000"
                              value={fees.kids[planKey]}
                              onChange={e => {
                                const newFees = { ...fees, kids: { ...fees.kids, [planKey]: parseInt(e.target.value) || 0 } };
                                setFees(newFees);
                                handleSaveFees(newFees);
                              }}
                              style={{ background: 'none', border: 'none', outline: 'none', color: 'var(--text-main)', fontWeight: 900, width: '80px', fontSize: '1rem' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                </div>
              )}

              {effectiveSettingsTab === 'adultos' && (
                <div>
                    <h4 style={{ fontWeight: 900, marginBottom: '1.5rem', color: 'var(--logo-green)', letterSpacing: '0.1em', fontSize: '0.85rem' }}>
                      {isLaSerenaSettings ? 'PLANES ESCUELA DE BOXEO LA SERENA' : 'ADULTOS'}
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {(isLaSerenaSettings ? laSerenaPlanOrder : Object.keys(fees.adults)).map(planKey => (
                        <div key={`adults-${planKey}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>{isLaSerenaSettings ? planKey : (planLabels[planKey] || planKey)}</div>
                          <div className="glass" style={{ padding: '0.5rem 1rem', borderRadius: '1rem', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center' }}>
                            <span style={{ fontWeight: 900, marginRight: '0.5rem', color: 'var(--logo-green)' }}>$</span>
                            <input
                              type="number" step="1000"
                              value={fees.adults[planKey] ?? 0}
                              onChange={e => {
                                const newFees = { ...fees, adults: { ...fees.adults, [planKey]: parseInt(e.target.value) || 0 } };
                                setFees(newFees);
                                handleSaveFees(newFees);
                              }}
                              style={{ background: 'none', border: 'none', outline: 'none', color: 'var(--text-main)', fontWeight: 900, width: '90px', fontSize: '1rem' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                </div>
              )}

              {effectiveSettingsTab === 'claves' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
                  {automation.patCycleMode === '30_days_from_first_payment' ? (
                    <div style={{ padding: '0.95rem 1.1rem', borderRadius: '1rem', background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', fontSize: '0.84rem', color: 'var(--panel-muted)', fontWeight: 600 }}>
                      <strong style={{ color: 'var(--panel-text)' }}>Ciclo de vencimiento activo:</strong> cada 30 días desde el primer pago (puedes cambiarlo en Finanzas → Automatización).
                    </div>
                  ) : (
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.8rem', fontWeight: 800, fontSize: '0.8rem', color: 'var(--panel-muted)' }}>DÍA DE COBRO (MENSUAL)</label>
                      <input type="range" min="1" max="28" value={automation.reminderDay} onChange={e => {
                        const newAuto = { ...automation, reminderDay: parseInt(e.target.value) };
                        setAutomation(newAuto);
                        handleSaveAutomation(newAuto);
                      }} style={{ width: '100%', accentColor: 'var(--logo-green)' }} />
                      <p style={{ marginTop: '0.6rem', fontSize: '1.05rem', fontWeight: 900 }}>Día de vencimiento: {automation.reminderDay} de cada mes</p>
                    </div>
                  )}
                  <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '1rem', borderRadius: '1rem' }} onClick={() => setActiveTab('communications')}>IR A COMUNICACIONES</button>
                  <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center', padding: '1rem', borderRadius: '1rem', borderColor: 'var(--logo-green)', color: 'var(--logo-green)' }} onClick={handleGeneratePasswordsForAll}>GENERAR CLAVES A ALUMNOS SIN CLAVE</button>
                  <button className="btn-primary" style={{ width: '100%', background: '#111', color: '#fff', border: '1px solid #333', justifyContent: 'center', padding: '1rem', borderRadius: '1rem' }} onClick={() => handleSendCredentialsByEmail('ALL')}>ENVIAR CREDENCIALES POR CORREO</button>
                </div>
              )}
                </div>
              </section>
            </motion.div>
            );
          })()}
        </AnimatePresence>
        </ModuleBoundary>
      </main >

      {/* Admin Modals */}
      <AnimatePresence>
        {
          isAddingStudent && (() => {
            const finalMonthlyAmount = Math.round(newStudentData.monthlyFee * (1 - (newStudentData.discountPercentage || 0) / 100));
            const hasExtrasSelected = Boolean(newStudentData.promoId || newStudentData.discountCategory || newStudentData.discountPercentage > 0);
            const extrasSummary = [
              newStudentData.promoId ? (academyPromotions.find((p) => String(p.id) === newStudentData.promoId)?.title || 'Promo') : '',
              newStudentData.discountPercentage > 0 ? `${newStudentData.discountPercentage}%${newStudentData.discountCategory ? ` · ${newStudentData.discountCategory}` : ''}` : newStudentData.discountCategory,
            ].filter(Boolean).join(' · ');

            return (
              <motion.div
                className="nsm-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsAddingStudent(false)}
              >
                <motion.div
                  className="nsm-sheet"
                  initial={isMobile ? { y: 36, opacity: 0.9 } : { scale: 0.97, opacity: 0 }}
                  animate={isMobile ? { y: 0, opacity: 1 } : { scale: 1, opacity: 1 }}
                  exit={isMobile ? { y: 36, opacity: 0 } : { scale: 0.97, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="nsm-handle" aria-hidden="true" />
                  <div className="nsm-head">
                    <div>
                      <div className="nsm-kicker">Ficha de ingreso</div>
                      <h2>Nuevo alumno</h2>
                    </div>
                    <button type="button" className="nsm-close" onClick={() => setIsAddingStudent(false)} aria-label="Cerrar">
                      <X size={17} />
                    </button>
                  </div>

                  <div className="nsm-body">
                    <div className="nsm-field">
                      <label>Nombre completo</label>
                      <input
                        className="nsm-input"
                        placeholder="Ej: Camila Rojas"
                        value={newStudentData.name}
                        onChange={e => setNewStudentData({ ...newStudentData, name: e.target.value })}
                      />
                    </div>

                    <div className="nsm-row-2">
                      <div className="nsm-field">
                        <label>Correo electrónico</label>
                        <input
                          className="nsm-input"
                          type="email"
                          placeholder="correo@ejemplo.cl"
                          value={newStudentData.email}
                          onChange={e => setNewStudentData({ ...newStudentData, email: e.target.value })}
                        />
                      </div>
                      <div className="nsm-field">
                        <label>Teléfono / WhatsApp</label>
                        <input
                          className="nsm-input"
                          type="tel"
                          placeholder="+56 9 1234 5678"
                          value={newStudentData.phone}
                          onChange={e => setNewStudentData({ ...newStudentData, phone: e.target.value })}
                        />
                      </div>
                    </div>

                    {role === 'superadmin' && sedes.length > 1 && (
                      <div className="nsm-field">
                        <label>Sede</label>
                        <select
                          className="nsm-select"
                          value={newStudentData.sedeId || ''}
                          onChange={e => setNewStudentData({ ...newStudentData, sedeId: e.target.value })}
                        >
                          <option value="">Seleccionar sede…</option>
                          {sedes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </div>
                    )}

                    {publicAcademy?.slug === 'northsidefightclub' ? (
                      <>
                        <div className="nsm-field">
                          <label>Disciplina y mensualidad</label>
                          <select
                            className="nsm-select"
                            value={newStudentData.plan}
                            onChange={e => {
                              const val = e.target.value;
                              const autoFee = val === 'BJJ + MMA' ? 60000 : 40000;
                              setNewStudentData({ ...newStudentData, plan: val, monthlyFee: autoFee });
                            }}
                          >
                            <option value="BJJ">BJJ — $40.000 / mes</option>
                            <option value="MMA">MMA — $40.000 / mes</option>
                            <option value="BJJ + MMA">BJJ + MMA — $60.000 / mes</option>
                          </select>
                        </div>

                        <button
                          type="button"
                          className={`nsm-toggle${newStudentData.chargeEnrollment ? ' is-active' : ''}`}
                          onClick={() => setNewStudentData({ ...newStudentData, chargeEnrollment: !newStudentData.chargeEnrollment })}
                        >
                          <span>{newStudentData.chargeEnrollment ? '✓ Inscripción única ($15.000) incluida' : '+ Cobrar inscripción única ($15.000)'}</span>
                          <span style={{ color: 'var(--logo-green)', fontWeight: 800, fontSize: '0.72rem' }}>
                            {newStudentData.chargeEnrollment ? 'ACTIVO' : 'NO'}
                          </span>
                        </button>
                      </>
                    ) : publicAcademy?.slug === 'escueladeboxeolaserena' ? (
                      <div className="nsm-field">
                        <label>Plan</label>
                        <select
                          className="nsm-select"
                          value={newStudentData.plan}
                          onChange={e => {
                            const val = e.target.value;
                            const defaults: Record<string, number> = {
                              'Plan Mensual Full': 42000,
                              'Boxeo Online': 34990,
                              'Boxeo Femenino': 35000,
                              'Plan Clientas Antiguas': 35000,
                              'Pase Diario': 5000,
                            };
                            const autoFee = fees.adults[val] || defaults[val] || 42000;
                            setNewStudentData({ ...newStudentData, plan: val, monthlyFee: autoFee });
                          }}
                        >
                          {[
                            { key: 'Plan Mensual Full', fee: fees.adults['Plan Mensual Full'] || 42000 },
                            { key: 'Boxeo Online', fee: fees.adults['Boxeo Online'] || 34990 },
                            { key: 'Boxeo Femenino', fee: fees.adults['Boxeo Femenino'] || 35000 },
                            { key: 'Plan Clientas Antiguas', fee: fees.adults['Plan Clientas Antiguas'] || 35000 },
                            { key: 'Pase Diario', fee: fees.adults['Pase Diario'] || 5000 },
                          ].map((p) => (
                            <option key={p.key} value={p.key}>{p.key} · {formatCLP(p.fee)}</option>
                          ))}
                        </select>
                      </div>
                    ) : publicAcademy?.slug === 'boxingclubnavarrete' ? (
                      <div className="nsm-field">
                        <label>Plan</label>
                        <select
                          className="nsm-select"
                          value={newStudentData.plan || 'Boxeo'}
                          onChange={e => setNewStudentData({ ...newStudentData, plan: e.target.value, monthlyFee: fees.adults[e.target.value] || 15000 })}
                        >
                          <option value="Boxeo">Boxeo · {formatCLP(fees.adults['Boxeo'] || 15000)}</option>
                        </select>
                      </div>
                    ) : (
                      <div className="nsm-field">
                        <label>Plan</label>
                        <select
                          className="nsm-select"
                          value={newStudentData.plan}
                          onChange={e => {
                            const val = e.target.value;
                            const autoFee = fees.adults[val] || 0;
                            setNewStudentData({ ...newStudentData, plan: val, monthlyFee: autoFee });
                          }}
                        >
                          {Object.keys(planLabels).map(p => (
                            <option key={p} value={p}>
                              {publicAcademy?.slug === 'ranasjiujitsu'
                                ? `${planLabels[p]} · ${formatCLP(fees.adults[p] || 0)}`
                                : planLabels[p]}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="nsm-field">
                      <label>Comenzar a cobrar desde (opcional)</label>
                      <input
                        className="nsm-input"
                        type="date"
                        value={newStudentData.billingStartDate}
                        onChange={e => setNewStudentData({ ...newStudentData, billingStartDate: e.target.value })}
                      />
                      <span className="nsm-hint">
                        {newStudentData.billingStartDate
                          ? (newStudentData.billingStartDate > todayChileIso()
                              ? `Queda en la ficha y no figura vencido hasta el ${formatDate(newStudentData.billingStartDate, 'short')}.`
                              : `Inicio de cobro en ficha: ${formatDate(newStudentData.billingStartDate, 'short')}.`)
                          : 'Vacío = cobro desde hoy. Si ya pagó o parte después, elige esa fecha.'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={`nsm-toggle${hasExtrasSelected ? ' is-active' : ''}`}
                      onClick={() => setShowNewStudentExtras((v) => !v)}
                    >
                      <span>{hasExtrasSelected ? `✓ ${extrasSummary}` : '+ Promoción o descuento (opcional)'}</span>
                      <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>{showNewStudentExtras ? 'Ocultar' : 'Abrir'}</span>
                    </button>

                    {showNewStudentExtras && (
                      <div className="nsm-extras">
                        {academyPromotions.some((p) => p.is_active) && (
                          <div className="nsm-field">
                            <label>Promoción / convenio activo</label>
                            <select
                              className="nsm-select"
                              value={newStudentData.promoId}
                              onChange={(e) => {
                                const pid = e.target.value;
                                const hit = academyPromotions.find((p) => String(p.id) === pid);
                                if (hit?.plan_name) {
                                  const autoFee = fees.adults[hit.plan_name] || newStudentData.monthlyFee;
                                  setNewStudentData({ ...newStudentData, promoId: pid, plan: hit.plan_name, monthlyFee: autoFee });
                                } else {
                                  setNewStudentData({ ...newStudentData, promoId: pid });
                                }
                              }}
                            >
                              <option value="">Sin promoción</option>
                              {academyPromotions.filter((p) => p.is_active).map((p) => (
                                <option key={p.id} value={String(p.id)}>
                                  {p.title} ({p.promo_type === 'multimonth' ? `${p.benefit_months}x${p.pay_months}` : (p.discount_mode === 'fixed' ? `-$${p.discount_value}` : `${p.discount_value}% OFF`)})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="nsm-row-disc">
                          <div className="nsm-field">
                            <label>Categoría descuento</label>
                            <select
                              className="nsm-select"
                              value={newStudentData.discountCategory}
                              onChange={e => {
                                if (e.target.value === 'NEW') {
                                  setIsAddingCategory(true);
                                  setNewStudentData({ ...newStudentData, discountCategory: '' });
                                } else {
                                  setIsAddingCategory(false);
                                  setNewStudentData({ ...newStudentData, discountCategory: e.target.value });
                                }
                              }}
                            >
                              <option value="">Ninguno</option>
                              {discountCategories.map(c => <option key={c} value={c}>{c}</option>)}
                              <option value="NEW">+ Nueva categoría…</option>
                            </select>
                          </div>
                          <div className="nsm-field">
                            <label>% Dscto.</label>
                            <input
                              className="nsm-input"
                              type="number"
                              min="0"
                              max="100"
                              placeholder="0"
                              value={newStudentData.discountPercentage || ''}
                              onChange={e => setNewStudentData({ ...newStudentData, discountPercentage: Number(e.target.value) })}
                            />
                          </div>
                        </div>

                        {isAddingCategory && (
                          <div style={{ display: 'flex', gap: '0.45rem', width: '100%' }}>
                            <input
                              className="nsm-input"
                              style={{ flex: 1 }}
                              placeholder="Nombre nueva categoría…"
                              value={newCategoryName}
                              onChange={e => setNewCategoryName(e.target.value)}
                            />
                            <button
                              type="button"
                              style={{ padding: '0 0.9rem', height: 42, background: 'var(--logo-green)', color: '#fff', border: 'none', borderRadius: 11, fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', flexShrink: 0 }}
                              onClick={async () => {
                                if (!newCategoryName) return;
                                const updatedCategories = [...discountCategories, newCategoryName];
                                setDiscountCategories(updatedCategories);
                                setNewStudentData({ ...newStudentData, discountCategory: newCategoryName });
                                setIsAddingCategory(false);
                                setNewCategoryName('');
                                await fetch(`${API_URL}/api/discount-categories`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updatedCategories) });
                              }}
                            >
                              Guardar
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="nsm-foot">
                    <div className="nsm-total">
                      <span>Mensualidad</span>
                      <strong>{formatCLP(finalMonthlyAmount)}</strong>
                      {publicAcademy?.slug === 'northsidefightclub' && newStudentData.chargeEnrollment && (
                        <small>+ $15.000 inscr. ({formatCLP(finalMonthlyAmount + 15000)})</small>
                      )}
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      className="nsm-submit"
                      onClick={handleAddStudent}
                    >
                      Registrar alumno
                    </motion.button>
                  </div>
                </motion.div>
              </motion.div>
            );
          })()
        }

        {
          isSendingNotice && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', backdropFilter: 'blur(10px)' }}>
              <motion.div className="glass" style={{ width: '100%', maxWidth: '600px', padding: isMobile ? '2rem 1.5rem' : '4rem', borderRadius: isMobile ? '2rem' : '3rem', border: '1px solid var(--glass-border)', background: 'var(--panel-surface)', maxHeight: '90vh', overflowY: 'auto' }}>
                <h2 style={{ marginBottom: '2rem', color: 'var(--panel-text)' }}>Comunicado Masivo</h2>
                <input className="glass" style={{ width: '100%', padding: '1.2rem', marginBottom: '1.5rem', background: 'var(--panel-bg)', color: 'var(--panel-text)', border: '1px solid var(--panel-border)' }} placeholder="Asunto del correo" value={noticeData.subject} onChange={e => setNoticeData({ ...noticeData, subject: e.target.value })} />
                <textarea className="glass" style={{ width: '100%', height: '200px', padding: '1.5rem', resize: 'none', background: 'var(--panel-bg)', color: 'var(--panel-text)', border: '1px solid var(--panel-border)' }} placeholder="Mensaje para todos los alumnos..." value={noticeData.message} onChange={e => setNoticeData({ ...noticeData, message: e.target.value })} />
                <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', flexDirection: isMobile ? 'column' : 'row' }}>
                  <button onClick={() => setIsSendingNotice(false)} style={{ flex: 1, background: 'none', border: '1px solid var(--glass-border)', padding: '1.2rem', borderRadius: '1rem', color: 'var(--text-main)', cursor: 'pointer' }}>CANCELAR</button>
                  <button className="btn-primary" style={{ flex: 2, justifyContent: 'center', background: 'var(--logo-green)', padding: '1.2rem', borderRadius: '1rem' }} onClick={handleSendMassNotice}>ENVIAR A TODOS</button>
                </div>
              </motion.div>
            </motion.div>
          )
        }

        {
          selectedStudent && (
            <StudentFile
              student={selectedStudent}
              academySlug={publicAcademy?.slug}
              fees={fees}
              discountCategories={discountCategories}
              onAddDiscountCategory={async (name) => {
                const clean = name.trim();
                if (!clean || discountCategories.includes(clean)) return;
                const updatedCategories = [...discountCategories, clean];
                setDiscountCategories(updatedCategories);
                await fetch(`${API_URL}/api/discount-categories`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(updatedCategories),
                }).catch(() => {});
              }}
              isMobile={isMobile}
              role={role}
              sedes={sedes}
              beltLabels={beltLabels}
              planLabels={planLabels}
              isGeneratingPayment={isGeneratingPayment}
              weekStart={getWeekStart(new Date())}
              avatarUrl={studentPhoto(selectedStudent)}
              formatCLP={formatCLP}
              formatDate={formatDate}
              calculateAge={calculateAge}
              onClose={() => { setSelectedStudent(null); setIsEditingStudent(false); }}
              onSave={(draft) => handleUpdateStudent(draft)}
              onChangePhoto={() => handleAdminUploadAvatar(selectedStudent)}
              onViewPhoto={() => {
                setPhotoLightboxStudent(selectedStudent);
              }}
              onAddFamily={() => {
                const famDefaultPlan = publicAcademy?.slug === 'escueladeboxeolaserena'
                  ? 'Plan Mensual Full'
                  : publicAcademy?.slug === 'boxingclubnavarrete'
                    ? 'Boxeo'
                    : publicAcademy?.slug === 'kodomosensei'
                      ? '2'
                      : publicAcademy?.slug === 'northsidefightclub'
                        ? 'BJJ'
                        : '3';
                const famDefaultFee = publicAcademy?.slug === 'escueladeboxeolaserena'
                  ? (fees.adults['Plan Mensual Full'] || 42000)
                  : publicAcademy?.slug === 'boxingclubnavarrete'
                    ? (fees.adults['Boxeo'] || 15000)
                    : publicAcademy?.slug === 'kodomosensei'
                      ? (fees.adults['2'] || 35000)
                      : publicAcademy?.slug === 'northsidefightclub'
                        ? (fees.adults['BJJ'] || 40000)
                        : (fees.adults['3'] || 40000);
                const famPlan = selectedStudent.plan ? selectedStudent.plan.toString() : famDefaultPlan;
                const famFee = Number(selectedStudent.monthlyFee || 0) > 0 ? Number(selectedStudent.monthlyFee) : famDefaultFee;
                setNewStudentData({ name: '', email: selectedStudent.email || '', phone: selectedStudent.phone || '', birthDate: '', documentId: '', belt: 'WHITE', plan: famPlan, monthlyFee: famFee, discountCategory: '', discountPercentage: 0, promoId: '', sedeId: selectedStudent.sedeId?.toString() || selectedStudent.sede_id?.toString() || '', chargeEnrollment: false, billingStartDate: '' });
                setSelectedStudent(null);
                setIsAddingStudent(true);
              }}
              onCreatePaymentLink={() => handleCreatePaymentLink(selectedStudent)}
              onSendReminder={() => handleSendPaymentReminder(selectedStudent)}
              onDelete={() => handleDeleteStudent(selectedStudent.id)}
              allowDelete={!DEMO_LOCK}
              onManualPay={async (draft) => {
                if (!window.confirm(`¿Registrar pago manual de ${draft.name} por ${formatCLP(draft.monthlyFee || 0)}?`)) return undefined;
                const todayStr = paymentToday();
                const updated: Student = {
                  ...draft,
                  isPaid: true,
                  lastPaymentDate: todayStr,
                  lastPaymentMonth: todayStr.substring(0, 7),
                  history: [
                    ...(draft.history || []),
                    manualEntry(draft, todayStr)
                  ]
                };
                const ok = await handleUpdateStudent(updated, true);
                return ok !== false;
              }}
            />
          )
        }

        {
          isAddingVideo && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', zIndex: 9000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', backdropFilter: 'blur(10px)' }}>
              <motion.div style={{ width: '100%', maxWidth: '500px', padding: window.innerWidth < 768 ? '2rem' : '3.5rem', borderRadius: window.innerWidth < 768 ? '2rem' : '3.5rem', background: '#fff', color: '#111', border: '1px solid rgba(0,0,0,0.1)', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                  <h2 style={{ fontSize: '2.2rem', fontWeight: 900, letterSpacing: '-1px', color: '#111', lineHeight: 1 }}>Nuevo <br /><span style={{ color: 'var(--logo-green)' }}>Video</span></h2>
                  <button onClick={() => setIsAddingVideo(false)} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', color: '#111', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><X size={18} /></button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                  {getYouTubeID(newVideoData.url) && (
                    <div style={{ width: '100%', height: '180px', background: '#000', borderRadius: '2rem', overflow: 'hidden', border: '3px solid var(--logo-green)', position: 'relative' }}>
                      <img src={`https://img.youtube.com/vi/${getYouTubeID(newVideoData.url)}/mqdefault.jpg`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(5,168,106,0.2)' }}>
                         <Play size={40} fill="#fff" color="#fff" />
                      </div>
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>TÍTULO DE LA TÉCNICA</label>
                    <input style={{ width: '100%', padding: '1.2rem', borderRadius: '1.2rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '1rem', outline: 'none' }} placeholder="Ej: Pasaje de Guardia X" value={newVideoData.title} onChange={e => setNewVideoData({ ...newVideoData, title: e.target.value })} />
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>LINK DE YOUTUBE (OCULTO)</label>
                    <input style={{ width: '100%', padding: '1.2rem', borderRadius: '1.2rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '1rem', outline: 'none' }} placeholder="https://youtube.com/watch?v=..." value={newVideoData.url} onChange={e => {
                      const url = e.target.value;
                      const id = getYouTubeID(url);
                      setNewVideoData({ 
                        ...newVideoData, 
                        url, 
                        thumbnail: id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : newVideoData.thumbnail 
                      });
                    }} />
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>DESCRIPCIÓN DE LA TÉCNICA</label>
                    <textarea 
                      style={{ width: '100%', padding: '1.2rem', borderRadius: '1.2rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 600, fontSize: '0.9rem', outline: 'none', resize: 'none' }} 
                      rows={3}
                      placeholder="Breve descripción de lo que verá el alumno..." 
                      value={newVideoData.description} 
                      onChange={e => setNewVideoData({ ...newVideoData, description: e.target.value })} 
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: window.innerWidth < 768 ? '1fr' : '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>CATEGORÍA TÉCNICA</label>
                      <select style={{ width: '100%', padding: '1rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#fff', color: '#111', fontWeight: 900, fontSize: '0.9rem', outline: 'none' }} value={newVideoData.category} onChange={e => setNewVideoData({ ...newVideoData, category: e.target.value })}>
                        {VIDEO_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>DIRIGIDO A</label>
                      <select style={{ width: '100%', padding: '1rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#fff', color: '#111', fontWeight: 900, fontSize: '0.9rem', outline: 'none' }} value={newVideoData.targetAudience} onChange={e => setNewVideoData({ ...newVideoData, targetAudience: e.target.value as any })}>
                        <option value="ADULTS">Adultos</option>
                        <option value="KIDS">Niños</option>
                        <option value="BOTH">Ambos</option>
                      </select>
                    </div>
                  </div>

                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} style={{ marginTop: '0.5rem', width: '100%', padding: '1.2rem', background: 'var(--logo-green)', color: '#fff', fontSize: '0.9rem', letterSpacing: '0.05em', fontWeight: 900, borderRadius: '1.2rem', border: 'none', cursor: 'pointer', boxShadow: '0 15px 30px rgba(22,196,122,0.3)' }} onClick={handleAddVideo}>PUBLICAR TÉCNICA</motion.button>
                </div>
              </motion.div>
            </motion.div>
          )
        }

        {
          isAddingNews && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', backdropFilter: 'blur(10px)' }}>
              <motion.div style={{ width: '100%', maxWidth: '500px', padding: isMobile ? '2rem 1.5rem' : '3.5rem', borderRadius: isMobile ? '2rem' : '3rem', background: '#fff', color: '#111', border: '1px solid rgba(0,0,0,0.1)', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
                  <h2 style={{ fontSize: isMobile ? '1.8rem' : '2.2rem', fontWeight: 900, letterSpacing: '-1px', color: '#111' }}>Crear <span style={{ color: 'var(--logo-green)' }}>Noticia</span></h2>
                  <button onClick={() => setIsAddingNews(false)} style={{ background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', color: '#111', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><X size={18} /></button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                  {newNewsData.img && (
                    <div style={{ width: '100%', height: '150px', borderRadius: '1.5rem', overflow: 'hidden', border: '2px solid var(--logo-green)', marginBottom: '0.5rem' }}>
                      <img src={newNewsData.img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Preview" onError={(e) => (e.currentTarget.src = 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800')} />
                    </div>
                  )}
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>TÍTULO DE LA NOTICIA</label>
                    <input style={{ width: '100%', padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '1rem', outline: 'none' }} placeholder="Escribe el titular principal..." value={newNewsData.title} onChange={e => setNewNewsData({ ...newNewsData, title: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>IMAGEN DE LA NOTICIA (Link o subir archivo)</label>
                    <div style={{ display: 'flex', gap: '0.8rem' }}>
                      <input style={{ flex: 1, padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '1rem', outline: 'none' }} placeholder="https://..." value={newNewsData.img} onChange={e => setNewNewsData({ ...newNewsData, img: e.target.value })} />
                      <label style={{ background: 'var(--logo-green)', color: '#fff', padding: '0 1.5rem', borderRadius: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: 900, transition: 'all 0.2s' }} className="hover-lift">
                        <Camera size={20} />
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => handleGenericImageUpload(e, (b64) => setNewNewsData({ ...newNewsData, img: b64 }))} />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>CUERPO / RESUMEN DE LA NOTICIA</label>
                    <textarea style={{ width: '100%', padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 600, fontSize: '0.9rem', outline: 'none', minHeight: '100px', resize: 'none' }} placeholder="Escribe el contenido de la noticia aquí..." value={newNewsData.body} onChange={e => setNewNewsData({ ...newNewsData, body: e.target.value })} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>ETIQUETA (CATEGORÍA)</label>
                      <input style={{ width: '100%', padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '0.9rem', outline: 'none' }} placeholder={getAcademyDiscipline(publicAcademy?.slug).kind === 'boxing' ? 'Ej: Noticias del Club' : 'Ej: Noticias del Dojo'} value={newNewsData.label} onChange={e => setNewNewsData({ ...newNewsData, label: e.target.value })} />
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>FECHA DE PUBLICACIÓN</label>
                      <input style={{ width: '100%', padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '0.9rem', outline: 'none' }} placeholder="Ej: 11 Mar, 2026" value={newNewsData.date} onChange={e => setNewNewsData({ ...newNewsData, date: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>LINK A NOTICIA O INSTAGRAM (OPCIONAL)</label>
                    <input style={{ width: '100%', padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '0.9rem', outline: 'none' }} placeholder="https://www.instagram.com/..." value={newNewsData.link} onChange={e => setNewNewsData({ ...newNewsData, link: e.target.value })} />
                  </div>
                  <button className="btn-primary" style={{ marginTop: '1rem', width: '100%', justifyContent: 'center', padding: '1.5rem', borderRadius: '2rem', background: 'var(--logo-green)', color: '#fff', fontWeight: 900, fontSize: '1rem', letterSpacing: '0.05em' }} onClick={() => {
                    if (newNewsData.title && newNewsData.img) {
                      const updated = editingNewsIdx !== null
                        ? liveNews.map((n, idx) => (idx === editingNewsIdx ? newNewsData : n))
                        : [newNewsData, ...liveNews];
                      setLiveNews(updated);
                      syncWebsite('news', updated);
                      setEditingNewsIdx(null);
                      setIsAddingNews(false);
                    } else {
                      alert('Por favor, completa al menos el título y la foto.');
                    }
                  }}>{editingNewsIdx !== null ? 'GUARDAR CAMBIOS' : 'PUBLICAR EN GALERÍA Y NOTICIAS'}</button>
                </div>
              </motion.div>
            </motion.div>
          )
        }

        {
          isAddingGallery && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', backdropFilter: 'blur(10px)' }}>
              <motion.div style={{ width: '100%', maxWidth: '450px', padding: isMobile ? '2rem 1.5rem' : '3.5rem', borderRadius: isMobile ? '2rem' : '3rem', background: '#fff', color: '#111', border: '1px solid rgba(0,0,0,0.1)', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
                  <h2 style={{ fontSize: isMobile ? '1.8rem' : '2.2rem', fontWeight: 900, letterSpacing: '-1px', color: '#111' }}>Añadir a <span style={{ color: 'var(--logo-green)' }}>Galería</span></h2>
                  <button onClick={() => setIsAddingGallery(false)} style={{ background: 'var(--panel-surface)', border: '1px solid var(--panel-border)', color: '#111', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><X size={18} /></button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {newGalleryData.img && (
                    <div style={{ width: '100%', height: '200px', borderRadius: '1.5rem', overflow: 'hidden', border: '2px solid var(--logo-green)' }}>
                      <img src={newGalleryData.img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  )}
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>IMAGEN (Link o subir archivo)</label>
                    <div style={{ display: 'flex', gap: '0.8rem' }}>
                      <input style={{ flex: 1, padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#111', fontWeight: 700, fontSize: '1rem', outline: 'none' }} placeholder="https://..." value={newGalleryData.img} onChange={e => setNewGalleryData({ ...newGalleryData, img: e.target.value })} />
                      <label style={{ background: 'var(--logo-green)', color: '#fff', padding: '0 1.5rem', borderRadius: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: 900 }} className="hover-lift">
                        <Camera size={20} />
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => handleGenericImageUpload(e, (b64) => setNewGalleryData({ ...newGalleryData, img: b64 }))} />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 800, fontSize: '0.7rem', color: '#64748b' }}>TAMAÑO EN EL MOSAICO</label>
                    <select style={{ width: '100%', padding: '1.2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', background: '#fff', color: '#111', fontWeight: 900, fontSize: '1rem', outline: 'none', cursor: 'pointer' }} value={newGalleryData.size} onChange={e => setNewGalleryData({ ...newGalleryData, size: e.target.value as any })}>
                      <option value="small">Pequeño (1x1)</option>
                      <option value="wide">Ancho (2x1)</option>
                      <option value="tall">Alto (1x2)</option>
                      <option value="large">Grande (2x2)</option>
                    </select>
                  </div>
                  <button className="btn-primary" style={{ marginTop: '1rem', width: '100%', justifyContent: 'center', padding: '1.5rem', borderRadius: '2rem', background: 'var(--logo-green)', color: '#fff', fontWeight: 900 }} onClick={() => {
                    if (newGalleryData.img) {
                      const updated = [newGalleryData, ...liveGallery];
                      setLiveGallery(updated);
                      syncWebsite('gallery', updated);
                      setIsAddingGallery(false);
                    } else {
                      alert('Por favor, selecciona una imagen.');
                    }
                  }}>AGREGAR A GALERÍA</button>
                </div>
              </motion.div>
            </motion.div>
          )
        }

        {/* ====== MODAL INVITACIONES INDIVIDUALES (ESCUELA DE BOXEO LA SERENA) ====== */}
        {showLaSerenaInviteModal && publicAcademy?.slug === 'escueladeboxeolaserena' && (
          <Suspense fallback={null}>
            <LaSerenaInviteModal
              apiUrl={API_URL}
              sedeId={activeSedeId}
              academySlug={publicAcademy.slug}
              customDomain={publicAcademy.customDomain}
              onClose={() => setShowLaSerenaInviteModal(false)}
            />
          </Suspense>
        )}

        {/* ====== DUAL PAYMENT MODAL ====== */}
        {showPaymentModal && paymentModalTarget && (() => {
          const studentsArr = Array.isArray(paymentModalTarget) ? paymentModalTarget : [paymentModalTarget];
          if (isAllianceSlug(publicAcademy?.slug) && studentsArr[0]) {
            return (
              <Suspense fallback={null}>
                <AllianceStudentBillingModal
                  student={studentsArr[0]}
                  fees={fees}
                  formatCLP={formatCLP}
                  onClose={closePaymentModal}
                  onSyncStudentBilling={handleSyncAllianceBilling}
                />
              </Suspense>
            );
          }
          const isNorthsidePay = publicAcademy?.slug === 'northsidefightclub';
          const enrollmentCount = isNorthsidePay
            ? studentsArr.filter((s: any) => {
                const hasRealPayment = Array.isArray(s?.history)
                  && s.history.some((h: any) => h && !h._ficha && !h._progress && !h._competition_info && Number(h.amount) > 0);
                return s?.ficha?.enrollmentPaid === false && !hasRealPayment;
              }).length
            : 0;
          const enrollmentExtra = enrollmentCount * 15000;
          const getUnitCharge = (s: Student) => {
            const pp = !s.isPaid ? s.ficha?.pendingPromo : null;
            return pp && Number(pp.totalCharge) > 0 ? Number(pp.totalCharge) : Number(s.monthlyFee || 0);
          };
          const baseAmount = studentsArr.reduce((acc, s) => acc + getUnitCharge(s), 0) + enrollmentExtra;
          const { charged, surcharge } = getSurcharge(baseAmount);
          const isGroup = studentsArr.length > 1;

          // Datos de Mercado Pago para transferencia directa


          return (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
              onClick={closePaymentModal}>
              <motion.div initial={{ y: 40, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', damping: 25 }}
                onClick={(e: React.MouseEvent) => e.stopPropagation()}
                style={{ width: '100%', maxWidth: '480px', background: '#fff', borderRadius: '2.5rem', overflow: 'hidden', boxShadow: '0 50px 120px rgba(0,0,0,0.4)', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}>
                
                {/* Header */}
                <div style={{ padding: '1.5rem 1.5rem 0', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div style={{ width: 36 }} />
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#111', letterSpacing: '-0.5px' }}>Pagar Mensualidad</h2>
                    <button onClick={closePaymentModal} style={{ width: 36, height: 36, borderRadius: '50%', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}><X size={16} /></button>
                  </div>
                  
                  {/* Student(s) summary */}
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '1rem', padding: '0.8rem 1rem', marginBottom: '1rem' }}>
                    {studentsArr.map(s => {
                      const pp = !s.isPaid ? s.ficha?.pendingPromo : null;
                      return (
                        <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.3rem 0', gap: '0.5rem' }}>
                          <div style={{ textAlign: 'left' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#166534', display: 'block' }}>{s.name}</span>
                            {pp && Number(pp.totalCharge) > 0 && (
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#15803d' }}>
                                {pp.title || `Promo ${pp.benefitMonths}x${pp.payMonths}`} · {pp.benefitMonths} meses de vigencia
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '0.8rem', fontWeight: 900, color: '#166534', whiteSpace: 'nowrap' }}>{formatCLP(getUnitCharge(s))}</span>
                        </div>
                      );
                    })}
                    {enrollmentExtra > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.3rem 0', borderTop: '1px dashed #bbf7d0', marginTop: '0.25rem' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#166534' }}>Inscripción única (primera vez)</span>
                        <span style={{ fontSize: '0.8rem', fontWeight: 900, color: '#166534' }}>{formatCLP(enrollmentExtra)}</span>
                      </div>
                    )}
                    {(isGroup || enrollmentExtra > 0) && (
                      <div style={{ borderTop: '1px solid #bbf7d0', marginTop: '0.5rem', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 900, color: '#166534' }}>Total</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 900, color: '#166534' }}>{formatCLP(baseAmount)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Content area - scrollable */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '0 1.5rem 1.5rem' }}>
                  {/* Unified Payment Area */}
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                    
                    <div style={{ background: '#eff6ff', borderRadius: '1rem', padding: '1.2rem', border: '1px solid #bfdbfe' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 900, color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <MpLogo height={32} />
                      </div>
                      <p style={{ fontSize: '0.8rem', color: '#1e3a5f', lineHeight: 1.5, margin: 0, fontWeight: 600 }}>
                        Este link permite procesar la mensualidad utilizando <b>cualquier método de pago</b>: transferencia bancaria, cuenta de Mercado Pago, o tarjetas de débito/crédito.
                      </p>
                    </div>

                    <div style={{ background: '#f8fafc', borderRadius: '1rem', padding: '1.2rem', border: '1px solid #e2e8f0', margin: '0.5rem 0' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 900, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.8rem' }}>RESUMEN DE COBRO</div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 0', borderBottom: '1px solid #f1f5f9' }}>
                        <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 600 }}>Mensualidad Base</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>{formatCLP(baseAmount)}</span>
                      </div>
                      {surcharge > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 0', borderBottom: '1px solid #f1f5f9' }}>
                          <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 600 }}>Cargo plataforma Mercado Pago</span>
                          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#ef4444' }}>+ {formatCLP(surcharge)}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.8rem 0 0.2rem', marginTop: '0.3rem' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 900, color: '#0f172a' }}>Total a pagar</span>
                        <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#3b82f6' }}>{formatCLP(charged)}</span>
                      </div>
                    </div>

                    {surcharge > 0 && (
                      <div style={{ background: '#fefce8', borderRadius: '0.8rem', padding: '0.7rem 1rem', border: '1px solid #fde68a', marginBottom: '1rem' }}>
                        <p style={{ fontSize: '0.68rem', color: '#854d0e', margin: 0, lineHeight: 1.5 }}>
                          <strong>¿Por qué hay un cargo adicional?</strong> Las plataformas de pago retienen una comisión operativa. Este cargo se suma para asegurar que el 100% del valor de la mensualidad llegue íntegramente {getAcademyDiscipline(publicAcademy?.slug).kind === 'boxing' ? 'a la escuela' : 'al Dojo'}.
                        </p>
                      </div>
                    )}


                    <button 
                      onClick={() => handleCreatePaymentLink(paymentModalTarget!)}
                      disabled={isGeneratingPayment}
                      style={{ width: '100%', padding: '1.05rem 1.1rem', borderRadius: '1rem', border: 'none', background: isGeneratingPayment ? '#3d2bb3' : '#0a0080', color: '#fff', fontWeight: 900, fontSize: '0.95rem', cursor: isGeneratingPayment ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', boxShadow: '0 10px 25px rgba(10,0,128,0.28)', transition: 'all 0.2s', marginBottom: '1.5rem' }}>
                      {isGeneratingPayment ? (
                        <><span className="premium-spinner" style={{ width: '16px', height: '16px', borderTopColor: '#fff', borderRightColor: 'rgba(255,255,255,0.6)' }} /> Redirigiendo a portal seguro...</>
                      ) : (
                        <MpLogo variant="white" height={34} />
                      )}
                    </button>
                  </motion.div>

                  {/* Footer note */}
                  <p style={{ fontSize: '0.6rem', color: '#94a3b8', textAlign: 'center', marginTop: '1rem', lineHeight: 1.4 }}>
                    Pagos procesados de forma segura. Ante cualquier duda,{' '}
                    <a href="mailto:contacto@dpsistemas.cl" style={{ color: '#16C47A', fontWeight: 700 }}>contáctanos</a>.
                  </p>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
        
        {/* Interactive Avatar Cropper Modal */}
        {rawImageForCrop && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 99999, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
            <div className="glass" style={{ background: '#ffffff', color: '#1e293b', padding: '2rem', borderRadius: '2rem', width: '100%', maxWidth: '380px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid rgba(0,0,0,0.08)' }}>
              
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ fontSize: '1.5rem', fontWeight: 900, margin: 0, color: 'var(--tatami-black)' }}>Ajustar Foto</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--panel-muted)', marginTop: '0.4rem' }}>Arrastra para encuadrar y usa el zoom</p>
              </div>

              {/* Circular Cropping Frame */}
              <div 
                onMouseDown={(e) => handleDragStart(e.clientX, e.clientY)}
                onMouseMove={(e) => handleDragMove(e.clientX, e.clientY)}
                onMouseUp={handleDragEnd}
                onMouseLeave={handleDragEnd}
                onTouchStart={(e) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchMove={(e) => handleDragMove(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchEnd={handleDragEnd}
                style={{ 
                  width: '250px', 
                  height: '250px', 
                  borderRadius: '50%', 
                  overflow: 'hidden', 
                  position: 'relative', 
                  background: '#f1f5f9', 
                  border: '3px solid var(--logo-green)',
                  boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.15), 0 10px 25px rgba(0,0,0,0.1)',
                  cursor: 'move',
                  touchAction: 'none'
                }}
              >
                {cropImageObj && (() => {
                  const C = 250;
                  const s0 = C / Math.min(cropImageObj.width, cropImageObj.height);
                  const W = cropImageObj.width * s0 * cropZoom;
                  const H = cropImageObj.height * s0 * cropZoom;
                  const left = (C - W) / 2 + cropOffset.x;
                  const top = (C - H) / 2 + cropOffset.y;

                  return (
                    <img 
                      src={rawImageForCrop} 
                      style={{ 
                        position: 'absolute',
                        width: `${W}px`,
                        height: `${H}px`,
                        left: `${left}px`,
                        top: `${top}px`,
                        maxWidth: 'none',
                        maxHeight: 'none',
                        userSelect: 'none',
                        pointerEvents: 'none'
                      }} 
                    />
                  );
                })()}
                
                {/* Outer shadow overlay to emphasize the circle crop */}
                <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: 'inset 0 0 15px rgba(0,0,0,0.2)', pointerEvents: 'none' }} />
              </div>

              {/* Slider zoom */}
              <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '0 0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--panel-muted)' }}>A-</span>
                <input 
                  type="range" 
                  min="1" 
                  max="3" 
                  step="0.01" 
                  value={cropZoom} 
                  onChange={(e) => handleZoomChange(parseFloat(e.target.value))} 
                  style={{ flex: 1, accentColor: 'var(--logo-green)', cursor: 'pointer', height: '6px', borderRadius: '3px', background: '#e2e8f0' }} 
                />
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--panel-muted)' }}>A+</span>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '1rem', width: '100%' }}>
                <button 
                  onClick={() => setRawImageForCrop(null)} 
                  disabled={isCroppingSave}
                  style={{ flex: 1, background: '#f1f5f9', border: 'none', borderRadius: '1rem', padding: '0.8rem', color: '#64748b', fontSize: '0.85rem', fontWeight: 800, cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSaveCrop} 
                  disabled={isCroppingSave}
                  style={{ flex: 1, background: 'var(--logo-green)', border: 'none', borderRadius: '1rem', padding: '0.8rem', color: '#fff', fontSize: '0.85rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', boxShadow: '0 10px 20px rgba(5,168,106,0.2)' }}
                >
                  {isCroppingSave ? 'Guardando...' : 'Guardar'}
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ── Photo Lightbox Modal (Admin) ── */}
        {photoLightboxStudent && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPhotoLightboxStudent(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 99998, background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(20px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem', padding: '2rem' }}
          >
            {/* Close button */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setPhotoLightboxStudent(null)}
              style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', backdropFilter: 'blur(10px)' }}
            >
              <X size={20} />
            </motion.button>

            {/* Student name tag */}
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              style={{ color: '#fff', fontWeight: 900, fontSize: isMobile ? '1.2rem' : '1.5rem', letterSpacing: '-0.03em', textAlign: 'center', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}
              onClick={e => e.stopPropagation()}
            >
              {photoLightboxStudent.name}
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.2em', textTransform: 'uppercase', marginTop: '0.3rem' }}>Foto de Perfil</div>
            </motion.div>

            {/* Photo */}
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              onClick={e => e.stopPropagation()}
              style={{ borderRadius: '24px', overflow: 'hidden', width: isMobile ? '240px' : '300px', height: isMobile ? '240px' : '300px', border: '3px solid var(--logo-green, #006970)', boxShadow: '0 30px 80px rgba(0,0,0,0.45)', flexShrink: 0, background: '#fff' }}
            >
              <img
                src={studentPhoto(photoLightboxStudent)}
                onError={avatarOnError}
                alt={photoLightboxStudent.name}
                style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'center', display: 'block', background: '#fff' }}
              />
            </motion.div>

            {/* Change photo button (admin only) */}
            {(role === 'superadmin' || role === 'admin') && (
              <motion.button
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={e => { e.stopPropagation(); setPhotoLightboxStudent(null); handleAdminUploadAvatar(photoLightboxStudent); }}
                style={{ background: 'var(--logo-green)', border: 'none', borderRadius: '1rem', padding: '0.9rem 2rem', color: '#fff', fontWeight: 900, fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 10px 30px rgba(5,168,106,0.35)' }}
              >
                <Camera size={16} /> Cambiar Foto de Perfil
              </motion.button>
            )}
          </motion.div>
        )}
        
      </AnimatePresence>
    </motion.div>
  );
};

export default App;

// --- SUBSYSTEM: Waiver / Terms Modal ---
const AcceptTermsModal: React.FC<{ student: Student, academyName?: string, onAccept: () => void }> = ({ student, academyName, onAccept }) => {
  const brandTitle = academyName || BRAND.academy;
  const [accepted, setAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const termsRef = useRef<HTMLDivElement>(null);

  // Comprobar si no necesita scroll inicial (textos cortos)
  useEffect(() => {
    if (termsRef.current) {
      if (termsRef.current.scrollHeight <= termsRef.current.clientHeight + 10) {
        setHasScrolledToBottom(true);
      }
    }
  }, []);

  const handleScroll = () => {
    if (termsRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = termsRef.current;
      // 10px de margen de error al scrollear
      if (scrollTop + clientHeight >= scrollHeight - 10) {
        setHasScrolledToBottom(true);
      }
    }
  };

  const handleConfirm = async () => {
    if (!accepted || !hasScrolledToBottom) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/students/${student.id}/accept-terms`, { method: 'POST' });
      if (res.ok) {
        onAccept();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(15px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ width: '100%', maxWidth: '550px', background: '#fff', borderRadius: '2.5rem', overflow: 'hidden', boxShadow: '0 50px 100px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
        <div style={{ padding: '1.5rem 1.5rem 1rem', textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: '#111', letterSpacing: '-0.5px', marginBottom: '0.5rem' }}>Aviso Importante</h2>
          <p style={{ color: '#64748b', fontSize: '0.85rem', lineHeight: 1.4, margin: 0 }}>Hola <strong>{student.name}</strong>, para ingresar al portal es necesario que leas y aceptes la liberación de responsabilidad.</p>
        </div>
        
        <div 
          ref={termsRef}
          onScroll={handleScroll}
          style={{ flex: 1, overflowY: 'auto', padding: '0 1.5rem', margin: '0' }}
        >
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '1.2rem', padding: '1rem', fontSize: '0.75rem', color: '#334155', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
            <h4 style={{ textAlign: 'center', margin: '0 0 1rem 0', fontWeight: 900 }}>LIBERACIÓN DE RESPONSABILIDAD</h4>
            {`${brandTitle.toUpperCase()}
            Documento de responsabilidad.

            A través de este documento acepto y libero de toda responsabilidad a ${brandTitle}, a sus representantes, asociados, recinto que albergue actividades y/o sponsors, y a cualquier evento, de responsabilidad ante accidentes que generen lesiones y/o enfermedades, como resultado de mi participación como deportista o espectador en los entrenamientos, competencias y actividades propias de la organización.
            Por lo cual libero totalmente a ${brandTitle} de ser declarado responsable por lesiones que sucedan durante la práctica de la actividad deportiva o como espectador.

            Declaro que:
            1. He leído y acepto las condiciones de participación de ${brandTitle}, su reglamento y circular de financiamiento.
            2. Entiendo que la participación incluye riesgo de lesiones físicas.
            3. Estoy en conocimiento de alguna condición médica previamente informada en la ficha que limite la participación de las actividades de ${brandTitle}.
            4. Poseo cobertura médica para estas actividades.
            5. Entiendo como apoderado, tutor o participante que, en caso de accidente o lesión, ${brandTitle} y sus representantes proveerán los primeros auxilios básicos, derivando al centro asistencial señalado en la ficha e informando al tutor o familiar.
            6. Acepto que ${brandTitle} haga uso de fotografías, video o cualquier otra forma de difusión, para efectos de promoción.
            7. A través de mi firma en este documento acepto toda responsabilidad de mis acciones en relación con mi participación en ${brandTitle}.
            8. Acepto la responsabilidad por mis posesiones y equipo deportivo durante los entrenamientos.
            9. A través de este documento libero de toda responsabilidad a ${brandTitle} y a sus representantes, voluntarios, sponsors, directores, miembros, empleados, agentes y administradores de toda compensación o prosecución relacionada a las actividades de la academia de las cuales pueda resultar lesionado y/o accidentado.
            10. Libero de toda responsabilidad, posible persecución y responsabilidad económica o demandas de compensación a los organizadores por pérdida de posesiones personales o equipamiento deportivo.
            11. Acepto subir y permitir el uso de una fotografía de mi rostro (foto de perfil) con el fin exclusivo de permitir mi correcta identificación por parte del personal administrativo y los profesores en los registros internos.`}
          </div>
        </div>

        <div style={{ padding: '1rem 1.5rem 1.5rem' }}>
          <label style={{ display: 'flex', gap: '0.8rem', alignItems: 'flex-start', cursor: hasScrolledToBottom ? 'pointer' : 'not-allowed', marginBottom: '1rem', opacity: hasScrolledToBottom ? 1 : 0.5 }}>
            <input type="checkbox" disabled={!hasScrolledToBottom} checked={accepted} onChange={e => setAccepted(e.target.checked)} style={{ width: '18px', height: '18px', marginTop: '2px', accentColor: 'var(--logo-green)' }} />
            <span style={{ fontSize: '0.8rem', color: '#111', fontWeight: 600 }}>He leído y entiendo a cabalidad este documento y sus términos de responsabilidad.</span>
          </label>
          <button onClick={handleConfirm} disabled={!accepted || !hasScrolledToBottom || isSubmitting} style={{ width: '100%', padding: '1rem', borderRadius: '1rem', border: 'none', background: (accepted && hasScrolledToBottom) ? 'var(--logo-green)' : '#cbd5e1', color: '#fff', fontWeight: 900, fontSize: '0.9rem', cursor: (accepted && hasScrolledToBottom) ? 'pointer' : 'not-allowed', transition: 'all 0.3s' }}>
            {isSubmitting ? 'Guardando...' : 'ACEPTAR Y ENTRAR AL PORTAL'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

