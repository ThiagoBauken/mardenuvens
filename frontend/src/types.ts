export type Verdict = 'SIM' | 'PROVAVEL' | 'TALVEZ' | 'NAO';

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

export interface CustomPlace {
  name: string;
  state: string;
  lat: number;
  lon: number;
  elevationM: number;
}

export interface GeocodingPlace {
  id: number;
  name: string;
  admin1?: string;
  lat: number;
  lon: number;
  elevationM: number;
}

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

export interface PressureLevelSnapshot {
  hPa: number;
  altitudeM: number;
  temperature: number;
  relativeHumidity: number;
  windSpeed?: number;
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

export interface ForecastResponse {
  mountain: MountainPublic & { lat: number; lon: number };
  climateDescription?: string;
  model: string;
  generatedAt: string;
  staleOffline?: boolean;
  days: DayForecast[];
}

export interface Report {
  id: number;
  mountainId: string;
  reportDate: string;
  happened: boolean;
  comment: string | null;
  authorName: string | null;
  createdAt: string;
}

export interface ReportSummary {
  yes: number;
  no: number;
}

export interface ReportsForDateResponse {
  reports: Report[];
  summary: ReportSummary;
  storageMode?: 'server' | 'local';
}

export interface NewReport {
  mountainId: string;
  reportDate: string;
  happened: boolean;
  comment?: string;
  authorName?: string;
}

export interface HighlightItem {
  mountain: MountainPublic;
  bestDay: {
    date: string;
    verdict: Verdict;
    score: number;
    bestWindow: BestWindow | null;
    sunrise?: string;
  };
}

export interface HighlightsResponse {
  generatedAt: string;
  count: number;
  destinations: HighlightItem[];
  source?: 'server' | 'snapshot' | 'live-sample';
}
