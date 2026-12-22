import { MOUNTAINS, getMountainById } from '@engine/data/mountains';
import {
  fetchForecast as openMeteoFetch,
  fetchForecastBatch as openMeteoFetchBatch,
  OpenMeteoError,
} from '@engine/providers/openMeteo';
import { scoreAllHours } from '@engine/analysis/seaOfClouds';
import { buildDailyForecasts } from '@engine/analysis/windowSelect';
import { getProfile } from '@engine/analysis/profiles';
import type { Mountain, ClimateProfile, ParsedForecast, DayForecast } from '@engine/types';
import type {
  CustomPlace,
  ForecastResponse,
  GeocodingPlace,
  HighlightItem,
  HighlightsResponse,
  MountainPublic,
  NewReport,
  Report,
  ReportsForDateResponse,
} from '../types';

const FORECAST_CACHE_PREFIX = 'ceunuvens:fc:v2:';
const HIGHLIGHTS_CACHE_KEY = 'ceunuvens:hl:v2';
const LOCAL_REPORTS_KEY = 'ceunuvens:reports:v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 min no browser
const SNAPSHOT_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12h p/ highlights.json pré-gerado

/** 20 destinos icônicos representativos para fallback rápido se highlights.json não estiver presente. */
const FEATURED_SAMPLE_IDS = [
  'morro-da-igreja',
  'cambirela',
  'itaimbezinho',
  'canion-fortaleza',
  'serra-do-rio-do-rastro',
  'pedra-do-bau',
  'pico-da-bandeira',
  'pico-das-agulhas-negras',
  'pico-parana',
  'morro-do-anhangava',
  'pedra-da-gavea',
  'pedra-grande-atibaia',
  'pedra-da-mina',
  'morro-do-pai-inacio',
  'pico-do-itacolomi',
  'pico-alto-guaramiranga',
  'monte-roraima',
  'pico-da-neblina',
  'mirante-da-janela',
  'serra-da-canastra',
];

const memForecast = new Map<string, { value: ForecastResponse; expiresAt: number }>();
const inFlightForecast = new Map<string, Promise<ForecastResponse>>();

export function isStaticRuntime(): boolean {
  if (import.meta.env.VITE_STATIC_MODE === 'true') return true;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('.github.io') || host === 'github.io') return true;
  }
  return false;
}

export function getCatalogMountains(): MountainPublic[] {
  return MOUNTAINS.map((m) => ({
    id: m.id,
    name: m.name,
    city: m.city,
    state: m.state,
    lat: m.lat,
    lon: m.lon,
    elevationM: m.elevationM,
    type: m.type,
    climate: m.climate,
    tags: m.tags ?? [],
  }));
}

function readLocalCache<T>(key: string, allowStale = false): { value: T; stale: boolean } | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { value: T; expiresAt: number };
    const stale = Date.now() > parsed.expiresAt;
    if (stale && !allowStale) return null;
    return { value: parsed.value, stale };
  } catch {
    return null;
  }
}

function writeLocalCache<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): void {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ value, expiresAt: Date.now() + ttlMs }),
    );
  } catch {
    // quota excedida ou modo privado
  }
}

function buildClientForecastResponse(
  mountain: Mountain,
  parsed: ParsedForecast,
  model: string,
): ForecastResponse {
  const scores = scoreAllHours(parsed.hours, mountain);
  const days = buildDailyForecasts(scores, mountain, parsed.daily);
  const profile = getProfile(mountain.climate);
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
    climateDescription: profile.description,
    model,
    generatedAt: new Date().toISOString(),
    days,
  };
}

export async function fetchLiveForecastForMountain(
  mountain: Mountain,
  cacheKey = mountain.id,
): Promise<ForecastResponse> {
  const memHit = memForecast.get(cacheKey);
  if (memHit && Date.now() < memHit.expiresAt) return memHit.value;

  const lsHit = readLocalCache<ForecastResponse>(FORECAST_CACHE_PREFIX + cacheKey);
  if (lsHit) {
    memForecast.set(cacheKey, { value: lsHit.value, expiresAt: Date.now() + CACHE_TTL_MS });
    return lsHit.value;
  }

  const existing = inFlightForecast.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    let parsed: ParsedForecast;
    let model = 'ecmwf_ifs025';
    try {
      parsed = await openMeteoFetch(mountain.lat, mountain.lon, { model: 'ecmwf_ifs025' });
    } catch (err) {
      if (err instanceof OpenMeteoError) {
        try {
          model = 'best_match';
          parsed = await openMeteoFetch(mountain.lat, mountain.lon, { model: 'best_match' });
        } catch (fallbackErr) {
          // Modo trilha/offline: se já tínhamos uma previsão salva, devolve marcada como offline
          const staleHit = readLocalCache<ForecastResponse>(
            FORECAST_CACHE_PREFIX + cacheKey,
            true,
          );
          if (staleHit) {
            return { ...staleHit.value, staleOffline: true };
          }
          throw fallbackErr;
        }
      } else {
        throw err;
      }
    }
    const resp = buildClientForecastResponse(mountain, parsed, model);
    memForecast.set(cacheKey, { value: resp, expiresAt: Date.now() + CACHE_TTL_MS });
    writeLocalCache(FORECAST_CACHE_PREFIX + cacheKey, resp);
    return resp;
  })().finally(() => {
    inFlightForecast.delete(cacheKey);
  });

  inFlightForecast.set(cacheKey, promise);
  return promise;
}

