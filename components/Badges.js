import { LIVE_STATUS, SALES_STATUS } from '@/lib/constants';

export function StatusBadge({ status = 'libur', size = 'md' }) {
  const s = SALES_STATUS[status] || SALES_STATUS.libur;
  const pad = size === 'lg' ? 'px-4 py-2 text-sm' : 'px-3 py-1 text-xs';
  return (
    <span className={`inline-flex items-center gap-2 rounded-full font-semibold ring-1 ${s.badge} ${pad}`}>
      <span className="relative flex h-2.5 w-2.5">
        {status === 'berjualan' && <span className={`live-ping absolute inline-flex h-full w-full rounded-full ${s.dot} opacity-75`} />}
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${s.dot}`} />
      </span>
      {s.label}
    </span>
  );
}

export function LiveBadge({ live = 'none', className = '' }) {
  const l = LIVE_STATUS[live] || LIVE_STATUS.none;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide ${l.badge} ${className}`}>
      <span className="relative flex h-2 w-2">
        {live === 'live' && <span className={`live-ping absolute inline-flex h-full w-full rounded-full ${l.dot} opacity-80`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${l.dot}`} />
      </span>
      {l.label}
    </span>
  );
}
