'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bus, LogIn, LogOut, MapPin, Radio, ShieldAlert, User } from 'lucide-react';

import { useAuth } from '@/lib/auth-context';

const NAV = [
  { href: '/', label: 'Accueil' },
  { href: '/share', label: 'Partager', icon: Radio },
  { href: '/reports', label: 'Signalements', icon: ShieldAlert },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, loading } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-[500] border-b border-ink/10 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-extrabold tracking-tight">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-ocean text-lg text-white shadow-sm">
              <Bus size={20} />
            </span>
            <span className="text-xl text-ink">
              Bus<span className="text-ocean">Live</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-ocean/10 text-ocean'
                      : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
                  }`}
                >
                  {Icon ? <Icon size={16} /> : null}
                  <span className="hidden sm:inline">{label}</span>
                </Link>
              );
            })}

            <span className="mx-1 h-6 w-px bg-ink/10" />

            {loading ? (
              <span className="h-8 w-20 animate-pulse rounded-xl bg-ink/10" />
            ) : user ? (
              <div className="flex items-center gap-2">
                <span
                  title={`${user.displayName} (${user.email})`}
                  className="hidden items-center gap-1.5 rounded-xl bg-sand px-3 py-2 text-sm font-semibold text-ink md:flex"
                >
                  <User size={15} />
                  {user.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Se déconnecter"
                  className="grid h-9 w-9 place-items-center rounded-xl text-ink-soft hover:bg-ink/5 hover:text-ink"
                >
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white hover:bg-ink-soft"
              >
                <LogIn size={16} />
                <span className="hidden sm:inline">Connexion</span>
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-ink/10 bg-white/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="flex items-center gap-1.5 font-semibold">
            <MapPin size={14} className="text-ocean" />
            BusLive · Mahdia &amp; Ksour Essef — « Savoir où est son bus, grâce aux passagers »
          </span>
          <span>Réseau de démonstration · lignes et horaires fictifs</span>
        </div>
      </footer>
    </div>
  );
}
