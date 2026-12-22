import { useEffect, useId, useMemo, useState } from 'react';
import type { CustomPlace, GeocodingPlace, MountainPublic } from '../types';
import { fetchMountains, searchPlacesInBrazil } from '../api';
import { useFavorites } from '../lib/favorites';
import { FavoriteStar } from './FavoriteStar';

interface Props {
  onSelect: (id: string) => void;
  onSelectCustom: (place: CustomPlace) => void;
  onCompare: (ids: string[]) => void;
}

type RegionKey = '' | 'Sul' | 'Sudeste' | 'Nordeste' | 'Centro-Oeste' | 'Norte';

const STATE_NAMES: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AM: 'Amazonas', AP: 'Amapá', BA: 'Bahia',
  CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás',
  MA: 'Maranhão', MG: 'Minas Gerais', MS: 'Mato Grosso do Sul', MT: 'Mato Grosso',
  PA: 'Pará', PB: 'Paraíba', PE: 'Pernambuco', PI: 'Piauí', PR: 'Paraná',
  RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RO: 'Rondônia', RR: 'Roraima',
  RS: 'Rio Grande do Sul', SC: 'Santa Catarina', SE: 'Sergipe', SP: 'São Paulo',
  TO: 'Tocantins',
};

const STATE_REGION: Record<string, RegionKey> = {
  PR: 'Sul', RS: 'Sul', SC: 'Sul',
  ES: 'Sudeste', MG: 'Sudeste', RJ: 'Sudeste', SP: 'Sudeste',
  AL: 'Nordeste', BA: 'Nordeste', CE: 'Nordeste', MA: 'Nordeste',
  PB: 'Nordeste', PE: 'Nordeste', PI: 'Nordeste', RN: 'Nordeste', SE: 'Nordeste',
  DF: 'Centro-Oeste', GO: 'Centro-Oeste', MS: 'Centro-Oeste', MT: 'Centro-Oeste',
  AC: 'Norte', AM: 'Norte', AP: 'Norte', PA: 'Norte', RO: 'Norte', RR: 'Norte', TO: 'Norte',
};

const REGIONS: Array<{ key: RegionKey; label: string }> = [
  { key: '', label: 'Todas' },
  { key: 'Sul', label: 'Sul' },
  { key: 'Sudeste', label: 'Sudeste' },
  { key: 'Nordeste', label: 'Nordeste' },
  { key: 'Centro-Oeste', label: 'Centro-Oeste' },
  { key: 'Norte', label: 'Norte' },
];

