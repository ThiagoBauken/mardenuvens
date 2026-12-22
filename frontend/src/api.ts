import type {
  CustomPlace,
  ForecastResponse,
  GeocodingPlace,
  HighlightsResponse,
  MountainPublic,
  NewReport,
  Report,
  ReportsForDateResponse,
} from './types';
import {
  addLocalReport,
  fetchLiveForecastById,
  fetchLiveForecastForCustomPlace,
  fetchStaticHighlights,
  getCatalogMountains,
  getLocalReportsForDate,
  isStaticRuntime,
  searchBrazilPlaces,
} from './lib/clientEngine';

let detectedStaticFallback = isStaticRuntime();

export function isStaticMode(): boolean {
  return detectedStaticFallback;
}

export async function fetchMountains(): Promise<MountainPublic[]> {
  if (detectedStaticFallback) {
    return getCatalogMountains();
  }
  try {
    const res = await fetch('/api/mountains');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as MountainPublic[];
  } catch {
    // Fallback resiliente: se o frontend estiver servindo estático sem backend, entra em modo ao vivo.
    detectedStaticFallback = true;
    return getCatalogMountains();
  }
}

export async function fetchForecast(id: string): Promise<ForecastResponse> {
  if (detectedStaticFallback) {
    return fetchLiveForecastById(id);
  }
  try {
    const res = await fetch(`/api/forecast/${encodeURIComponent(id)}`);
    if (!res.ok) {
      if (res.status === 404 || res.status >= 500) {
        return fetchLiveForecastById(id);
      }
      let detail = '';
      try {
        const body = await res.json();
        detail = body?.error ?? '';
      } catch {
        // ignore
      }
      throw new Error(detail || `HTTP ${res.status}`);
    }
    return (await res.json()) as ForecastResponse;
  } catch (err) {
    // Se /api não existe ou falhou rede local, tenta Open-Meteo direto
    try {
      return await fetchLiveForecastById(id);
    } catch {
      throw err;
    }
  }
}

export async function fetchCustomForecast(place: CustomPlace): Promise<ForecastResponse> {
  // Busca livre sempre roda direto na Open-Meteo (ECMWF / best_match)
  return fetchLiveForecastForCustomPlace(place);
}

export async function searchPlacesInBrazil(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodingPlace[]> {
  return searchBrazilPlaces(query, signal);
}

export async function fetchHighlights(): Promise<HighlightsResponse> {
  if (detectedStaticFallback) {
    return fetchStaticHighlights();
  }
  try {
    const res = await fetch('/api/highlights');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as HighlightsResponse;
    return { ...data, source: 'server' };
  } catch {
    return fetchStaticHighlights();
  }
}

export async function fetchReportsForDate(
  id: string,
  date: string,
): Promise<ReportsForDateResponse> {
  if (detectedStaticFallback || id.startsWith('custom:')) {
    return getLocalReportsForDate(id, date);
  }
  try {
    const res = await fetch(
      `/api/reports/${encodeURIComponent(id)}/${encodeURIComponent(date)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ReportsForDateResponse;
    return { ...data, storageMode: 'server' };
  } catch {
    return getLocalReportsForDate(id, date);
  }
}

export async function postReport(input: NewReport): Promise<Report> {
  if (detectedStaticFallback || input.mountainId.startsWith('custom:')) {
    return addLocalReport(input);
  }
  const res = await fetch('/api/reports', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body?.error ?? '';
    } catch {
      // ignore
    }
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return res.json();
}
