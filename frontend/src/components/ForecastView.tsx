import { useEffect, useState } from 'react';
import type { CustomPlace, DayForecast, ForecastResponse } from '../types';
import { fetchCustomForecast, fetchForecast } from '../api';
import { ScoreRing, VerdictBadge, verdictBarClass } from './Verdict';
import { HourlyChart } from './HourlyChart';
import { AltitudeDiagram } from './AltitudeDiagram';
import { HikingPrepCard } from './HikingPrepCard';
import { ReportsPanel } from './ReportsPanel';
import { FavoriteStar } from './FavoriteStar';
import { useDocumentMeta, useDocumentTitle } from '../lib/useDocumentTitle';
import { buildShareUrl } from '../lib/router';

interface Props {
  mountainId?: string;
  customPlace?: CustomPlace;
  onBack: () => void;
}

const CLIMATE_LABELS: Record<string, string> = {
  'subtropical-umido': 'Subtropical Úmido',
  'tropical-de-altitude': 'Tropical de Altitude',
  'tropical-litoraneo': 'Tropical Litorâneo',
  'cerrado-altitude': 'Cerrado de Altitude',
  semiarido: 'Semiárido',
  'equatorial-amazonico': 'Equatorial Amazônico',
  'subtropical-canion': 'Subtropical de Cânion',
};

