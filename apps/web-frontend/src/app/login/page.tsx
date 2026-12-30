'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn } from 'lucide-react';

import Notice from '@/components/Notice';
import { useAuth } from '@/lib/auth-context';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      const next = searchParams.get('next');
      router.push(next && next.startsWith('/') ? next : '/share');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card p-7">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ocean/10 text-ocean">
          <LogIn size={24} />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold text-ink">Connexion</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Connectez-vous pour partager votre position et signaler les bus.
        </p>

        <form onSubmit={(e) => void submit(e)} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-ink">
            Adresse e-mail
            <input
              className="input mt-1.5"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.tn"
            />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Mot de passe
            <input
              className="input mt-1.5"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error ? <Notice tone="warning">{error}</Notice> : null}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-sand p-3 text-xs text-ink-soft">
          <strong className="text-ink">Comptes de démonstration :</strong>
          <br />
          <code>demo@buslive.app</code> ou <code>user@buslive.app</code> · mot de passe{' '}
          <code>Demo1234</code>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-ink-soft">Chargement…</div>}>
      <LoginForm />
    </Suspense>
  );
}
