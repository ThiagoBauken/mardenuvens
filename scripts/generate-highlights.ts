/**
 * Gera um snapshot estático `highlights.json` varrendo TODOS os destinos do
 * catálogo em batches na Open-Meteo (ECMWF IFS 0.25°).
 *
 * Usado pelo workflow de GitHub Pages (no deploy e a cada 6h via cron) para
 * que o carrossel "Pode rolar mar de nuvens" carregue instantaneamente (<50ms)
 * com dados reais de todos os 154 destinos brasileiros, sem precisar de servidor.
 *
 * Uso:
 *   npx tsx scripts/generate-highlights.ts --out frontend/dist/highlights.json
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { MOUNTAINS } from '../backend/src/data/mountains.js';
import { fetchForecastBatch, fetchForecast } from '../backend/src/providers/openMeteo.js';
import { scoreAllHours } from '../backend/src/analysis/seaOfClouds.js';
import { buildDailyForecasts } from '../backend/src/analysis/windowSelect.js';
import type { DayForecast, Mountain, MountainPublic, BestWindow, Verdict } from '../backend/src/types.js';

interface HighlightItem {
  mountain: MountainPublic;
  bestDay: {
    date: string;
    verdict: Verdict;
    score: number;
    bestWindow: BestWindow | null;
    sunrise?: string;
  };
}

const BATCH_SIZE = 20;

function getTodayBrtDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseOutArg(): string {
  const idx = process.argv.indexOf('--out');
  if (idx !== -1 && process.argv[idx + 1]) {
    return resolve(process.cwd(), process.argv[idx + 1]!);
  }
  return resolve(process.cwd(), 'frontend/dist/highlights.json');
}

function pickBestHighlight(mountain: Mountain, days: DayForecast[], todayStr: string): HighlightItem | null {
  const candidates = days.filter(
    (d) => d.date >= todayStr && (d.verdict === 'SIM' || d.verdict === 'PROVAVEL'),
  );
  if (candidates.length === 0) return null;

  const best = candidates.reduce<DayForecast>((acc, cur) => {
    if (cur.score > acc.score) return cur;
    if (cur.score === acc.score && cur.date < acc.date) return cur;
    return acc;
  }, candidates[0]!);

  return {
    mountain: {
      id: mountain.id,
      name: mountain.name,
      city: mountain.city,
      state: mountain.state,
      lat: mountain.lat,
      lon: mountain.lon,
      elevationM: mountain.elevationM,
      type: mountain.type,
      climate: mountain.climate,
      tags: mountain.tags ?? [],
    },
    bestDay: {
      date: best.date,
      verdict: best.verdict,
      score: best.score,
      bestWindow: best.bestWindow,
      sunrise: best.sun?.sunrise,
    },
  };
}

async function main(): Promise<void> {
  const outFile = parseOutArg();
  const todayStr = getTodayBrtDate();
  const items: HighlightItem[] = [];
  let scanned = 0;

  const batches: Mountain[][] = [];
  for (let i = 0; i < MOUNTAINS.length; i += BATCH_SIZE) {
    batches.push(MOUNTAINS.slice(i, i + BATCH_SIZE));
  }

  console.log(`☁️  Varrendo ${MOUNTAINS.length} destinos em ${batches.length} lotes na Open-Meteo (data BRT: ${todayStr})...`);

  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b]!;
    try {
      const results = await fetchForecastBatch(
        batch.map((m) => ({ lat: m.lat, lon: m.lon })),
        { model: 'ecmwf_ifs025' },
      );
      for (let i = 0; i < batch.length; i++) {
        const m = batch[i]!;
        const parsed = results[i];
        if (!parsed) continue;
        scanned++;
        const scored = scoreAllHours(parsed.hours, m);
        const days = buildDailyForecasts(scored, m, parsed.daily);
        const hl = pickBestHighlight(m, days, todayStr);
        if (hl) items.push(hl);
      }
    } catch (err) {
      console.warn(`⚠️  Lote ${b + 1} falhou com ecmwf_ifs025, tentando fallback individual:`, (err as Error).message);
      for (const m of batch) {
        try {
          const parsed = await fetchForecast(m.lat, m.lon, { model: 'best_match' });
          scanned++;
          const scored = scoreAllHours(parsed.hours, m);
          const days = buildDailyForecasts(scored, m, parsed.daily);
          const hl = pickBestHighlight(m, days, todayStr);
          if (hl) items.push(hl);
        } catch {
          // segue com o restante
        }
      }
    }
    // Pequena pausa entre lotes pra respeitar rate-limit da Open-Meteo
    if (b < batches.length - 1) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  items.sort((a, b) => {
    if (b.bestDay.score !== a.bestDay.score) return b.bestDay.score - a.bestDay.score;
    return a.bestDay.date.localeCompare(b.bestDay.date);
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    scanned,
    count: items.length,
    destinations: items,
  };

  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(payload), 'utf8');
  console.log(`✅ Gerado ${outFile}: ${items.length} destaques encontrados em ${scanned}/${MOUNTAINS.length} destinos.`);
}

main().catch((err) => {
  console.error('❌ Erro ao gerar highlights.json:', err);
  process.exit(1);
});
