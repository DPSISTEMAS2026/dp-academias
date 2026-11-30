import { fetchPublicJson } from './publicCache';

export type AcademySiteMode = 'coming_soon' | 'landing' | 'custom';

export type PublicAcademy = {
  marketing?: boolean;
  id?: number;
  slug?: string;
  name?: string;
  logoUrl?: string;
  color?: string;
  customDomain?: string;
  siteMode?: AcademySiteMode;
  tagline?: string;
  contactEmail?: string;
  mpPassFee?: boolean;
};

const MOBILE_ACADEMY_KEY = 'dp_mobile_academy';

export function readSavedMobileAcademy(): PublicAcademy | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(MOBILE_ACADEMY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.slug ? parsed : null;
  } catch {
    return null;
  }
}

export function saveMobileAcademy(academy: PublicAcademy | null) {
  if (typeof window === 'undefined') return;
  try {
    if (academy && academy.slug) {
      localStorage.setItem(MOBILE_ACADEMY_KEY, JSON.stringify(academy));
    } else {
      localStorage.removeItem(MOBILE_ACADEMY_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function savedMobileAcademySlug(): string {
  return readSavedMobileAcademy()?.slug || '';
}

export async function fetchPublicAcademy(apiUrl: string, useMobileSaved = false): Promise<PublicAcademy> {
  const mobileSlug = useMobileSaved ? savedMobileAcademySlug() : '';
  const url = mobileSlug
    ? `${apiUrl}/api/public/academy?slug=${encodeURIComponent(mobileSlug)}`
    : `${apiUrl}/api/public/academy`;
  const data = await fetchPublicJson<PublicAcademy>(url, 'academy');
  if (mobileSlug && data && !data.marketing && data.slug) {
    saveMobileAcademy(data);
  }
  return data && typeof data === 'object' ? data : { marketing: true };
}

export function isTenantAcademy(a?: PublicAcademy | null): a is PublicAcademy & { id: number; slug: string; name: string } {
  return Boolean(a && !a.marketing && a.id && a.slug && a.name);
}
