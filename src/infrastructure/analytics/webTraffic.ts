/**
 * MIRATEA — Analítica de tráfico web (solo páginas públicas)
 *
 * Mide quién llega a la web, desde dónde (referrer y UTM), con qué dispositivo y qué páginas
 * públicas visita, usando PostHog EU en modo sin cookies (`cookieless_mode: 'always'`):
 * no se guardan cookies ni localStorage y la identidad es un hash diario calculado en servidor.
 *
 * Límite de privacidad (Zero-PII / menores):
 * - Solo se envía en rutas públicas (landing, registro, login, ayuda, páginas legales).
 * - `before_send` descarta cualquier evento fuera de esas rutas, aunque el SDK siga cargado.
 * - De las URLs solo se conservan los parámetros `utm_*` (nunca códigos de invitación, tokens o emails).
 * - Sin autocaptura de clics, sin grabación de sesión, sin encuestas ni flags.
 *
 * Requisitos para que funcione en producción:
 * - Token de proyecto: `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` en el build o, si no está, el token público
 *   `DEFAULT_PUBLIC_PROJECT_TOKEN`, que solo se usa en el dominio de producción (miratea.es).
 *   Es un token de envío público (va en el navegador), no un secreto.
 * - Activar "Cookieless server hash mode" en los ajustes del proyecto PostHog.
 */

import type { PostHog } from 'posthog-js';

export const PUBLIC_TRAFFIC_PATHS = [
  '/landing',
  '/login',
  '/signup',
  '/join',
  '/ayuda',
  '/privacy',
  '/terms',
  '/cookies',
] as const;

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Normaliza una ruta: quita basePath, `.html` de la exportación estática y la barra final. */
export function normalizePath(pathname: string): string {
  let p = pathname || '/';
  if (BASE_PATH && p.startsWith(BASE_PATH)) p = p.slice(BASE_PATH.length) || '/';
  p = p.replace(/\.html$/, '').replace(/\/index$/, '');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p || '/';
}

/** true si la ruta es pública y puede medirse. Nunca incluye /home, /dashboard, /rewards, etc. */
export function isPublicTrafficPath(pathname: string): boolean {
  const p = normalizePath(pathname);
  return PUBLIC_TRAFFIC_PATHS.some((pub) => p === pub || p.startsWith(`${pub}/`));
}

/** Conserva solo los parámetros utm_* de una URL (ni códigos de invitación, ni tokens, ni emails). */
export function keepOnlyUtmParams(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const kept = new URLSearchParams();
    url.searchParams.forEach((value, key) => {
      if (key.toLowerCase().startsWith('utm_')) kept.set(key, value);
    });
    const qs = kept.toString();
    return `${url.origin}${url.pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return rawUrl.split('?')[0] ?? rawUrl;
  }
}

/** Token público del proyecto PostHog EU de MIRATEA (solo para miratea.es). */
export const DEFAULT_PUBLIC_PROJECT_TOKEN = 'phc_oVj2VeTxrAssw4mX8EPwYTBzZ8QoKhNNJZLFgQRNFc3N';
const PRODUCTION_HOSTS = ['miratea.es', 'www.miratea.es'];

/** Token a usar: el del build si existe; si no, el público, pero solo en el dominio de producción. */
export function resolveProjectToken(hostname?: string): string | null {
  const fromBuild = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  if (fromBuild) return fromBuild;
  const host = hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
  return PRODUCTION_HOSTS.includes(host) ? DEFAULT_PUBLIC_PROJECT_TOKEN : null;
}

export function isWebTrafficConfigured(): boolean {
  return !!resolveProjectToken();
}

let client: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;

async function getClient(): Promise<PostHog | null> {
  if (client) return client;
  if (loading) return loading;
  if (typeof window === 'undefined') return null;
  const token = resolveProjectToken();
  if (!token) return null;

  loading = import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(token, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com',
        cookieless_mode: 'always',
        person_profiles: 'never',
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: true,
        disable_session_recording: true,
        disable_surveys: true,
        disable_web_experiments: true,
        disable_external_dependency_loading: true,
        advanced_disable_flags: true,
        respect_dnt: true,
        // Solo para pruebas locales (navegadores automatizados): nunca activar en producción.
        debug: process.env.NEXT_PUBLIC_POSTHOG_DEBUG === 'true',
        opt_out_useragent_filter: process.env.NEXT_PUBLIC_POSTHOG_DEBUG === 'true',
        before_send: (event) => {
          if (!event) return null;
          // Barrera final: nada fuera de las páginas públicas sale del navegador.
          if (!isPublicTrafficPath(window.location.pathname)) return null;
          const props = event.properties ?? {};
          for (const key of ['$current_url', '$referrer', '$initial_current_url', '$prev_pageview_pathname']) {
            const value = props[key];
            if (typeof value === 'string' && value.startsWith('http')) props[key] = keepOnlyUtmParams(value);
          }
          return event;
        },
      });
      client = posthog;
      return posthog;
    })
    .catch(() => null);

  return loading;
}

/** Registra una visita a una página pública. Silencioso si no está configurado o si la ruta es privada. */
export async function trackPublicPageview(pathname: string): Promise<void> {
  if (!isWebTrafficConfigured() || !isPublicTrafficPath(pathname)) return;
  try {
    const ph = await getClient();
    ph?.capture('$pageview');
  } catch {
    // Fail-safe: la analítica nunca rompe la experiencia.
  }
}
