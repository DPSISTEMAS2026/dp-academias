/** Identidad alineada a dpsistemas.cl */

export function asset(path: string) {
  const base = import.meta.env.BASE_URL || '/';
  const clean = path.replace(/^\//, '');
  return `${base}${clean}`;
}

export function appPath(path: string) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

export const BRAND = {
  company: 'DP Sistemas y Automatizaciones',
  legalName: 'DP Sistemas y Automatizaciones SpA',
  companyShort: 'DP Sistemas',
  rut: '78.341.404-K',
  country: 'Chile',
  jurisdiction: 'República de Chile',
  legalUpdated: '25 de agosto de 2026',
  academy: 'Academia Demo',
  shortName: 'DP',
  product: 'Plataforma de gestión a medida para academias',
  url: 'https://dpsistemas.cl',
  site: 'https://academias.dpsistemas.cl',
  email: 'contacto@dpsistemas.cl',
  whatsapp: '56974342276',
  whatsappMessage: 'quisiera acceder al demo de academias',
  instagram: 'https://dpsistemas.cl',
  logo: asset('logo-dp.png'),
  logoLight: asset('logo-dp-on-white.png') + '?v=clear',
  logoMark: asset('logo-dp-icon.png'),
  mascot: asset('mascota-dp.png'),
  mascotGuide: asset('mascota-dp-guia.png'),
  mascotAvatar: asset('mascota-dp-avatar.png'),
  icon: asset('icon-512.png'),
  mpLogo: asset('mercadopago.svg'),
  mpLogoWhite: asset('mercadopago-white.svg'),
  mpLogoMark: asset('mercadopago-mark.svg'),
  mpNavy: '#0a0080',
  color: '#006970',
  teal: '#006970',
  ink: '#050811',
  demoAdmin: { email: 'contacto@dpsistemas.cl', password: 'admin26' },
  demoStudent: { email: 'contacto@dpsistemas.cl', password: 'alumno26' },
} as const;

export function whatsappHref(message: string = BRAND.whatsappMessage) {
  return `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(message)}`;
}

export function normalizeChileWhatsappPhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('56') && digits.length >= 11) return digits;
  if (digits.startsWith('09') && digits.length === 10) return `56${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith('9')) return `56${digits}`;
  if (digits.length === 8) return `569${digits}`;
  return digits;
}

export function studentWhatsappHref(
  student: { name?: string | null; phone?: string | null; tutorPhone?: string | null },
  customMessage?: string
): string | null {
  const phone = normalizeChileWhatsappPhone(student.phone) || normalizeChileWhatsappPhone(student.tutorPhone);
  if (!phone) return null;
  const firstName = String(student.name || '').trim().split(/\s+/)[0] || '';
  const text = customMessage ?? (firstName ? `Hola ${firstName}, ` : 'Hola, ');
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function avatarSrc(avatar?: string | null, apiUrl = '') {
  if (!avatar || avatar === BRAND.mascot || avatar.endsWith('mascota-dp.png') || avatar.includes('mascota-dp')) return BRAND.logoMark;
  if (avatar.startsWith('http') || avatar.startsWith('data:') || avatar.includes('/logo') || avatar.startsWith('/academies/')) return avatar;
  return apiUrl ? `${apiUrl}${avatar}` : avatar;
}

export function academyLogoSrc(academy?: { logoUrl?: string | null; slug?: string | null } | null, apiUrl = '') {
  const url = academy?.logoUrl;
  if (!url || url.endsWith('mascota-dp.png')) {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname.toLowerCase().replace(/^www\./, '');
      if (host && host !== 'academias.dpsistemas.cl' && host !== 'localhost' && host !== '127.0.0.1') {
        if (host.includes('northsidefightclub')) return '/academies/northsidefightclub/logo.png';
        if (host.includes('ranasjiujitsu')) return '/academies/ranasjiujitsu/logo.jpeg';
        if (host.includes('navarrete')) return '/academies/boxingclubnavarrete/Logos/Navarrete-Perfil.png';
        if (host.includes('allianceprovidencia')) return '/academies/allianceprovidencia/logo-badge.png';
        if (host.includes('laserena')) return '/academies/escueladeboxeolaserena/logo.png';
        return '';
      }
    }
    return BRAND.logoMark;
  }
  if (academy?.slug === 'dpdemo' && url.includes('logo-escorial')) return BRAND.logoMark;
  if (url === '/academies/northsidefightclub/logo.jpg') return '/academies/northsidefightclub/logo.png';
  if (url.startsWith('http')) return url;
  return avatarSrc(url, apiUrl);
}
