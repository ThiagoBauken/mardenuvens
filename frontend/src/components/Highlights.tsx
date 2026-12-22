import { useEffect, useRef, useState } from 'react';
import type { HighlightItem, HighlightsResponse } from '../types';
import { fetchHighlights } from '../api';
import { VerdictBadge, verdictBarClass } from './Verdict';

interface Props {
  onSelect: (id: string) => void;
}

export function Highlights({ onSelect }: Props): JSX.Element | null {
  const [data, setData] = useState<HighlightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchHighlights()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return null; // falha silenciosa: catálogo segue funcionando
  const items = data?.destinations ?? [];
  if (!loading && items.length === 0) return null;

  const scroll = (dir: -1 | 1): void => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = 280 * 2;
    el.scrollBy({ left: dir * step });
    setStatusMsg(dir > 0 ? 'Avançou na lista de destaques' : 'Voltou na lista de destaques');
  };

  const sourceHint =
    data?.source === 'live-sample'
      ? 'Amostra ao vivo · Open-Meteo ECMWF'
      : data?.generatedAt
        ? `Atualizado ${formatAge(data.generatedAt)} · Open-Meteo ECMWF`
        : 'Open-Meteo ECMWF';

  return (
    <section
      className="mb-10"
      aria-roledescription="carousel"
      aria-label="Destinos com maior chance de mar de nuvens nos próximos dias"
    >
      <div className="flex items-end justify-between gap-3 mb-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-bold tracking-widest text-emerald-300 uppercase">
              Pode rolar mar de nuvens
            </h2>
            {!loading && (
              <span className="text-xs font-mono text-cloud-dim/70">({items.length})</span>
            )}
          </div>
          <p className="text-xs text-cloud-dim/70 mt-0.5">{sourceHint}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label="Ver destaques anteriores"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-sky-mid/80 hover:bg-sky-soft/60 border border-sky-soft/70 text-cloud-dim hover:text-cloud transition-colors"
          >
            <span aria-hidden="true">‹</span>
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label="Ver próximos destaques"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-sky-mid/80 hover:bg-sky-soft/60 border border-sky-soft/70 text-cloud-dim hover:text-cloud transition-colors"
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {statusMsg}
      </p>

      {loading ? (
        <div>
          <p className="text-xs text-cloud-dim/70 mb-2">
            Consultando condições atuais na Open-Meteo…
          </p>
          <div className="flex gap-3 overflow-hidden">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex-shrink-0 w-[264px] h-[142px] rounded-xl bg-sky-mid/45 border border-sky-soft/35 animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : (
        <div
          ref={scrollerRef}
          tabIndex={0}
          role="group"
          aria-label="Cartões de destinos em destaque"
          className="carousel-track flex gap-3 pb-2 -mx-1 px-1"
        >
          {items.map((item, idx) => (
            <HighlightCard
              key={item.mountain.id}
              item={item}
              index={idx}
              total={items.length}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function HighlightCard({
  item,
  index,
  total,
  onSelect,
}: {
  item: HighlightItem;
  index: number;
  total: number;
  onSelect: (id: string) => void;
}): JSX.Element {
  const m = item.mountain;
  const day = item.bestDay;
  const isToday = isSameDayAsToday(day.date);
  const dayLabel = formatDayLabel(day.date);
  const pct = Math.round(day.score * 100);

  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} de ${total}: ${m.name}`}
      className="flex-shrink-0 w-[264px] snap-start"
    >
      <button
        type="button"
        onClick={() => onSelect(m.id)}
        className="w-full h-full text-left rounded-xl border border-sky-soft/60 bg-gradient-to-br from-sky-mid/90 to-sky-deep/90 hover:border-emerald-400/60 hover:from-sky-soft/40 transition-colors p-4 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span
              className={`text-[10px] font-mono uppercase tracking-widest font-bold px-2 py-0.5 rounded-full ${
                isToday
                  ? 'bg-amber-400/20 text-amber-200 border border-amber-400/35'
                  : 'bg-emerald-400/15 text-emerald-200 border border-emerald-400/30'
              }`}
            >
              {dayLabel}
            </span>
            <VerdictBadge verdict={day.verdict} size="xs" />
          </div>

          <div className="font-semibold text-cloud truncate">{m.name}</div>
          <div className="text-xs text-cloud-dim/85 mt-0.5 truncate">
            {m.city} · {m.state} · {m.elevationM}m
          </div>
        </div>

        <div className="mt-3 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold font-mono text-cloud">{pct}%</span>
            <div className="text-[11px] font-mono text-cloud-dim/85 text-right">
              {day.bestWindow && (
                <span>
                  {day.bestWindow.startLocal}–{day.bestWindow.endLocal}
                </span>
              )}
              {day.sunrise && (
                <span className="ml-2 text-amber-300/90" title="Nascer do sol">
                  ☀ {day.sunrise}
                </span>
              )}
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-sky-deep/80 overflow-hidden">
            <div
              className={`h-full rounded-full ${verdictBarClass(day.verdict)}`}
              style={{ width: `${Math.max(8, pct)}%` }}
            />
          </div>
        </div>
      </button>
    </div>
  );
}

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function isSameDayAsToday(iso: string): boolean {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return iso === todayStr;
}

function formatDayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.round(
    (date.getTime() - startOfToday.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays === 0) return 'HOJE';
  if (diffDays === 1) return 'AMANHÃ';
  if (diffDays >= 2 && diffDays <= 6) {
    return `${WEEKDAYS[date.getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
  }
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

function formatAge(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return 'agora';
  const min = Math.floor(diffMs / 60_000);
  if (min < 60) return `há ${min}min`;
  const hours = Math.floor(min / 60);
  return `há ${hours}h`;
}
