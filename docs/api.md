# API REST do artpop

A API executa em `http://localhost:3333` e utiliza Express, Prisma ORM e PostgreSQL.

## Autenticação

Cadastre ou autentique uma conta em `/api/auth/register` ou `/api/auth/login`. As respostas incluem um JWT de acesso, válido por 15 minutos. O refresh token é armazenado como hash no banco e enviado em cookie `HttpOnly`, com validade absoluta de 30 dias. Em produção, configure HTTPS e `NODE_ENV=production` para habilitar `Secure` e `SameSite=None`.

```http
Authorization: Bearer <token>
```

O frontend renova o JWT automaticamente quando uma chamada protegida retorna `401`, usando `POST /api/auth/refresh` e repetindo a chamada original. O endpoint de refresh utiliza o cookie automaticamente; não envie o refresh token no corpo ou em headers. `POST /api/auth/logout` revoga a sessão atual e remove o cookie.

## Recursos

| Método | Rota | Acesso |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Público |
| `POST` | `/api/auth/login` | Público |
| `POST` | `/api/auth/refresh` | Cookie de refresh |
| `POST` | `/api/auth/logout` | Cookie de refresh |
| `GET` | `/api/produtos` | Público |
| `GET` | `/api/produtos/:id` | Público |
| `POST` | `/api/produtos` | Artesão |
| `PATCH/DELETE` | `/api/produtos/:id` | Proprietário/admin |
| `GET` | `/api/artesoes`, `/api/artesoes/:id` | Público |
| `PATCH` | `/api/artesoes/perfil` | Artesão autenticado |
| `GET`, `PUT /:productId`, `DELETE`, `DELETE /:productId` | `/api/carrinho` | Usuário autenticado |
| `POST` | `/api/pedidos/checkout` | Usuário autenticado |
| `GET` | `/api/pedidos` | Comprador/admin autenticado |
| `GET` | `/api/pedidos/artesao` | Artesão autenticado |
| `PATCH` | `/api/pedidos/:id/status` | Artesão proprietário/admin |
| `GET/PATCH` | `/api/usuarios/perfil` | Usuário autenticado |
| `GET/POST` | `/api/avaliacoes` | Pública/leitura, autenticada/escrita |
| `GET` | `/api/recomendacoes` | Público |
| `GET`, `PUT /:productId` | `/api/favoritos` | Usuário autenticado |
| `GET` | `/api/admin/indicadores`, `/api/admin/pedidos`, `/api/admin/artesaos/pendentes`, `/api/admin/sistema`, `/api/admin/monitoramento` | Admin |
| `PATCH` | `/api/admin/artesaos/:id/moderacao` | Admin |

Uma especificação OpenAPI resumida pode ser consultada em `GET /api/docs`.

`GET /api/admin/monitoramento` retorna o estado da API, uptime do processo, latência p95 e taxa de erros HTTP 5xx dos últimos cinco minutos, saúde e latência do PostgreSQL, Redis e serviço de recomendações, além de contadores e tamanho pendente das filas. As métricas HTTP e de uptime são locais ao processo; contadores de filas são compartilhados pelo Redis quando configurado e acumulados entre reinicializações. Sem Redis, as filas e seus contadores são locais à instância. Essas métricas não constituem histórico persistido de disponibilidade nem SLA.

O frontend usa essas rotas apenas quando `NEXT_PUBLIC_API_URL` está configurada; sem ela, os services mantêm o fallback local descrito em [`fake-api.md`](./fake-api.md). O checkout revalida o estoque e grava pedido e itens em uma transação, mas o pagamento e o cálculo do frete ainda são simulados.