import { lazy, type ComponentType } from 'react';
import type { PublicAcademy } from '../tenant';

export type AcademySiteProps = {
  academy: PublicAcademy;
  apiUrl: string;
  onLogin: () => void;
};

const NorthsideLazy = lazy(() => import('./northsidefightclub/NorthsideSite'));
const RanasLazy = lazy(() => import('./ranasjiujitsu/RanasSite'));
const NavarreteLazy = lazy(() => import('./boxingclubnavarrete/NavarreteSite'));
const KodomoLazy = lazy(() => import('./kodomosensei/KodomoSite'));
const LaSerenaLazy = lazy(() => import('./escueladeboxeolaserena/LaSerenaSite'));

/**
 * Registro de sitios web personalizados por academia.
 * Cada cliente descarga solo su propio sitio mediante React.lazy().
 */
const ACADEMY_SITES: Record<string, ComponentType<AcademySiteProps>> = {
  northsidefightclub: NorthsideLazy,
  northsidefighclub: NorthsideLazy,
  ranasjiujitsu: RanasLazy,
  ranas: RanasLazy,
  boxingclubnavarrete: NavarreteLazy,
  navarrete: NavarreteLazy,
  kodomosensei: KodomoLazy,
  kodomo: KodomoLazy,
  escueladeboxeolaserena: LaSerenaLazy,
  laserena: LaSerenaLazy,
  boxeolaserena: LaSerenaLazy,
};

export function getCustomAcademySite(slug?: string | null): ComponentType<AcademySiteProps> | null {
  if (!slug) return null;
  return ACADEMY_SITES[String(slug).toLowerCase()] || null;
}
