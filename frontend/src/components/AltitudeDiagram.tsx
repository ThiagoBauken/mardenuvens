import type { RawMetrics, ScoreComponents } from '../types';

interface Props {
  elevationM: number;
  raw: RawMetrics;
  components: ScoreComponents;
}

const FACTOR_META: Array<{ key: keyof ScoreComponents; label: string; hint: string }> = [
  { key: 'inversion', label: 'Inversão térmica', hint: 'Ar mais quente acima prendendo as nuvens' },
  { key: 'humidityBelow', label: 'Umidade abaixo', hint: 'Saturação nos vales para formar o manto' },
  { key: 'dryAbove', label: 'Ar seco no cume', hint: 'Cume acima da camada úmida' },
  { key: 'lowCover', label: 'Nuvens baixas', hint: 'Cobertura do mar de nuvens' },
  { key: 'skyClearAloft', label: 'Céu limpo acima', hint: 'Poucas nuvens médias/altas tampando o sol' },
  { key: 'wind', label: 'Vento calmo', hint: 'Sem vento forte para rasgar a inversão' },
  { key: 'baseBelow', label: 'Base abaixo do cume', hint: 'Teto das nuvens abaixo da sua altitude' },
];

function barTone(v: number): { bar: string; text: string } {
  if (v >= 0.7) return { bar: 'bg-emerald-400', text: 'text-emerald-300' };
  if (v >= 0.45) return { bar: 'bg-sky-400', text: 'text-sky-300' };
  if (v >= 0.25) return { bar: 'bg-amber-400', text: 'text-amber-300' };
  return { bar: 'bg-slate-500', text: 'text-slate-400' };
}

export function AltitudeDiagram({ elevationM, raw, components }: Props): JSX.Element {
  const cloudBase = Math.max(0, raw.cloudBaseEstM);
  const maxAlt = Math.max(elevationM * 1.35, cloudBase * 1.25, 1000);
  const summitY = 148 - (elevationM / maxAlt) * 114;
  const cloudY = Math.max(24, Math.min(144, 148 - (cloudBase / maxAlt) * 114));
  const cloudsBelowSummit = cloudBase <= elevationM;

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      {/* Corte vertical da montanha vs. base das nuvens */}
      <figure className="rounded-xl border border-sky-soft/40 bg-sky-deep/60 p-4 flex flex-col justify-between">
        <div>
          <figcaption className="text-xs font-bold uppercase tracking-widest text-cloud-dim mb-2">
            Perfil da camada
          </figcaption>
          <svg
            viewBox="0 0 240 164"
            className="w-full h-auto"
            role="img"
            aria-label={`Cume a ${elevationM} metros e base estimada das nuvens a ${cloudBase} metros (${cloudsBelowSummit ? 'abaixo do cume' : 'acima do cume'}).`}
          >
            <defs>
              <linearGradient id="mntSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0f2544" />
                <stop offset="100%" stopColor="#173052" />
              </linearGradient>
              <linearGradient id="mntBody" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#334e70" />
                <stop offset="100%" stopColor="#122136" />
              </linearGradient>
            </defs>

            <rect x="0" y="0" width="240" height="164" rx="10" fill="url(#mntSky)" />

            {/* Camada de nuvens altas se houver */}
            {raw.cloudCoverHigh + raw.cloudCoverMid > 55 && (
              <path
                d="M14 22 Q48 14 86 21 Q124 13 166 21 Q202 15 228 22"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.45"
              />
            )}

            {/* Montanha */}
            <path
              d={`M8 152 L66 ${Math.min(144, summitY + 42)} L118 ${summitY} L168 ${Math.min(144, summitY + 38)} L232 152 Z`}
              fill="url(#mntBody)"
              stroke="#64748b"
              strokeWidth="1.2"
            />

            {/* Camada de nuvens baixas */}
            <g opacity={Math.max(0.28, Math.min(0.92, raw.cloudCoverLow / 100 + 0.25))}>
              <rect
                x="6"
                y={cloudY - 6}
                width="228"
                height="16"
                rx="8"
                fill={cloudsBelowSummit ? '#e0f2fe' : '#cbd5e1'}
                opacity="0.82"
              />
              <path
                d={`M12 ${cloudY - 4} Q40 ${cloudY - 14} 70 ${cloudY - 5} Q104 ${cloudY - 15} 142 ${cloudY - 5} Q178 ${cloudY - 14} 226 ${cloudY - 4}`}
                fill={cloudsBelowSummit ? '#f0f9ff' : '#e2e8f0'}
                opacity="0.9"
              />
            </g>

            {/* Marcador do cume */}
            <circle cx="118" cy={summitY} r="3.5" fill="#34d399" stroke="#081221" strokeWidth="1.5" />
            <line
              x1="124"
              y1={summitY}
              x2="232"
              y2={summitY}
              stroke="#34d399"
              strokeWidth="1"
              strokeDasharray="2 2"
              opacity="0.7"
            />
            <text x="230" y={Math.max(14, summitY - 4)} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#6ee7b7">
              Cume {elevationM}m
            </text>

            {/* Rótulo da base das nuvens */}
            <text
              x="12"
              y={Math.min(156, cloudY + 21)}
              fontSize="9"
              fontWeight="600"
              fill={cloudsBelowSummit ? '#bae6fd' : '#fcd34d'}
            >
              Base ~{cloudBase}m ({raw.cloudCoverLow}% baixas)
            </text>
          </svg>
        </div>

        <p className="mt-2.5 text-xs text-cloud-dim leading-snug">
          {cloudsBelowSummit ? (
            <>
              <span className="text-emerald-300 font-semibold">Cume acima da base:</span> diferença estimada de{' '}
              <strong className="text-cloud">+{Math.round(elevationM - cloudBase)}m</strong> sobre a camada baixa.
            </>
          ) : (
            <>
              <span className="text-amber-300 font-semibold">Base acima do cume:</span> nuvens estimadas ~
              <strong className="text-cloud">{Math.round(cloudBase - elevationM)}m</strong> acima do pico.
            </>
          )}
        </p>
      </figure>

      {/* 7 fatores do score */}
      <div className="rounded-xl border border-sky-soft/40 bg-sky-deep/60 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-widest text-cloud-dim">
            Os 7 fatores do índice (hora-pico)
          </h3>
          <span className="text-[11px] text-cloud-dim/70 font-mono">0% → 100%</span>
        </div>
        <ul className="space-y-2">
          {FACTOR_META.map(({ key, label, hint }) => {
            const val = components[key] ?? 0;
            const pct = Math.round(val * 100);
            const tone = barTone(val);
            return (
              <li key={key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-cloud" title={hint}>
                    {label}
                  </span>
                  <span className={`font-mono font-bold ${tone.text}`}>{pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-sky-mid overflow-hidden">
                  <div
                    className={`h-full rounded-full ${tone.bar}`}
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
