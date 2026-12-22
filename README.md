# Céu de Nuvens

Site aberto que responde uma pergunta objetiva: **vai ter mar de nuvens nessa montanha, e quando?**

Funciona para **154+ destinos brasileiros** (morros, picos, serras, cânions, chapadas, mirantes e tepuis) em todos os 27 estados — além de **busca livre para qualquer cidade ou pico do Brasil** via Open-Meteo Geocoding + Elevation.

## Features

- **Modo GitHub Pages 100% ao vivo (R$ 0 de servidor):** motor de inversão térmica e perfil vertical roda direto no navegador consultando **Open-Meteo (ECMWF IFS 0.25°)** em tempo real, com snapshot de destaques atualizado 4×/dia via GitHub Actions.
- **Previsão de 7 dias + curva horária (00h–23h):** veredito (SIM/PROVÁVEL/TALVEZ/NÃO), melhor janela horária, nascer/pôr do sol, corte visual de altitude vs. base das nuvens e breakdown dos 7 fatores.
- **Busca inteligente:** sem sensibilidade a acentos, filtro por região/estado/tipo, botão **"Perto de mim"** (geolocalização opt-in) e consulta livre de qualquer lugar do Brasil.
- **Comparar 2–3 destinos** lado a lado com destaque automático da melhor aposta da semana.
- **Favoritar** destinos (`localStorage`) e **compartilhar** resumo + link direto.
- **Modo Full-Stack (Fastify + SQLite)** preservado para deploy em Docker / EasyPanel com relatos compartilhados da comunidade.
- **Sem login, sem cookies de rastreio.**

## Como funciona

```
┌──────────────────┐         ┌──────────────────────┐         ┌─────────────────┐
│  Frontend React  │ ──HTTP─▶│  Backend Node/TS     │ ──HTTP─▶│  Open-Meteo API │
│  (1 tela só)     │         │  Fastify             │         │  (ECMWF/GFS)    │
│                  │         │  - Cache TTL 1h      │         └─────────────────┘
│  - Lista montes  │         │  - Algoritmo SoC     │
│  - Card previsão │         │  - SQLite (relatos)  │
└──────────────────┘         └──────────────────────┘
```

- **Backend** (Fastify + TypeScript): serve `/api/*`, cache SQLite e relatos comunitários quando hospedado em servidor/Docker.
- **Frontend** (React + Vite + Tailwind): funciona em **modo híbrido** — usa `/api/*` quando há servidor ou roda o mesmo motor TypeScript diretamente no navegador (**GitHub Pages**) consultando a Open-Meteo ao vivo.
- **APIs gratuitas (sem chave, CORS aberto):** [Open-Meteo Forecast](https://open-meteo.com/) (ECMWF IFS 0.25°, `wind_speed_unit=ms`), Open-Meteo Geocoding e Open-Meteo Elevation.
- **Persistência:** SQLite via `better-sqlite3` no modo servidor (`/app/data/ceunuvens.db`) ou `localStorage` no modo estático.

## Deploy automático no GitHub Pages

O workflow `.github/workflows/deploy-pages.yml` faz build estático (`VITE_STATIC_MODE=true`, `VITE_BASE_PATH=/mardenuvens/`), pré-gera `highlights.json` real dos 154+ destinos a cada 6h e publica automaticamente em `https://thiagobauken.github.io/mardenuvens/`.

## Desenvolvimento

```bash
# instala dependências dos dois workspaces
npm install

# roda backend (porta 7777) + frontend (porta 7778+) em paralelo
npm run dev
```

Backend em `http://localhost:7777`, frontend em `http://localhost:7778` (Vite escolhe automaticamente se ocupada). O Vite faz proxy de `/api/*` para o backend.

### Endpoints

| Método | Rota | O quê |
|---|---|---|
| GET | `/health` | Healthcheck |
| GET | `/api/mountains` | Catálogo dos 130+ destinos |
| GET | `/api/forecast/:id` | Previsão de 7 dias com veredito + janela + reasoning |
| GET | `/api/reports/:id` | Últimos 50 relatos do destino |
| GET | `/api/reports/:id/:date` | Relatos do destino numa data + sumário (yes/no) |
| POST | `/api/reports` | Cria um relato. Body: `{mountainId, reportDate, happened, comment?, authorName?}` |

Limites de moderação: 1 relato por IP por (destino, dia); máximo 5 relatos por IP por hora.

## Variáveis de ambiente

| Var | Default | O quê |
|---|---|---|
| `PORT` | `7777` (dev) / `3000` (Docker) | Porta HTTP |
| `HOST` | `0.0.0.0` | Bind |
| `DB_PATH` | `./data/ceunuvens.db` | Arquivo SQLite |
| `FRONTEND_DIR` | auto-detecta | Onde estão os estáticos a servir |
| `IP_HASH_SALT` | valor fraco padrão | **Trocar em produção!** Sal pra hash de IP |

## Deploy via Docker (EasyPanel ou qualquer host)

O `Dockerfile` na raiz empacota frontend + backend num único container.

### Build local (se quiser testar):

```bash
docker build -t ceunuvens .
docker run -p 3000:3000 -v ceunuvens-data:/app/data \
  -e IP_HASH_SALT="<gere-um-valor-aleatorio-aqui>" \
  ceunuvens
```

Depois acesse `http://localhost:3000`.

### Deploy no EasyPanel

1. **Criar um novo App** do tipo "App" (ou "Compose").
2. **Source:** apontar para o repositório Git deste projeto.
3. **Build:** EasyPanel detecta o `Dockerfile` automaticamente. Sem comando custom.
4. **Porta:** `3000`.
5. **Volumes:** criar um volume e montar em `/app/data` — é onde fica o SQLite. Sem isso, os relatos somem a cada redeploy.
6. **Variáveis de ambiente:**
   - `IP_HASH_SALT` = um valor aleatório longo (use `openssl rand -hex 32`).
   - Opcional: `PORT` se quiser mudar (default 3000).
7. **Health check:** EasyPanel pode usar `GET /health` (já há `HEALTHCHECK` no Dockerfile, mas configurar no painel também não atrapalha).
8. **Deploy.**

Primeira request pra `/api/forecast/<id>` demora ~300ms (chama Open-Meteo). Subsequentes da mesma montanha em <1h são <1ms (cache em memória).

### Backup do banco

O arquivo `ceunuvens.db` no volume é tudo que precisa para backup. Pode copiá-lo enquanto o app está rodando — SQLite WAL é seguro pra leitura concorrente.

## Limitações conhecidas

- Algoritmo é heurística amadora baseada em literatura de divulgação, não validada cientificamente.
- Open-Meteo ECMWF roda em ~25 km de resolução — relevo fino dos tepuis e morros não é totalmente capturado.
- Mar de nuvens depende de microclima noturno; modelos globais subestimam.
- Os relatos da comunidade são abertos sem moderação. Spam é mitigado por rate limiting básico (5/hora por IP, 1 por destino-dia por IP), mas não há painel de moderação ainda.
- Cache em memória — se rodar múltiplas réplicas atrás de um load balancer, cada uma terá seu próprio cache (não é crítico, só menos eficiente).

## Próximos passos sugeridos

- Painel de moderação simples (apagar relatos abusivos via token admin).
- Notificação por e-mail quando um destino favorito atinge SIM/PROVÁVEL.
- Anexar foto ao relato (S3 ou backblaze).
- Calibrar pesos do algoritmo com regressão logística sobre relatos reais.
