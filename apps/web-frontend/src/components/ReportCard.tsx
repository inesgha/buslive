'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, ThumbsDown, ThumbsUp, X } from 'lucide-react';

import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatRelative, REPORT_LABELS } from '@/lib/format';
import type { Report } from '@/lib/types';

export default function ReportCard({
  report,
  lineName,
  onUpdated,
}: {
  report: Report;
  lineName?: string;
  onUpdated?: (report: Report) => void;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meta = REPORT_LABELS[report.type] ?? { label: report.type, emoji: '⚠️', description: '' };

  const vote = async (value: 'CONFIRM' | 'DENY') => {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      onUpdated?.(await api.vote(report.id, value));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Vote impossible');
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sand text-xl">
            {meta.emoji}
          </span>
          <div>
            <h4 className="font-bold text-ink">{meta.label}</h4>
            <p className="text-xs text-ink-soft">
              {lineName ? (
                <Link
                  href={`/lines/${report.lineId}`}
                  className="font-semibold text-ocean hover:underline"
                >
                  Ligne {lineName}
                </Link>
              ) : null}
              {report.delayMinutes ? ` · Retard ~${report.delayMinutes} min` : ''}
              {report.reporterDistanceMeters !== null
                ? ` · à ${report.reporterDistanceMeters} m de l’arrêt`
                : ''}
            </p>
          </div>
        </div>
        <time className="shrink-0 text-xs text-ink-soft">{formatRelative(report.createdAt)}</time>
      </div>

      {meta.description ? <p className="mt-2 text-sm text-ink-soft">{meta.description}</p> : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink/5 pt-3">
        <div className="flex items-center gap-3 text-xs font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <Check size={14} /> {report.confirmCount}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700">
            <X size={14} /> {report.denyCount}
          </span>
          <span className="text-[11px] font-medium text-ink-soft">
            confiance {report.confirmWeight.toFixed(1)}
          </span>
        </div>

        {user ? (
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={busy || report.myVote === 'CONFIRM'}
              onClick={() => void vote('CONFIRM')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                report.myVote === 'CONFIRM'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-ink/5 text-ink-soft hover:bg-emerald-50 hover:text-emerald-800'
              }`}
            >
              <ThumbsUp size={13} /> Confirmer
            </button>
            <button
              type="button"
              disabled={busy || report.myVote === 'DENY'}
              onClick={() => void vote('DENY')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                report.myVote === 'DENY'
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-ink/5 text-ink-soft hover:bg-rose-50 hover:text-rose-800'
              }`}
            >
              <ThumbsDown size={13} /> Non
            </button>
          </div>
        ) : (
          <Link
            href="/login?next=/reports"
            className="text-xs font-semibold text-ocean hover:underline"
          >
            Connectez-vous pour voter
          </Link>
        )}
      </div>
      {error ? <p className="mt-2 text-xs text-rose-700">{error}</p> : null}
    </article>
  );
}