export function ForecastView({ mountainId, customPlace, onBack }: Props): JSX.Element {
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const customKey = customPlace
    ? `${customPlace.lat},${customPlace.lon},${customPlace.elevationM},${customPlace.name}`
    : '';

  useDocumentTitle(
    data ? `${data.mountain.name} (${data.mountain.state}) — Céu de Nuvens` : null,
  );
  useDocumentMeta(
    'description',
    data
      ? `Previsão ao vivo de mar de nuvens em ${data.mountain.name}, ${data.mountain.city}/${data.mountain.state} (${data.mountain.elevationM}m).`
      : null,
  );

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setSelectedIdx(0);

    const req = customPlace
      ? fetchCustomForecast(customPlace)
      : fetchForecast(mountainId ?? '');

    req
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });

    return () => {
      cancelled = true;
    };
  }, [mountainId, customKey, retryNonce]);

  const handleShare = async (): Promise<void> => {
    if (!data) return;
    const day = data.days[selectedIdx];
    const url = customPlace
      ? buildShareUrl({ kind: 'custom', place: customPlace })
      : buildShareUrl({ kind: 'mountain', id: data.mountain.id });
    const winText = day?.bestWindow
      ? ` (${day.bestWindow.startLocal}–${day.bestWindow.endLocal})`
      : '';
    const sunText = day?.sun?.sunrise ? ` · Nascer do sol ${day.sun.sunrise}` : '';
    const text = day
      ? `☁️ Mar de nuvens em ${data.mountain.name} (${formatDateShort(day.date)}): ${day.verdict} (${Math.round(day.score * 100)}%)${winText}${sunText}\n${url}`
      : url;

    try {
      if (navigator.share) {
        await navigator.share({ title: `${data.mountain.name} — Céu de Nuvens`, text, url });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // usuário cancelou ou clipboard bloqueado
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

        {data && (
          <div className="flex items-center gap-2">
            <a
              href={`https://www.google.com/maps?q=${data.mountain.lat},${data.mountain.lon}`}
              target="_blank"
              rel="noreferrer"
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-sky-mid/60 hover:bg-sky-soft/50 border border-sky-soft/60 px-3 py-1.5 text-xs text-cloud-dim hover:text-cloud transition-colors"
            >
              Mapa ↗
            </a>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-sky-400/20 hover:bg-sky-400/35 border border-sky-400/50 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors"
            >
              {copied ? '✓ Copiado!' : 'Compartilhar'}
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          className="rounded-xl border border-red-400/40 bg-red-500/10 p-6 text-red-200"
          role="alert"
        >
          <p className="font-semibold">Falha ao consultar previsão ao vivo</p>
          <p className="text-sm mt-1 opacity-80">{error}</p>
          <button
            type="button"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="mt-3 rounded-lg bg-red-400/20 hover:bg-red-400/30 px-3.5 py-1.5 text-sm font-medium"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {!data && !error && (
        <div className="space-y-4">
          <div className="h-14 w-2/3 rounded-xl bg-sky-mid/50 animate-pulse" />
          <div className="h-24 w-full rounded-xl bg-sky-mid/40 animate-pulse" />
          <div className="h-72 w-full rounded-xl bg-sky-mid/40 animate-pulse" />
        </div>
      )}

      {data && (
        <>
          <header className="space-y-2">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-cloud">
                  {data.mountain.name}
                </h1>
                <p className="text-sm text-cloud-dim mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    {data.mountain.city} · {data.mountain.state}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-sky-300">{data.mountain.elevationM}m</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs text-cloud-dim/80">
                    {data.mountain.lat.toFixed(3)}, {data.mountain.lon.toFixed(3)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <code className="text-xs px-1.5 py-0.5 rounded bg-sky-mid border border-sky-soft/50">
                    {data.model}
                  </code>
                </p>
              </div>
              {!customPlace && <FavoriteStar id={data.mountain.id} size="md" />}
            </div>

            {data.climateDescription && (
              <p className="text-xs text-cloud-dim/85 bg-sky-mid/40 border border-sky-soft/40 rounded-lg px-3 py-2">
                {data.mountain.climate && (
                  <strong className="text-sky-300 mr-1.5">
                    [{CLIMATE_LABELS[data.mountain.climate] ?? data.mountain.climate}]
                  </strong>
                )}
                {data.climateDescription}
              </p>
            )}
          </header>

          {data.staleOffline && (
            <div
              role="status"
              className="rounded-xl border border-amber-400/45 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
            >
              <strong>Modo offline (sem sinal):</strong> exibindo a última previsão salva neste
              dispositivo ({new Date(data.generatedAt).toLocaleString('pt-BR')}).
            </div>
          )}

          {/* Seletor dos próximos 7 dias */}
          <section aria-label="Selecionar dia da previsão">
            <h2 className="text-xs font-bold tracking-widest text-cloud-dim/80 uppercase mb-2">
              Próximos 7 dias
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {data.days.map((d, i) => {
                const isSelected = i === selectedIdx;
                const pct = Math.round(d.score * 100);
                return (
                  <button
                    key={d.date}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedIdx(i)}
                    className={`rounded-xl px-3 py-2.5 text-left transition-colors border space-y-1.5 ${
                      isSelected
                        ? 'bg-sky-soft/50 border-sky-300 ring-1 ring-sky-300/50'
                        : 'bg-sky-mid/45 border-sky-soft/40 hover:bg-sky-mid/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-cloud-dim">
                        {i === 0 ? 'Hoje' : formatDateShort(d.date)}
                      </span>
                      <span className="text-xs font-mono font-bold text-cloud">{pct}%</span>
                    </div>
                    <VerdictBadge verdict={d.verdict} size="xs" />
                    <div className="h-1 w-full rounded-full bg-sky-deep/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${verdictBarClass(d.verdict)}`}
                        style={{ width: `${Math.max(8, pct)}%` }}
                      />
                    </div>
                    {d.summary && d.summary.tempMin != null && d.summary.tempMax != null && (
                      <div className="text-[11px] font-mono text-cloud-dim/75">
                        {Math.round(d.summary.tempMin)}° / {Math.round(d.summary.tempMax)}°
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {data.days[selectedIdx] && (
            <DayDetailCard
              day={data.days[selectedIdx]!}
              elevationM={data.mountain.elevationM}
              mountainId={data.mountain.id}
            />
          )}
        </>
      )}
    </div>
  );
}

function DayDetailCard({
  day,
  elevationM,
  mountainId,
}: {
  day: DayForecast;
  elevationM: number;
  mountainId: string;
}): JSX.Element {
  return (
    <article className="rounded-2xl border border-sky-soft/50 bg-sky-mid/45 p-5 sm:p-6 space-y-6">
      {/* Resumo principal do dia */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <ScoreRing score={day.score} verdict={day.verdict} />
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-cloud-dim/80">
              {formatDateLong(day.date)}
            </div>
            <div className="mt-1.5">
              <VerdictBadge verdict={day.verdict} size="lg" />
            </div>
            {day.bestWindow ? (
              <p className="text-sm text-cloud mt-2">
                Melhor janela:{' '}
                <strong className="font-mono text-sky-200">
                  {day.bestWindow.startLocal} – {day.bestWindow.endLocal}
                </strong>
              </p>
            ) : (
              <p className="text-xs text-cloud-dim mt-2">
                Sem janela contínua acima do limiar neste dia.
              </p>
            )}
          </div>
        </div>

        {/* Cartões rápidos de Sol / Temperatura / Chuva */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-2.5 text-xs">
          {day.sun && (
            <>
              <StatPill label="Nascer do sol" value={day.sun.sunrise} accent="text-amber-300" />
              <StatPill label="Pôr do sol" value={day.sun.sunset} accent="text-orange-300" />
            </>
          )}
          {day.summary && day.summary.tempMin != null && day.summary.tempMax != null && (
            <StatPill
              label="Mín / Máx"
              value={`${Math.round(day.summary.tempMin)}°C / ${Math.round(day.summary.tempMax)}°C`}
            />
          )}
          {day.summary && day.summary.precipProbMax != null && (
            <StatPill
              label="Chance chuva"
              value={`${Math.round(day.summary.precipProbMax)}%`}
              accent={day.summary.precipProbMax >= 50 ? 'text-sky-300' : 'text-cloud'}
            />
          )}
        </div>
      </header>

      {/* Diagnóstico textual */}
      {day.reasoning.length > 0 && (
        <section className="rounded-xl bg-sky-deep/55 border border-sky-soft/40 p-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-cloud-dim mb-2">
            Por que esse veredito?
          </h3>
          <ul className="space-y-1.5">
            {day.reasoning.map((r, i) => (
              <li key={i} className="flex gap-2 text-sm text-cloud leading-relaxed">
                <span className="text-sky-300 flex-shrink-0" aria-hidden="true">
                  •
                </span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Gráfico horário 00h–23h */}
      {day.hourly && day.hourly.length > 0 && (
        <HourlyChart hourly={day.hourly} sunrise={day.sun?.sunrise} />
      )}

      {/* Corte vertical + 7 fatores */}
      {day.components && (
        <AltitudeDiagram
          elevationM={elevationM}
          raw={day.raw}
          components={day.components}
        />
      )}

      {/* Preparo de subida: sensação térmica, bússola do vento e hora de saída */}
      <HikingPrepCard day={day} elevationM={elevationM} />

      {/* Disclosure acessível para variáveis brutas + perfil vertical */}
      <details className="modern-details border-t border-sky-soft/35 pt-4">
        <summary className="text-xs font-bold uppercase tracking-widest text-cloud-dim hover:text-cloud py-1">
          Variáveis meteorológicas brutas &amp; perfil vertical
        </summary>
        <div className="pt-4 space-y-4">
          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-sm">
            <Metric label="Temp. superfície" value={`${day.raw.tSurface}°C`} />
            <Metric label="Ponto de orvalho" value={`${day.raw.tdSurface}°C`} />
            <Metric label="Umidade superfície" value={`${day.raw.rhSurface}%`} />
            <Metric label="Vento superfície" value={`${day.raw.windSurface} m/s`} />
            <Metric label="Pressão superfície" value={`${day.raw.surfacePressure} hPa`} />
            <Metric label="Cobertura total" value={`${day.raw.cloudCover}%`} />
            <Metric label="Nuvens baixas" value={`${day.raw.cloudCoverLow}%`} />
            <Metric label="Nuvens médias" value={`${day.raw.cloudCoverMid}%`} />
            <Metric label="Nuvens altas" value={`${day.raw.cloudCoverHigh}%`} />
            <Metric label="Base estimada" value={`~${day.raw.cloudBaseEstM} m`} />
            <Metric label="LCL" value={`~${day.raw.lclM} m`} />
          </dl>

          {(day.raw.belowLevel || day.raw.aboveLevel) && (
            <div
              tabIndex={0}
              role="region"
              aria-label="Tabela de perfil vertical atmosférico"
              className="overflow-x-auto rounded-lg border border-sky-soft/35 bg-sky-deep/50"
            >
              <table className="w-full text-sm">
                <caption className="text-left text-xs uppercase tracking-widest text-cloud-dim/75 px-3 py-2 border-b border-sky-soft/25">
                  Perfil vertical de pressão (ECMWF)
                </caption>
                <thead>
                  <tr className="text-cloud-dim/80 text-xs">
                    <th scope="col" className="text-left font-medium px-3 py-2">
                      Camada
                    </th>
                    <th scope="col" className="text-right font-medium px-3 py-2">
                      Altitude
                    </th>
                    <th scope="col" className="text-right font-medium px-3 py-2">
                      Temp.
                    </th>
                    <th scope="col" className="text-right font-medium px-3 py-2">
                      RH
                    </th>
                    <th scope="col" className="text-right font-medium px-3 py-2">
                      Vento
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: 'Acima do cume', lvl: day.raw.aboveLevel },
                    { label: 'No cume', lvl: day.raw.atLevel },
                    { label: 'Abaixo do cume', lvl: day.raw.belowLevel },
                  ].map(
                    ({ label, lvl }) =>
                      lvl && (
                        <tr key={label} className="border-t border-sky-soft/20">
                          <th scope="row" className="text-left font-normal px-3 py-2 text-cloud-dim">
                            {label}{' '}
                            <span className="font-mono text-xs opacity-65">({lvl.hPa} hPa)</span>
                          </th>
                          <td className="text-right font-mono px-3 py-2">{lvl.altitudeM} m</td>
                          <td className="text-right font-mono px-3 py-2">{lvl.temperature}°C</td>
                          <td className="text-right font-mono px-3 py-2">{lvl.relativeHumidity}%</td>
                          <td className="text-right font-mono px-3 py-2">
                            {lvl.windSpeed != null ? `${lvl.windSpeed} m/s` : '—'}
                          </td>
                        </tr>
                      ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </details>

      <ReportsPanel mountainId={mountainId} date={day.date} />
    </article>
  );
}

function StatPill({
  label,
  value,
  accent = 'text-cloud',
}: {
  label: string;
  value: string;
  accent?: string;
}): JSX.Element {
  return (
    <div className="rounded-lg border border-sky-soft/45 bg-sky-deep/65 px-3 py-2 min-w-[112px]">
      <div className="text-[10px] uppercase tracking-wider text-cloud-dim/75">{label}</div>
      <div className={`font-mono font-bold text-sm mt-0.5 ${accent}`}>{value}</div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="rounded-lg bg-sky-deep/45 border border-sky-soft/30 px-3 py-2">
      <dt className="text-[11px] text-cloud-dim/75">{label}</dt>
      <dd className="font-mono font-semibold text-cloud mt-0.5">{value}</dd>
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

function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  const months = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ];
  return `${WEEKDAY[date.getDay()]}, ${d} de ${months[m - 1]}`;
}
