'use client';

import { type ReactNode, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthProvider';
import { cn } from '@/lib/utils';
import { HelpCircle } from 'lucide-react';

const NAV = [
  { href: '/dashboard',          label: 'Inicio',      icon: '⌂' },
  { href: '/dashboard/routines', label: 'Rutinas',     icon: '◎' },
  { href: '/dashboard/goals',    label: 'Objetivos',   icon: '◈' },
  { href: '/dashboard/challenges', label: 'Retos',     icon: '❖' },
  { href: '/dashboard/rewards',  label: 'Premios',     icon: '☆' },
  { href: '/dashboard/family',   label: 'Familia',     icon: '♡' },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, loading, signOut } = useAuth();
  const profile = session?.profile ?? null;

  useEffect(() => {
    if (!loading && !session) {
      router.replace('/login');
    }
  }, [session, loading, router]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-stone-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-stone-200 border-t-bloom-400 rounded-full animate-spin" />
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="min-h-dvh bg-stone-50 flex flex-col">
      {/* Top bar */}
      <header className="bg-white border-b border-stone-100 px-5 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <span className="font-display text-xl text-stone-800">miratea</span>
          <span className="text-stone-300">·</span>
          <span className="text-sm text-stone-500">{profile?.display_name}</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/ayuda"
            className="flex items-center gap-1.5 text-xs text-stone-600 hover:text-teal-800 bg-stone-50 hover:bg-stone-100 px-2.5 py-1.5 rounded-xl border border-stone-200/80 transition-all shadow-soft"
            title="Guía de MIRATEA de la A a la Z"
            aria-label="Guía de ayuda"
          >
            <HelpCircle className="w-3.5 h-3.5 text-teal-600" />
            <span className="hidden sm:inline font-medium">Guía de Ayuda</span>
          </Link>
          <button
            onClick={async () => {
              await signOut();
              router.replace('/login');
            }}
            className="text-xs text-stone-400 hover:text-stone-600 transition-colors"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6">
        {children}
      </main>

      {/* Bottom nav */}
      <nav
        className="bg-white border-t border-stone-100 px-2 sm:px-4 py-2 sticky bottom-0"
        aria-label="Navegación principal"
      >
        <div className="flex justify-around max-w-md mx-auto">
          {NAV.map(item => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-1.5 sm:px-3 py-2 rounded-2xl transition-all min-w-0',
                  active
                    ? 'text-bloom-600 bg-bloom-50'
                    : 'text-stone-400 hover:text-stone-600'
                )}
                aria-current={active ? 'page' : undefined}
              >
                <span className="text-lg" aria-hidden="true">{item.icon}</span>
                <span className="text-[11px] sm:text-xs font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