const TYPE_LABELS: Record<string, string> = {
  morro: 'Morro',
  pico: 'Pico',
  serra: 'Serra',
  canion: 'Cânion',
  chapada: 'Chapada',
  mirante: 'Mirante',
  tepui: 'Tepui',
  pedra: 'Pedra',
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function MountainPicker({
  onSelect,
  onSelectCustom,
  onCompare,
}: Props): JSX.Element {
  const [mountains, setMountains] = useState<MountainPublic[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<RegionKey>('');
  const [stateFilter, setStateFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [compareMode, setCompareMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'loading' | 'error'>('idle');

  // Busca livre via Open-Meteo Geocoding + Elevation
  const [livePlaces, setLivePlaces] = useState<GeocodingPlace[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const { favorites } = useFavorites();
  const searchId = useId();
  const stateId = useId();
  const typeId = useId();

  useEffect(() => {
    let cancelled = false;
    fetchMountains()
      .then((d) => {
        if (!cancelled) setMountains(d);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounce da busca livre na Open-Meteo quando a consulta tiver >= 3 caracteres
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setLivePlaces([]);
      setLiveError(null);
      setLiveLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLiveLoading(true);
      setLiveError(null);
      searchPlacesInBrazil(trimmed, controller.signal)
        .then((places) => setLivePlaces(places))
        .catch((err: Error) => {
          if (err.name !== 'AbortError') setLiveError(err.message);
        })
        .finally(() => setLiveLoading(false));
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const distanceById = useMemo(() => {
    if (!userCoords || !mountains) return null;
    const map = new Map<string, number>();
    for (const m of mountains) {
      map.set(m.id, haversineKm(userCoords.lat, userCoords.lon, m.lat, m.lon));
    }
    return map;
  }, [userCoords, mountains]);

  const filtered = useMemo(() => {
    if (!mountains) return [];
    const q = normalizeText(query);
    const list = mountains.filter((m) => {
      if (regionFilter && STATE_REGION[m.state] !== regionFilter) return false;
      if (stateFilter && m.state !== stateFilter) return false;
      if (typeFilter && m.type !== typeFilter) return false;
      if (!q) return true;
      const hay = normalizeText(
        `${m.name} ${m.city} ${m.state} ${STATE_NAMES[m.state] ?? ''} ${m.type} ${m.tags.join(' ')}`,
      );
      return hay.includes(q);
    });

    if (distanceById) {
      return [...list].sort((a, b) => (distanceById.get(a.id) ?? 99999) - (distanceById.get(b.id) ?? 99999));
    }
    return list;
  }, [mountains, query, regionFilter, stateFilter, typeFilter, distanceById]);

  const favoriteList = useMemo(() => {
    return filtered.filter((m) => favorites.has(m.id));
  }, [filtered, favorites]);

  const grouped = useMemo(() => {
    if (distanceById) {
      // Quando ordenado por proximidade, mantém lista contínua ordenada por km
      return [['PERTO', filtered.filter((m) => !favorites.has(m.id))] as const].filter(
        ([, list]) => list.length > 0,
      );
    }
    const map = new Map<string, MountainPublic[]>();
    for (const m of filtered) {
      if (favorites.has(m.id)) continue;
      let arr = map.get(m.state);
      if (!arr) {
        arr = [];
        map.set(m.state, arr);
      }
      arr.push(m);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered, favorites, distanceById]);

  const states = useMemo(() => {
    if (!mountains) return [];
    return Array.from(
      new Set(
        mountains
          .filter((m) => !regionFilter || STATE_REGION[m.state] === regionFilter)
          .map((m) => m.state),
      ),
    ).sort();
  }, [mountains, regionFilter]);

  const types = useMemo(() => {
    if (!mountains) return [];
    return Array.from(new Set(mountains.map((m) => m.type))).sort();
  }, [mountains]);

  const handleClick = (id: string): void => {
    if (compareMode) {
      setSelected((curr) => {
        if (curr.includes(id)) return curr.filter((x) => x !== id);
        if (curr.length >= 3) return curr;
        return [...curr, id];
      });
    } else {
      onSelect(id);
    }
  };

  const requestLocation = (): void => {
    if (userCoords) {
      setUserCoords(null);
      setGeoStatus('idle');
      return;
    }
    if (!navigator.geolocation) {
      setGeoStatus('error');
      return;
    }
    setGeoStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setGeoStatus('idle');
      },
      () => setGeoStatus('error'),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  if (error) {
    return (
      <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-6 text-red-200" role="alert">
        <p className="font-semibold">Falha ao carregar o catálogo</p>
        <p className="text-sm mt-1 opacity-80">{error}</p>
      </div>
    );
  }

  if (!mountains) {
    return <div className="text-cloud-dim animate-pulse">Carregando destinos…</div>;
  }

  return (
    <div className="space-y-5">
      {/* Barra de busca e filtros */}
      <div className="rounded-xl border border-sky-soft/50 bg-sky-mid/45 p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <div>
            <label htmlFor={searchId} className="visually-hidden">
              Buscar destino, cidade, estado ou tag
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar pico, serra, cidade ou qualquer lugar do Brasil…"
              className="w-full rounded-lg bg-sky-deep/80 border border-sky-soft/70 px-4 py-2.5 text-sm text-cloud placeholder:text-cloud-dim/60"
            />
          </div>
          <div>
            <label htmlFor={stateId} className="visually-hidden">
              Filtrar por estado
            </label>
            <select
              id={stateId}
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="w-full rounded-lg bg-sky-deep/80 border border-sky-soft/70 px-3 py-2.5 text-sm text-cloud"
            >
              <option value="">Todos os estados</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s} — {STATE_NAMES[s] ?? s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={typeId} className="visually-hidden">
              Filtrar por tipo de relevo
            </label>
            <select
              id={typeId}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-lg bg-sky-deep/80 border border-sky-soft/70 px-3 py-2.5 text-sm text-cloud"
            >
              <option value="">Todos os tipos</option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABELS[t] ?? t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Pílulas de região + Perto de mim + Comparar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por região">
            {REGIONS.map((r) => {
              const active = regionFilter === r.key;
              return (
                <button
                  key={r.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setRegionFilter(r.key);
                    setStateFilter('');
                  }}
                  className={`min-h-[30px] px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-sky-400/25 border-sky-300 text-white'
                      : 'bg-sky-deep/60 border-sky-soft/50 text-cloud-dim hover:text-cloud hover:border-sky-400/50'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={requestLocation}
              aria-pressed={Boolean(userCoords)}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                userCoords
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-sky-deep/60 border-sky-soft/60 text-cloud-dim hover:text-cloud'
              }`}
            >
              {geoStatus === 'loading'
                ? 'Localizando…'
                : userCoords
                  ? '✓ Perto de mim'
                  : 'Perto de mim'}
            </button>

            <button
              type="button"
              aria-pressed={compareMode}
              onClick={() => {
                setCompareMode((v) => !v);
                setSelected([]);
              }}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                compareMode
                  ? 'bg-sky-400/25 border-sky-300 text-white'
                  : 'bg-sky-deep/60 border-sky-soft/60 text-cloud-dim hover:text-cloud'
              }`}
            >
              {compareMode ? 'Cancelar comparação' : 'Comparar destinos'}
            </button>
          </div>
        </div>

        {geoStatus === 'error' && (
          <p className="text-xs text-amber-300">
            Não foi possível obter sua localização (permissão negada ou indisponível).
          </p>
        )}
      </div>

      {/* Barra ativa de comparação */}
      {compareMode && (
        <div className="rounded-xl border border-sky-400/50 bg-sky-400/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-cloud">
            <strong>Modo comparação:</strong> escolha de 2 a 3 destinos ({selected.length}/3 selecionado
            {selected.length === 1 ? '' : 's'})
          </div>
          <button
            type="button"
            disabled={selected.length < 2}
            onClick={() => onCompare(selected)}
            className="min-h-[36px] rounded-lg bg-sky-400 hover:bg-sky-300 disabled:bg-sky-mid disabled:text-cloud-dim/50 disabled:cursor-not-allowed text-sky-deep font-semibold px-4 py-1.5 text-sm transition-colors"
          >
            Comparar agora →
          </button>
        </div>
      )}

      {/* Resultados ao vivo de busca livre no Brasil (Open-Meteo Geocoding + Elevation) */}
      {query.trim().length >= 3 && (liveLoading || livePlaces.length > 0 || liveError) && (
        <section className="rounded-xl border border-sky-400/35 bg-sky-mid/40 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-xs font-bold uppercase tracking-widest text-sky-300">
              Consulta livre no Brasil (Open-Meteo ao vivo)
            </h2>
            {liveLoading && (
              <span className="text-xs text-cloud-dim animate-pulse">buscando coordenadas…</span>
            )}
          </div>
          {liveError && <p className="text-xs text-amber-300">{liveError}</p>}
          {!liveLoading && livePlaces.length > 0 && (
            <ul role="list" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {livePlaces.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectCustom({
                        name: p.name,
                        state: p.admin1 ?? 'BR',
                        lat: p.lat,
                        lon: p.lon,
                        elevationM: p.elevationM,
                      })
                    }
                    className="w-full text-left rounded-lg border border-sky-400/35 bg-sky-deep/70 hover:bg-sky-soft/40 hover:border-sky-300 px-3 py-2.5 transition-colors"
                  >
                    <div className="font-medium text-cloud truncate">{p.name}</div>
                    <div className="text-xs text-cloud-dim mt-0.5 flex items-center justify-between gap-2">
                      <span>
                        {p.admin1 ?? 'BR'} · {p.elevationM}m
                      </span>
                      <span className="font-mono text-[11px] text-sky-300">Ver ao vivo →</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Contagem */}
      <div className="flex items-center justify-between text-xs text-cloud-dim/80">
        <span>
          Exibindo <strong className="text-cloud">{filtered.length}</strong> de {mountains.length}{' '}
          destinos catalogados
        </span>
        {(query || regionFilter || stateFilter || typeFilter) && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setRegionFilter('');
              setStateFilter('');
              setTypeFilter('');
            }}
            className="underline hover:text-cloud"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {/* Favoritos */}
      {favoriteList.length > 0 && (
        <section>
          <h2 className="text-xs font-bold tracking-widest text-amber-300 mb-2.5 border-b border-amber-400/30 pb-1.5 uppercase">
            ★ Favoritos ({favoriteList.length})
          </h2>
          <ul role="list" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {favoriteList.map((m) => (
              <MountainItem
                key={m.id}
                mountain={m}
                distanceKm={distanceById?.get(m.id)}
                isSelected={selected.includes(m.id)}
                compareMode={compareMode}
                onClick={() => handleClick(m.id)}
              />
            ))}
          </ul>
        </section>
      )}

      {grouped.length === 0 && favoriteList.length === 0 && (
        <div className="rounded-xl border border-sky-soft/40 bg-sky-mid/30 p-6 text-center text-sm text-cloud-dim">
          Nenhum destino do catálogo bate com esses filtros — mas você pode clicar em qualquer
          local da <strong>Consulta livre Open-Meteo</strong> acima!
        </div>
      )}

      <div className="space-y-6">
        {grouped.map(([state, list]) => (
          <section key={state}>
            <h2 className="text-xs font-bold tracking-widest text-cloud-dim/80 mb-2.5 border-b border-sky-soft/40 pb-1.5 uppercase">
              {state === 'PERTO'
                ? 'Mais próximos da sua localização'
                : `${state} — ${STATE_NAMES[state] ?? state} (${list.length})`}
            </h2>
            <ul role="list" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((m) => (
                <MountainItem
                  key={m.id}
                  mountain={m}
                  distanceKm={distanceById?.get(m.id)}
                  isSelected={selected.includes(m.id)}
                  compareMode={compareMode}
                  onClick={() => handleClick(m.id)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

interface ItemProps {
  mountain: MountainPublic;
  distanceKm?: number;
  isSelected: boolean;
  compareMode: boolean;
  onClick: () => void;
}

function MountainItem({
  mountain: m,
  distanceKm,
  isSelected,
  compareMode,
  onClick,
}: ItemProps): JSX.Element {
  return (
    <li className="relative">
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left rounded-xl border px-3.5 py-2.5 pr-10 transition-colors ${
          isSelected
            ? 'bg-sky-400/20 border-sky-300 ring-1 ring-sky-300/40'
            : 'bg-sky-mid/60 hover:bg-sky-mid border-sky-soft/60 hover:border-sky-400/60'
        }`}
      >
        <div className="font-medium text-cloud flex items-center gap-2">
          {compareMode && (
            <span
              className={`w-4 h-4 rounded border flex-shrink-0 inline-flex items-center justify-center text-xs ${
                isSelected ? 'bg-sky-400 border-sky-400 text-sky-deep font-bold' : 'border-cloud-dim/50'
              }`}
              aria-hidden="true"
            >
              {isSelected && '✓'}
            </span>
          )}
          <span className="truncate">{m.name}</span>
        </div>
        <div className="text-xs text-cloud-dim/85 mt-0.5 flex items-center justify-between gap-2">
          <span className="truncate">
            {m.city} · <span className="font-mono">{m.elevationM}m</span> ·{' '}
            {TYPE_LABELS[m.type] ?? m.type}
          </span>
          {typeof distanceKm === 'number' && (
            <span className="font-mono text-[11px] text-emerald-300 flex-shrink-0">
              {distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km
            </span>
          )}
        </div>
      </button>
      <div className="absolute top-2 right-2">
        <FavoriteStar id={m.id} />
      </div>
    </li>
  );
}
