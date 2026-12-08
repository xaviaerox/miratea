import { describe, it, expect } from 'vitest';
import {
  isPublicTrafficPath,
  keepOnlyUtmParams,
  normalizePath,
} from '@/infrastructure/analytics/webTraffic';

describe('Web traffic — límite de privacidad', () => {
  it('mide solo páginas públicas', () => {
    for (const p of ['/landing', '/landing/', '/landing.html', '/signup', '/login', '/ayuda', '/privacy', '/terms', '/cookies', '/join']) {
      expect(isPublicTrafficPath(p)).toBe(true);
    }
  });

  it('nunca mide la app de niños ni de padres', () => {
    for (const p of ['/', '/home', '/home.html', '/dashboard', '/dashboard/child', '/rewards', '/routines', '/goals', '/checkin', '/onboarding/companion', '/brandbook', '/landingx']) {
      expect(isPublicTrafficPath(p)).toBe(false);
    }
  });

  it('normaliza rutas de la exportación estática', () => {
    expect(normalizePath('/ayuda.html')).toBe('/ayuda');
    expect(normalizePath('/signup/')).toBe('/signup');
    expect(normalizePath('')).toBe('/');
  });

  it('conserva solo los parámetros utm_* de las URLs', () => {
    expect(
      keepOnlyUtmParams('https://miratea.es/join?code=ABC123&utm_source=instagram&email=a@b.com&utm_medium=bio')
    ).toBe('https://miratea.es/join?utm_source=instagram&utm_medium=bio');
    expect(keepOnlyUtmParams('https://miratea.es/landing?token=x')).toBe('https://miratea.es/landing');
  });
});

describe('webTraffic — token de proyecto', () => {
  it('usa el token público solo en el dominio de producción', async () => {
    const { resolveProjectToken, DEFAULT_PUBLIC_PROJECT_TOKEN } = await import('@/infrastructure/analytics/webTraffic');
    const original = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
    delete process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
    try {
      expect(resolveProjectToken('miratea.es')).toBe(DEFAULT_PUBLIC_PROJECT_TOKEN);
      expect(resolveProjectToken('www.miratea.es')).toBe(DEFAULT_PUBLIC_PROJECT_TOKEN);
      expect(resolveProjectToken('localhost')).toBeNull();
      expect(resolveProjectToken('miratea.es.evil.com')).toBeNull();
    } finally {
      if (original !== undefined) process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN = original;
    }
  });
});
