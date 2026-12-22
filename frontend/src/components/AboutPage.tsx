import { useDocumentMeta, useDocumentTitle } from '../lib/useDocumentTitle';

interface Props {
  onBack: () => void;
}

export function AboutPage({ onBack }: Props): JSX.Element {
  useDocumentTitle('Sobre — Céu de Nuvens');
  useDocumentMeta(
    'description',
    'Como funciona a previsão de mar de nuvens: variáveis atmosféricas ECMWF, fontes gratuitas Open-Meteo, algoritmo, limitações e privacidade.',
  );

  return (
    <article className="space-y-8 max-w-3xl">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-sky-mid/60 hover:bg-sky-soft/50 border border-sky-soft/60 px-3 py-1.5 text-sm text-cloud-dim hover:text-cloud transition-colors"
      >
        ← Voltar aos destinos
      </button>

      <header>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Sobre o Céu de Nuvens</h1>
        <p className="text-cloud-dim mt-3 leading-relaxed">
          O <strong>Céu de Nuvens</strong> responde uma pergunta objetiva para quem sobe montanhas,
          serras e cânions no Brasil: <em>vai ter mar de nuvens nesse cume e qual a melhor janela?</em>
        </p>
      </header>

      <Section title="O que é mar de nuvens">
        <p>
          É o fenômeno em que o observador no cume enxerga um tapete contínuo de nuvens baixas abaixo
          da sua altitude, sob céu aberto. Ele ocorre quando uma camada úmida fica{' '}
          <strong>presa abaixo de uma inversão térmica</strong> (o ar em altitude está mais quente do
          que o esperado pelo decaimento padrão de 6,5 °C/km), impedindo as nuvens de subir.
        </p>
        <p>
          Por depender do resfriamento noturno e da dissipação matinal pelo sol, a melhor janela quase
          sempre cai entre a madrugada e o início da manhã (~04h às ~10h locais), especialmente perto
          do nascer do sol.
        </p>
      </Section>

      <Section title="Como o algoritmo calcula o índice (0%–100%)">
        <p>
          Nenhuma API meteorológica entrega um "índice de mar de nuvens" pronto. O motor analisa o
          perfil vertical em níveis de pressão (1000, 925, 850, 700 e 500 hPa) e combina 7 fatores:
        </p>
        <ol className="list-decimal pl-5 space-y-1.5 mt-3">
          <li>
            <strong>Inversão térmica</strong> — desvio da temperatura acima do cume em relação à taxa
            padrão de queda (6,5 °C/km).
          </li>
          <li>
            <strong>Umidade abaixo do cume</strong> — saturação nos vales necessária para formar o
            manto de nuvens.
          </li>
          <li>
            <strong>Ar seco acima do cume</strong> — garante visibilidade limpa no mirante/pico.
          </li>
          <li>
            <strong>Cobertura de nuvens baixas</strong> — garante massa de nuvens suficiente abaixo.
          </li>
          <li>
            <strong>Céu limpo acima</strong> — penaliza excesso de nuvens médias e altas encobrindo o sol.
          </li>
          <li>
            <strong>Vento calmo (m/s)</strong> — ventos fortes no nível do cume misturam as camadas e
            desfazem a inversão.
          </li>
          <li>
            <strong>Base estimada abaixo do cume</strong> — aproximação de Espy{' '}
            <code>~125 × (T − Td)</code> comparada à altitude do cume.
          </li>
        </ol>
        <p className="mt-3">
          Os pesos mudam conforme 7 <strong>perfis climáticos brasileiros</strong> (subtropical úmido,
          subtropical de cânion, tropical de altitude, tropical litorâneo, cerrado de altitude,
          semiárido e equatorial amazônico).
        </p>
      </Section>

      <Section title="APIs abertas & execução 100% ao vivo">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Previsão atmosférica:</strong>{' '}
            <a
              className="underline hover:text-cloud"
              href="https://open-meteo.com/"
              target="_blank"
              rel="noreferrer"
            >
              Open-Meteo Forecast API
            </a>{' '}
            (modelo ECMWF IFS 0.25° com fallback automático para <code>best_match</code>, incluindo
            perfil de pressão, vento em m/s e horários de nascer/pôr do sol).
          </li>
          <li>
            <strong>Busca livre no Brasil:</strong> Open-Meteo Geocoding API + Elevation API permitem
            consultar qualquer cidade, serra ou pico fora do catálogo de 154+ destinos.
          </li>
          <li>
            <strong>Modo híbrido:</strong> roda 100% estático no GitHub Pages (com snapshot automático
            de destaques via GitHub Actions a cada 6h + previsões em tempo real direto no navegador) ou
            em container Docker com backend Fastify + SQLite.
          </li>
        </ul>
      </Section>

      <Section title="Limitações e segurança">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            É uma <strong>heurística aberta</strong>, não um boletim oficial de aviação ou defesa civil.
          </li>
          <li>
            A grade do modelo (~25 km) não captura todo microclima de encosta ou cânion estreito.
          </li>
          <li>
            Use sempre como apoio ao planejamento — avalie visibilidade real, trilha, frio e segurança
            antes de subir.
          </li>
        </ul>
      </Section>

      <Section title="Privacidade & código aberto">
        <p>
          Sem login, sem cookies de rastreio e sem analytics invasivos. Favoritos e diário local ficam
          no <code>localStorage</code> do seu navegador; a geolocalização ("Perto de mim") só é usada
          se você clicar explicitamente e nunca sai do dispositivo.
        </p>
        <p>
          Código aberto em{' '}
          <a
            className="underline hover:text-cloud"
            href="https://github.com/ThiagoBauken/mardenuvens"
            target="_blank"
            rel="noreferrer"
          >
            github.com/ThiagoBauken/mardenuvens
          </a>
          .
        </p>
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="space-y-3 text-cloud/90 leading-relaxed">
      <h2 className="text-xl font-bold text-cloud border-b border-sky-soft/40 pb-2">{title}</h2>
      {children}
    </section>
  );
}
