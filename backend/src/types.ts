export type ClimateProfile =
  | 'subtropical-umido'
  | 'tropical-de-altitude'
  | 'tropical-litoraneo'
  | 'cerrado-altitude'
  | 'semiarido'
  | 'equatorial-amazonico'
  | 'subtropical-canion';

export type DestinationType =
  | 'morro'
  | 'pico'
  | 'serra'
  | 'canion'
  | 'chapada'
  | 'mirante'
  | 'tepui'
  | 'pedra';

export interface Mountain {
  id: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
  elevationM: number;
  type: DestinationType;
  climate: ClimateProfile;
  tags?: string[];
  notes?: string;
}

export interface MountainPublic {
  id: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
  elevationM: number;
  type: DestinationType;
  climate?: ClimateProfile;
  tags: string[];
}

export type Verdict = 'SIM' | 'PROVAVEL' | 'TALVEZ' | 'NAO';

export interface BestWindow {
  startLocal: string;
  endLocal: string;
  peakScore: number;
}

export interface ScoreComponents {
  inversion: number;
  humidityBelow: number;
  dryAbove: number;
  lowCover: number;
  skyClearAloft: number;
  wind: number;
  baseBelow: number;
}

export interface HourlyPoint {
  hour: number;
  time: string;
  score: number;
  temp: number;
  rh: number;
  cloudLow: number;
  wind: number;
  windDir?: number;
  inWindow: boolean;
}

export interface DaySun {
  sunrise: string;
  sunset: string;
}

export interface DaySummary {
  tempMin: number | null;
  tempMax: number | null;
  precipProbMax: number | null;
}

export interface DailyMeta {
  sunrise?: string;
  sunset?: string;
  tempMin: number | null;
  tempMax: number | null;
  precipProbMax: number | null;
}

export interface DayForecast {
  date: string;
  verdict: Verdict;
  score: number;
  bestWindow: BestWindow | null;
  reasoning: string[];
  components: ScoreComponents;
  hourly: HourlyPoint[];
  sun?: DaySun;
  summary?: DaySummary;
  raw: RawMetrics;
}

export interface RawMetrics {
  tSurface: number;
  tdSurface: number;
  rhSurface: number;
  windSurface: number;
  windDirectionDeg?: number;
  summitTempC?: number;
  feelsLikeC?: number;
  surfacePressure: number;
  cloudCover: number;
  cloudCoverLow: number;
  cloudCoverMid: number;
  cloudCoverHigh: number;
  cloudBaseEstM: number;
  lclM: number;
  fogRisk?: boolean;
  belowLevel: PressureLevelSnapshot | null;
  atLevel: PressureLevelSnapshot | null;
  aboveLevel: PressureLevelSnapshot | null;
}

export interface PressureLevelSnapshot {
  hPa: number;
  altitudeM: number;
  temperature: number;
  relativeHumidity: number;
  windSpeed?: number;
}

export interface ForecastResponse {
  mountain: MountainPublic & { lat: number; lon: number };
  climateDescription?: string;
  model: string;
  generatedAt: string;
  days: DayForecast[];
}

export interface HourlyData {
  time: string;
  temperature_2m: number;
  dew_point_2m: number;
  relative_humidity_2m: number;
  wind_speed_10m: number;
  wind_direction_10m?: number;
  surface_pressure: number;
  cloud_cover: number;
  cloud_cover_low: number;
  cloud_cover_mid: number;
  cloud_cover_high: number;
  gridElevationM?: number;
  pressureLevels: Record<number, PressureLevelData>;
}

export interface PressureLevelData {
  hPa: number;
  geopotentialHeightM: number | null;
  temperature: number;
  relativeHumidity: number;
  windSpeed: number | null;
}

export interface ParsedForecast {
  timezone: string;
  utcOffsetSeconds: number;
  hours: HourlyData[];
  daily?: Record<string, DailyMeta>;
}
