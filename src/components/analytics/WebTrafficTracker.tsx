'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { trackPublicPageview } from '@/infrastructure/analytics/webTraffic';

/**
 * Registra visitas solo en páginas públicas (landing, registro, login, ayuda, legales).
 * Dentro de la app (niños y padres) no hace nada.
 */
export function WebTrafficTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) void trackPublicPageview(pathname);
  }, [pathname]);

  return null;
}
