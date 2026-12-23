import { useState } from 'react';
import { windDirectionCardinal } from '@engine/analysis/meteo';
import type { DayForecast } from '../types';

interface Props {
  day: DayForecast;
  elevationM: number;
}

const HIKE_DURATIONS_MIN = [
  { label: '30 min', min: 30 },
  { label: '1h', min: 60 },
  { label: '1h30', min: 90 },
  { label: '2h', min: 120 },
  { label: '3h', min: 180 },
  { label: '4h', min: 240 },
] as const;

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h! * 60 + m!;
}

function formatMinutes(totalMin: number): { time: string; prevDay: boolean } {
  const prevDay = totalMin < 0;
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return {
    time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    prevDay,
  };
}

export function HikingPrepCard({ day, elevationM }: Props): JSX.Element {
  const [hikeMin, setHikeMin] = useState<number>(elevationM >= 1500 ? 120 : 60);

  const summitTemp = day.raw.summitTempC ?? day.raw.tSurface;
  const feelsLike = day.raw.feelsLikeC ?? summitTemp;
  const windMs = day.raw.atLevel?.windSpeed ?? day.raw.windSurface;
  const windKmh = Math.round(windMs * 3.6);
  const windDeg = day.raw.windDirectionDeg;
  const cardinal = typeof windDeg === 'number' ? windDirectionCardinal(windDeg) : null;

  // Alvo de chegada no cume: início da melhor janela (ou nascer do sol se não houver janela)
  const targetLabel = day.bestWindow
    ? `início da janela (${day.bestWindow.startLocal})`
    : day.sun?.sunrise
      ? `nascer do sol (${day.sun.sunrise})`
      : '06:00';
  const targetMinutes =
    parseMinutes(day.bestWindow?.startLocal) ??
    parseMinutes(day.sun?.sunrise) ??
    360;

  // Chegar 15 min antes para se posicionar no mirante
  const depart = formatMinutes(targetMinutes - hikeMin - 15);

  const sunriseMin = parseMinutes(day.sun?.sunrise);
  const needsHeadlamp =
    depart.prevDay ||
    (sunriseMin !== null && targetMinutes - hikeMin - 15 < sunriseMin - 10);

  const tips: Array<{ icon: string; text: string; tone: 'info' | 'warn' | 'cold' }> = [];

  if (feelsLike <= 8) {
    tips.push({
      icon: '❄',
      text: `Frio no cume (~${summitTemp}°C, sensação ${feelsLike}°C): leve corta-vento, segunda pele e gorro/luva para esperar parado.`,
      tone: 'cold',
    });
  } else if (feelsLike <= 14) {
    tips.push({
      icon: '🧥',
      text: `Madrugada fresca no cume (~${summitTemp}°C, sensação ${feelsLike}°C): leve fleece ou corta-vento leve.`,
      tone: 'info',
    });
  }

  if (needsHeadlamp) {
    tips.push({
      icon: '🔦',
      text: `Subida no escuro (saída sugerida às ${depart.time}${depart.prevDay ? ' da véspera' : ''}): leve lanterna de cabeça com bateria extra.`,
      tone: 'warn',
    });
  }

  if (windMs >= 6) {
    tips.push({
      icon: '💨',
      text: `Vento forte no cume (${windMs} m/s · ~${windKmh} km/h${cardinal ? ` de ${cardinal}` : ''}): redobre cuidado em cristas e mirantes expostos.`,
      tone: 'warn',
    });
  }

  if (day.raw.fogRisk) {
    tips.push({
      icon: '🌫',
      text: 'Neblina rente ao cume: a base das nuvens coincide com a altitude do pico — a visibilidade pode abrir e fechar rapidamente.',
      tone: 'warn',
    });
  }

  if (day.summary?.precipProbMax != null && day.summary.precipProbMax >= 50) {
    tips.push({
      icon: '🌧',
      text: `Chance elevada de chuva (${Math.round(day.summary.precipProbMax)}%): capa impermeável e atenção redobrada em pedras molhadas.`,
      tone: 'warn',
    });
  }

  if (tips.length === 0) {
    tips.push({
      icon: '✓',
      text: `Condições tranquilas para subida (~${summitTemp}°C, vento ${windMs} m/s). Leve água, camada leve e conferência local antes de partir.`,
      tone: 'info',
    });
  }

  return (
    <section className="rounded-xl border border-sky-soft/45 bg-sky-deep/60 p-4 space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {/* Bloco 1: Condições reais no cume (Sensação térmica + Bússola do vento) */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-widest text-cloud-dim">
            Condições no cume (hora-pico)
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-sky-mid/55 border border-sky-soft/40 p-3">
              <div className="text-[10px] uppercase tracking-wider text-cloud-dim/75">
                Temp. / Sensação
              </div>
              <div className="mt-1 flex items-baseline gap-1.5 font-mono">
                <span className="text-lg font-extrabold text-cloud">{summitTemp}°C</span>
                <span className="text-xs text-sky-300">sens. {feelsLike}°C</span>
              </div>
            </div>

            <div className="rounded-lg bg-sky-mid/55 border border-sky-soft/40 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-cloud-dim/75">
                  Vento no cume
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-cloud">
                  {windMs} m/s{' '}
                  <span className="text-xs font-normal text-cloud-dim">({windKmh} km/h)</span>
                </div>
                {cardinal && (
                  <div className="text-[11px] font-mono text-sky-300">
                    de {cardinal} ({windDeg}°)
                  </div>
                )}
              </div>

              {typeof windDeg === 'number' && (
                <svg
                  viewBox="0 0 36 36"
                  className="w-9 h-9 flex-shrink-0 text-sky-300"
                  role="img"
                  aria-label={`Vento soprando de ${cardinal} (${windDeg} graus)`}
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.35)"
                    strokeWidth="1.4"
                  />
                  <text x="18" y="8" textAnchor="middle" fontSize="6" fill="rgba(184,199,220,0.8)">
                    N
                  </text>
                  <g transform={`rotate(${(windDeg + 180) % 360} 18 18)`}>
                    <line
                      x1="18"
                      y1="25"
                      x2="18"
                      y2="11"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <polygon points="18,9 14.5,14.5 21.5,14.5" fill="currentColor" />
                  </g>
                </svg>
              )}
            </div>
          </div>
        </div>

        {/* Bloco 2: Calculadora "Que horas sair da base?" */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-widest text-cloud-dim">
            Que horas sair da base?
          </h3>
          <div className="rounded-lg bg-sky-mid/55 border border-sky-soft/40 p-3 space-y-2.5">
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Tempo estimado de subida"
            >
              {HIKE_DURATIONS_MIN.map((opt) => {
                const active = hikeMin === opt.min;
                return (
                  <button
                    key={opt.min}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setHikeMin(opt.min)}
                    className={`min-h-[26px] px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                      active
                        ? 'bg-sky-400/25 border-sky-300 text-white font-bold'
                        : 'bg-sky-deep/60 border-sky-soft/50 text-cloud-dim hover:text-cloud'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-cloud leading-relaxed">
              Para chegar 15 min antes do {targetLabel}, comece a trilha por volta das{' '}
              <strong className="font-mono text-sm text-emerald-300">
                {depart.time}
                {depart.prevDay ? ' (noite anterior)' : ''}
              </strong>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Checklist dinâmico de preparo */}
      <ul className="space-y-1.5 border-t border-sky-soft/30 pt-3">
        {tips.map((t, idx) => (
          <li
            key={idx}
            className={`flex items-start gap-2 text-xs leading-relaxed ${
              t.tone === 'cold'
                ? 'text-sky-200'
                : t.tone === 'warn'
                  ? 'text-amber-200'
                  : 'text-cloud-dim'
            }`}
          >
            <span aria-hidden="true" className="flex-shrink-0">
              {t.icon}
            </span>
            <span>{t.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
