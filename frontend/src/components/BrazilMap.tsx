import { useMemo, useState } from 'react';
import { MOUNTAINS } from '@engine/data/mountains';
import type { HighlightItem } from '../types';
import { VerdictBadge } from './Verdict';

interface Props {
  items: HighlightItem[];
  onSelect: (id: string) => void;
}

// Projeção limpa cobrindo o território brasileiro (lon -74.5..-34, lat 5.5..-34.2)
const LON_MIN = -74.5;
const LON_MAX = -34.0;
const LAT_MAX = 5.8;
const LAT_MIN = -34.2;
const VIEW_W = 420;
const VIEW_H = 420;

function project(lat: number, lon: number): [number, number] {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * (VIEW_W - 24) + 12;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (VIEW_H - 24) + 12;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

// Polígono geográfico simplificado do contorno do Brasil em lat/lon reais
const BRAZIL_OUTLINE_GEO: Array<[number, number]> = [
  [5.2, -60.2], [4.3, -59.8], [2.2, -59.9], [1.4, -58.5], [2.4, -54.5],
  [4.3, -51.6], [1.8, -50.0], [0.1, -50.2], [-0.5, -48.0], [-1.2, -45.5],
  [-2.5, -44.2], [-2.9, -41.7], [-3.8, -38.5], [-5.2, -35.4], [-7.1, -34.8],
  [-9.7, -35.7], [-11.5, -37.4], [-13.0, -38.5], [-16.4, -39.0], [-19.6, -39.8],
  [-22.0, -40.9], [-23.0, -43.2], [-24.0, -46.3], [-25.5, -48.3], [-27.6, -48.5],
  [-29.3, -49.7], [-32.1, -52.1], [-33.7, -53.4], [-31.0, -55.5], [-30.2, -57.6],
  [-27.4, -55.9], [-25.5, -54.6], [-24.0, -54.3], [-22.1, -57.9], [-19.6, -57.8],
  [-16.3, -59.4], [-13.5, -60.5], [-10.8, -65.3], [-9.9, -66.8], [-11.0, -69.5],
  [-9.5, -70.7], [-7.4, -73.9], [-4.2, -70.0], [-1.5, -69.4], [1.2, -66.9],
  [2.0, -63.4], [4.1, -64.5], [5.2, -60.2],
];

const BRAZIL_PATH = BRAZIL_OUTLINE_GEO.map(([lat, lon], idx) => {
  const [x, y] = project(lat, lon);
  return `${idx === 0 ? 'M' : 'L'}${x} ${y}`;
}).join(' ') + ' Z';

export function BrazilMap({ items, onSelect }: Props): JSX.Element {
  const [activeId, setActiveId] = useState<string>(items[0]?.mountain.id ?? '');

  const highlightMap = useMemo(() => {
    const map = new Map<string, HighlightItem>();
    for (const it of items) map.set(it.mountain.id, it);
    return map;
  }, [items]);

  const activeItem = highlightMap.get(activeId) ?? items[0] ?? null;

  return (
    <figure className="rounded-2xl border border-sky-soft/50 bg-sky-mid/45 p-4 sm:p-5 grid gap-5 md:grid-cols-[1fr_270px] items-center">
      <div className="relative flex items-center justify-center">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full max-w-[360px] h-auto select-none"
          role="img"
          aria-label={`Mapa do Brasil mostrando ${items.length} destinos com alta chance de mar de nuvens`}
        >
          <defs>
            <radialGradient id="brGlow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#1e3a5f" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0f2138" stopOpacity="0.95" />
            </radialGradient>
          </defs>

          {/* Contorno do Brasil */}
          <path
            d={BRAZIL_PATH}
            fill="url(#brGlow)"
            stroke="rgba(125, 211, 252, 0.35)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* 154 pontos catalogados (contexto sutil) */}
          {MOUNTAINS.map((m) => {
            if (highlightMap.has(m.id)) return null;
            const [x, y] = project(m.lat, m.lon);
            return (
              <circle
                key={m.id}
                cx={x}
                cy={y}
                r="2.1"
                fill="rgba(184, 199, 220, 0.35)"
              />
            );
          })}

          {/* Destaques SIM / PROVÁVEL clicáveis */}
          {items.map((item) => {
            const m = item.mountain;
            const [x, y] = project(m.lat, m.lon);
            const isSim = item.bestDay.verdict === 'SIM';
            const isActive = activeItem?.mountain.id === m.id;
            const color = isSim ? '#34d399' : '#38bdf8';
            return (
              <g
                key={m.id}
                className="cursor-pointer"
                onMouseEnter={() => setActiveId(m.id)}
                onClick={() => setActiveId(m.id)}
              >
                {isActive && (
                  <circle
                    cx={x}
                    cy={y}
                    r="10"
                    fill={color}
                    opacity="0.22"
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 5.6 : isSim ? 4.4 : 3.7}
                  fill={color}
                  stroke={isActive ? '#ffffff' : '#081221'}
                  strokeWidth={isActive ? 1.8 : 1.1}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Painel lateral do ponto selecionado + legenda */}
      <div className="space-y-4">
        <figcaption className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-widest text-sky-300">
            Radar nacional ({items.length} destaques)
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-cloud-dim">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
              SIM (≥70%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" aria-hidden="true" />
              PROVÁVEL (55–69%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cloud-dim/40" aria-hidden="true" />
              Demais picos
            </span>
          </div>
        </figcaption>

        {activeItem ? (
          <div className="rounded-xl border border-sky-soft/60 bg-sky-deep/75 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <VerdictBadge verdict={activeItem.bestDay.verdict} size="xs" />
              <span className="text-lg font-extrabold font-mono text-cloud">
                {Math.round(activeItem.bestDay.score * 100)}%
              </span>
            </div>
            <div>
              <div className="font-bold text-cloud">{activeItem.mountain.name}</div>
              <div className="text-xs text-cloud-dim mt-0.5">
                {activeItem.mountain.city} · {activeItem.mountain.state} ·{' '}
                {activeItem.mountain.elevationM}m
              </div>
            </div>
            <div className="text-xs font-mono text-cloud-dim/90 flex flex-wrap gap-x-3 gap-y-1">
              <span>{activeItem.bestDay.date.split('-').reverse().slice(0, 2).join('/')}</span>
              {activeItem.bestDay.bestWindow && (
                <span>
                  {activeItem.bestDay.bestWindow.startLocal}–{activeItem.bestDay.bestWindow.endLocal}
                </span>
              )}
              {activeItem.bestDay.sunrise && (
                <span className="text-amber-300">☀ {activeItem.bestDay.sunrise}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelect(activeItem.mountain.id)}
              className="w-full min-h-[36px] rounded-lg bg-sky-400 hover:bg-sky-300 text-sky-deep font-semibold text-sm transition-colors"
            >
              Abrir previsão completa →
            </button>
          </div>
        ) : (
          <p className="text-xs text-cloud-dim">
            Nenhum destino com SIM/PROVÁVEL neste recorte de data.
          </p>
        )}

        {/* Top 5 selecionáveis por teclado */}
        {items.length > 1 && (
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-widest text-cloud-dim/70">
              Top 5 no mapa
            </div>
            <div className="flex flex-wrap gap-1">
              {items.slice(0, 5).map((it) => {
                const selected = activeItem?.mountain.id === it.mountain.id;
                return (
                  <button
                    key={it.mountain.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveId(it.mountain.id)}
                    className={`min-h-[26px] px-2 py-0.5 rounded text-[11px] border transition-colors ${
                      selected
                        ? 'bg-sky-400/25 border-sky-300 text-white font-semibold'
                        : 'bg-sky-deep/60 border-sky-soft/50 text-cloud-dim hover:text-cloud'
                    }`}
                  >
                    {it.mountain.name} ({Math.round(it.bestDay.score * 100)}%)
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </figure>
  );
}
