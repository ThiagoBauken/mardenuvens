import { lazy, Suspense } from 'react';
import { MountainPicker } from './components/MountainPicker';
import { buildHref, useHashRoute } from './lib/router';

const ForecastView = lazy(() =>
  import('./components/ForecastView').then((m) => ({ default: m.ForecastView })),
);
const ComparisonView = lazy(() =>
  import('./components/ComparisonView').then((m) => ({ default: m.ComparisonView })),
);
const Highlights = lazy(() =>
  import('./components/Highlights').then((m) => ({ default: m.Highlights })),
);
const AboutPage = lazy(() =>
  import('./components/AboutPage').then((m) => ({ default: m.AboutPage })),
);

function ViewFallback(): JSX.Element {
  return (
    <div className="space-y-4">
      <div className="h-10 w-48 rounded-lg bg-sky-mid/60 animate-pulse" />
      <div className="h-56 w-full rounded-2xl bg-sky-mid/40 animate-pulse" />
    </div>
  );
}

export function App(): JSX.Element {
  const [route, navigate] = useHashRoute();

  return (
    <div className="min-h-full flex flex-col">
      {/* Skip link acessível */}
      <a
        href="#main-content"
        className="visually-hidden focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-sky-400 focus:px-4 focus:py-2 focus:text-sky-deep focus:font-semibold"
      >
        Pular para o conteúdo principal
      </a>

      {/* Barra superior compacta */}
      <header className="border-b border-sky-soft/35 bg-sky-deep/75 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a
            href={buildHref({ kind: 'home' })}
            onClick={(e) => {
              e.preventDefault();
              navigate({ kind: 'home' });
            }}
            className="inline-flex items-center gap-2.5 text-cloud hover:text-sky-200 transition-colors"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="text-sky-300 flex-shrink-0"
            >
              <path
                d="M3 20 L11 8 L17 15.5 L21 11 L26 20 Z"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinejoin="round"
                fill="rgba(56, 189, 248, 0.14)"
              />
              <path
                d="M2 23.5 Q8 20.5 14 23 Q20 20 26 23.5"
                stroke="#34d399"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-extrabold tracking-tight text-base">Céu de Nuvens</span>
          </a>

          <nav aria-label="Principal" className="flex items-center gap-2 sm:gap-4 text-xs sm:text-sm">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-mono text-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              ECMWF · AO VIVO
            </span>
            <a
              href={buildHref({ kind: 'about' })}
              onClick={(e) => {
                e.preventDefault();
                navigate({ kind: 'about' });
              }}
              aria-current={route.kind === 'about' ? 'page' : undefined}
              className={`px-2 py-1 rounded-md transition-colors ${
                route.kind === 'about'
                  ? 'text-sky-300 font-semibold'
                  : 'text-cloud-dim hover:text-cloud'
              }`}
            >
              Como funciona
            </a>
            <a
              href="https://github.com/ThiagoBauken/mardenuvens"
              target="_blank"
              rel="noreferrer"
              className="px-2 py-1 rounded-md text-cloud-dim hover:text-cloud transition-colors"
            >
              GitHub ↗
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-7 sm:py-10">
        {route.kind === 'home' && (
          <>
            {/* Hero Estação de Campo */}
            <section className="relative overflow-hidden rounded-2xl border border-sky-soft/50 bg-gradient-to-br from-sky-mid/90 via-sky-deep/95 to-[#0b1c34] p-6 sm:p-8 mb-8">
              {/* Silhueta decorativa de montanhas e nuvens */}
              <svg
                aria-hidden="true"
                viewBox="0 0 840 180"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-36 opacity-35"
              >
                <path
                  d="M0 135 L95 92 L185 112 L285 62 L390 102 L495 54 L610 98 L720 68 L840 105 L840 180 L0 180 Z"
                  fill="#1e3a5f"
                />
                <g className="hero-cloud-drift" opacity="0.65">
                  <path
                    d="M0 142 Q60 122 125 135 Q195 115 270 132 Q345 118 420 142 Q480 122 545 135 Q615 115 690 132 Q765 118 840 142 Q900 122 965 135 Q1035 115 1110 132 Q1185 118 1260 142 L1260 180 L0 180 Z"
                    fill="#bae6fd"
                  />
                </g>
              </svg>

              <div className="relative z-10 max-w-2xl space-y-3">
                <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-sky-300">
                  <span>154+ destinos · 27 estados</span>
                  <span aria-hidden="true">·</span>
                  <span>Perfil vertical 1000–500 hPa</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-cloud leading-tight">
                  Vai ter <span className="text-sky-300">mar de nuvens</span> na sua próxima subida?
                </h1>
                <p className="text-sm sm:text-base text-cloud-dim leading-relaxed">
                  Previsão horária e de 7 dias para morros, picos, serras, cânions e mirantes do
                  Brasil — ou pesquise qualquer cidade e pico ao vivo via Open-Meteo.
                </p>
              </div>
            </section>

            <Suspense fallback={null}>
              <Highlights onSelect={(id) => navigate({ kind: 'mountain', id })} />
            </Suspense>

            <MountainPicker
              onSelect={(id) => navigate({ kind: 'mountain', id })}
              onSelectCustom={(place) => navigate({ kind: 'custom', place })}
              onCompare={(ids) => navigate({ kind: 'compare', ids })}
            />
          </>
        )}

        {route.kind === 'mountain' && (
          <Suspense fallback={<ViewFallback />}>
            <ForecastView
              mountainId={route.id}
              onBack={() => navigate({ kind: 'home' })}
            />
          </Suspense>
        )}

        {route.kind === 'custom' && (
          <Suspense fallback={<ViewFallback />}>
            <ForecastView
              customPlace={route.place}
              onBack={() => navigate({ kind: 'home' })}
            />
          </Suspense>
        )}

        {route.kind === 'compare' && (
          <Suspense fallback={<ViewFallback />}>
            <ComparisonView
              ids={route.ids}
              onBack={() => navigate({ kind: 'home' })}
              onOpen={(id) => navigate({ kind: 'mountain', id })}
            />
          </Suspense>
        )}

        {route.kind === 'about' && (
          <Suspense fallback={<ViewFallback />}>
            <AboutPage onBack={() => navigate({ kind: 'home' })} />
          </Suspense>
        )}
      </main>

      <footer className="mt-14 border-t border-sky-soft/30 bg-sky-deep/60">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 text-xs text-cloud-dim/75 flex flex-wrap items-center justify-between gap-3">
          <span>
            Dados ao vivo via{' '}
            <a
              href="https://open-meteo.com/"
              className="underline hover:text-cloud"
              target="_blank"
              rel="noreferrer"
            >
              Open-Meteo
            </a>{' '}
            (ECMWF IFS 0.25°). Heurística aberta — apoio ao planejamento, não garantia.
          </span>
          <div className="flex items-center gap-3">
            <a
              href={buildHref({ kind: 'about' })}
              onClick={(e) => {
                e.preventDefault();
                navigate({ kind: 'about' });
              }}
              className="underline hover:text-cloud"
            >
              Sobre
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/ThiagoBauken"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-cloud"
            >
              @ThiagoBauken
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/ThiagoBauken/mardenuvens"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-cloud"
            >
              Código-fonte
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
