import { useEffect, useId, useMemo, useState } from 'react';
import type { ForecastResponse } from '../types';
import { fetchForecast } from '../api';
import { VerdictBadge } from './Verdict';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { buildShareUrl } from '../lib/router';

interface Props {
  ids: string[];
  onBack: () => void;
  onOpen: (id: string) => void;
}

interface State {
  loading: boolean;
  data: ForecastResponse | null;
  error: string | null;
}

export function ComparisonView({ ids, onBack, onOpen }: Props): JSX.Element {
  const [byId, setById] = useState<Record<string, State>>({});
  const [copied, setCopied] = useState(false);
  const captionId = useId();

  useDocumentTitle(`Comparar ${ids.length} destinos — Céu de Nuvens`);

  useEffect(() => {
    let cancelled = false;
    setById(Object.fromEntries(ids.map((id) => [id, { loading: true, data: null, error: null }])));

    Promise.all(
      ids.map(async (id) => {
        try {
          const data = await fetchForecast(id);
          return [id, { loading: false, data, error: null }] as const;
        } catch (e) {
          return [id, { loading: false, data: null, error: (e as Error).message }] as const;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      setById(Object.fromEntries(entries));
    });

    return () => {
      cancelled = true;
    };
  }, [ids.join(',')]);

  const dates = useMemo(() => {
    for (const id of ids) {
      const s = byId[id];
      if (s?.data) return s.data.days.map((d) => d.date);
    }
    return [];
  }, [byId, ids]);

  const bestPick = useMemo(() => {
    let best: { id: string; name: string; date: string; score: number } | null = null;
    for (const id of ids) {
      const data = byId[id]?.data;
      if (!data) continue;
      for (const day of data.days) {
        if (!best || day.score > best.score) {
          best = { id, name: data.mountain.name, date: day.date, score: day.score };
        }
      }
    }
    return best;
  }, [byId, ids]);

  const copyLink = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(buildShareUrl({ kind: 'compare', ids }));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-sky-mid/60 hover:bg-sky-soft/50 border border-sky-soft/60 px-3 py-1.5 text-sm text-cloud-dim hover:text-cloud transition-colors"
        >
          ← Voltar aos destinos
        </button>

        <button
          type="button"
          onClick={copyLink}
          className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-sky-400/20 hover:bg-sky-400/35 border border-sky-400/50 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors"
        >
          {copied ? '✓ Link copiado!' : 'Copiar link da comparação'}
        </button>
      </div>

      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-cloud">
          Comparação de {ids.length} destinos
        </h1>
        <p className="text-cloud-dim mt-1 text-sm">
          Próximos 7 dias lado a lado · clique no nome do pico para abrir a análise horária completa.
        </p>
      </header>

      {bestPick && bestPick.score >= 0.45 && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Melhor aposta na semana:</strong> {bestPick.name} em{' '}
            <span className="font-mono">{formatDateShort(bestPick.date)}</span> (
            <strong className="font-mono">{Math.round(bestPick.score * 100)}%</strong>)
          </span>
          <button
            type="button"
            onClick={() => onOpen(bestPick.id)}
            className="text-xs font-semibold underline hover:text-white"
          >
            Abrir previsão →
          </button>
        </div>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="overflow-x-auto rounded-xl border border-sky-soft/50 bg-sky-mid/40"
      >
        <table className="min-w-full text-sm border-separate border-spacing-0">
          <caption id={captionId} className="visually-hidden">
            Comparação da previsão de mar de nuvens nos próximos 7 dias entre {ids.length} destinos
          </caption>
          <thead>
            <tr className="text-left text-xs uppercase tracking-widest text-cloud-dim/80 bg-sky-deep/75">
              <th scope="col" className="sticky left-0 z-10 bg-sky-deep/95 py-3 px-4 font-semibold">
                Destino
              </th>
              {dates.map((d) => (
                <th key={d} scope="col" className="py-3 px-3 font-medium text-center whitespace-nowrap">
                  {formatDateShort(d)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ids.map((id) => {
              const s = byId[id];
              return (
                <tr key={id} className="border-t border-sky-soft/30 align-top">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-sky-mid/95 backdrop-blur-sm py-3 px-4 text-left font-normal border-t border-sky-soft/25 min-w-[180px]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpen(id)}
                      className="text-left hover:text-sky-300 transition-colors"
                    >
                      <div className="font-semibold text-cloud">
                        {s?.data?.mountain.name ?? id}
                      </div>
                      {s?.data && (
                        <div className="text-xs text-cloud-dim mt-0.5">
                          {s.data.mountain.city} · {s.data.mountain.state} · {s.data.mountain.elevationM}m
                        </div>
                      )}
                    </button>
                  </th>
                  {s?.loading && (
                    <td
                      colSpan={dates.length || 1}
                      className="py-3 px-3 text-cloud-dim text-xs animate-pulse border-t border-sky-soft/25"
                    >
                      consultando Open-Meteo…
                    </td>
                  )}
                  {s?.error && (
                    <td
                      colSpan={dates.length || 1}
                      className="py-3 px-3 text-red-300 text-xs border-t border-sky-soft/25"
                    >
                      {s.error}
                    </td>
                  )}
                  {s?.data &&
                    s.data.days.map((d) => {
                      const isBest =
                        bestPick && bestPick.id === id && bestPick.date === d.date && d.score >= 0.45;
                      return (
                        <td
                          key={d.date}
                          className={`py-3 px-2.5 text-center border-t border-sky-soft/25 ${
                            isBest ? 'bg-emerald-500/10' : ''
                          }`}
                        >
                          <div className="flex flex-col items-center gap-1">
                            <VerdictBadge verdict={d.verdict} size="xs" />
                            <span className="text-xs font-mono font-semibold text-cloud">
                              {Math.round(d.score * 100)}%
                            </span>
                            {d.bestWindow && (
                              <span className="text-[10px] font-mono text-cloud-dim/75 whitespace-nowrap">
                                {d.bestWindow.startLocal}–{d.bestWindow.endLocal}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const WEEKDAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  return `${WEEKDAY[date.getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}
