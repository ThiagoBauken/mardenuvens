import { useEffect, useState } from 'react';
import type { HourlyPoint } from '../types';

interface Props {
  hourly: HourlyPoint[];
  sunrise?: string;
}

function barColor(score: number, inWindow: boolean): string {
  if (score >= 0.7) return inWindow ? '#34d399' : 'rgba(52, 211, 153, 0.55)';
  if (score >= 0.55) return inWindow ? '#38bdf8' : 'rgba(56, 189, 248, 0.55)';
  if (score >= 0.4) return inWindow ? '#fbbf24' : 'rgba(251, 191, 36, 0.48)';
  return inWindow ? '#64748b' : 'rgba(100, 116, 139, 0.35)';
}

function parseHourFraction(hhmm?: string): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h)) return null;
  return (h ?? 0) + (Number.isFinite(m) ? (m ?? 0) / 60 : 0);
}

export function HourlyChart({ hourly, sunrise }: Props): JSX.Element | null {
  const defaultIdx = (() => {
    if (hourly.length === 0) return 0;
    const inWin = hourly.filter((h) => h.inWindow);
    const pool = inWin.length > 0 ? inWin : hourly;
    let best = pool[0]!;
    for (const h of pool) {
      if (h.score > best.score) best = h;
    }
    return hourly.indexOf(best);
  })();

  const [activeIdx, setActiveIdx] = useState<number>(defaultIdx);

  useEffect(() => {
    setActiveIdx(defaultIdx);
  }, [defaultIdx, hourly]);

  if (hourly.length === 0) return null;

  const active = hourly[activeIdx] ?? hourly[0]!;
  const sunriseFrac = parseHourFraction(sunrise);

  // Coordenadas SVG (600 x 150)
  const W = 600;
  const H = 148;
  const padL = 28;
  const padR = 12;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const colW = plotW / hourly.length;

  // Janela de madrugada/manhã (inWindow)
  const winIndices = hourly
    .map((h, i) => (h.inWindow ? i : -1))
    .filter((i) => i >= 0);
  const winStart = winIndices.length > 0 ? winIndices[0]! : -1;
  const winEnd = winIndices.length > 0 ? winIndices[winIndices.length - 1]! : -1;

  return (
    <figure className="rounded-xl border border-sky-soft/40 bg-sky-deep/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-xs font-bold uppercase tracking-widest text-cloud-dim">
          Curva horária (00h–23h)
        </figcaption>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-cloud-dim/80">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/20 border border-sky-400/50" aria-hidden="true" />
            Janela de madrugada/manhã
          </span>
          {sunrise && (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <span aria-hidden="true">☀</span> Nascer {sunrise}
            </span>
          )}
        </div>
      </div>

      {/* Leitura instantânea da hora selecionada */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-lg bg-sky-mid/55 border border-sky-soft/40 px-3 py-2 text-xs">
        <div>
          <span className="text-cloud-dim/70 block text-[10px] uppercase">Hora</span>
          <span className="font-mono font-bold text-cloud">{active.time}</span>
        </div>
        <div>
          <span className="text-cloud-dim/70 block text-[10px] uppercase">Índice</span>
          <span className="font-mono font-bold text-sky-300">{Math.round(active.score * 100)}%</span>
        </div>
        <div>
          <span className="text-cloud-dim/70 block text-[10px] uppercase">Temp.</span>
          <span className="font-mono font-semibold text-cloud">{active.temp}°C</span>
        </div>
        <div>
          <span className="text-cloud-dim/70 block text-[10px] uppercase">Umidade</span>
          <span className="font-mono font-semibold text-cloud">{active.rh}%</span>
        </div>
        <div>
          <span className="text-cloud-dim/70 block text-[10px] uppercase">Nuv. baixas</span>
          <span className="font-mono font-semibold text-cloud">{active.cloudLow}%</span>
        </div>
        <div>
          <span className="text-cloud-dim/70 block text-[10px] uppercase">Vento</span>
          <span className="font-mono font-semibold text-cloud">{active.wind} m/s</span>
        </div>
      </div>

      {/* SVG interativo */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[420px] h-auto select-none"
          role="img"
          aria-label={`Probabilidade horária de mar de nuvens ao longo do dia. Pico em ${active.time} com ${Math.round(active.score * 100)}%.`}
        >
          {/* Faixa da janela favorável */}
          {winStart >= 0 && (
            <rect
              x={padL + winStart * colW}
              y={padT}
              width={(winEnd - winStart + 1) * colW}
              height={plotH}
              rx="4"
              fill="rgba(56, 189, 248, 0.08)"
              stroke="rgba(56, 189, 248, 0.22)"
              strokeDasharray="3 3"
            />
          )}

          {/* Linhas guia horizontais (50% e 70%) */}
          {[0.5, 0.7].map((level) => {
            const y = padT + plotH * (1 - level);
            return (
              <g key={level}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="rgba(148, 163, 184, 0.18)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 4}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="rgba(184, 199, 220, 0.65)"
                >
                  {Math.round(level * 100)}
                </text>
              </g>
            );
          })}

          {/* Linha vertical do nascer do sol */}
          {sunriseFrac !== null && (
            <g>
              <line
                x1={padL + (sunriseFrac / 24) * plotW}
                y1={padT - 6}
                x2={padL + (sunriseFrac / 24) * plotW}
                y2={padT + plotH}
                stroke="#fbbf24"
                strokeWidth="1.5"
                strokeDasharray="2 2"
                opacity="0.85"
              />
              <circle
                cx={padL + (sunriseFrac / 24) * plotW}
                cy={padT - 6}
                r="3.2"
                fill="#fbbf24"
              />
            </g>
          )}

          {/* Barras por hora */}
          {hourly.map((h, i) => {
            const barH = Math.max(3, h.score * plotH);
            const x = padL + i * colW + 2.5;
            const bw = Math.max(6, colW - 5);
            const y = padT + plotH - barH;
            const isSelected = i === activeIdx;
            return (
              <g
                key={h.time}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => setActiveIdx(i)}
              >
                {/* Hit area invisível de altura cheia para facilitar toque/hover */}
                <rect
                  x={padL + i * colW}
                  y={padT}
                  width={colW}
                  height={plotH + 18}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={bw}
                  height={barH}
                  rx="3"
                  fill={barColor(h.score, h.inWindow)}
                  stroke={isSelected ? '#ffffff' : 'none'}
                  strokeWidth={isSelected ? '1.6' : '0'}
                />
                {i % 3 === 0 && (
                  <text
                    x={x + bw / 2}
                    y={H - 8}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill={isSelected ? '#f4f7fb' : 'rgba(184, 199, 220, 0.7)'}
                    fontWeight={isSelected ? '700' : '400'}
                  >
                    {String(h.hour).padStart(2, '0')}h
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Navegação acessível por teclado entre as horas-chave */}
      <div className="flex flex-wrap items-center gap-1 pt-1" role="group" aria-label="Selecionar hora para detalhes">
        {hourly
          .filter((h) => h.inWindow || h.hour % 4 === 0)
          .map((h) => {
            const idx = hourly.indexOf(h);
            const isSelected = idx === activeIdx;
            return (
              <button
                key={h.time}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveIdx(idx)}
                className={`min-h-[26px] px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                  isSelected
                    ? 'bg-sky-400/25 border-sky-300 text-white font-bold'
                    : 'bg-sky-mid/40 border-sky-soft/40 text-cloud-dim hover:text-cloud hover:border-sky-400/50'
                }`}
              >
                {h.time}
              </button>
            );
          })}
      </div>
    </figure>
  );
}