export async function fetchLiveForecastById(id: string): Promise<ForecastResponse> {
  const mountain = getMountainById(id);
  if (!mountain) {
    throw new Error('Destino não encontrado no catálogo.');
  }
  return fetchLiveForecastForMountain(mountain, mountain.id);
}

/**
 * Infere o perfil climático brasileiro aproximado para qualquer coordenada
 * pesquisada livremente pelo usuário.
 */
export function inferClimateProfile(
  lat: number,
  lon: number,
  elevationM: number,
): ClimateProfile {
  if (lat > -9 && lon < -48) return 'equatorial-amazonico';
  if (lat > -16 && lon > -44 && elevationM < 900) return 'semiarido';
  if (lat <= -24) return 'subtropical-umido';
  if (lat <= -18 && lon > -46.5 && elevationM < 600) return 'tropical-litoraneo';
  if (lat <= -16 && lon > -48 && elevationM >= 800) return 'tropical-de-altitude';
  return 'cerrado-altitude';
}

export async function fetchLiveForecastForCustomPlace(
  place: CustomPlace,
): Promise<ForecastResponse> {
  const safeLat = Math.round(place.lat * 10000) / 10000;
  const safeLon = Math.round(place.lon * 10000) / 10000;
  const safeElev = Math.max(0, Math.round(place.elevationM));
  const id = `custom:${safeLat},${safeLon},${safeElev}`;
  const mountain: Mountain = {
    id,
    name: place.name,
    city: place.name,
    state: place.state || 'BR',
    lat: safeLat,
    lon: safeLon,
    elevationM: safeElev,
    type: safeElev >= 1200 ? 'pico' : safeElev >= 600 ? 'serra' : 'mirante',
    climate: inferClimateProfile(safeLat, safeLon, safeElev),
    tags: ['busca-livre'],
  };
  return fetchLiveForecastForMountain(mountain, id);
}

const STATE_NAME_TO_UF: Record<string, string> = {
  acre: 'AC', alagoas: 'AL', amapa: 'AP', amazonas: 'AM', bahia: 'BA',
  ceara: 'CE', 'distrito federal': 'DF', 'espirito santo': 'ES', goias: 'GO',
  maranhao: 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS',
  'minas gerais': 'MG', para: 'PA', paraiba: 'PB', parana: 'PR',
  pernambuco: 'PE', piaui: 'PI', 'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN', 'rio grande do sul': 'RS', rondonia: 'RO',
  roraima: 'RR', 'santa catarina': 'SC', 'sao paulo': 'SP', sergipe: 'SE',
  tocantins: 'TO',
};

function adminToUf(admin1?: string): string {
  if (!admin1) return 'BR';
  const norm = admin1
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  return STATE_NAME_TO_UF[norm] ?? admin1.slice(0, 2).toUpperCase();
}

/**
 * Busca qualquer cidade, pico ou serra no Brasil usando Open-Meteo Geocoding API
 * (+ Open-Meteo Elevation API quando a altitude vier zerada/ausente).
 * 100% gratuito, sem API key, com CORS aberto.
 */
export async function searchBrazilPlaces(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodingPlace[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const params = new URLSearchParams({
    name: q,
    count: '6',
    language: 'pt',
    format: 'json',
    countryCode: 'BR',
  });
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, {
    signal,
  });
  if (!res.ok) throw new Error(`Falha na busca Open-Meteo (HTTP ${res.status})`);
  const data = (await res.json()) as {
    results?: Array<{
      id: number;
      name: string;
      admin1?: string;
      latitude: number;
      longitude: number;
      elevation?: number;
    }>;
  };
  const list = data.results ?? [];
  if (list.length === 0) return [];

  const places: GeocodingPlace[] = list.map((r) => ({
    id: r.id,
    name: r.name,
    admin1: adminToUf(r.admin1),
    lat: r.latitude,
    lon: r.longitude,
    elevationM: typeof r.elevation === 'number' && r.elevation > 0 ? Math.round(r.elevation) : 0,
  }));

  // Se algum resultado veio sem altitude, completa em batch via Elevation API
  const needElev = places.filter((p) => p.elevationM === 0);
  if (needElev.length > 0) {
    try {
      const elevParams = new URLSearchParams({
        latitude: needElev.map((p) => p.lat.toFixed(4)).join(','),
        longitude: needElev.map((p) => p.lon.toFixed(4)).join(','),
      });
      const elevRes = await fetch(`https://api.open-meteo.com/v1/elevation?${elevParams}`, {
        signal,
      });
      if (elevRes.ok) {
        const elevData = (await elevRes.json()) as { elevation?: number[] };
        needElev.forEach((p, idx) => {
          const val = elevData.elevation?.[idx];
          if (typeof val === 'number' && Number.isFinite(val)) {
            p.elevationM = Math.max(0, Math.round(val));
          }
        });
      }
    } catch {
      // mantém 0m se falhar
    }
  }

  return places;
}

function getTodayBrtDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function pickBestHighlight(forecast: ForecastResponse): HighlightItem | null {
  const todayStr = getTodayBrtDate();
  const candidates = forecast.days.filter(
    (d) => d.date >= todayStr && (d.verdict === 'SIM' || d.verdict === 'PROVAVEL'),
  );
  if (candidates.length === 0) return null;

  const best = candidates.reduce<DayForecast>((acc, cur) => {
    if (cur.score > acc.score) return cur;
    if (cur.score === acc.score && cur.date < acc.date) return cur;
    return acc;
  }, candidates[0]!);

  return {
    mountain: forecast.mountain,
    bestDay: {
      date: best.date,
      verdict: best.verdict,
      score: best.score,
      bestWindow: best.bestWindow,
      sunrise: best.sun?.sunrise,
    },
  };
}

/**
 * Highlights no modo estático / GitHub Pages:
 *   1. Tenta o arquivo `highlights.json` pré-gerado pelo GitHub Actions (154 destinos, <50ms).
 *   2. Se ausente ou expirado (>12h), varre 20 picos icônicos ao vivo em 1 única requisição Open-Meteo!
 */
export async function fetchStaticHighlights(): Promise<HighlightsResponse> {
  // 1) Snapshot pré-gerado no GitHub Pages (atualizado a cada 6h pelo GitHub Actions)
  try {
    const base = import.meta.env.BASE_URL || '/';
    const res = await fetch(`${base}highlights.json`, { cache: 'no-cache' });
    if (res.ok) {
      const snap = (await res.json()) as HighlightsResponse;
      const age = Date.now() - new Date(snap.generatedAt).getTime();
      if (Array.isArray(snap.destinations) && Number.isFinite(age) && age < SNAPSHOT_MAX_AGE_MS) {
        return { ...snap, source: 'snapshot' };
      }
    }
  } catch {
    // fallback para amostra ao vivo
  }

  // 2) Cache local de amostra ao vivo
  const cached = readLocalCache<HighlightsResponse>(HIGHLIGHTS_CACHE_KEY);
  if (cached) return cached.value;

  // 3) Varredura ao vivo batched (1 única request HTTP para 20 picos icônicos)
  const sample = FEATURED_SAMPLE_IDS.map((id) => getMountainById(id)).filter(
    (m): m is Mountain => Boolean(m),
  );
  let parsedList: ParsedForecast[];
  try {
    parsedList = await openMeteoFetchBatch(
      sample.map((m) => ({ lat: m.lat, lon: m.lon })),
      { model: 'ecmwf_ifs025' },
    );
  } catch (err) {
    const stale = readLocalCache<HighlightsResponse>(HIGHLIGHTS_CACHE_KEY, true);
    if (stale) return stale.value;
    throw err;
  }

  const items: HighlightItem[] = [];
  sample.forEach((m, idx) => {
    const parsed = parsedList[idx];
    if (!parsed) return;
    const fc = buildClientForecastResponse(m, parsed, 'ecmwf_ifs025');
    // Aproveita e já aquece o cache individual!
    memForecast.set(m.id, { value: fc, expiresAt: Date.now() + CACHE_TTL_MS });
    const item = pickBestHighlight(fc);
    if (item) items.push(item);
  });

  items.sort((a, b) => {
    if (b.bestDay.score !== a.bestDay.score) return b.bestDay.score - a.bestDay.score;
    return a.bestDay.date.localeCompare(b.bestDay.date);
  });

  const result: HighlightsResponse = {
    generatedAt: new Date().toISOString(),
    count: items.length,
    destinations: items,
    source: 'live-sample',
  };
  writeLocalCache(HIGHLIGHTS_CACHE_KEY, result);
  return result;
}

// ── Diário local de relatos (modo GitHub Pages / sem backend SQLite) ────────

function readAllLocalReports(): Report[] {
  try {
    const raw = localStorage.getItem(LOCAL_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Report[]) : [];
  } catch {
    return [];
  }
}

export function getLocalReportsForDate(
  mountainId: string,
  date: string,
): ReportsForDateResponse {
  const matching = readAllLocalReports()
    .filter((r) => r.mountainId === mountainId && r.reportDate === date)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let yes = 0;
  let no = 0;
  for (const r of matching) {
    if (r.happened) yes++;
    else no++;
  }
  return { reports: matching, summary: { yes, no }, storageMode: 'local' };
}

export function addLocalReport(input: NewReport): Report {
  const all = readAllLocalReports();
  const created: Report = {
    id: Date.now(),
    mountainId: input.mountainId,
    reportDate: input.reportDate,
    happened: input.happened,
    comment: input.comment?.trim() || null,
    authorName: input.authorName?.trim() || null,
    createdAt: new Date().toISOString(),
  };
  all.unshift(created);
  try {
    localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(all.slice(0, 200)));
  } catch {
    // ignore
  }
  return created;
}
