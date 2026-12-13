# Arquitetura do Sistema — artpop

O **artpop** é uma aplicação web full stack composta por frontend em Next.js, API REST em Express com Prisma/PostgreSQL e serviço dedicado de recomendação com Worker Threads.

## Visão geral dos módulos

```mermaid
flowchart LR
  User["Navegador (Frontend Next.js)"]
  API["Backend REST (Express :3333)"]
  Cache["Cache TTL (Memória)"]
  Queue["Filas & Jobs Assíncronos"]
  DB[("PostgreSQL (Prisma)")]
  Reco["Recommendation Service (:3334)"]

  User -->|"HTTP/JSON + JWT + Cookie"| API
  API <-->|"HIT/MISS (catálogo, produto, reco, indicadores)"| Cache
  API -->|"enqueue (pedido, notificação, imagens)"| Queue
  API <-->|"ORM / Transação Serializable"| DB
  API -->|"POST /recommendations"| Reco
```

## Camadas e responsabilidades

### 1. Frontend (`frontend/`)
- **App Router (`src/app/`):** páginas de vitrine, detalhes do produto, artesãos, carrinho, checkout, pedidos, perfil, painel do artesão e painel administrativo.
- **Serviços (`src/services/api/`):** centralizam o consumo REST via `client.ts` (com envio automático de `Authorization: Bearer` e renovação de sessão via `POST /api/auth/refresh`), mantendo fallback para Fake API local quando `NEXT_PUBLIC_API_URL` não está configurada.

### 2. Backend REST (`backend/src/`)
- **Rotas (`routes/`):** endpoints agrupados por domínio (`/auth`, `/produtos`, `/carrinho`, `/artesoes`, `/pedidos`, `/usuarios`, `/avaliacoes`, `/recomendacoes`, `/admin`).
- **Middlewares (`middlewares/`):** `authMiddleware` (validação JWT), `roleMiddleware` (autorização `BUYER`, `ARTISAN`, `ADMIN`) e `errorMiddleware` (tratamento padronizado de `AppError` e erros de validação `Zod`).
- **Persistência (`database/prisma/`):** modelagem relacional no PostgreSQL com migrations versionadas e transações `Serializable` no checkout para evitar corrida de estoque.

### 3. Cache (`backend/src/cache/` e `backend/src/config/cache.ts`)
- **Onde foi aplicado:**
  - Listagem e busca do catálogo (`GET /api/produtos`) — TTL de 60s.
  - Detalhe de produto (`GET /api/produtos/:id`) — TTL de 60s.
  - Recomendações por produto (`GET /api/recomendacoes`) — TTL de 120s.
  - Indicadores administrativos (`GET /api/admin/indicadores`) — TTL de 30s.
- **Transporte:** quando `REDIS_URL` está configurada (como no `docker-compose.yml`), utiliza **Redis compartilhado** via protocolo RESP (`RedisRespClient`), permitindo múltiplas réplicas stateless da API. Sem `REDIS_URL`, faz fallback automático para cache em memória (`MemoryCacheClient`).
- **Por que foi aplicado:** reduzir consultas repetitivas ao PostgreSQL e chamadas redundantes ao serviço de recomendação em endpoints de alta leitura.
- **Invalidação:** automática nas mutações (`POST/PATCH/DELETE /api/produtos`, checkout em `POST /api/pedidos/checkout` e moderação de artesãos em `PATCH /api/admin/artesaos/:id/moderacao`). As respostas expõem o cabeçalho `X-Cache: HIT | MISS`.

### 4. Processamento Assíncrono (`backend/src/queues/`, `backend/src/jobs/` e `backend/src/worker.ts`)
- **`AsyncQueue` (`queues/queue.client.ts`):** quando `REDIS_URL` está configurada, publica jobs em listas compartilhadas no Redis (`RPUSH`) para consumo pelo **processo consumidor independente** (`worker.ts` / `npm run start:worker`), mantendo as réplicas da API livres de tarefas em segundo plano. Sem `REDIS_URL`, processa em processo via `setImmediate`.
- **Fila de pedidos (`queues/order.queue.ts`):** disparada após a confirmação do checkout para invalidar caches afetados e enfileirar a notificação do comprador sem bloquear a resposta HTTP.
- **Fila de notificações (`queues/notification.queue.ts`):** registra e despacha notificações de pedidos criados e aprovação de artesãos.
- **Job de imagens (`jobs/processImages.job.ts`):** valida e contabiliza payloads de imagens de produtos publicados/editados de forma assíncrona.
- **Job de indicadores (`jobs/updateIndicators.job.ts`):** atualiza periodicamente os indicadores administrativos em segundo plano e mantém o cache aquecido.

### 5. Serviço de Recomendação (`backend/src/recommendation-service/`)
- Processo HTTP independente na porta `3334` que recebe o produto base e a lista de candidatos via JSON, distribui o cálculo de similaridade em um pool de `Worker Threads` e devolve os IDs ranqueados ao backend.

### 6. Monitoramento operacional
- `GET /api/admin/monitoramento` apresenta disponibilidade geral, uptime da API, latência p95 e taxa de erros HTTP 5xx em janela móvel de cinco minutos.
- A saúde do PostgreSQL, Redis e serviço de recomendações é verificada sob demanda, incluindo latência de cada dependência.
- O painel exibe filas pendentes, enfileiradas, processadas e com falha. Com Redis, os contadores são compartilhados entre API e worker; sem Redis, são locais ao processo.
- `GET /api/admin/recursos` também informa RSS/heap do Node.js e, em Linux com cgroup v2, memória/limite e contadores OOM do container da API. API, worker e serviço de recomendações registram alertas de memória alta e novos eventos OOM a cada amostra de 10 segundos.
- O `docker-compose.yml` limita memória dos serviços; esses limites protegem o host contra consumo ilimitado, mas um container que excede sua cota ainda pode ser encerrado. Consulte [Monitoramento e limites de memória](monitoramento-memoria.md) para os valores e comandos de conferência.
- Métricas HTTP e uptime são mantidos em memória pela instância da API e reiniciam junto com ela; não representam histórico persistido nem SLA.

## Decisões Arquiteturais (ADRs)
- [ADR-001](adr/adr-001-adotar-a-arquitetura-em-camadas-para-facilitar-a-modificabilidade-do-sistema.md): Arquitetura em camadas.
- [ADR-002](adr/adr-002-adotar-transacoes-acid-e-atualizacao-condicional-atomica-na-camada-de-servico-do-checkout.md): Transações ACID e atualização atômica no checkout.
- [ADR-003](adr/adr-003-controlar-acesso-e-confidencialidade-de-dados-via-padrao-em-camadas.md): Controle de acesso e confidencialidade.
- [ADR-004](adr/adr-004-adotar-arquitetura-escalavel-por-replicas-estateless-e-servicos-de-apoio.md): Escalabilidade stateless e serviços de apoio.
