import type { Verdict as V } from '../types';

const STYLES: Record<
  V,
  { bg: string; text: string; ring: string; bar: string; label: string; symbol: string }
> = {
  SIM: {
    bg: 'bg-emerald-500/20 border-emerald-400/50',
    text: 'text-emerald-200',
    ring: '#34d399',
    bar: 'bg-emerald-400',
    label: 'SIM',
    symbol: '☁',
  },
  PROVAVEL: {
    bg: 'bg-sky-500/20 border-sky-400/50',
    text: 'text-sky-200',
    ring: '#38bdf8',
    bar: 'bg-sky-400',
    label: 'PROVÁVEL',
    symbol: '⛅',
  },
  TALVEZ: {
    bg: 'bg-amber-500/20 border-amber-400/50',
    text: 'text-amber-200',
    ring: '#fbbf24',
    bar: 'bg-amber-400',
    label: 'TALVEZ',
    symbol: '◐',
  },
  NAO: {
    bg: 'bg-slate-700/50 border-slate-500/50',
    text: 'text-slate-200',
    ring: '#64748b',
    bar: 'bg-slate-400',
    label: 'NÃO',
    symbol: '○',
  },
};

export function verdictBarClass(verdict: V): string {
  return STYLES[verdict].bar;
}

export function verdictHex(verdict: V): string {
  return STYLES[verdict].ring;
}

interface Props {
  verdict: V;
  size?: 'xs' | 'sm' | 'lg';
}

export function VerdictBadge({ verdict, size = 'sm' }: Props): JSX.Element {
  const s = STYLES[verdict];
  const sizes =
    size === 'lg'
      ? 'px-4 py-1.5 text-lg sm:text-xl font-bold tracking-wide'
      : size === 'xs'
        ? 'px-2 py-0.5 text-[11px] font-bold tracking-wider'
        : 'px-2.5 py-0.5 text-xs font-bold tracking-wider';
  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-full whitespace-nowrap ${s.bg} ${s.text} ${sizes}`}
    >
      <span aria-hidden="true">{s.symbol}</span>
      {s.label}
    </span>
  );
}

export function ScoreRing({
  score,
  verdict,
}: {
  score: number;
  verdict: V;
}): JSX.Element {
  const pct = Math.max(0, Math.min(100, Math.round(score * 100)));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - pct / 100);
  const stroke = verdictHex(verdict);

  return (
    <div className="relative inline-flex items-center justify-center w-24 h-24 flex-shrink-0">
      <svg
        viewBox="0 0 88 88"
        className="w-24 h-24 -rotate-90"
        role="img"
        aria-label={`Probabilidade de mar de nuvens: ${pct}%`}
      >
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.18)"
          strokeWidth="7"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold tracking-tight text-cloud font-mono leading-none">
          {pct}%
        </span>
        <span className="text-[10px] uppercase tracking-widest text-cloud-dim/80 mt-0.5">
          índice
        </span>
      </div>
    </div>
  );
}
