import { AlertTriangle, Info, RefreshCw, WifiOff } from 'lucide-react';

export type NoticeTone = 'info' | 'warning' | 'offline' | 'error';

const STYLES: Record<NoticeTone, string> = {
  info: 'border-ocean/20 bg-ocean/8 text-ocean-dark',
  warning: 'border-amber-300 bg-amber-50 text-amber-900',
  offline: 'border-slate-300 bg-slate-100 text-slate-700',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
};

export default function Notice({
  tone = 'info',
  title,
  children,
  onRetry,
  retrying = false,
}: {
  tone?: NoticeTone;
  title?: string;
  children?: React.ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const Icon =
    tone === 'warning' || tone === 'error' ? AlertTriangle : tone === 'offline' ? WifiOff : Info;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${STYLES[tone]}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div className="flex-1 leading-relaxed">
        {title ? <p className="font-bold">{title}</p> : null}
        {children}
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-current/25 bg-white/70 px-2.5 py-1.5 text-xs font-bold hover:bg-white disabled:opacity-60"
        >
          <RefreshCw size={13} className={retrying ? 'animate-spin' : ''} />
          {retrying ? 'Chargement…' : 'Réessayer'}
        </button>
      ) : null}
    </div>
  );
}
