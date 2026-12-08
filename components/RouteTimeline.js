import { hasCoords, mapsLinkForStop } from '@/lib/geo';
import { ClockIcon, ExternalIcon } from '@/components/icons';

export default function RouteTimeline({ stops = [], currentStopId = null, nearestStopId = null, active = true }) {
  if (!stops.length) {
    return <p className="rounded-2xl bg-cream-200/60 p-5 text-sm text-ink/60">Rute penjualan belum diatur oleh penjual.</p>;
  }

  const currentIndex = stops.findIndex((s) => s.id === currentStopId);

  return (
    <ol className="relative">
      {stops.map((s, i) => {
        const isCurrent = active && s.id === currentStopId;
        const isNearest = active && !isCurrent && s.id === nearestStopId;
        const passed = active && currentIndex >= 0 && i < currentIndex;
        const last = i === stops.length - 1;
        return (
          <li key={s.id} className="relative flex gap-4 pb-5 last:pb-0">
            {!last && (
              <span
                className={`absolute left-[17px] top-9 h-[calc(100%-28px)] w-0.5 ${passed ? 'bg-brand-400' : 'bg-cream-300'}`}
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ring-4 ring-white transition ${
                isCurrent
                  ? 'bg-brand-500 text-white shadow-glow'
                  : passed
                    ? 'bg-brand-200 text-brand-800'
                    : 'border-2 border-brand-300 bg-white text-brand-700'
              }`}
            >
              {isCurrent && <span className="live-ping absolute inset-0 rounded-full bg-brand-400 opacity-60" />}
              <span className="relative">{i + 1}</span>
            </span>
            <div
              className={`flex-1 rounded-2xl border px-4 py-3 transition ${
                isCurrent ? 'border-brand-300 bg-brand-50' : 'border-cream-300/70 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={`font-bold ${passed ? 'text-ink/60' : 'text-ink'}`}>{s.name}</h3>
                {isCurrent && (
                  <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    Sedang di sini
                  </span>
                )}
                {isNearest && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                    Penjual di dekat sini
                  </span>
                )}
                {passed && <span className="text-[11px] font-medium text-ink/40">sudah dilewati</span>}
              </div>
              {s.description && <p className="mt-1 text-sm text-ink/60">{s.description}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink/55">
                {s.schedule_time && (
                  <span className="inline-flex items-center gap-1">
                    <ClockIcon className="h-3.5 w-3.5" /> {s.schedule_time}
                  </span>
                )}
                <a
                  href={mapsLinkForStop(s)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                >
                  {hasCoords(s) ? 'Buka di Google Maps' : 'Cari di Google Maps'} <ExternalIcon className="h-3 w-3" />
                </a>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
