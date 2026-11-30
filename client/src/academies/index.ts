import { lazy, type ComponentType } from 'react';
import type { PublicAcademy } from '../tenant';

export type AcademySiteProps = {
  academy: PublicAcademy;
  apiUrl: string;
  onLogin: () => void;
};

/**
 * Registro de sitios web personalizados por academia.
 * Al trabajar en una academia nueva:
 *   1. Crea su carpeta aparte en client/src/academies/<slug>/
 *   2. Regístrala aquí con React.lazy() para que cada cliente descargue solo su sitio.
 */
const ACADEMY_SITES: Record<string, ComponentType<AcademySiteProps>> = {
  // ejemplo: pepes: lazy(() => import('./pepes/PepesSite')),
};

// Asegura que lazy quede disponible para nuevas academias sin warnings de unused import
void lazy;

export function getCustomAcademySite(slug?: string | null): ComponentType<AcademySiteProps> | null {
  if (!slug) return null;
  return ACADEMY_SITES[String(slug).toLowerCase()] || null;
}
